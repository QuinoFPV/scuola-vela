#!/usr/bin/env python3
"""Prepara i dati di un lago per la versione web, intorno al punto di partenza di una scuola.

Fa in un colpo solo quello che per il Lago d'Iseo fanno prepare_iseo.py ed export_web.py della versione Mac.
Scarica:
  - il contorno del lago e delle isole da OpenStreetMap (Overpass API)
  - le quote del terreno (Terrarium, AWS Open Data)
  - le immagini satellitari Sentinel-2 cloudless 2016 di EOX (CC BY 4.0)
  - gli edifici di OpenStreetMap entro 4 km
e scrive in data/<luogo>/ gli stessi file di data/ (vedi export_web.py per i formati):
  terrain.bin, lake.bin, info.json, sat_outer.jpg, sat_inner.jpg, trees.bin, houses.bin

Uso: python3 tools/prepara_lago.py LUOGO CARTELLA_CACHE [TCI.tif ...]
  LUOGO   uno di quelli in PLACES (oggi: dongo)
  TCI.tif facoltativo: immagini Sentinel-2 a colori veri (TCI, GeoTIFF in UTM 32N, 10 m) da usare al posto delle
          tessere EOX, quando il loro server non risponde. Si trovano nell'archivio pubblico Copernicus su AWS
          (earth-search.aws.element84.com, raccolta sentinel-2-l2a, file TCI.tif); per leggerle serve tifffile
          (con imagecodecs). Con tre o piu' giornate estive si tiene per ogni punto il colore di mezzo: spariscono
          nuvole, ombre delle nuvole e scie degli aerei. Luminosita' e contrasto si portano a quelli delle foto del
          Lago d'Iseo (data/sat_*.jpg), cosi' i due laghi sembrano fotografati allo stesso modo.
"""
import io, json, math, os, struct, subprocess, sys, time
import numpy as np
from PIL import Image, ImageDraw

PLACES = {
    # Marvelia, loc. Bersaglio (Dongo, Lago di Como): l'edificio del circolo Skiffsailing su OpenStreetMap
    "dongo": {"lat": 46.1346, "lon": 9.2907, "lake": "Lago di Como"},
}
OUTER, OUTER_N, OUTER_Z = 10000.0, 401, 12       # ±10 km, passo 50 m
INNER, INNER_N, INNER_Z = 2000.0, 401, 14        # ±2 km, passo 10 m
SAT_OUTER_Z, SAT_INNER_Z, SAT_PX = 13, 15, 2048
UA = "ScuolaVela/1.0 (simulatore didattico di vela)"

PLACE = sys.argv[1]
CACHE = sys.argv[2]
TCIS = sys.argv[3:]
LAT0, LON0, LAKE = PLACES[PLACE]["lat"], PLACES[PLACE]["lon"], PLACES[PLACE]["lake"]
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "data", PLACE)
os.makedirs(OUT, exist_ok=True)
os.makedirs(CACHE, exist_ok=True)

KX = 111320 * math.cos(math.radians(LAT0))
KY = 110574.0


def to_local(lat, lon):
    return ((lon - LON0) * KX, (lat - LAT0) * KY)


def to_latlon(x, y):
    return (LAT0 + y / KY, LON0 + x / KX)


def merc_px(lat, lon, z):
    n = 2 ** z * 256
    x = (lon + 180) / 360 * n
    y = (1 - np.log(np.tan(np.radians(lat)) + 1 / np.cos(np.radians(lat))) / math.pi) / 2 * n
    return x, y


def fetch(url, name):
    path = os.path.join(CACHE, name)
    for attempt in range(4):                               # i server delle tessere ogni tanto non rispondono
        if os.path.exists(path):
            break
        if subprocess.run(["curl", "-sfL", "-m", "90", "-A", UA, "-o", path + ".tmp", url]).returncode == 0:
            os.replace(path + ".tmp", path)
        else:
            time.sleep(3 * (attempt + 1))
        time.sleep(0.1)
    with open(path, "rb") as f:
        return f.read()


