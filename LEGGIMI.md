# Scuola di Vela — versione web

Il simulatore della scuola Sportaction sul Lago d'Iseo (e, in una seconda versione, del centro Marvèlia di Dongo sul Lago di Como), nel browser e per computer. La fisica, il vento, i consigli dell'istruttore, il giro delle boe e la moviola sono gli stessi della versione Mac.

## Novità rispetto al Mac
- **Due barche**, da scegliere nel menu o col tasto V:
  - Sportaction nera, con SPORTACTION.IT sul fiocco e il logo della scuola in alto sulla randa (`img/logo-randa.png`);
  - Sportaction bianca ITA 09, con il logo della scuola in cima alla randa e "target"; "pegaso" sullo scafo.
- **Base di Castro come nelle foto aeree:**
  - la statale SS469 sul suo tracciato vero, col guardavia di massi e le auto parcheggiate;
  - la spiaggia: ombrelloni bianchi in file sul prato verde, punto ristoro col tetto in coppi e la tettoia bianca, siepe lungo la strada, tavole e canoe gialle, bandiere SPORTACTION, manica a vento, pontile con la piattaforma e un pontile piccolo;
  - le due case gialle di tre piani, il magazzino con l'insegna, il capannone di cemento Marini Marmi lungo 90 m con le travi del tetto a vista, e più a nord il piazzale con camper e barche;
  - dietro la strada la cava, coi massi e la gru verde a traliccio;
  - la riva è un muro di sasso davanti alla base e una scarpata con gli alberi a sud e a nord;
  - una ventina di barche all'ormeggio, che si girano col vento. Se ci si urta la barca si ferma.
  - si parte 10 m a nord del pontile, con la prua verso il largo, in un corridoio lasciato libero dalle barche all'ormeggio: per 260 m davanti la più vicina resta ad almeno 20 m dalla rotta.
- **Riva e basi** (`js/sites.js`, `js/land.js`): la pianta dei due posti è scritta in metri in `sites.js`, prendendo le posizioni da mappe e foto aeree; nessuna immagine è copiata, è tutto disegnato dal gioco. Il suolo vicino alla base (400 m di lato) è dipinto a 20 cm per punto e sostituisce la foto satellitare, che ne ha uno ogni 10 m.
  - I pontili sono solidi: la barca ci si ferma contro e l'istruttore lo dice. Lo stesso per le barche in porto.
- **Montagne lontane** (`js/horizon.js`, `horizon.bin` nei dati di ogni lago): oltre il terreno di ±10 km l'orizzonte continua fino a 60 km con le quote reali (Terrarium), quindi in fondo al lago si vedono i monti veri nella loro direzione.
  - Una raggiera di 1080 direzioni × 72 distanze (la metà delle direzioni sui telefoni), curvatura della Terra compresa; colori per quota (bosco, pascoli, roccia, neve oltre i 3000 m) e foschia che cresce con la distanza.
  - Si rifà con `python3 tools/prepara_sfondo.py data/dongo CARTELLA_CACHE` (`data` per Iseo).
- **Istruzioni (H):** nella schermata iniziale c'è un pulsante giallo con la H che spiega come aprirle, adesso o mentre si naviga. Sul computer H è anche il primo dei tasti a sinistra, giallo, e non sparisce mai per mancanza di posto. Su telefoni e tablet c'è una H gialla negli strumenti, in alto a sinistra. Aprendole il gioco va in pausa come con P, e ci resta anche dopo averle chiuse: si riparte con P o con RIPARTI.
- **Comandi ed esercizi separati:** fra i tasti ci sono solo i comandi. Gli esercizi (uomo a mare, gavitello, pontile) e le undici lezioni stanno dietro a un tasto verde solo, LEZIONI GUIDATE (L anche in mare). Mentre l'elenco è aperto il gioco aspetta. Un esercizio scelto dal mare comincia dov'è la barca, dal menu davanti alla base. Durante l'esercizio lo stesso tasto diventa ANNULLA, MOLLA GAVITELLO o MOLLA LE CIME. INVIO, 0 e il punto fanno ancora partire subito gli esercizi.
- **Timone, vento e zoom fra i tasti:** tipo di timone (B), un gradino di vento in meno o in più (il tasto disegnato è il numero 1…6 che dà quel vento), zoom lontano o vicino (− e +, si tengono premuti). Sul telefono zoom e timone sono accanto alla mappa e il vento in basso a destra; sugli schermi più bassi, in lezione, zoom e timone lasciano il posto alla spiegazione.
- **Tasti cliccabili sul computer** (`js/keys.js`): a sinistra, sotto gli strumenti, i comandi principali da cliccare col mouse, ognuno col disegno del tasto della tastiera che fa la stessa cosa. Timone e scotte valgono finché si tiene premuto; le scotte compaiono solo con le vele manuali.
  - Premendo il tasto sulla tastiera si illumina il pulsante. Arancione = attivo; sbiadito = adesso non serve (per esempio lo spi di bolina).
  - NASCONDI TASTI (TAB) li toglie e MOSTRA TASTI li rimette; la scelta resta per le volte dopo. Coi tasti in vista la riga in basso spiega il mouse.
  - Si adattano all'altezza della finestra: due colonne, tre se è bassa, e se non bastano spariscono i meno importanti (ordine in `DROP`). Sui telefoni non ci sono.
- **Sorpresa sul Lago di Como** (`js/shrine.js`, pianta in `sites.js`): la «Madonnina delle strambe di Piona», il tempietto col crocifisso sugli scogli della riva ovest di Piona (46.11886 N, 9.31270 E), circa 2,4 km a sud-est della base di Dongo.
  - Il gioco non lo annuncia. La prima volta che si passa a meno di 90 m compaiono un saluto e tre rintocchi di campana (`checkShrine` in sim.js, `bell` in audio.js); ricominciando con N si può ritrovare.
  - Gli scogli sono solidi. Lì davanti il fondo è abbassato (`sinkShelf` in lake.js), perché il modello del terreno aveva un gradino a pelo d'acqua.
