#!/usr/bin/env python3
"""Le montagne lontane (da 10 a 60 km) di un lago: scrive horizon.bin nella sua cartella dei dati.

Quote reali Terrarium (AWS Open Data) su una raggiera intorno alla base: NA direzioni (0 = nord, in senso orario) per NR
distanze, che partono appena dentro il bordo del terreno grande (quadrato di +-10 km) e crescono in proporzione.
Formato: int32 NA, int32 NR, float32 distanza massima, poi NA x NR int16 (metri sul lago, -30 dove c'e' il lago).

Uso: python3 tools/prepara_sfondo.py CARTELLA_DATI CARTELLA_CACHE     (es. data/dongo)
"""
import io, json, math, os, struct, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw

DATA, CACHE = sys.argv[1], sys.argv[2]
NA, NR, FAR, EDGE, Z = 1080, 72, 60000.0, 9900.0, 10
os.makedirs(CACHE, exist_ok=True)
info = json.load(open(os.path.join(DATA, "info.json")))
LAT0, LON0, LEVEL = info["lat0"], info["lon0"], info["lakeLevel"]
KX, KY = 111320 * math.cos(math.radians(LAT0)), 110574.0

az = np.arange(NA) / NA * 2 * math.pi
r0 = EDGE / np.maximum(np.abs(np.sin(az)), np.abs(np.cos(az)))
R = r0[:, None] * (FAR / r0[:, None]) ** (np.arange(NR) / (NR - 1))[None, :]
X, Y = R * np.sin(az)[:, None], R * np.cos(az)[:, None]


def merc(x, y):
    lat, lon, n = np.radians(LAT0 + y / KY), LON0 + x / KX, 2 ** Z * 256
    return (lon + 180) / 360 * n, (1 - np.log(np.tan(lat) + 1 / np.cos(lat)) / math.pi) / 2 * n


px, py = merc(X, Y)
tx0, tx1, ty0, ty1 = int(px.min() // 256), int(px.max() // 256) + 1, int(py.min() // 256), int(py.max() // 256) + 1


def tile(t):
    path = os.path.join(CACHE, f"dem_{Z}_{t[0]}_{t[1]}.png")
    if not os.path.exists(path):
        subprocess.run(["curl", "-sfL", "-m", "40", "--retry", "3", "-o", path + ".tmp",
                        f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{t[0]}/{t[1]}.png"], check=True)
        os.replace(path + ".tmp", path)
    return t, np.asarray(Image.open(path).convert("RGB")).astype(np.float64)


dem = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256))
with ThreadPoolExecutor(6) as ex:
    for (tx, ty), a in ex.map(tile, [(x, y) for x in range(tx0, tx1 + 1) for y in range(ty0, ty1 + 1)]):
        dem[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768


def sample(x, y):
    u, v = merc(x, y)
    u, v = u - tx0 * 256 - 0.5, v - ty0 * 256 - 0.5
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    f, g = u - i, v - j
    return (dem[j, i] * (1 - f) + dem[j, i + 1] * f) * (1 - g) + (dem[j + 1, i] * (1 - f) + dem[j + 1, i + 1] * f) * g


h = sample(X, Y) - LEVEL
# il lago vero, dal suo contorno (100 m per punto); il resto, anche la pianura piu' bassa del lago, sta sopra l'acqua
raw = open(os.path.join(DATA, "lake.bin"), "rb").read()
n, off, S = struct.unpack_from("<i", raw)[0], 4, int(2 * FAR / 100)
img = Image.new("L", (S, S)); d = ImageDraw.Draw(img); rings = []
for _ in range(n):
    k = struct.unpack_from("<i", raw, off)[0]; off += 4
    rings.append(np.frombuffer(raw, "<f4", 2 * k, off).reshape(-1, 2)); off += 8 * k
for q in rings:
    d.polygon([((x + FAR) / 100, (FAR - y) / 100) for x, y in q], fill=1)
lake = np.asarray(img)[np.clip(((FAR - Y) / 100).astype(int), 0, S - 1), np.clip(((X + FAR) / 100).astype(int), 0, S - 1)] > 0
h = np.where(lake, -30, np.maximum(h, 5))
open(os.path.join(DATA, "horizon.bin"), "wb").write(struct.pack("<iif", NA, NR, FAR) + np.clip(np.round(h), -30, 32000).astype("<i2").tobytes())

print(DATA, "contorno lago", [tuple(int(v) for v in (q[:, 0].min(), q[:, 0].max(), q[:, 1].min(), q[:, 1].max())) for q in rings][:4], "cella lago", round(lake.mean(), 4))
# controllo: sul bordo le quote devono coincidere con quelle del terreno grande
t = open(os.path.join(DATA, "terrain.bin"), "rb").read(); m, half = struct.unpack_from("<if", t, 4)
G = np.frombuffer(t, "<i2", m * m, 12).reshape(m, m) / 10
gi, gj = np.round((X[:, 0] + half) / (2 * half) * (m - 1)).astype(int), np.round((Y[:, 0] + half) / (2 * half) * (m - 1)).astype(int)
e = (G[gj, gi] - h[:, 0])[~lake[:, 0]]
print("scarto al bordo: mediana %.0f m, 90%% entro %.0f m" % (np.median(e), np.percentile(np.abs(e), 90)))
el = np.degrees(np.arctan2(h - 10 - (R ** 2 - 1e8) * 0.87 / 2 / 6371000, R))
for a in range(0, 360, 20):
    i = a * NA // 360; k = el[i].argmax(); print(a, "alto %.1f gradi, quota %d m a %.0f km" % (el[i, k], h[i, k] + LEVEL, R[i, k] / 1000), end=" | ")
print()