def mosaic(kind, z, half):
    """Immagine (o quote) del quadrato ±half metri, nelle tessere della proiezione di Mercatore."""
    la0, lo0 = to_latlon(-half * 1.05, -half * 1.05)
    la1, lo1 = to_latlon(half * 1.05, half * 1.05)
    x0, y1 = merc_px(la0, lo0, z)
    x1, y0 = merc_px(la1, lo1, z)
    tx0, tx1, ty0, ty1 = int(x0 // 256), int(x1 // 256), int(y0 // 256), int(y1 // 256)
    big = Image.new("RGB", ((tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256))
    for tx in range(tx0, tx1 + 1):
        for ty in range(ty0, ty1 + 1):
            if kind == "dem":
                url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{tx}/{ty}.png"
            else:
                url = f"https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{ty}/{tx}.jpg"
            img = Image.open(io.BytesIO(fetch(url, f"{kind}_{z}_{tx}_{ty}"))).convert("RGB")
            big.paste(img, ((tx - tx0) * 256, (ty - ty0) * 256))
    return np.asarray(big).astype(np.float64), tx0 * 256, ty0 * 256


def sample(arr, ox, oy, z, xs, ys):
    """Campiona (bilineare) l'immagine nei punti locali xs, ys."""
    lat, lon = to_latlon(xs, ys)
    px, py = merc_px(lat, lon, z)
    px -= ox + 0.5
    py -= oy + 0.5
    i0 = np.clip(np.floor(px).astype(int), 0, arr.shape[1] - 2)
    j0 = np.clip(np.floor(py).astype(int), 0, arr.shape[0] - 2)
    fx = np.clip(px - i0, 0, 1)[..., None]
    fy = np.clip(py - j0, 0, 1)[..., None]
    a = arr[j0, i0] * (1 - fx) + arr[j0, i0 + 1] * fx
    b = arr[j0 + 1, i0] * (1 - fx) + arr[j0 + 1, i0 + 1] * fx
    return a * (1 - fy) + b * fy


def utm(lat, lon, zone=32):
    """Coordinate UTM (WGS84) di lat, lon: est e nord in metri."""
    a, f, k0 = 6378137.0, 1 / 298.257223563, 0.9996
    e2 = f * (2 - f); ep2 = e2 / (1 - e2)
    phi, lam = np.radians(lat), np.radians(lon) - math.radians(zone * 6 - 183)
    N = a / np.sqrt(1 - e2 * np.sin(phi) ** 2); T = np.tan(phi) ** 2; C = ep2 * np.cos(phi) ** 2; A = np.cos(phi) * lam
    M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * phi - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * np.sin(2 * phi)
             + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * np.sin(4 * phi) - (35 * e2 ** 3 / 3072) * np.sin(6 * phi))
    E = k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T ** 2 + 72 * C - 58 * ep2) * A ** 5 / 120) + 500000
    Nn = k0 * (M + N * np.tan(phi) * (A ** 2 / 2 + (5 - T + 9 * C + 4 * C ** 2) * A ** 4 / 24 + (61 - 58 * T + T ** 2 + 600 * C - 330 * ep2) * A ** 6 / 720))
    return E, Nn


def iseo_height():
    """Quota del Lago d'Iseo (data/terrain.bin), per sapere dove nelle sue foto c'e' acqua."""
    raw, off, grids = open(os.path.join(HERE, "..", "data", "terrain.bin"), "rb").read(), 4, []
    for _ in range(2):
        n, half = struct.unpack_from("<if", raw, off)
        off += 8
        grids.append(np.frombuffer(raw, "<i2", n * n, off).reshape(n, n).astype(np.float32) / 10)
        off += n * n * 2
    return heights_fn(grids)