- **Sorpresa sul Lago d'Iseo** (`js/toline.js`, posizione in `sites.js`): la madonnina del Toline, sulla riva bresciana allo spot dei windsurf (45.78399 N, 10.07250 E), circa 1,6 km a sud-est della base di Castro. Entro 90 m c'è il saluto con la campana, una volta sola. È un quadro in una cornice di ferro scuro: la Madonna col velo bianco e le mani incrociate sul petto guarda i windsurf sul lago; davanti la lanterna col lumino, l'erica, le orchidee. Rifatto da una foto dell'utente, ridipinto via codice (`painting`), senza usare la foto. Muri e tettuccio dell'edicola sono immaginati.
- **Boe dell'Università di Brescia** (`js/toline.js`, regole in `sim.js`, `checkStation`): la stazione galleggiante davanti alla Corna Trentapassi, 290 m al largo della madonnina, nella posizione pubblicata dall'Università (45° 47' 3,5" N, 10° 4' 7,5" E). Sono tre: la gialla con palo, pannello e anemometro (che gira col vento) e due galleggianti bianchi d'ormeggio. La posizione dei due galleggianti rispetto alla gialla è indicativa.
  - Non si prendono e non si sfiorano. A 90 m c'è l'avviso; sotto i 6 m dallo scafo sono «sfiorate», e se si toccano la barca ci si ferma contro. Tutti e due sono errori anche nel voto delle lezioni. Per un nuovo avviso bisogna prima allontanarsi oltre 115 m.
  - Sulla mappa sono un puntino giallo cerchiato di rosso.
- **Rive piatte:** dove la foto satellitare è blu (acqua o ombra del monte) ma il terreno è fuori dall'acqua, si vedono prato e sassi, su tutti e due i laghi.
- **Freccia giù** (o su): la barra torna esattamente al centro, a 0°, anche premendo il tasto una volta sola. Le frecce destra e sinistra, il mouse o il dito la riprendono subito.
- **Il gioco parte sempre con le vele regolate in automatico**; col tasto T si passa al manuale.
- **Timoniere con la prolunga:** siede sopravento a poppa, girato in avanti verso il centro, e tiene con la mano sottovento la prolunga della barra (1,2 m, snodata in punta alla barra); l'altra mano sta sul ginocchio.
  - Il braccio segue la prolunga da solo (spalla e gomito calcolati a ogni fotogramma, col gomito in basso e in fuori), con la barra in qualunque posizione, sbandati, sporti fuori e sulle due mure.
  - Con la barra tutta sottovento il timoniere scivola un po' verso il centro e si sporge meno; in virata attraversa il pozzetto e la prolunga passa da una mano all'altra.
  - Con la ruota e nella vista dal timoniere la prolunga non c'è.
- **Scotta randa e prodiere:** la scotta è un paranco a tre passate dal bozzello sul boma (a 2,1 m dall'albero) al bozzello con strozzatore sul fondo del pozzetto, al centro, 35 cm davanti alla punta della barra; il bozzello gira verso chi la lavora.
  - Il prodiere siede sopravento davanti al timoniere, piegato in avanti verso il bozzello: la coda esce dallo strozzatore, passa nella mano avanti e nell'altra, più in basso, poi pende.
  - Quando si cazza la randa (a mano o con le vele automatiche) la recupera a bracciate: la mano avanti va verso il bozzello e tira.
  - Sporgendosi fuori continua a tenere la scotta; con la randa scontrata lascia la scotta e spinge il boma.
- **Terzo uomo alle scotte del fiocco** (giubbotto azzurro, berretto arancione): siede sopravento a prua del pozzetto, le mani sulle ginocchia. La scotta del fiocco va dal carrello sul passavanti al winch sottovento.
  - Quando il fiocco passa dall'altra parte va al winch da quella parte, che è il lato dove era seduto (il vecchio sopravento è il nuovo sottovento).
  - In virata recupera la scotta a mano, a bracciate, per un secondo e mezzo, poi la cazza con la manovella: una mano gira la manovella sul winch, l'altra tiene la coda che esce dal self-tailing.
  - In abbattuta, col fiocco scarico, la recupera solo a mano, per circa tre secondi.
  - Poi attraversa il pozzetto e torna sopravento.
- **Equipaggio sopravento:** i tre stanno sempre sul passavanti dalla parte opposta al boma, anche in poppa quando la barca non sbanda. In virata e in abbattuta timoniere e randista passano dall'altra parte in mezzo secondo, mentre il terzo uomo è al winch.
- **Riduzione della tela** (Z riduce, X aumenta): 1 mano, 2 mani, 2 mani + tormentina.
  - Con i terzaroli la randa diventa più piccola e più bassa; durante la manovra sbatte per 6 secondi.
  - La tormentina arancione sostituisce il fiocco; il cambio dura 10 secondi, durante i quali sbatte il fiocco.
  - Con vento forte l'istruttore suggerisce la riduzione giusta.
- **Vento fino a 30 nodi** (tasti 1–6): 6, 10, 15, 20, 25, 30 nodi. All'apertura sono 6; si cambia nel menu, riga VENTO. Le lezioni hanno il loro vento.
- **Vele in bando** (SPAZIO, sul telefono il pulsante in basso a destra):
  - le scotte si liberano e randa e fiocco vanno fuori del tutto in un paio di secondi; la barca rallenta;
  - oltre il traverso il fiocco vola in avanti e sbatte, ma la randa resta appoggiata alle sartie e spinge ancora: si rallenta poco, e per fermarsi bisogna orzare (lo dice il messaggio);
  - di nuovo SPAZIO per riprenderle: con le vele automatiche si regolano da sole, con quelle manuali si cazza a mano;
  - con le vele manuali anche cazzare una scotta fa uscire dal bando.
- **Andatura a farfalla** (Y; sul telefono il pulsante FARFALLA, che compare solo in poppa):
  - in poppa il fiocco dalla stessa parte della randa è coperto: prende poco vento e sbatte; l'istruttore suggerisce la farfalla;
  - a farfalla il fiocco va dall'altra parte, tenuto fuori dal tangone, e prende vento pulito;
  - con 10 nodi in poppa piena si passa da 3,5 a 4,0 nodi, con 15 nodi da 5,1 a 5,6;
  - al gran lasco (150°) conviene invece il fiocco dalla parte della randa: a farfalla si va più piano;
  - si fa solo oltre i 150° dal vento; se si orza sotto i 140° il fiocco si chiude e torna sottovento.
- **Uscire da prua al vento col timone** (corretto il 31 ottobre: prima spesso la barra non bastava):
  - fermi prua al vento (sotto 1 nodo, entro 35° dal vento), l'equipaggio delle vele automatiche **molla le scotte**. Prima cazzava la randa al centro, e la randa faceva da banderuola: con la barra tutta da una parte la prua non cadeva mai;
  - se il timoniere mette la barra (oltre 10°), chi sta al fiocco lo tiene **a collo** dalla parte che aiuta la prua a cadere. Andando indietro il timone lavora al contrario: con la pala a dritta la prua va a sinistra, andando avanti a dritta. I filetti dicono "fiocco a collo";
  - il timone in retromarcia lavorava male: il calcolo dell'angolo dell'acqua sulla pala aveva il segno sbagliato e la pala stallava girando. Ora in retromarcia la barca risponde al timone; correzioni dolci (con la randa scontrata 20° di barra tengono la barca dritta, 30° la fanno girare);
  - quanto ci vuole, con la barra tutta da una parte finché si va indietro, poi barra per tenere 50° dal vento: si riparte a 1,5 nodi in 18 s con 6 nodi, 8 s con 10, 5 s con 15. Con la barra al centro si resta fermi;
  - non vale con la randa scontrata (la manovra la fa l'allievo) né arrivando sul gavitello (lì si arriva apposta prua al vento);
  - con le vele manuali le scotte e il fiocco a collo (U, fiocco in cappa) restano all'allievo.
- **Randa scontrata** (K dal lato dov'è il boma, J dal lato opposto; sul telefono SCONTRA RANDA): l'esercizio per uscire dall'angolo morto e andare in retromarcia.
  - Il marinaio di prua si alza e spinge il boma fuori a 70°; il vento prende la randa dalla parte di fuori, la vela si gonfia al contrario e la barca va indietro.
  - Con 10 nodi la barca va indietro a 1–1,5 nodi in pochi secondi; scadendo senza far niente farebbe 0,3–0,4 nodi.
  - La prua cade dalla parte del boma: scontrata a dritta, la prua va a dritta e si riparte mure a sinistra, col boma già dalla parte giusta.
  - In retromarcia il timone lavora al contrario; l'istruttore ricorda la regola giusta per il timone scelto (freccia, barra vera o ruota). Con la barra che contrasta si va indietro quasi dritti.
  - Con vento forte chi spinge non riesce a tenere il boma tutto fuori: il boma rientra un po' e la retromarcia resta sotto i 3 nodi.
  - Di nuovo K (o MOLLA IL BOMA) per lasciarlo: torna sottovento senza contare una virata, poi si regola la randa e si riparte.
  - Fisica: la spinta della randa agisce sul boma, fuori dall'asse della barca, e la fa girare; andando indietro lo scafo frena di più.
- **Boe da regata e giro antiorario:**
  - le tre boe sono gonfiabili gialle da regata, larghe 2 m e alte poco più di 2, con la fascia SPORTACTION;
  - si girano in senso antiorario, lasciandole a sinistra; per questo la boa di traverso sta sempre a sinistra guardando il vento, e il triangolo bolina → traverso → poppa si percorre in senso antiorario;
  - da lontano, con gli aiuti accesi, un freccione giallo indica la prossima boa:
    - sta sopra la boa e la indica, con accanto la targhetta col nome e la distanza;
    - se la boa è fuori dallo schermo (di lato o alle spalle) il freccione si sposta verso il bordo e punta dalla sua parte;
  - da vicino il freccione sfuma, fra 70 e 50 m, e compare la freccia curva sull'acqua intorno alla boa:
    - quella della prossima boa è accesa e gira, quelle delle altre boe sono tenui e anche loro si vedono solo da vicino;
    - con gli aiuti accesi, sopra la boa c'è il cartello "lasciala a sinistra";
  - sulla mappa ogni boa ha la sua freccetta;
  - a 70 m l'istruttore ricorda di lasciarla a sinistra;
  - la boa vale solo se ci si gira intorno in senso antiorario, entro 45 m; girata al contrario non vale e compare l'avviso.
- **False mure** (in poppa con la randa dalla parte da cui arriva il vento):
  - compare la scritta rossa FALSE MURE, fissa e piccola (prima lampeggiava ed era grande: dava fastidio), con sotto il rischio di abbattuta involontaria;
  - negli strumenti, al posto delle mure, c'è "FALSE MURE" in rosso, e l'istruttore dice di orzare un poco o abbattere;
  - la scritta si accende da 2° oltre la poppa piena e si spegne sotto mezzo grado, così in poppa piena non lampeggia a caso;
  - poggiando ancora il boma passa da solo dall'altra parte: è l'abbattuta involontaria.
- **Triangolo dei venti** (tasto F o menu): frecce sull'acqua intorno alla barca, con gli stessi colori della rosa del vento:
  - azzurra il vento reale, gialla il vento apparente, verde la velocità della barca;
  - la linea verde tratteggiata tra le code dei due venti è il vento creato dal moto della barca;
  - cerchi a 5, 10 e 20 nodi (1 nodo = 1,2 m);
  - targhette con nome e valore; per l'apparente anche l'angolo dalla prua;
  - si legge meglio dall'alto (tasto C fino a "dall'alto"): la vista parte a 34 m e, col triangolo acceso, si sposta un po' sopravento per inquadrarlo tutto.
- **Zoom delle viste** (rotella o due dita): fino a 5 volte più lontano.
  - vicino a riva la telecamera sale sopra case e collina invece di entrarci;
  - se zoom, rotazione o altezza della telecamera ricevono un valore non valido, si azzerano da soli nello stesso fotogramma (prima lo schermo restava bianco finché non si cambiava vista);
  - uno scatto velocissimo della rotella allontana o avvicina al massimo di una volta e mezza.
- **Aiuto** (H sul computer; dal menu "Come si gioca col telefono"): diviso in sezioni (timone e vele, manovre, esercizi, voce, vista e aiuti, vento barca e menu), con i pulsanti in cima per saltare da una all'altra. Per ogni funzione:
  - a sinistra, in grande, i tasti disegnati come tasti veri; sul telefono i pulsanti come sono nel gioco, con dove si trovano;
  - a destra cosa fa, chi fa cosa ("Tu:" e "Equipaggio:") e, con la modalità vocale accesa, in verde le frasi da dire al microfono;
  - è costruito da un elenco solo in `js/help.js`, per computer e telefono: una funzione nuova va aggiunta lì.
- **Audio** (tasto M o altoparlante in alto a destra nel riquadro degli strumenti, anche sul telefono):
  - spegne tutto: vento, acqua, vele che sbattono, winch, boma e voci; da spento l'icona è rosa con la X;
  - la scelta resta anche le volte dopo (salvo nelle finestre private, dove il browser può dimenticarla).
- **Aria sporca** (tasto O o menu):
  - la scia viola parte dalle vele lungo il vento apparente, per circa 90 m, e si allarga;
  - quando le vele sbattono la scia quasi sparisce.

## L'acqua (`js/water.js`)
- **Onde:** le stesse cinque su cui galleggia la barca (`Waves` in sim.js), con sopra tre strati di increspature fini (due su telefoni e tablet) che corrono sottovento. È solo disegno: la fisica non cambia.
- **Il vento si legge dall'acqua:** l'increspatura cresce col vento (pendenze secondo Cox e Munk).
  - Le raffiche sono chiazze scure e increspate coi bordi sfrangiati, che avanzano verso la barca; i buchi di vento sono lisci e chiari. Sono le stesse raffiche che sente la barca.
  - Le creste bianche compaiono verso i 12 nodi (prima nelle raffiche) e aumentano col vento; oltre i 20 nodi anche strisce di schiuma lungo il vento.
- **Riflessi:** l'increspatura troppo piccola per vedersi da lontano diventa "ruvidezza", che sfuma il riflesso e allarga il luccichio del sole: così l'acqua lontana non sfarfalla.
- **Scia e baffo di prua** (`js/wake.js`), che stanno sulle onde con la stessa formula dell'acqua:
  - la scia di poppa si rompe in chiazze e svanisce invecchiando: a 6 nodi è un pizzo leggero, in planata è piena. Resta ferma nell'acqua, quindi si vedono le virate e lo scarroccio;
  - dalla prua si aprono due onde a V (19,5°, più strette in planata);
  - il baffo di prua cresce con la velocità, è più grande sottovento e in planata arretra; gli spruzzi partono in fuori dai due lati.
- **Peso:** circa 2 ms in più a fotogramma in 4K sul Mac, con lo schermo pieno d'acqua.

## Bosco e montagne
- **Alberi** (`js/trees.js`): cartoncini che guardano la telecamera, con sei chiome di latifoglie e due di conifere disegnate a ciuffi all'avvio. L'immagine contiene il verso dei ciuffi, non il colore, così il sole le illumina davvero.
  - Ai 90.000 alberi ricavati dalla foto satellitare se ne aggiungono altri vicino alla base (circa 259.000 in tutto a Castro, 216.000 a Dongo; meno sui telefoni). Mai sulle case, sulla striscia della base o in acqua.
- **Terreno** (`buildTerrain` in world.js): la foto dà i colori, con sopra la grana di bosco e prati; sui pendii ripidi ci sono sottobosco e calcare a strati, con il rilievo. Sui telefoni la roccia è calcolata in modo più semplice.
- Il bordo tra il terreno vicino e quello lontano combacia: prima restavano fessure bianche.
- **La statale di Castro** si ferma dove il modello del terreno diventa troppo ripido (prima saliva sul monte come una rampa).

## La barca: Protagonist 7.50 con le polari ORC
La fisica è tarata sulla Protagonist 7.50:
- lunghezza 7,50 m, 850 kg più l'equipaggio (in tutto 1090 kg);
- randa 18,8 m², fiocco (genoa) 15,9 m², spinnaker simmetrico 47,1 m².

La polare di riferimento è la mediana di 16 certificati ORC della classe, pubblicata su https://windregatta.com/it/modelo/protagonist-750.

- **Cosa si è tarato.** Un'ottimizzazione automatica ha cercato insieme, su tutta la polare (dalla bolina alla poppa, da 6 a 24 nodi):
  - resistenza dello scafo, con la gobba della velocità critica e la planata;
  - deriva e stabilità;
  - efficacia dello spi;
  - smagrimento delle vele col vento forte.

  I venti della scuola (10-14 nodi) contano di più.
- **Fisica aggiunta per lo spinnaker:**
  - in poppa piena la randa copre lo spi;
  - con pochissimo vento apparente lo spi si regge a fatica;
  - oltre i 15-16 nodi spruzzi e scafo fuori dall'acqua limitano la planata.
- **Risultato.**
  - Con 6-16 nodi le velocità stanno quasi tutte entro il 6%.
  - La bolina resta 5-6% sotto con 6 e 10 nodi: lo stesso scafo deve andare bene sia di bolina sia in planata.
  - Con 20-24 nodi in poppa larga si resta sotto: 150° con 24 nodi fa 10,7 nodi contro 13,8.
- **Angolo morto.** Va sotto i 34° dal vento reale; la barca risale al meglio a 38-42°.
- **Sbandamento.** Da barca sportiva con l'equipaggio fuori bordo: circa 8° con 6 nodi, 14° con 10, 24° con 20.

Anche il modello 3D segue il certificato ORC (disegno del profilo e misure):
- **Scafo:** 7,50 × 2,42 m, prua con un po' di slancio, bulbo a 1,76 m.
- **Albero:** a 2,67 m dallo strallo; boma a 1,13 m dalla coperta.
- **Randa:** inferitura 8,50 m, base 3,40 m e larghezze 2,98 / 2,35 / 1,40 / 0,82 / 0,20 m a 1/4, 1/2, 3/4, 7/8 e in testa.
- **Genoa:** sormonta l'albero, inferitura 8,70 m e base 3,83 m.
- **Spinnaker:** base 6 m, tangone 3,25 m, drizza a 8,67 m.
- **Coperta:** tuga che parte dall'albero, osteriggio a prua, pozzetto aperto.

Simulatore e, tra parentesi, ORC (nodi):

| Vento | Bolina: angolo · VMG | 60° | 90° | 120° (spi) | 150° (spi) | Poppa con spi: angolo · VMG |
|---|---|---|---|---|---|---|
| 6 nodi | 41° · 3.43 (41.5° · 3.64) | 5.3 (5.7) | 5.6 (5.7) | 5.5 (5.5) | 4.4 (4.1) | 142° · 3.82 (137.7° · 3.53) |
| 10 nodi | 39° · 4.16 (37.8° · 4.44) | 6.2 (6.5) | 6.6 (6.8) | 7.2 (7.0) | 6.1 (6.0) | 166° · 5.49 (154.6° · 5.25) |
| 14 nodi | 39° · 4.54 (37.5° · 4.56) | 6.8 (6.7) | 7.4 (7.6) | 8.1 (8.2) | 7.3 (7.4) | 166° · 6.84 (157.7° · 6.46) |
| 20 nodi | 39° · 4.74 (38.4° · 4.58) | 7.3 (6.9) | 8.3 (8.3) | 9.7 (9.6) | 8.9 (10.7) | 166° · 8.47 (145.3° · 9.27) |
| 24 nodi | 40° · 4.73 (40.1° · 4.45) | 7.4 (6.8) | 8.9 (8.6) | 10.7 (10.7) | 10.7 (13.8) | 166° · 10.05 (149.9° · 11.92) |

Il test automatico confronta con la polare ORC:
- di bolina: VMG con 10 nodi;
- col fiocco: 60°, 75° e 90°;
- con lo spi: 120°, 150° e il VMG di poppa.

## Seconda barca: J/70
Si sceglie nella schermata iniziale alla riga BARCA (o col tasto V in navigazione), su tutti e due i laghi. Cambiano insieme il disegno (`js/boat.js`, scheda `J70`), la fisica (`js/physics.js`, `useSpec('j70')`) e i testi (`kiteText`: lo spi diventa gennaker).
- **Disegno:** dalle misure del certificato e dalla pianta della coperta: prua verticale, pozzetto lungo aperto a poppa col trasto a traverso, tubo della chiglia sollevabile, timone appeso allo specchio, albero e boma neri in carbonio con una crocetta, paterazzo sdoppiato, niente pulpito a prua. A bordo si è in quattro. Ha solo la barra, niente ruota.
- **Gennaker (E):** issando esce il bompresso (1,5 m) e il fiocco si avvolge; niente tangone. In abbattuta la vela passa davanti allo strallo. A voce si può dire "issa il gennaker".
- **Manovre:** prua al vento scorre più a lungo della Protagonist: al gavitello si orza a 33/28/22/18 m con 6/10/15/20 nodi, al pontile a 27/22/13/10 m. L'istruttore dice le distanze della barca in uso.
- **Terzaroli e tormentina** restano (Z e X) per la scuola, anche se le vele di classe non li hanno.
- **Prove:** `node test/selftest.mjs j70` rifà manovre, esercizi e lezioni col J/70.
- **Fonte:** certificato ORC One Design di classe, https://data.orc.org/public/od/2021/j70.od.html.
- **Misure:** 6,91 × 2,25 m, pescaggio 1,38 m, 811 kg più quattro persone (in tutto 1110 kg); randa 16 m², fiocco 10 m², gennaker 45,6 m² murato sul bompresso.
- **Gennaker:** ha una curva sua. Rende di più fra 60° e 110° di vento apparente e perde verso la poppa piena, dove la randa lo copre: conviene stare più stretti e abbattere da un lasco all'altro. Si issa in 6 s e si ammaina in 5.
- **Risultato:** da 6 a 16 nodi tutte le velocità stanno entro il 6%. Con 20 nodi si resta sotto a 90° (8%) e a 150° (13%), e di bolina si fa il 6% in più. Col vento forte stringe 2-3° più del certificato.

Simulatore e, tra parentesi, ORC (nodi):

| Vento | Bolina: angolo · VMG | 60° | 75° | 110° | 120° (gennaker) | 135° (gennaker) | Poppa: angolo · VMG |
|---|---|---|---|---|---|---|---|
| 6 nodi | 42° · 3.15 (42.8° · 3.04) | 4.9 (5.0) | 5.2 (5.2) | 5.6 (5.6) | 5.4 (5.4) | 4.9 (4.8) | 148° · 3.67 (145° · 3.56) |
| 10 nodi | 38° · 4.09 (40.1° · 4.20) | 6.0 (6.2) | 6.2 (6.4) | 7.3 (7.1) | 7.2 (7.0) | 6.6 (6.5) | 157° · 5.12 (150.8° · 5.14) |
| 14 nodi | 36° · 4.59 (37.5° · 4.58) | 6.7 (6.8) | 7.0 (7.3) | 8.4 (8.3) | 8.5 (8.8) | 8.2 (8.1) | 166° · 6.37 (145° · 6.07) |
| 16 nodi | 35° · 4.74 (37.9° · 4.58) | 6.9 (6.9) | 7.3 (7.6) | 8.8 (8.8) | 9.1 (9.5) | 9.0 (9.2) | 157° · 6.96 (143.5° · 6.77) |
| 20 nodi | 35° · 4.82 (39° · 4.54) | 7.2 (7.0) | 7.8 (7.8) | 9.5 (9.9) | 10.9 (11.0) | 13.5 (12.9) | 139° · 9.77 (138.3° · 9.38) |

## Terza barca: 470
Deriva olimpica in due, col trapezio. Si sceglie alla riga BARCA (o col tasto V), su tutti e due i laghi. Come per il J/70 cambiano insieme disegno (`js/boat.js`, scheda `D470`), fisica (`js/physics.js`, `useSpec('d470')`) e testi; `Spec.dinghy` dice che è una deriva.
- **Misure:** 4,70 × 1,69 m, scafo 120 kg, circa 250 kg con le due persone; randa 9,12 m², fiocco 3,58 m², spinnaker tondo di circa 13 m² col tangone.
- **Equipaggio:** si sposta da solo. Seduto al centro con poco vento, poi sulla falchetta con le gambe sotto le cinghie, poi chi è a prua esce al trapezio, agganciato al cavo. Con 15 nodi di bolina è tutto fuori. Se non basta, le vele automatiche lascano la randa per tenere la barca piatta.
- **Velocità:** entro il 10% dello studio usato per la taratura (vento da 5 a 10 m/s). Al traverso plana da circa 8 nodi di velocità.
- **Manovre:** leggera com'è, prua al vento si ferma in 2-3 lunghezze: al gavitello si orza a 11/11/10/8 m con 6/10/15/20 nodi, al pontile a 11/10/8/7 m; per l'uomo a mare le vele vanno in bando a 15 m con 10 nodi. La virata dura circa 4-5 secondi.
- **Spinnaker (E):** il fiocco resta su, quasi cazzato. Se la barca sdraiata supera i 30° si straorza.
- **Niente terzaroli né tormentina** (Z e X spiegano perché): si lasca e ci si sporge.
- **Scuffia:** oltre 50° di sbandamento il 470 non torna più su. Con le vele regolate non succede fino a 25 nodi; succede con un'abbattuta di colpo sopra i 20 nodi circa, con le scotte cazzate a mano al traverso con 30 nodi, o con lo spi al traverso con 30 nodi.
  - Scuffiati si finisce in acqua, le scotte vanno in bando e lo spi viene giù. Dopo 40 secondi la barca si rovescia del tutto.
  - Si raddrizza col 9 (sul telefono RADDRIZZA LA BARCA, a voce "raddrizza la barca"): chi timona nuota intorno alla poppa e sale sulla deriva, l'altra persona tiene la prua verso il vento. Ci vogliono circa 13 secondi, 22 se è rovesciata. Poi si risale e si riprendono le scotte (SPAZIO). L'acqua a bordo frena finché non esce camminando.
  - Si spegne dal menu, riga SCUFFIA, che compare solo con le derive: lo sbandamento allora si ferma a 55°. Protagonist e J/70 non scuffiano.
  - Nelle lezioni conta come errore. Dalla vista del timone, da scuffiati, si guarda da fuori.
- **Deriva mobile:** Z la alza e X la abbassa, di mezza corsa alla volta (sul telefono ALZA DERIVA e GIÙ DERIVA al posto di RIDUCI e AUMENTA; a voce "alza la deriva", "deriva a metà", "giù la deriva"). Si parte con la deriva tutta giù. Sul computer la posizione si legge nella riga delle vele.
  - Di bolina serve tutta giù: con 15 nodi il guadagno verso il vento è 4,3 nodi, 3,9 a metà e 0,7 tutta su, con 36° di scarroccio.
  - In poppa a metà si va appena più forte (6,27 nodi invece di 6,22), e in un'abbattuta di colpo la barca inciampa meno.
  - Pesca 1,15 m con la deriva giù e 0,70 con la deriva su; se tocca, il messaggio dice di alzarla.
  - Scuffiati con la deriva su, prima di salirci la si tira fuori: ci vogliono circa 4 secondi in più.
- **Prove:** la polare del 470 è nella serie principale; `node test/selftest.mjs d470` rifà manovre, esercizi e lezioni col 470. Le tre serie (senza nome, `j70`, `d470`) si possono lanciare insieme.
- **Fonti:** misure dalla classe (https://en.wikipedia.org/wiki/470_(dinghy) e regole World Sailing); resistenza, raddrizzamento e velocità da Masuyama e Ogihara, "Science of the 470 Sailing Performance", Journal of Sailing Technology, 2020.

## Quarta barca: Laser 4000
Deriva in due col gennaker, un trapezio e le terrazze. Si sceglie alla riga BARCA (o col tasto V), su tutti e due i laghi. Fisica `useSpec('l4000')`, disegno nella scheda `L4000` di `js/boat.js`, vele e scritte in `js/textures.js`.
- **Disegno:** nostro, fatto sulle misure note e guardando foto della barca vera (nessuna immagine copiata). Scafo giallo con lo spigolo, prua dritta, pozzetto coi fianchi inclinati e poppa aperta a U. Le terrazze sono tubi imbottiti staccati dallo scafo, retti ciascuno da due bracci che escono dal centro del pozzetto, con un telo grigio solo nella metà dietro. Randa di pellicola semitrasparente con cinque stecche, fiocco bianco col nome in rosso, gennaker turchese, puntone sopra il boma al posto del vang, bocca del gennaker ad arco sulla prua. Un coperchio invisibile sul pozzetto evita che acqua e schiuma si vedano dentro.
- **Seconda versione, «4000 · VELE ROOSTER»** (stile `r4000`): stesso scafo e stessa fisica, con le vele nuove della classe 4000 ridisegnate dalle foto e dallo schema dei ferzi. Randa di pellicola trasparente (la trasparenza è nell'alfa della tela, così stecche e scritte restano piene), penna squadrata, quattro stecche, numero diritto da un lato e rovesciato dall'altro; fiocco bianco, gennaker azzurro con l'inferitura bianca, albero e boma neri, scafo tutto bianco appena grigio, senza scritte, e numero rosso ITA 4683 come nelle foto di quella barca (il Laser 4000 giallo è ITA 4313). Equipaggio solo in muta, chi timona col cappello australiano (tesa ripiegata ai lati, un po' bagnata), chi è a prua col cappellino con la visiera e la cintura del trapezio. Il marchio del fabbricante non c'è: al suo posto un quadratino rosso.
- **Equipaggio:** con poco vento si sta dentro lo scafo, poi ci si sposta sulle terrazze; chi è a prua esce al trapezio dal bordo della terrazza.
- **Gennaker (E):** esce il bompresso e il fiocco resta su. Abbattuta pulita con 10 e 15 nodi, a rischio con 20; con 25 si scuffia.
- **Deriva:** la lama si sfila verso l'alto (Z e X, come il 470).
- **Misure:** 4,64 × 1,50 m, 2,30 con le terrazze fuori, scafo allestito 107 kg, circa 265 kg con le due persone; randa 10,8 m², fiocco 3,9 m², gennaker 17,1 m² sul bompresso. Il fiocco resta su anche col gennaker.
- **Velocità, stimata:** una polare pubblicata non c'è. Si parte dalla fisica del 470 con le misure vere del Laser 4000, e il risultato si controlla coi compensi di regata inglesi (Portsmouth Yardstick: 973 il 470, 911 e poi 926 il Laser 4000, cioè dal 5 al 7% più veloce). Qui è più veloce del 6,6% con 6 nodi e del 6,7% con 10; con 15, quando plana, del 12%.
- **In poppa si scende a zig-zag:** l'angolo migliore è intorno a 140° dal vento, non la poppa piena. Con 15 nodi a 138° plana a 11 nodi.
- **Manovre:** al gavitello si orza a 11/11/10/8 m con 6/10/15/20 nodi, al pontile come il 470; per l'uomo a mare le vele vanno in bando a 20 m con 10 nodi e a 15 con 20.
- **Scuffia:** si raddrizza col 9, in due sulla lama. Succede oltre 48°; si rovescia del tutto dopo 12 secondi invece di 40 (un tempo scelto da noi: le prove in acqua dicono solo che succede in fretta).
- **Prove:** la velocità è nella serie principale; `node test/selftest.mjs l4000` rifà manovre, esercizi e lezioni.
- **Fonti:** https://en.wikipedia.org/wiki/Laser_4000, boat-specs.com, boats.com (prova del 2002), regole di classe 2009, elenchi Portsmouth Yardstick della RYA.

## Quinta barca: 49er
Lo skiff olimpico: in due, tutti e due al trapezio, col gennaker. Riga BARCA (o tasto V), su tutti e due i laghi. Fisica `useSpec('s49')`, disegno nella scheda `S49` di `js/boat.js` e in `build49Deck`, vele e scritte in `js/textures.js`.
- **Disegno:** nostro, rifatto guardando foto vere accanto al disegno (nessuna immagine o marchio copiati). Scafo bianco a cuneo con il fondo grigio, ITA e due lame tricolori a prua. Ali piene (non tubi) con le zone antiscivolo, bordo scuro e punta che va oltre la poppa. Deriva e pala del timone col profilo a goccia, cassetta del timone in carbonio su un castelletto. Albero inclinato e un po' curvo verso poppa (`BEND`), piede d'albero, lande, puntone sopra il boma, base della randa curva fino al piede dell'albero. Vele di laminato scuro con sei stecche verdi sulla randa, bandiera a tutta corda, 49er in verticale in penna, bugne a raggiera, finestre curve che si vedono attraverso (anche sul fiocco), filetti. Gennaker tricolore coi ferzi a raggiera. Calza fluorescente a prua, rotaia curva del fiocco autovirante. In planata l'acqua si alza a meta' scafo; la scia nasce stretta e sfrangiata (`wake.dense`).
- **Equipaggio (`TWIN`):** in muta e casco, con la cintura del trapezio; seduti sull'ala con poco vento; poi esce chi è a prua e subito dopo chi timona. Chi timona tiene la prolunga lunga, chi è a prua la scotta della randa. Il fiocco si regola da solo in virata. I cavi del trapezio sono quattro.
- **Misure:** 4,99 m, 1,75 di scafo e 2,90 con le ali, 125 kg armato, circa 290 con le due persone; randa 16,1 m², fiocco 5,1, gennaker 38; pescaggio 1,45 m.
- **Velocità:** tarata sulla tabella con cui la classe calcola i percorsi di regata (minuti per miglio, di bolina e in poppa, per fascia di vento), presa a metà fascia e aumentata del 4% perché quei tempi comprendono le manovre. Con 6,5 / 10 / 13,5 / 17 nodi la velocità verso la boa sta entro il 3% di bolina e il 9% in poppa. Di bolina 6,6 / 8,5 / 10,2 / 11,3 nodi, in poppa 7,8 / 11,2 / 13,8 / 16,9 fra 136 e 146°. Quanto pesano le raffiche e i limiti dell'equipaggio è una stima.
- **Gennaker (E):** l'abbattuta riesce con 10 e 15 nodi, con 20 sbanda di 40°, con 25 si scuffia. Al traverso col gennaker straorza già con 16 nodi: si scende a 140°.
- **Manovre:** arriva veloce e scorre a lungo. Al gavitello si orza a 20/20/18/15 m con 6/10/15/20 nodi, al pontile a 18/17/15/15; per l'uomo a mare vele in bando a 30 m con 10 nodi e a 25 con 20 (`mobExp`: lo spazio cambia poco col vento). La cappa tiene con mezza barra, perché il fiocco è piccolo.
- **Scuffia:** oltre 46°; dopo 8 secondi si rovescia del tutto (tempo scelto da noi). Si raddrizza col 9, in due sulla lama.
- **Prove:** la velocità è nella serie principale; `node test/selftest.mjs s49` rifà manovre, esercizi e lezioni.
- **Fonti:** https://en.wikipedia.org/wiki/49er_(dinghy), https://mackayboats.com/index.cfm/boats/49er/, https://ovingtonboats.com/49er/, https://49er.org/wp-content/uploads/2013/07/Target-Times-for-49ers-and-49erFX1.pdf

## Sesta barca: Moth
L'International Moth, il singolo che vola sui foil. Riga BARCA (o tasto V), su tutti e due i laghi. Fisica `useSpec('moth')` (`Spec.foil`, `Spec.solo`), disegno nella scheda `MOTH` di `js/boat.js`, in `buildMothDeck` e `buildMothFoils`, vela `mothSail` in `js/textures.js`.
- **Volo:** la portanza delle due ali a T cresce col quadrato della velocità. Verso i 7 nodi di barca regge tutto il peso e lo scafo esce, fino a circa 70 cm; l'astina a prua (qui una regola di quota) lo tiene lì. In volo sparisce la resistenza dello scafo e restano quella delle ali e dei montanti. Troppa sbandata porta aria sull'ala (ventilazione) e la barca ricade. Con 6 e 7 nodi di vento non vola; con 8 decolla fra i 60° e il traverso, poi in volo si può orzare o poggiare. Di bolina stretta o al lasco, da fermi, non parte: prima si prende velocità al traverso.
- **Sbandata sopravento:** in volo si va sbandati di 12-18° dalla parte del vento; con le vele automatiche ci pensano la randa e il peso.
- **Velocità:** con 10 nodi 12,5 kn a 50° e 18 al traverso; con 18 nodi 14 e 22, quasi 25 a 125°. Riferimenti: misure GPS e calcolo di una tesi del 2014, più quello che dichiarano velai e regatanti; le barche di oggi sono più svelte di quelle misurate e qui stiamo un po' sopra. È una stima, non una polare di classe.
- **Da soli (`Spec.solo`):** una vela, niente fiocco, spi, farfalla, cappa, terzaroli, deriva mobile e chiamata della virata; l'8 cazza la randa al centro prima di abbattere. I pannelli e i tasti che non servono spariscono. Per uscire da prua al vento chi timona spinge fuori il boma con la mano.
- **Manovre:** la virata fa scendere dai foil (poi si poggia e si riparte), l'abbattuta con 15 nodi resta in volo, con 10 no. Con 30 nodi l'abbattuta di colpo scuffia.
- **Gavitello e pontile:** ci si arriva con lo scafo in acqua. L'istruttore fa scendere dai foil (scotte libere), poi si orza a 5-6 m. Uomo a mare: vele in bando a 25-30 m da 8 nodi in su.
- **Disegno:** nostro, guardando foto (nessuna immagine o marchio copiati). Scafo rosso largo 36 cm col fondo nero e la coperta che scende verso prua; castelletto del timone carenato; montanti chiari a profilo di goccia; ali di rete con cuciture, zona ruvida per i piedi, cime colorate e cuscini gonfiabili chiari; buttafuori con l'astina.
- **Albero e vela:** l'albero è inclinato e curvo verso poppa (`BEND` nella scheda), con la tasca d'inferitura spessa che gira con la vela (`sleeve`, aggiornata in `updateMain`). Vela grigio fumo semitrasparente con la trama del laminato, sette stecche passanti e quattro corte, due finestre, fascia bianca MOTH; sotto il boma la tela scende fino alla coperta. Senza numero velico.
- **Chi timona:** muta nera, giubbotto stretto e casco; seduto con le gambe distese sulla rete, in volo col corpo tutto fuori.
- **Scia:** in volo niente baffo di prua e niente onde a V; resta un filo di schiuma e il pennacchio di goccioline dietro ai due montanti (`updateSpray`).
- **Prove:** decollo, velocità, quota e manovre nella serie principale; `node test/selftest.mjs moth` rifà esercizi e lezioni (saltano quelle su fiocco, spi, deriva mobile ed equipaggio).
- **Fonti:** https://foils.org/wp-content/uploads/2019/04/2014-Winner-Speed-Sailing-Design-Velocity-Prediction-Program-Dane-Hull-2014.pdf, https://sailmagazine.com/racing/the-view-from-a-moth/, https://www.northsails.com/sailing/en/resources/north-sails-international-moth-speed-guide, https://www.sailingworld.com/racing/moths-to-the-flame, https://en.wikipedia.org/wiki/Moth_(dinghy)

## Settima barca: windsurf iQFOiL
La tavola a vela olimpica che vola sul foil. Riga BARCA (o tasto V), su tutti e due i laghi. Fisica `useSpec('iqfoil')` (`Spec.windsurf`, più `foil` e `solo` del Moth), disegno in `js/windsurf.js`, vela e coperta `iqSail` e `iqDeck` in `js/textures.js`.
- **Due pezzi su tre:** naviga e vola con la quota automatica; si cade e si riparte. Quota a mano, pompaggio e lezione dedicata non ci sono.
- **Cadute (`slips` in `js/physics.js`, soglie in `Spec.falls`):** curva troppo stretta in volo (oltre 12 m/s² di lato il foil molla); abbattuta da lenti (più di 8,5 nodi di vento apparente quando la vela gira); virata ferma con la prua nel vento per 3,5 s, o poggiata oltre 85° appena passati; vela tenuta chiusa sotto raffica (38° di sbandata). Andando dritti non si cade nemmeno con 30 nodi. Le soglie sono una stima. Si spegne dal menu, riga CADUTE.
- **Ripartenza:** SPAZIO (o RIPARTI) quando si è in acqua, circa 8 secondi. Da 11 nodi in su partenza dall'acqua: vela sopravento, si alza e tira su chi è a bordo. Con meno vento si sale in piedi e si recupera la vela con la cima. Poi con la vela automatica si riparte da soli dal traverso.
- **Frecce:** mollandole, vela e corpo tornano dritti da soli; in volo si inclinano più piano (22° al secondo invece di 40).
- **Comandi:** le frecce girano la prua come sulle barche, ma si vede muoversi l'albero: indietro si orza, avanti si poggia. SPAZIO apre e richiude la vela. Niente barra da scegliere, chiamate, vela scontrata, gavitello e pontile (`offered` in `js/lessons.js`).
- **Volo:** con 6 nodi di vento resta in acqua, da 8 vola fra i 60° e il traverso, con la tavola a circa 50 cm. In virata torna in acqua e riparte; in abbattuta resta in volo.
- **Velocità:** con 12 nodi circa 12,5 kn a 45° e 20 al traverso; con 20 nodi 14 e 24, 28 al lasco. È una stima: non abbiamo trovato velocità misurate pubblicate.
- **Peso:** `crewWeight` è più alto del peso vero perché comprende la vela inclinata sopravento, che pesa dalla stessa parte del corpo.
- **Disegno:** nostro, guardando foto (nessuna immagine o marchio copiati). Tutta l'attrezzatura ruota intorno al piede d'albero (`buildRig`, `poseRig`). La figura ha i piedi sulla tavola e le mani sul boma, calcolati a ogni fotogramma (`poseRider`): appesa di bolina, dietro la vela in poppa, davanti all'albero in virata. In abbattuta la vela gira davanti alla prua.
- **Testi:** `windText` in `js/physics.js` traduce le frasi delle barche (randa, scotte, barra) in quelle del windsurf, in un posto solo.
- **Prove:** volo, velocità e manovre nella serie principale; `node test/selftest.mjs iqfoil` rifà esercizi e lezioni e controlla che nei testi non restino parole da barca.
- **Fonti:** https://iqfoil.star-board.com/equipment/iqfoil-class/, https://en.wikipedia.org/wiki/IQFoil, https://star-board.com/products/iqfoil-95-windfoil-board, https://www.windsurf.co.uk/foiling-technique-sustained-flight/, https://www.windsurf.co.uk/move-on-up-jem-hall-foiling-around, https://en.wikipedia.org/wiki/Waterstart

## Lago di Como: il centro Marvèlia di Dongo
Una seconda versione con la partenza davanti al centro Marvèlia di Dongo (loc. Bersaglio), sull'Alto Lario, invece che a Castro. Tutto il resto è uguale: barca, fisica, istruttore, esercizi, lezioni.
- **Come si sceglie:** nel menu, la prima riga LAGO (ISEO · CASTRO o COMO · DONGO). I dati sono altri, quindi la pagina si ricarica. Si può aprire direttamente con https://quinofpv.github.io/scuola-vela/?lago=dongo. Senza indicazioni si apre sempre Iseo: la scelta non resta per le volte dopo. Nel menu la riga selezionata all'apertura è VENTO, così le frecce non cambiano lago per sbaglio.
- **La barca di Marvèlia:** a Dongo si parte con la Protagonist nei colori del centro, presi dal logo di marvelia.it: il blu della croce del guidone (#222e54), l'arancione della "e" (#e27d45) e l'azzurro del sito (#4db1f4).
  - Randa bianca col guidone (bianco a coda di rondine, croce blu, "e" arancione rovesciata col gabbiano azzurro) e MARVÈLIA a metà altezza, con la È arancione e sotto l'onda azzurra del logo; nastro blu sull'inferitura.
  - Fiocco bianco con MARVELIA.IT in blu, in verticale come SPORTACTION.IT sul fiocco nero, e la fascia anti-UV azzurra.
  - Scafo bianco con la carena blu, una riga azzurra sopra la linea di galleggiamento, MARVÈLIA a prua e "Centro Formazione Vela · Dongo" verso poppa; boma con MARVÈLIA.
  - Spinnaker azzurro con la fascia blu, MARVELIA.IT e il guidone su un disco bianco.
  - Anche le boe del percorso hanno la fascia MARVÈLIA e le bandiere della base sono blu. Con V (o BARCA nel menu) si possono prendere anche le due barche Sportaction.
- **Il punto:** su OpenStreetMap l'edificio del circolo "Skiffsailing" in loc. Bersaglio, cioè l'indirizzo del centro Marvèlia (46,1346 N, 9,2907 E). La riva davanti va verso est-sud-est (126°).
- **I venti:** la Breva da sud il pomeriggio e il Tivano da nord la mattina, lungo l'asse del lago vicino a Dongo (36° dal nord: in questo tratto il lago gira verso Colico). D li cambia come Ora e Sover.
- **La base**, come si vede dall'alto: il centro a tre ali basse intorno al cortile, col tetto rosso scuro e l'insegna; il parco delle derive (una settantina, molte con l'albero su); i parcheggi, il deposito dei pullman, la pista del parco giochi; la passeggiata, la spiaggia di ghiaia con lo scivolo, i pioppi e i platani. Davanti c'è il porticciolo del Bersaglio, due pontili ad angolo con 10 barche; altre 10 sono all'ormeggio fuori dal corridoio d'uscita.
  - Il modello del terreno vede la riva 10 m sopra il lago; il prato del centro è invece poco sopra l'acqua. Come a Castro si spiana una striscia lungo la riva, qui di 85 m (per 280 m da una parte e dall'altra della base) e dietro il terreno risale a quello vero entro 130 m. Case e alberi in quella fascia scendono col terreno (vale anche per Iseo, dove prima nella fascia di raccordo restavano un po' sollevati).
- **Il campo:** il centro del campo è il punto d'acqua libera (almeno 450 m da riva) più vicino, spostato di 250 m verso il largo, come a Iseo: 67 m di fondo. Partenza con 7,5 m di fondo; boe a 49, 67 e 53 m di fondo; gavitello della scuola a 25 m di fondo.
- **Le foto satellitari:** il server EOX delle foto usate per Iseo non risponde più (e il suo indirizzo nuovo vuole la registrazione). Per Dongo si usano le immagini Sentinel-2 originali dell'archivio pubblico Copernicus su AWS: quattro giornate estive senza nuvole (24/8/2022, 19/8/2023, 8/8/2025, 13/8/2025). Per ogni punto si prende il colore di mezzo, così spariscono nuvole e ombre; poi luminosità e contrasto si portano a quelli delle foto di Iseo, così i due laghi sembrano fotografati allo stesso modo. La riga chiara verso est è vera: è il canale dritto con cui l'Adda entra nel lago a Colico.
- **Prove:** partenza, boe, gavitello, corridoio libero e nomi dei venti; le lezioni del gavitello, del giro delle boe e dell'uomo a mare fatte dal pilota con tre stelle, con la Breva e col Tivano.

## Lezioni guidate
Un percorso a tappe come a scuola, in undici lezioni: le andature, la virata, l'abbattuta, prua al vento e ripartenza, le vele a mano, uomo a mare, il gavitello, il giro delle boe, il pontile, il gennaker.
- **Come si apre:** dal menu, LEZIONI GUIDATE (L sul computer); si sceglie la lezione toccandola (o col numero, da 1 a 9; G per il gennaker, S per la scuffia, perché lo 0 è l'esercizio del gavitello). Le schede sono su due colonne, così le undici lezioni stanno anche sul telefono. Ogni lezione mostra il voto migliore e il tempo.
- **Durante la lezione:**
  - il riquadro dell'istruttore in basso a sinistra mostra la lezione, la tappa ("TAPPA 3 DI 12") e cosa fare. Quando la tappa va tenuta per qualche secondo, una barretta verde si riempie: se si esce dall'andatura torna a zero;
  - l'istruttore legge ogni tappa a voce, con la modalità vocale accesa; finita una tappa compare "BENE · ... FATTO";
  - N (o D) ricomincia la lezione, ESC la lascia.
- **Condizioni della lezione:** 10 nodi di vento costante (niente raffiche), aiuti dell'istruttore accesi, vele automatiche, barca in acqua libera 80 m sottovento al centro del lago (il gavitello, il giro delle boe e il pontile partono da posti propri, vedi sotto). Uscendo dalla lezione vento, raffiche e aiuti tornano come erano.
  - Le chiamate delle manovre (PRONTI A VIRARE? / AD ABBATTERE?) ci sono anche con la modalità vocale spenta: fanno parte della lezione.
- **Le lezioni:**
  1. **Le andature** (6 tappe): traverso, bolina stretta, bolina larga, lasco, gran lasco, poppa. Ogni andatura si tiene 8 secondi; vale il nome scritto negli strumenti. La bolina stretta vale solo sopra 2,5 nodi.
  2. **La virata** (12 tappe): tre volte bolina stretta, «pronti a virare?» e attesa del «pronti!», virata, bolina stretta sulle nuove mure sopra i 3 nodi.
  3. **L'abbattuta** (8 tappe): due volte gran lasco, «pronti ad abbattere?», abbattuta, gran lasco sulle nuove mure.
  4. **Prua al vento e ripartenza** (8 tappe): bolina stretta; prua al vento fino a fermarsi (sotto 0,6 nodi, entro 30° dal vento); barra tutta da una parte finché la prua è caduta oltre 55° (l'equipaggio molla le scotte e tiene il fiocco a collo); bolina stretta sopra i 3 nodi; di nuovo prua al vento; randa scontrata (K) e indietro per 3 s a più di 0,6 nodi; boma mollato (K) con la prua caduta oltre 50°; bolina stretta. Qui fermarsi prua al vento non è un errore. Tre stelle sotto 2:30.
  5. **Le vele a mano** (6 tappe): vele manuali (T, sul telefono VELE AUTO); al traverso la randa regolata per 4 s, poi anche il fiocco coi filetti; bolina stretta e lasco con tutte e due regolate per 5 s; di nuovo vele automatiche. Vale lo stesso margine dei consigli dell'istruttore: la randa entro 0,09 della corsa della scotta dalla regolazione giusta, il fiocco entro 0,1. Tre stelle sotto 3:00.
  6. **Uomo a mare** (5 tappe): traverso per 5 s; poi l'istruttore butta il salvagente da solo (l'equipaggio grida «uomo a mare!») e si resta al traverso finché ci si è allontanati quanto dice l'istruttore (70 m con 10 nodi); virata chiamata; gran lasco finché il salvagente è sopravento di almeno 10 m e a 45-75° dal vento; bolina larga e recupero. Se lo si prende prima, le tappe che mancano valgono fatte. Annullato l'esercizio (INVIO), l'istruttore ributta il salvagente e si ricomincia dalla seconda tappa. Errore in più: salvagente investito. Tre stelle sotto 4:00.
  7. **Il gavitello** (2 tappe): la barca parte di bolina stretta 114 m sottovento al gavitello della scuola (con 10 nodi: 90 m sotto il punto in cui orzare) e 50 m di lato, dalla parte dove c'è acqua libera, così va bene sia con l'Ora sia col Sover. Prima tappa: risalire finché il gavitello è dritto sopravento (entro 6 m di lato) e a meno di 30 m; seconda: prenderlo. Fermarsi prua al vento non conta come errore; urtare il gavitello sì. Annullato (0), si ricomincia. Tre stelle sotto 2:30.
  8. **Il giro delle boe** (4 tappe): la barca parte di bolina mure a dritta 80 m sotto la boa di bolina e 100 m alla sua destra, sulle mure giuste per lasciarla a sinistra. Boa di bolina, boa di traverso (girandola si abbatte: va chiamata), boa di poppa, poi bolina stretta sopra i 3 nodi per 3 s. Le boe sono quelle del giro di sempre e valgono le stesse regole (senso antiorario, boa toccata = errore). Tre stelle sotto 8:00.
  9. **Il pontile: attracco e partenza** (4 tappe): la barca parte 60 m al largo del punto in cui orzare. Avvicinarsi finché il posto è dritto davanti al vento, attraccare, mollare le cime, ripartire e allontanarsi di 30 m. Fermarsi prua al vento non conta come errore; urtare il pontile sì. Annullato, si ricomincia. Tre stelle sotto 3:00.
  10. **Il gennaker** (10 tappe): si fa sempre col J/70 (campo `boat`: all'uscita torna la barca di prima, e V durante la lezione non la cambia). Si parte mure a dritta 280 m sopravento alla boa di poppa. Lasco per 4 s; issata; gennaker pieno al lasco per 12 s; «pronti ad abbattere?»; abbattuta; lasco sulle nuove mure per 3 s; verso la boa di poppa fino a 80 m; ammainata; boa girata lasciandola a sinistra; bolina stretta sopra i 3 nodi per 3 s. Girare la boa di poppa con la vela ancora su è un errore (`kiteAtMark`), anche nel giro delle boe con lo spi. Tre stelle sotto 4:00; il pilota ci mette 127 s, con un minuto di esitazioni 187 s.
  11. **La scuffia** (10 tappe): si fa sempre col 470, con 15 nodi. Traverso con la barca piatta; deriva a metà al lasco; «pronti ad abbattere?»; abbattuta piano. Poi l'istruttore sdraia la barca dal gommone, e quella scuffia non conta come errore. Ci si conta, si raddrizza (9), si risale, si riparte al traverso e si torna di bolina con la deriva giù. Tre stelle sotto 3:00; il pilota ci mette 57 s. La scuffia in lezione funziona anche se nel menu è spenta.
- **Il voto:** tre stelle senza errori e sotto il tempo della lezione, due stelle con uno o due errori (o oltre il tempo), una stella con più errori. Errori: manovre senza avvisare, prima del «pronti!» o diverse da quella chiamata, abbattute involontarie, fermi prua al vento, secche, boe o barche urtate, boa di poppa girata con lo spi ancora su, salvagente investito, gavitello urtato, pontile urtato. Il voto migliore resta salvato nel browser.
- **La pagina del voto:** stelle, tempo, gli errori uno per uno; RIPROVA (R), PROSSIMA LEZIONE (INVIO), TUTTE LE LEZIONI (L).
- **Abbattuta, cambiata anche fuori dalle lezioni:**
  - con le vele automatiche chi sta alla randa la cazza subito alla chiamata e risponde «pronti!» quando è al centro (prima rispondeva dopo 1,2 s anche con la randa ancora fuori, e chi abbatteva subito prendeva il boma di colpo);
  - dopo l'abbattuta tiene la randa al centro ancora 2,5 s, così se la barca gira ancora e ripassa il vento il boma non torna di colpo.
- **Contatori:** la simulazione conta virate, abbattute ed errori dall'uscita (`sim.stats`); servono al voto e serviranno alla pagella.
- **Prove:** un pilota che fa quello che dice ogni tappa finisce tutte le lezioni con tre stelle: andature in 59 s, virata in 46 s, abbattuta in 28 s, prua al vento in 84 s, vele a mano in 24 s, uomo a mare in 92 s, gavitello in 60 s, giro delle boe in 299 s, pontile in 54-60 s (gavitello e boe provati sia con l'Ora sia col Sover). Chi vira senza chiamare non prende tre stelle. Il tempo delle tre stelle è almeno una volta e mezza quello del pilota.
- **Sul telefono** i tasti tra parentesi spariscono dai testi: (T) diventa (VELE AUTO), (A), (W), (S) e (Q) spariscono perché ci sono i pulsanti CAZZA e LASCA.
- Le lezioni nuove si aggiungono in `LESSONS` di `js/lessons.js`.

## Uomo a mare
- **Comandi:** INVIO sul computer, oppure LEZIONI GUIDATE (L) → UOMO A MARE; lo stesso pulsante, o di nuovo INVIO, annulla l'esercizio.
- **Il lancio:** l'istruttore butta in acqua dalla poppa il salvagente anulare arancione, con le fasce bianche, la cima e l'asta galleggiante con la bandierina, che si vede da lontano.
  - In acqua il salvagente scarroccia col vento (circa il 3% della velocità del vento: 9 m al minuto con 10 nodi).
  - Il freccione diventa arancione e indica il salvagente anche con gli aiuti spenti: è il braccio di chi a prua non lo perde di vista. Sparisce sotto i 12-20 m, quando il salvagente si vede bene.
  - Negli strumenti c'è il tempo dal lancio e la distanza; sulla mappa un pallino arancione.
  - Durante l'esercizio le boe aspettano: il giro non va avanti.
- **La manovra classica**, guidata dall'istruttore passo passo, con distanze che dipendono dal vento:
  1. poggiare al traverso e allontanarsi abbastanza (70 m con 10 nodi);
  2. virare e scendere al gran lasco sotto al salvagente;
  3. quando lo si vede a 50-60° dal vento, ad almeno la distanza giusta (55 m con 10 nodi), orzare e puntarlo di bolina larga, un paio di metri di lato per non investirlo;
  4. mettere le vele in bando alla distanza che dice l'istruttore e arrivare per abbrivio; all'ultimo, se si va ancora forte, orzare un po'. Se la barca si ferma prima, si riprendono un attimo le scotte e poi di nuovo in bando.

  | Vento | Allontanarsi | Risalire da | Vele in bando a |
  |---|---|---|---|
  | 6 nodi | 85 m | 70 m | 50 m |
  | 10 nodi | 70 m | 55 m | 35 m |
  | 15 nodi | 60 m | 45 m | 25 m |
  | 20 nodi | 60 m | 40 m | 20 m |

  Se si orza troppo vicino, l'istruttore dice che non c'è spazio per fermarsi e di riprovare più lontano; se il salvagente è nell'angolo morto, o si arriva al traverso, lo dice. Si arriva di bolina larga perché è l'andatura in cui lascando le vele ci si ferma: al traverso, anche con le vele in bando, la barca va ancora a 1-2 nodi con 10-20 nodi di vento, perché le vele che sbattono la spingono.
- **Le vele che sbattono frenano.** Con la scotta libera (in bando, durante i terzaroli) la vela sbandiera e frena come una bandiera, tanto più quanto più vento c'è; con la scotta cazzata fileggia soltanto e frena poco. Di bolina larga, con le vele in bando, la barca passa sotto 1 nodo in 35 m con 6 nodi di vento, 26 m con 10, 19 m con 15, 14 m con 20 (prima di questa correzione servivano 59, 47, 35 e 26 m). Le polari non cambiano: con le vele regolate nessuna vela sbatte.
- **Il recupero:**
  - il salvagente si afferra col mezzo marinaio, a 2 m dal bordo, fra la poppa e le sartie, con la barca sotto 1,5 nodi;
  - più veloci non si riesce: "troppo veloce, riprova arrivando piano";
  - lo scafo lo scosta; se lo si prende di prua a più di 2 nodi l'istruttore avvisa che con una persona in acqua sarebbe gravissimo;
  - vanno bene sia sottovento sia sopravento. Sottovento la barca scarroccia verso il salvagente; sopravento scarroccia via, e l'istruttore dice di afferrarlo subito. Recuperato, compare il tempo e il lato; il tempo dell'ultimo recupero resta negli strumenti.
- **Prove:** nelle prove automatiche un pilota fa tutta la manovra con le distanze dell'istruttore e recupera il salvagente con 10 nodi in 1:15 circa; un secondo pilota fa l'ultimo avvicinamento con 10 e 20 nodi. A parte la manovra completa è stata provata da 6 a 20 nodi. Con 20-25 nodi e la randa piena il pilota non riesce a virare: con quel vento si prendono prima i terzaroli.

## Gavitello (rientro alla base)
L'esercizio di fine lezione: si rientra e si prende il gavitello della scuola a prua, arrivando prua al vento quasi fermi.
- **Comandi:** 0 sul computer, oppure LEZIONI GUIDATE (L) → GAVITELLO; di nuovo per annullare. Ormeggiati, lo stesso tasto (MOLLA GAVITELLO sul telefono) lo molla, e si riparte riprendendo le scotte.
- **Il gavitello:** palla arancione di 65 cm con la fascia bianca e l'anello d'acciaio in cima, 215 m al largo e 75 m a sud del pontile, fuori dal campo d'ormeggio. Sottovento, sia con l'Ora sia col Sover, c'è acqua libera per risalire di bolina senza passare tra le barche; dista 55 m dalla rotta di uscita.
  - Si vede sempre; sulla mappa è un pallino bianco col centro arancione.
  - Durante l'esercizio il freccione lo indica (anche con gli aiuti spenti), negli strumenti ci sono il tempo e la distanza, e le boe del percorso aspettano.
  - Lo scafo lo scosta un poco (la catena lo lascia spostare di 1,5 m) e poi torna sul corpo morto; urtato a più di 2 nodi, l'istruttore avvisa.
- **La manovra**, guidata dall'istruttore:
  1. scendere sottovento al gavitello e risalire di bolina stretta;
  2. quando il gavitello è dritto sopravento, alla distanza che dice l'istruttore, orzare prua al vento;
  3. arrivare per abbrivio. L'istruttore calcola quanto scorre ancora la barca: se si arriva forte dice il momento di lasciare andare le scotte (le vele che sbattono libere frenano quasi il doppio) e la barca si ferma sul gavitello; se ci si fermerebbe prima, o si arriva troppo forte anche con le scotte libere, dice di poggiare, allontanarsi e riprovare.

  | Vento | Orzare prua al vento a |
  |---|---|
  | 6 nodi | 33 m |
  | 10 nodi | 24 m |
  | 15 nodi | 10 m |
  | 20 nodi (con una mano di terzaroli) | 9 m |

  Con più vento le vele che sbattono frenano molto di più: prua al vento, da bolina stretta con 10 nodi, la barca scorre 26 m con le vele regolate e 14 con le scotte libere.
  I consigli dell'arrivo per abbrivio valgono solo col gavitello davvero sopravento, entro 12 m dalla linea del vento: una virata che passa vicino non li fa scattare. "Il gavitello è di lato" non compare mentre la prua sta ancora girando.
- **La presa:** a meno di 40 m chi è a prua (il terzo uomo) va in piedi davanti all'albero col mezzo marinaio, un'asta di 2,2 m col gancio nero, puntata avanti oltre la prua; quando il gavitello è a portata lo aggancia per l'anello.
  - Si prende fino a 2,5 m oltre la prua, o di fianco sulla parte di prua, con la barca sotto 1,5 nodi. Più veloci: "troppo veloce".
  - Di fianco verso poppa non vale: il gavitello si prende a prua, così la barca resta prua al vento.
- **Ormeggiati:** le scotte vanno libere e la cima di 3 m dalla bitta di prua tiene la barca, che si mette prua al vento (dopo un minuto con 10 nodi è a 10° dal vento). Il tempo della presa resta negli strumenti.
- **Prove:** un pilota automatico che fa quello che dice l'istruttore (orza quando lo dice, libera le scotte quando lo dice) prende il gavitello partendo dai due lati con 6 e 10 nodi, e con 15 e 20 nodi con una mano di terzaroli. A parte è stato provato che basta orzare entro 2 m dal punto indicato.

## Pontile (attracco e partenza)
Attracco e partenza a vela, senza motore, al pontile delle due basi (`js/pier.js`, il tratto è `landing` in `sites.js`).
- **Comandi:** il punto (.) sul computer, oppure LEZIONI GUIDATE (L) → PONTILE, «attracco al pontile» a voce; di nuovo per annullare. Ormeggiati, lo stesso tasto (MOLLA LE CIME sul telefono, «molla le cime» a voce) fa ripartire.
- **La regola:** si arriva sempre dal lato sottovento, col vento in prua, così la barca si ferma da sola. Il resto lo decide come il vento prende il pontile:
  - **Castro, di prua:** l'Ora e il Sover prendono il pontile di traverso. Si arriva con la prua sulle due bitte della piattaforma in testa, dal lato nord con l'Ora e dal lato sud col Sover;
  - **Dongo, di fianco:** la Breva e il Tivano corrono quasi lungo il braccio esterno del porticciolo (9° di differenza). Si accosta dalla parte del lago, paralleli al pontile.
- **L'arrivo**, guidato dall'istruttore: si passa sottovento al pontile, si orza quando il posto è dritto davanti al vento, si lasciano andare le scotte quando lo dice.

  | Vento | Orzare a (dal posto d'ormeggio) |
  |---|---|
  | 6 nodi | 27 m |
  | 10 nodi | 20 m |
  | 15 nodi (con una mano) | 9 m |
  | 20 nodi (con una mano) | 6 m |

- **La cima** si passa entro 2 m dal pontile e sotto 1,3 nodi. L'equipaggio mette i parabordi, poi le due cime tengono la barca. Finché si è ormeggiati gli altri esercizi e le chiamate aspettano.
- **La partenza:** di prua l'equipaggio spinge la barca indietro, e andando indietro il timone lavora al contrario; di fianco spinge fuori la prua. La prua deve cadere verso il largo: l'istruttore dice da che parte. È riuscita a 30 m dal pontile, sopra i 2 nodi e a più di 50° dal vento.
- **Il pontile è solido:** conta tutto lo scafo, non solo il centro. Piano ci si appoggia sui parabordi, sopra 1,2 nodi contro il pontile è un urto. A Castro è solida anche la piattaforma in testa.
- Le barche all'ormeggio che stavano sulle rotte di arrivo e partenza sono state tolte (3 a Castro, 4 a Dongo), e a Dongo anche quella legata al braccio esterno.
- **Prove:** un pilota che fa quello che dice l'istruttore attracca e riparte con tre stelle sui due laghi, coi due venti, con 6, 10, 15 e 20 nodi (16 prove, da 39 a 82 s). Reagendo con mezzo secondo di ritardo attracca ancora sempre; con un secondo, a Castro sempre e a Dongo in 5 casi su 8.

## Voci a bordo e chiamata delle manovre
Equipaggio e istruttore parlano con la voce italiana del telefono o del computer (sintesi vocale del sistema, nessuna registrazione).
Il timbro cambia da un dispositivo all'altro; dove c'è una voce italiana sola (sul Mac "Alice") i ruoli si distinguono dal tono.
Le voci robotiche del Mac (Eddy, Reed, Grandma...) si usano solo se non ce n'è un'altra.
- **Modalità vocale, accesa o spenta tutta insieme:** il pulsante VOCE SÌ / VOCE NO sul telefono, l'icona col fumetto negli strumenti o il tasto 7 sul computer, o nel menu la riga MODALITÀ VOCALE.
  - Spenta: niente voci, il microfono si spegne e sparisce, nessuna chiamata e nessuna protesta se non si avvisa. Il pulsante PRONTI A VIRARE? sparisce e il tasto 9 non fa niente. Il fumetto barrato prende il posto del microfono.
  - **Abbattuta con la voce spenta:** l'8 resta, senza parole. Con le vele automatiche chi sta alla randa la cazza al centro (messaggio RANDA AL CENTRO PER ABBATTERE, poi RANDA AL CENTRO: ORA ABBATTI quando è al centro), e dopo l'abbattuta la tiene al centro ancora 2,5 s, come con la chiamata. Sul telefono il pulsante si chiama RANDA AL CENTRO e diventa arancione, ORA ABBATTI, quando la randa è al centro; con le vele manuali sparisce (la randa la cazza l'allievo), e l'8 ricorda solo di cazzarla (Q). Senza l'8 il boma passa di colpo: è un'abbattuta involontaria.
    - Prima con la voce spenta l'8 non faceva niente e, con le vele automatiche, ogni abbattuta usciva involontaria: l'unico modo era passare alle vele manuali.
  - Un'abbattuta è involontaria quando il boma passa con la randa lascata più di metà (scotta oltre 0,45): conta la randa, non se l'abbattuta era stata chiamata.
  - Riaccesa torna com'era: col microfono acceso se lo era, e con la scelta del menu. Nel menu: SÌ, SÌ MA SENZA L'ISTRUTTORE A VOCE (parla solo l'equipaggio), NO. La scelta resta per le volte dopo.
- **Chiamata della manovra:** sul computer 9 per «pronti a virare?» e 8 per «pronti ad abbattere?». Sul telefono ci sono due pulsanti, PRONTI AD ABBATTERE? e PRONTI A VIRARE?, sempre tutti e due: si può abbattere anche partendo dal traverso. Stanno sopra i pulsanti in basso a destra; con le vele manuali vanno in basso, accanto a CAZZA e LASCA.
  - Prima c'era un pulsante solo, che diventava "abbattere" solo oltre i 90° dal vento: di bolina o al traverso l'abbattuta non si vedeva.
  - Dopo 1,2 s l'equipaggio risponde «pronti!»: in virata chi sta al fiocco, in abbattuta chi sta alla randa. Sul telefono il pulsante diventa arancione: PRONTI! ORA VIRA.
  - Quando la prua comincia a girare (più di 5° al secondo nel verso giusto) il timoniere dice «viro!» o «abbatto!».
  - Abbattuta chiamata con le vele automatiche: al «pronti!» chi sta alla randa la cazza al centro e il boma passa piano. Senza chiamata la randa resta lascata e il boma passa di colpo, come prima.
  - Con le vele manuali la randa al centro va cazzata a mano: lo ricorda il messaggio.
  - Mentre la randa si cazza l'istruttore non dice più "randa troppo cazzata". Dice "randa al centro: ora poggia e abbatti" (o di cazzarla, con le vele manuali).
  - La chiamata vale 20 s, poi scade.
- **Comandi a voce, col microfono:** l'icona del microfono accanto all'altoparlante lo accende. Verde vuol dire che ascolta; giallo che si sta accendendo o aspetta un tocco; barrato che è spento. La scelta resta per le volte dopo. L'elenco è anche nell'aiuto (H).
  - **Chiamate:** «pronti a virare?», «pronti ad abbattere?»; dopo il «pronti!» dell'equipaggio «viro!», «abbatto!». Vale quello che si dice, anche in un'andatura diversa. Detto prima del «pronti!», l'istruttore dice di aspettare. La voce del timoniere tace, perché il timoniere è chi parla; se non si dice «viro!», basta girare la prua.
  - **Scotte:** «cazza la randa», «lasca il fiocco», «lasca un po' la randa» (metà), «cazza tutto» / «a ferro» (fino in fondo), «molla la randa» (lasca molto); senza dire la vela valgono per tutte e due. Chi dà ordini sulle scotte le vuole regolare lui: dalle vele automatiche si passa alle manuali. La scotta va dove detto alla velocità delle mani (1,4 s per un terzo di corsa), e i tasti o i pulsanti la riprendono subito. «Vele manuali», «vele automatiche».
  - **Manovre:** «vele in bando», «riprendi le scotte» · «issa lo spi», «ammaina lo spi» · «farfalla», «togli la farfalla» · «scontra la randa», «molla il boma» · «fiocco in cappa», «libera il fiocco» · «prendi una mano di terzaroli» (o «riduci la tela»), «sciogli i terzaroli» (o «più tela»).
  - **Esercizi:** «uomo a mare!» (l'equipaggio non lo ripete) · «prendi il gavitello», «molla il gavitello».
  - **Non sono interruttori come i tasti:** «vele in bando» mette in bando e non toglie, «uomo a mare» comincia l'esercizio e non lo annulla. Così un ordine ripetuto, o sentito due volte, non fa il contrario.
  - **Parole capite male:** si capiscono anche «pronti a girare», «pronti ad virare», «vira», «virò», «stramba», «strambò», «lascia la randa» e «caccia la randa». "Strambare" è una parola rara e il riconoscimento la scrive in tanti modi: «stambare», «strabare», «sdrambare», «astrambare», «alla strambata» valgono tutti. Una frase che il browser corregge mentre si parla conta una volta sola. Dal 26 dicembre il gioco dice «abbattere», più usato e corretto di «strambare»: a voce valgono tutti e due («pronti ad abbattere», «abbatto», «abbatti», anche scritti «battere»).
  - **Eco:** il microfono sente anche le voci del gioco, e l'istruttore dice frasi come «vele in bando» o «prendi una mano di terzaroli». Un comando non vale se il gioco l'ha appena detto (mentre parlava o meno di 0,8 s dopo), oppure se insieme si sentono altre parole della stessa frase. Chi ripete l'ordine dopo l'istruttore, con parole sue, viene ascoltato.
  - Sopra la barca compare per 3 secondi quello che il browser ha capito (🎤 «...»), così si vede se ha sentito male.
  - **Il riconoscimento lo fa il browser:** Safari con Apple, Chrome con Google, quindi serve la rete. Firefox non lo sa fare e il microfono resta grigio. La prima volta il browser chiede il permesso; se lo si nega, il microfono resta grigio e un messaggio dice di permetterlo nelle impostazioni.
  - **Safari** accende il microfono solo da un tocco. Se lo spegne da solo (silenzio, ritorno sulla pagina) e rifiuta di riaccenderlo, il gioco aspetta il prossimo tocco o tasto, senza scambiarlo per un permesso negato. Dopo un silenzio il microfono si riaccende da solo, più piano se continua a fermarsi subito.
- **Se non si avvisa**, l'equipaggio protesta: «ehi, avvisa quando viri!», «attenti al boma!» se il boma passa di colpo, «aspetta, non eravamo pronti!» se si vira prima della risposta. Se si chiama una manovra e si fa l'altra: «ma non si virava?» o «ma non si abbatteva?». Con gli aiuti c'è anche il messaggio dell'istruttore.
  - Non contano le vele che passano da sole: quasi fermi (sotto 1 nodo), in bando, arrivando sul gavitello o quando la cappa finisce.
- **L'equipaggio grida anche** «uomo a mare!» quando parte l'esercizio e «preso!» quando il salvagente o il gavitello sono a bordo.
- **L'istruttore dice a voce:**
  - gli avvisi importanti: urti, secca, straorzata, abbattuta involontaria, boe, salvagente e gavitello presi, manovre rifiutate. Non ripete invece i comandi dati dall'allievo (vele in bando, spi issato...);
  - con gli aiuti, il primo consiglio quando cambia, solo se è un errore, un avviso o un'istruzione degli esercizi. Non lo ripete finché resta quello, né se torna entro 20 s, e tra una frase e l'altra lascia 4 s;
  - i comandi degli esercizi ("ora orza prua al vento", "ora lascia andare le scotte") li dice subito e interrompe qualunque altra frase;
  - tace mentre la barca gira, dalla chiamata della manovra fino a 4 s dopo la virata: in virata la prua passa apposta dall'angolo morto.
- **Precedenze:** l'equipaggio interrompe l'istruttore. Le frasi vecchie si lasciano cadere (un «viro!» dopo la virata non serve).
- **Testi letti a voce:** in minuscolo e senza i tasti; i tempi diventano "1 minuto e 25 secondi" e le distanze "24 metri".
- **Si spengono** anche con l'altoparlante (tasto M), insieme agli altri suoni. Col menu, in pausa e in moviola tacciono.
- **Telefono:** Safari fa partire la voce solo dopo un tocco; la sblocca il tocco di "uscire in mare".
- **Prove:** la sequenza della virata e dell'abbattuta chiamate, le proteste, la scadenza e i testi.
  - Col microfono: 45 frasi capite, una frase che cresce e si corregge (come fa Safari), l'eco dell'istruttore che non comanda, il rifiuto senza tocco, la chiamata detta a voce senza la voce del timoniere, il «viro!» prima del «pronti!», «molla la randa» che passa alle vele manuali.
  - Nel browser il percorso completo è stato provato con un riconoscitore finto, una decina di comandi di fila; quello vero non si può provare senza parlare.
  - Un pilota che obbedisce solo a ciò che sente, con mezzo secondo di reazione, prende il gavitello con 10 nodi (orza a 24 m) e con 20 nodi e una mano (orza a 11 m), negli stessi tempi del pilota che legge i consigli.
  - Prima che i comandi urgenti si dicessero subito, con 20 nodi orzava 2-3 m troppo tardi.

## Fiocco in cappa
- **Comandi:**
  - U sul computer, FIOCCO IN CAPPA sul telefono (di bolina e al traverso, non con lo spi su);
  - di nuovo per liberarlo (LIBERA FIOCCO).
- **Cosa fa il tasto:** solo il fiocco. Viene cazzato e strozzato sopravento, il vento lo prende dalla parte di fuori e spinge la prua sottovento.
- **Cosa fa l'allievo:**
  - passa alle vele manuali (T) e lasca la randa;
  - mette il timone all'orza.

  L'istruttore lo guida passo passo.
- **Il risultato:**
  - con la randa a metà e il timone all'orza di 10-15° la barca si ferma a circa 60° dal vento;
  - con 10 nodi avanza a circa 1 nodo e scarroccia di 0,4; con 20 nodi avanza a 1,5 e scarroccia di circa 1;
  - con troppo timone, quando la barca ha ancora abbrivio, vira: prima di mettersi in cappa bisogna rallentare;
  - col fiocco a collo la barca fatica a passare il vento; se vira, la cappa finisce.
- **Correzione di fisica fatta insieme alla cappa.** La resistenza indotta della chiglia spingeva sempre indietro e a bassa velocità cresceva senza limite: da fermi o andando indietro la barca rinculava troppo. Ora si oppone sempre al moto e ha un limite. Alle velocità normali non cambia niente; la retromarcia con la randa scontrata ora è di 1-1,3 nodi.

## Spinnaker
- **Comandi:** E sul computer, ISSA SPI / AMMAINA SPI sul telefono (il pulsante compare dal traverso in giù).
- **Issata e ammainata:**
  - si issa solo oltre gli 80° dal vento: in 8 secondi lo spi sale lungo l'albero, il tangone va sopravento e il fiocco si avvolge sullo strallo;
  - ammainandolo (6 secondi) il fiocco si srotola.
- **Regolazione:**
  - lo regola l'equipaggio: con la randa automatica o manuale si pensa solo al timone e alla randa;
  - quando la barca sbanda, chi è alla scotta lo lascia per scaricarlo, ma solo fino a un certo punto.
- **Si chiude e sbatte:**
  - se si orza troppo (sotto circa 60° di vento apparente): l'istruttore dice di poggiare o ammainare;
  - con le vele in bando.
- **Abbattuta:** il tangone passa dall'altra parte e per 4 secondi lo spi lavora male.
- **Straorzata:**
  - con troppo vento al lasco la barca sbanda oltre i 40°, il timone non tiene e la barca va all'orza da sola;
  - con 20 nodi o più al lasco l'istruttore avvisa del rischio.
- **Istruttore:**
  - in poppa suggerisce di issare lo spi;
  - prima della boa di poppa ricorda di ammainarlo, perché poi si risale di bolina.
- **Disegno:**
  - spi giallo con la fascia blu, SPORTACTION.IT e il logo su un disco bianco;
  - nella rosa del vento è un arco giallo davanti alla prua.

## Telefono e tablet
Si riconoscono da soli (schermo touch) e si usano in orizzontale; in verticale compare l'invito a girare il dispositivo.
- **Barra del timone** in basso a sinistra: si trascina il dito e la barra resta dove la si lascia; il centro la raddrizza. Con "barra reale" si spinge al contrario, come sulla barca.
- **PRONTI A VIRARE?** (o AD ABBATTERE?) sopra i pulsanti delle manovre in basso a destra: vedi "Voci a bordo".
- **CAZZA / LASCA** in basso a destra, per randa e fiocco, si tengono premuti. Compaiono solo con le vele manuali; la barretta arancione mostra quanto è cazzata la scotta e la tacca verde la regolazione giusta.
- **Pulsanti in alto:**
  - ☰ apre il menu (vento, raffiche, Ora o Sover, timone, barca, aiuti, voci);
  - VISTA, VELE AUTO/MAN., RIDUCI/AUMENTA, LEZIONI GUIDATE, MOVIOLA, PAUSA;
  - VOCE SÌ / VOCE NO accende e spegne la modalità vocale (vedi "Voci a bordo");
  - NASCONDI TASTI toglie tutti i pulsanti e lascia barra e strumenti; al suo posto resta MOSTRA TASTI, che li rimette.
  - Rispondono quando si alza il dito, anche mentre un altro dito tiene la barra (`tap` in main.js): il "click" del secondo dito sull'iPhone può non arrivare.
- **Scena:** un dito gira intorno alla barca, due dita avvicinano o allontanano.
- **Telefono:** gli strumenti sono ridotti; toccandoli si vedono tutti i dati (intanto mappa e consigli si nascondono).
  - In alto dati, pulsanti e rosa del vento; a sinistra la mappa con i consigli accanto, sopra la barra; a destra filetti e manovre. Nella rosa le frecce sono R (vento reale) e A (apparente).
  - I pulsanti in alto stanno su due file da cinque, uguali su telefoni e tablet.
  - Con le vele manuali le manovre si dispongono in griglia accanto a CAZZA e LASCA, e i filetti salgono di fianco alla rosa.
  - Tutto resta dentro i margini della tacca e della barra Home. Il menu è su due colonne e sta intero nello schermo; TORNA AL MENU e CHIUDI sono sempre in alto a destra.
- **Tablet:** lo schermo è come sul computer.
- **Grafica più leggera:**
  - ombre, riflessi, acqua e alberi vicini semplificati;
  - se i fotogrammi scendono sotto 40 al secondo, la risoluzione cala da sola, e risale quando il dispositivo ce la fa.
- **Schermo intero:**
  - su Android e iPad si passa a tutto schermo quando si esce in mare;
  - sull'iPhone serve "Aggiungi a schermata Home" (icona con le vele nere), poi si apre come un'app.
- **Per provare la versione touch sul computer:** aggiungere `?touch=1` all'indirizzo (`?touch=0` la toglie).

## Provarlo sul proprio computer
Serve un piccolo server web, perché i browser non caricano i dati da un file aperto con doppio clic:
```
cd "Gaming/Web/Scuola Vela"
python3 serve.py
```
(`python3 -m http.server` a volte rifiuta qualche file, perché tiene in coda solo 5 richieste.)
Poi si apre http://localhost:8765 nel browser.

## Pubblicarlo
Prima di ogni pubblicazione si lancia `python3 tools/versione.py`.
- Aggiunge a `index.html` un timbro di versione (un'impronta del codice) sugli indirizzi di foglio di stile e moduli.
- Così i browser scaricano subito i file nuovi invece di riusare quelli in memoria: GitHub Pages li fa tenere per 10 minuti.

È un sito statico: basta copiare tutta la cartella su un qualsiasi hosting, oppure in una sottocartella del sito Sportaction. Pesa circa 3 MB in tutto:
- three.js 0,7 MB;
- dati del lago 2,2 MB;
- codice e pagina il resto.

Non usa servizi esterni.

## Prove automatiche
```
node test/selftest.mjs
```
Controlla polare, virata, prua al vento, abbattuta, bilanciamento, secche, giro delle boe, moviola, uomo a mare, gavitello, chiamata delle manovre e voci.

## Dati
Quelli del Lago d'Iseo (`data/`) sono preparati da `Gaming/Mac/Scuola Vela/tools/export_web.py`, a partire da quelli della versione Mac. Quelli del Lago di Como (`data/dongo/`) da `tools/prepara_lago.py`, che fa tutto in un colpo solo per un luogo qualsiasi (elencato in `PLACES` dentro lo script):
```
python3 tools/prepara_lago.py dongo CARTELLA_CACHE [TCI.tif ...]
```
Le immagini TCI.tif (Sentinel-2 a colori veri) servono quando il server EOX non risponde; per leggerle ci vuole `tifffile` con `imagecodecs`.

Fonti:
- contorno ed edifici © OpenStreetMap contributors (ODbL);
- Iseo: Sentinel-2 cloudless 2016 di EOX IT Services, s2maps.eu (CC BY 4.0, dati Copernicus);
- Como: dati Copernicus Sentinel-2 modificati (2022-2025), dall'archivio pubblico su AWS (earth-search.aws.element84.com);
- quote Terrarium (AWS Open Data).

I crediti compaiono in basso a destra nella pagina, con le foto del lago scelto.