def tci_images(names_halves, height):
    """Le foto dei due quadrati dalle immagini Sentinel-2 TCI (UTM 32N): per ogni punto il colore di mezzo fra le
    giornate; poi l'acqua con gli stessi colori di quella di Iseo (media e dispersione per canale) e la terra con la
    stessa luminosita' e lo stesso contrasto, senza cambiarne le tinte. height: quota del lago, per sapere dov'e' l'acqua."""
    import tifffile
    pixels = {name: np.meshgrid(np.linspace(-half, half, SAT_PX), np.linspace(half, -half, SAT_PX)) for name, half in names_halves}
    samples = {name: [] for name, _ in names_halves}
    for path in TCIS:
        with tifffile.TiffFile(path) as t:
            page = t.pages[0]
            arr = page.asarray()[..., :3]
            sx, sy = page.tags["ModelPixelScaleTag"].value[:2]
            tie = page.tags["ModelTiepointTag"].value
        for name, (X, Y) in pixels.items():
            E, Nn = utm(*to_latlon(X, Y))
            px, py = (E - tie[3]) / sx - 0.5, (tie[4] - Nn) / sy - 0.5
            i0 = np.clip(np.floor(px).astype(int), 0, arr.shape[1] - 2); j0 = np.clip(np.floor(py).astype(int), 0, arr.shape[0] - 2)
            fx = np.clip(px - i0, 0, 1)[..., None]; fy = np.clip(py - j0, 0, 1)[..., None]
            a = lambda dj, di: arr[j0 + dj, i0 + di].astype(np.float32)
            samples[name].append((a(0, 0) * (1 - fx) + a(0, 1) * fx) * (1 - fy) + (a(1, 0) * (1 - fx) + a(1, 1) * fx) * fy)
        del arr
        print("immagine", os.path.basename(path), "letta")
    href = iseo_height()
    out = {}
    for name, (X, Y) in pixels.items():
        img = np.median(np.stack(samples[name]), axis=0)
        ref = np.asarray(Image.open(os.path.join(HERE, "..", "data", f"sat_{name}.jpg")).convert("RGB")).astype(np.float32)
        m, mr = height(X, Y) < 0, href(X, Y) < 0
        a, b = img[m], ref[mr]
        img[m] = (a - a.mean(0)) / (a.std(0) + 1e-6) * b.std(0) + b.mean(0)
        a, b = img[~m], ref[~mr]
        la, lb = a.mean(-1), b.mean(-1)
        img[~m] = (a - la.mean()) * (lb.std() / (la.std() + 1e-6)) + lb.mean()
        out[name] = np.clip(img, 0, 255).astype(np.uint8)
    return out


OVERPASS = ["https://overpass-api.de/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"]


def overpass(query, name):
    """Interroga Overpass provando piu' server (il principale a volte e' sovraccarico)."""
    path = os.path.join(CACHE, name)
    for url in OVERPASS * 2:
        if os.path.exists(path):
            break
        subprocess.run(["curl", "-s", "-m", "300", "-A", UA, "-o", path + ".tmp", "--data-urlencode", "data=" + query, url])
        try:
            json.load(open(path + ".tmp"))
            os.replace(path + ".tmp", path)
        except Exception:
            time.sleep(5)
    return json.load(open(path))


def lake_rings():
    q = f'[out:json][timeout:180];relation["natural"="water"]["name"="{LAKE}"];out geom;'
    rel = overpass(q, "lake.json")["elements"][0]

    def build(role):
        ways = [[(p["lat"], p["lon"]) for p in m["geometry"]] for m in rel["members"] if m["type"] == "way" and m["role"] == role]
        rings = []
        while ways:
            r = ways.pop(0)
            changed = True
            while r[0] != r[-1] and changed:
                changed = False
                for i, w in enumerate(ways):
                    if w[0] == r[-1]: r += w[1:]
                    elif w[-1] == r[-1]: r += w[::-1][1:]
                    elif w[-1] == r[0]: r = w + r[1:]
                    elif w[0] == r[0]: r = w[::-1] + r[1:]
                    else: continue
                    ways.pop(i)
                    changed = True
                    break
            rings.append([to_local(*p) for p in r])
        return rings
    outer, inner = build("outer"), build("inner")
    # il contorno piu' vicino alla partenza per primo: la base si cerca su rings[0]
    outer.sort(key=lambda r: min(math.hypot(*p) for p in r))
    return outer, inner


def simplify(pts, tol):
    """Douglas-Peucker (iterativo: i contorni dei laghi grandi hanno decine di migliaia di punti)."""
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    P = np.array(pts)
    while stack:
        i0, i1 = stack.pop()
        if i1 - i0 < 2:
            continue
        a, b = P[i0], P[i1]
        ab = b - a
        L = np.hypot(*ab) or 1e-9
        seg = P[i0 + 1:i1]
        d = np.abs(ab[0] * (seg[:, 1] - a[1]) - ab[1] * (seg[:, 0] - a[0])) / L
        k = int(np.argmax(d))
        if d[k] > tol:
            keep[i0 + 1 + k] = True
            stack += [(i0, i0 + 1 + k), (i0 + 1 + k, i1)]
    return [p for p, k in zip(pts, keep) if k]


def water_mask(outer, inner, half, n):
    """Maschera acqua sulla griglia n×n (riga 0 = sud)."""
    scale = (n - 1) / (2 * half)
    img = Image.new("L", (n, n), 0)
    d = ImageDraw.Draw(img)

    def px(p):
        return ((p[0] + half) * scale, (half - p[1]) * scale)
    for r in outer:
        d.polygon([px(p) for p in r], fill=255)
    for r in inner:
        d.polygon([px(p) for p in r], fill=0)
    return np.flipud(np.asarray(img) > 127)


def distance(mask, step, iters):
    """Distanza (m) dalla riva per le celle d'acqua, approssimata a 8 vicini."""
    big = 1e9
    dist = np.where(mask, big, 0.0)
    for _ in range(iters):
        p = np.pad(dist, 1, constant_values=big)
        cand = [p[1:-1, 1:-1]]
        for dj, di, c in [(-1, 0, 1), (1, 0, 1), (0, -1, 1), (0, 1, 1), (-1, -1, 1.414), (-1, 1, 1.414), (1, -1, 1.414), (1, 1, 1.414)]:
            cand.append(p[1 + dj:p.shape[0] - 1 + dj, 1 + di:p.shape[1] - 1 + di] + c * step)
        dist = np.minimum.reduce(cand)
    return np.where(mask, np.minimum(dist, iters * step), 0.0)


def main():
    outer, inner = lake_rings()
    print("contorno del lago:", sum(len(r) for r in outer), "punti,", len(inner), "isole")

    grids, level = [], None
    for half, n, z in [(OUTER, OUTER_N, OUTER_Z), (INNER, INNER_N, INNER_Z)]:
        dem, ox, oy = mosaic("dem", z, half)
        heights = dem[..., 0] * 256 + dem[..., 1] + dem[..., 2] / 256 - 32768
        xs = np.linspace(-half, half, n)
        X, Y = np.meshgrid(xs, xs)                        # riga = nord crescente
        h = sample(heights[..., None], ox, oy, z, X, Y)[..., 0]
        mask = water_mask(outer, inner, half, n)
        if level is None:
            level = float(np.median(h[mask]))
            print(f"livello del lago dai dati: {level:.0f} m")
        step = 2 * half / (n - 1)
        dist = distance(mask, step, 60 if step < 20 else 40)
        depth = -np.minimum(80, 1.0 + dist * 0.11)
        land = np.maximum(h - level, 0.5 + 0 * h)
        grids.append(np.where(mask, depth, land).astype(np.float32))
        print(f"griglia ±{half / 1000:.0f} km: quota max {land.max():.0f} m, acqua {mask.mean() * 100:.0f}%")

    with open(os.path.join(OUT, "terrain.bin"), "wb") as f:
        f.write(b"ISEW")
        for half, g in zip((OUTER, INNER), grids):
            f.write(struct.pack("<if", g.shape[0], half))
            f.write(np.clip(np.round(g * 10), -32000, 32000).astype("<i2").tobytes())

    with open(os.path.join(OUT, "lake.bin"), "wb") as f:
        def ring(r):                                       # anello chiuso: si semplifica in due meta'
            m = len(r) // 2
            return simplify(r[:m + 1], 4.0)[:-1] + simplify(r[m:], 4.0)
        rings = [ring(r) for r in outer] + [ring(r) for r in inner if len(r) > 6]
        f.write(struct.pack("<i", len(rings)))
        for r in rings:
            f.write(struct.pack("<i", len(r)))
            f.write(np.array(r, dtype=np.float32).tobytes())
        print("contorni semplificati:", sum(len(r) for r in rings), "punti")

    sats = {}
    tci = tci_images([("outer", OUTER), ("inner", INNER)], heights_fn(grids)) if TCIS else {}
    for half, z, name in [(OUTER, SAT_OUTER_Z, "outer"), (INNER, SAT_INNER_Z, "inner")]:
        if TCIS:
            img = tci[name]
        else:
            sat, ox, oy = mosaic("sat", z, half)
            xs = np.linspace(-half, half, SAT_PX)
            X, Y = np.meshgrid(xs, xs[::-1])              # immagine: riga 0 = nord
            img = np.clip(sample(sat, ox, oy, z, X, Y), 0, 255).astype(np.uint8)
        Image.fromarray(img).save(os.path.join(OUT, f"sat_{name}.jpg"), quality=84)
        sats[name] = img.astype(float) / 255
        print("satellite", name, "pronto")

    # asse del lago vicino alla partenza (per i venti da sud e da nord) e centro del campo
    g = grids[0]
    xs = np.linspace(-OUTER, OUTER, OUTER_N)
    X, Y = np.meshgrid(xs, xs)
    sel = (g < -3) & (np.hypot(X, Y) < 6000)
    pts = np.stack([X[sel], Y[sel]], 1)
    pts -= pts.mean(0)
    w, v = np.linalg.eigh(pts.T @ pts)
    ax = v[:, -1]
    axis = math.degrees(math.atan2(ax[0], ax[1])) % 180      # 0..180: direzione nord-sud del lago
    # centro del campo: il punto d'acqua libera (almeno 450 m da riva) piu' vicino alla partenza
    gi = grids[1]
    xi = np.linspace(-INNER, INNER, INNER_N)
    XI, YI = np.meshgrid(xi, xi)
    score = np.where(gi <= -(1 + 450 * 0.11), -np.hypot(XI, YI), -1e9)
    j, i = np.unravel_index(np.argmax(score), score.shape)
    info = {"lat0": LAT0, "lon0": LON0, "lakeLevel": level, "axis": axis,
            "center": [float(XI[j, i]), float(YI[j, i])], "centerDepth": float(gi[j, i])}
    json.dump(info, open(os.path.join(OUT, "info.json"), "w"), indent=1)
    print(info)
    h = heights_fn(grids)
    centers = houses(h)
    trees(h, centers, sats)
    for name in sorted(os.listdir(OUT)):
        print(f"  {name:16s} {os.path.getsize(os.path.join(OUT, name)) / 1024:7.0f} KB")


def heights_fn(grids):
    """Quota (m sul lago) in un punto locale, dalle due griglie."""
    def g_val(g, half, x, y):
        n = g.shape[0]
        sc = (n - 1) / (2 * half)
        fx = np.clip((x + half) * sc, 0, n - 1.001)
        fy = np.clip((y + half) * sc, 0, n - 1.001)
        i, j = fx.astype(int), fy.astype(int)
        tx, ty = fx - i, fy - j
        a = g[j, i] * (1 - tx) + g[j, i + 1] * tx
        b = g[j + 1, i] * (1 - tx) + g[j + 1, i + 1] * tx
        return a * (1 - ty) + b * ty

    def h(x, y):
        x, y = np.asarray(x, float), np.asarray(y, float)
        inside = (np.abs(x) <= INNER) & (np.abs(y) <= INNER)
        return np.where(inside, g_val(grids[1], INNER, x, y), g_val(grids[0], OUTER, x, y))
    return h


def houses(height):
    """Edifici di OpenStreetMap entro 4 km, nel formato di export_web.py (tetti calcolati nel browser)."""
    la0, lo0 = to_latlon(-4300, -4300)
    la1, lo1 = to_latlon(4300, 4300)
    q = f'[out:json][timeout:180];(way["building"]({la0:.4f},{lo0:.4f},{la1:.4f},{lo1:.4f}););out geom tags;'
    osm = overpass(q, "buildings.json")
    rng = np.random.default_rng(7)
    out, centers = [], []
    for e in osm["elements"]:
        g = e.get("geometry")
        if not g or len(g) < 4:
            continue
        pts = [to_local(p["lat"], p["lon"]) for p in g][:-1]
        xs = np.array([p[0] for p in pts]); ys = np.array([p[1] for p in pts])
        centers.append((float(xs.mean()), float(ys.mean())))
        if math.hypot(xs.mean(), ys.mean()) > 4000:
            continue
        area = 0.5 * np.sum(xs * np.roll(ys, -1) - np.roll(xs, -1) * ys)
        if abs(area) < 40:
            continue
        if area < 0:
            pts = pts[::-1]
        area = abs(area)
        m = len(pts) // 2
        ring = simplify(pts[:m + 1], 1.2)[:-1] + simplify(pts[m:], 1.2)
        ring = ring[:-1] if len(ring) > 3 and ring[-1] == ring[0] else ring
        if len(ring) < 3:
            continue
        ring = ring[:24]
        ground = [max(float(height(x, y)), 0.6) for x, y in ring]
        tags = e.get("tags", {})
        kind = tags.get("building", "yes")
        industrial = kind in ("industrial", "warehouse", "manufacture") or area > 1500
        if "building:levels" in tags:
            try:
                hgt = float(tags["building:levels"].split(";")[0]) * 3 + 0.8
            except ValueError:
                hgt = 7
        elif kind == "church":
            hgt = 15
        elif industrial:
            hgt = 9 + rng.uniform(0, 4)
        elif area < 250:
            hgt = 7 + rng.uniform(-1, 2.5)
        else:
            hgt = 10 + rng.uniform(-1.5, 3)
        mid = float(height(float(xs.mean()), float(ys.mean())))
        top = max(mid, float(np.median(ground))) + hgt
        bottom = max(min(ground) - 1.5, top - hgt - 8)
        roof = 0.3 if industrial else min(4.0 if kind == "church" else 3.2, math.sqrt(area) * 0.2)
        color = 7 if industrial else (8 if kind == "church" else int(rng.integers(0, 7)))
        color |= int(rng.integers(0, 4)) << 4                   # colore del tetto
        out.append((ring, color, bottom, top, roof))
    with open(os.path.join(OUT, "houses.bin"), "wb") as f:
        f.write(b"HSW1" + struct.pack("<i", len(out)))
        for ring, color, bottom, top, roof in out:
            f.write(struct.pack("<BBhhB", len(ring), color, int(round(bottom * 10)), int(round(top * 10)), int(min(255, round(roof * 20)))))
            for x, y in ring:
                f.write(struct.pack("<hh", int(round(x * 4)), int(round(y * 4))))
    print("case:", len(out))
    return centers


def trees(height, centers, sats):
    """Alberi dove la foto satellitare mostra bosco (entro 4 km dalla base), nel formato di export_web.py."""
    rng = np.random.default_rng(11)

    def color_at(x, y):
        img, half = (sats["inner"], INNER) if abs(x) < INNER and abs(y) < INNER else (sats["outer"], OUTER)
        n = img.shape[0]
        i = int((x + half) / (2 * half) * (n - 1)); j = int((half - y) / (2 * half) * (n - 1))
        return img[j, i]
    occupied = set((int(cx // 15), int(cy // 15)) for cx, cy in centers)     # case vicine: niente alberi sopra
    out = []
    for spacing, r0, r1 in [(8.0, 0, 1500), (12.0, 1500, 2600), (20.0, 2600, 4200)]:
        g = np.arange(-r1, r1, spacing)
        for y in g:
            for x in g:
                if max(abs(x), abs(y)) < r0:
                    continue
                px, py = x + rng.uniform(-0.45, 0.45) * spacing, y + rng.uniform(-0.45, 0.45) * spacing
                hgt = float(height(px, py))
                if hgt < 1.5 or (int(px // 15), int(py // 15)) in occupied:
                    continue
                r, gg, b = color_at(px, py)
                lum = (r + gg + b) / 3
                green = gg - max(r, b)
                if green < -0.005 or lum > 0.5 or rng.random() > min(1, green * 30 + 0.55):
                    continue
                conifer = 1.0 if (hgt > 700 and rng.random() < 0.6) else 0.0
                out.append((px, py, hgt, rng.uniform(7, 14) * (0.8 if conifer else 1), conifer + rng.uniform(0, 0.99)))
    a = np.array(out, np.float32)
    if len(a) > 90000:
        # si sfoltisce soprattutto lontano: vicino alla barca il bosco resta fitto
        d = np.hypot(a[:, 0], a[:, 1])
        a = a[rng.random(len(a)) < np.clip(1.6 - d / 2500, 0.15, 1)]
        if len(a) > 90000:
            a = a[rng.choice(len(a), 90000, replace=False)]
    n = len(a)
    rec = np.zeros(n, dtype=[("x", "<i2"), ("y", "<i2"), ("h", "<i2"), ("s", "u1"), ("k", "u1")])
    rec["x"] = np.round(a[:, 0] * 4); rec["y"] = np.round(a[:, 1] * 4)
    rec["h"] = np.round(a[:, 2] * 10); rec["s"] = np.clip(np.round(a[:, 3] * 10), 0, 255)
    conifer = a[:, 4] >= 1
    rec["k"] = (conifer.astype(np.uint8) << 7) | (np.floor((a[:, 4] % 1) * 127).astype(np.uint8))
    with open(os.path.join(OUT, "trees.bin"), "wb") as f:
        f.write(b"TRW1" + struct.pack("<i", n) + rec.tobytes())
    print("alberi:", n)


main()
