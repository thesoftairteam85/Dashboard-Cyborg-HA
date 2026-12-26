# Changelog

Tutte le modifiche rilevanti a questo progetto sono elencate qui, più recenti
in cima. Formato libero, in italiano, pensato per un riepilogo rapido prima
di aggiornare via HACS — non un changelog automatico.

## [0.85.0] - 2026-12-26

«Mi piacerebbe che ogni utente possa scegliere quale stile avere in Cyborg.
Quella attuale la chiamerei Hacker; sarebbe bello qualcosa di caldo e
morbido.» Poi, guardando la 0.84.0: «**lo stile è sempre lo stesso, il font e il
formato… hai cambiato solo colore!**» — «a Natale pensavo di vedere neve,
albero, Babbo Natale» — «di default rispetta il periodo: Natale fino al 7
gennaio, da lì si rimette Hacker; poi Pasqua, San Valentino… con una
settimana di anticipo, e sparire il giorno dopo».

### Perché la 0.84.0 cambiava solo colore

Aveva ragione. Il carattere "arrotondato" del Camino era `ui-rounded`, che
esiste solo sugli Apple: su Windows e Android ricadeva sullo **stesso
carattere** di Hacker. E la forma cambiava di qualche pixel di raggio. Uno
stile deve riconoscersi da lontano, non al confronto.

### Cinque stili, ognuno con carattere, forma e decorazioni sue

- **Hacker** — identico a prima, pixel per pixel: le 513 prove visive di
  prima passano senza ritocchi.
- **Camino** (caldo e morbido) — carattere tondo *Cy Rounded* ovunque,
  etichette in minuscolo invece del maiuscolo da terminale, titoli grandi e
  pieni; card "a cuscino" senza bordo né barra laterale, raggio 28, ombre
  morbide; pulsanti e schede a pillola; icone dentro un tondo.
- **Natale** — titoli nel carattere natalizio *Cy Natale*, testi in serif;
  lucine colorate che si accendono e spengono sopra la testata; il
  **cappello di Babbo Natale** sull'icona; una **cartolina** con cielo
  stellato, luna, **albero** con palline, lucine e stella che pulsa,
  **regali**, **pupazzo di neve**, casetta col camino che fuma e la **slitta
  di Babbo Natale con le renne** (Rudolph col naso rosso) che passa davanti
  alla luna e prende quota; **neve a fiocchi** che cade dietro le card; card
  innevate in cima, con la barra a bastoncino di zucchero; agrifoglio
  accanto ai titoli e ghirlanda di lucine al posto della riga di sezione.
- **San Valentino** — titoli in corsivo *Cy Script*, rosa e vino, ghirlanda
  di cuori che battono, cuori che salgono sullo sfondo, cartolina di una sera
  in città con albero di cuori, lampione, panchina e palloncini a cuore che
  salgono.
- **Pasqua** — pastello, bandierine sopra la testata, petali che cadono, le
  orecchie da coniglio sull'icona, cartolina di un prato all'alba col sole
  che gira, cesto di uova decorate, coniglietto, pulcino, tulipani,
  margherite e farfalle che volano.

Tutto disegnato qui (SVG), nessuna immagine scaricata. I quattro caratteri
sono **inclusi nel pacchetto** (`www/fonts`, 160 KB in tutto, licenze OFL e
Apache accanto): niente CDN, funzionano anche senza internet. Per le licenze
con *Reserved Font Name* il nome interno dei file è stato cambiato (`Cy
Serif`, `Cy Script`, `Cy Natale`, `Cy Rounded`), come la OFL chiede per una
versione modificata (il sottoinsieme latino lo è).

### Le feste arrivano da sole

Di serie lo stile segue il calendario: **una settimana prima** della festa
arriva, **il giorno dopo** se ne va.

| Festa | Quando |
|---|---|
| Natale | dal 18 dicembre all'Epifania (il 7 gennaio torna Hacker) |
| San Valentino | dal 7 al 14 febbraio |
| Pasqua | dalla domenica delle Palme a Pasquetta (calcolata ogni anno: 21–29 marzo 2027, 9–17 aprile 2028) |

Nel pannello **STILE** ognuno sceglie lo **stile di tutti i giorni** e se
tenere **Feste automatiche** (acceso di serie). Chi le spegne tiene il suo
stile anche a Natale. Toccando una festa la si sceglie come stile di tutti i
giorni, anche fuori stagione. Nella Struttura l'amministratore decide lo
stile predefinito e le feste per chi non ha ancora scelto.

### Per utente

La scelta si salva in Home Assistant con `frontend/set_user_data` (verificato
su core 2026.12.2: vale anche per chi non è amministratore) e si ascolta con
`frontend/subscribe_user_data`: segue l'utente su ogni dispositivo **nello
stesso istante**. Nessuno deve salvare la dashboard.

### Come è fatto

- Uno stile ridefinisce sul pannello le variabili di Home Assistant che il
  CSS usa già, più `--cy-mono` (168 punti) e `--cy-glow` (27), e sopra mette
  le sue regole di forma. Hacker non ne ridefinisce nessuna.
- I colori delle sezioni si traducono nello stile (`cyStyleAccent`, OKLab)
  senza toccare il dato salvato.
- Il foglio degli stili è adottato una volta dalla radice del pannello; i
  caratteri nel **documento**, perché Chrome ignora le `@font-face` dentro uno
  shadow root (e dentro Home Assistant il pannello vive lì).
- Il pannello ricostruisce il suo HTML a ogni stato nuovo, e un elemento
  ricreato fa ripartire le sue animazioni: la slitta sarebbe tornata indietro
  ogni due secondi. Ogni animazione delle scene ha un **ritardo negativo
  calcolato sull'orologio** (`cyFase`), così riprende esattamente da dov'era.
- Neve, cuori e petali muovono solo `transform` (scheda grafica, non
  processore: conta su un tablet da parete); si fermano col movimento ridotto
  del sistema e con le animazioni spente della dashboard.

### Prove

- **Leggibilità**: per ogni stile si misura il contrasto di ogni testo delle
  card, e nessuno può averne più sotto 3:1 di Hacker. Nata da un difetto vero
  (nella prima stesura del Camino i pulsanti dell'allarme erano scuri su scuro, 1,06):
  reinserito, la prova cade.
- **I caratteri sono caricati davvero** (`document.fonts.check`), non solo
  dichiarati.
- **La slitta è sempre dove dice l'orologio**, anche dopo un ridisegno:
  togliendo lo sfasamento la prova cade (12 secondi di scarto).
- **Calendario**: i bordi di ogni finestra, giorno per giorno, compresa la
  Pasqua che cambia data.
- **Date fisse nelle prove**: dal momento che lo stile di serie dipende dal
  giorno, la suite visiva e quella del pannello girano su una data fuori da
  ogni festa (una prova lanciata a Natale cambiava esito: è successo).
- Visiva 513 → **555**, frontend 1776 → **1816**, schema esteso.

## [0.84.1] - 2026-12-26

### Corretto
- **Notifiche**: i comandi silenziosi per l'app del telefono (richiesta di
  posizione, pulizia dei badge, aggiornamento dei widget...) non vengono piu'
  registrati come avvisi, e quelli gia' in elenco spariscono all'avvio.

## [0.84.0] - 2026-12-25

«Mi piacerebbe che ogni utente possa scegliere quale stile avere in Cyborg.
Quella attuale la chiamerei Hacker; sarebbe bello qualcosa di caldo e
morbido» — «tipo una adesso potrebbe avere lo stile natalizio».

### Tre stili, uno per utente

- **Hacker** — quello di sempre, identico: neon su nero, etichette da
  terminale, bagliori. Tutte le 513 prove visive di prima passano senza
  ritocchi.
- **Camino** — caldo e morbido: caramello su legno scuro, crema per il
  testo, angoli tondi, pulsanti a pillola, ombre morbide al posto dei
  bagliori, etichette in un carattere arrotondato invece che da terminale.
- **Natale** — verde abete, oro e rosso mirtillo, titoli con le grazie, un
  nastro sotto la testata e una neve leggera che cade **dietro** le card.

Il pulsante **STILE** è in testata, per tutti — anche sul tablet in modalità
chiosco, perché è una preferenza del proprio utente e non una modifica della
dashboard. Tre anteprime disegnate con i colori dello stile che
rappresentano: si sceglie guardando.

### Per utente, non per dashboard e non per browser

La scelta si salva in Home Assistant con `frontend/set_user_data` (verificato
su core 2026.12.2: vale anche per chi non è amministratore) e si ascolta con
`frontend/subscribe_user_data`. Quindi: Lisa sceglie dal telefono e il suo
stile la segue su ogni dispositivo in cui entra col suo utente, **nello stesso
istante**, senza ricaricare; il tablet del corridoio ha il suo utente e il suo
stile; nessuno deve salvare la dashboard. Per non mostrare un lampo di Hacker a
chi ha scelto il Camino, all'apertura si usa l'ultima scelta vista su quel
browser finché Home Assistant non risponde.

Chi non ha ancora scelto vede lo **STILE PREDEFINITO**, nuovo campo nella
Struttura accanto al colore tema. Se il salvataggio per l'utente fallisce, lo
stile resta applicato su quello schermo e il pannello lo dice: sugli altri
dispositivi resta quello di prima, e lasciarlo credere sarebbe peggio.

### Come è fatto

- Uno stile **non riscrive** il CSS di Cyborg: ridefinisce sul pannello le
  variabili di Home Assistant che il CSS usa già (fondo, superfici, testo,
  linee) più due sue: `--cy-mono` (il carattere delle etichette, 168 punti
  convertiti) e `--cy-glow` (l'intensità dei bagliori, 27 punti). Hacker non
  ne ridefinisce nessuna.
- I colori delle sezioni li ha scelti l'utente, ma per lo stile in cui li
  vedeva: un ciano neon in mezzo al caramello stona. Ogni stile li
  **traduce** (`cyStyleAccent`, calcolata in OKLab): il Camino li scalda e
  ne taglia la saturazione restando distinguibili fra loro, il Natale li porta
  al colore della sua tavolozza più vicino come tinta (un allarme diventa
  rosso mirtillo, una luce oro). Il dato salvato non cambia: tornando a
  Hacker i colori sono quelli di prima.
- Il nodo **Casa** del Flusso energetico negli altri stili ha il colore "casa"
  dello stile, non la traduzione del ciano: nel Natale sarebbe finito oro come
  il Solare.
- Il foglio degli stili sta **fuori** dall'innerHTML che il pannello
  ricostruisce a ogni stato: adottato una volta dalla radice che contiene il
  pannello (dentro Home Assistant è uno shadow root, e un foglio in `<head>`
  non lo raggiungerebbe). Altrimenti la neve ripartirebbe da capo ogni due
  secondi.
- La neve muove solo `transform` (lavoro della scheda grafica, non del
  processore: conta su un tablet da parete), si ferma se il sistema chiede
  meno movimento e se nella dashboard le animazioni sono spente.

### Il difetto trovato a occhio, e la prova che ora lo vede

La prima versione del Camino dava ai pulsanti un testo scuro: giusto sui
pulsanti pieni, illeggibile su quelli trasparenti — i modi dell'allarme
erano scuri su fondo scuro, contrasto 1,06. Corretto, e scritta la prova che
mancava: per ogni stile si misura il contrasto di ogni testo delle card
contro il suo fondo, e nessuno stile può avere più testi sotto 3:1 di
Hacker. Reinserito il difetto, la prova cade con l'elenco esatto dei cinque
testi.

### Prove

Visiva 513 → **535** (22 sugli stili: Hacker invariato, scelta salvata per
utente, arrivo da un altro dispositivo, neve, movimento ridotto, animazioni
spente, salvataggio fallito, stile sconosciuto, telefono). Frontend
1776 → **1801**. Schema: forma dello stile predefinito.

## [0.83.0] - 2026-12-24

- **La serratura «Accesso Claude».** Chi ha in HA un utente chiamato «Claude»
  trova un lucchetto in testata, chiuso di base: a serratura chiusa il server
  rifiuta quell'utente anche con un token valido, fa cadere le connessioni
  aperte e annulla i link firmati. La apre solo il proprietario, con due
  tocchi, per un'ora; si richiude da sola, a ogni riavvio e se Cyborg viene
  disattivato. I token non vengono cancellati, come farebbe invece Home
  Assistant disattivando l'utente. A ogni cambio parte l'evento
  `cyborg_dashboard_serratura`, che dice anche se nel frattempo sono nati nuovi
  utenti. Se un aggiornamento di HA la rende incompatibile resta chiusa.
  Provata su un Home Assistant 2026.12.3 vero (`tests/claude_lock_e2e.py`).

## [0.82.0] - 2026-12-24

- **«Attivi ora» è una tendina.** Chiusa mostra quanti dispositivi sono accesi
  e di che tipo; un tocco apre l'elenco. Nasce chiusa e lo stato resta nel
  browser, non nel documento. Una sirena che suona si vede sempre. «+N altri»
  adesso è un pulsante che li mostra tutti.
- **Lo stato dell'allarme è in testata**, su ogni pagina e nel chiosco: grigio
  non attivo, azzurro in casa, verde fuori casa, viola notte, giallo durante il
  conto alla rovescia, rosso se è scattato. Un tocco apre la centrale. Se la
  centrale non risponde dice «Non raggiungibile», mai «Non attivo».
- **Un colore solo per ogni stato**: anche la card della centrale e la riga
  nelle stanze usano la stessa tabella. Prima spento era verde e «In casa» e
  «Fuori casa» erano lo stesso azzurro.

## [0.81.1] - 2026-12-23

«Non deve vedere gli helper come dispositivi accesi.» La card **Attivi ora**
contava come prese accese anche gli aiutanti, le app di Home Assistant e le
impostazioni: su 23 voci accese, 11 non erano dispositivi.

- **Fuori da soli**: gli aiutanti (`input_boolean`), le app (piattaforma
  `hassio`), gli interruttori con `entity_category` e quelli che sono una
  funzione di un altro dispositivo — la luce infrarossa di una videocamera,
  l'autoplay di una cassa. L'ultima regola serve perché EZVIZ non dichiara la
  categoria. Una presa (`device_class: outlet`) resta sempre una presa.
- **Niente sparisce in silenzio**: nell'editor le voci scartate restano in
  elenco con scritto il perché, e l'occhio le rimette (campo `include`).
- **Spegnere tutte le prese vuole due tocchi**, e il secondo dice quante sono.
  Lo stesso pulsante spegneva anche il suono della sirena e il server della
  musica; fra le prese vere c'è quella del modem. Finché il registro non è
  caricato il pulsante non compare.

## [0.81.0] - 2026-12-23

Il trasloco a **Ghisalba**: «aggiorna la dashboard e tutte le regole
correlate, Telegram incluso». Tre cose della card Raccolta erano scritte
sul paese vecchio senza saperlo, e una non esisteva.

### Telegram ripete la card, non un secondo calendario

Le due automazioni Telegram di Martinengo leggevano il sito di Rumentologo
con un `rest_command` e cercavano parole nella pagina («organico», «carta»…).
Un secondo calendario, scritto in un altro posto, che diverge dal primo alla
prima festa — e che dopo un trasloco legge ancora il comune sbagliato.

Ora Cyborg **annuncia** l'avviso della sera prima sul bus di Home Assistant,
come evento `cyborg_dashboard_raccolta`, e un'automazione lo inoltra dove
vuoi. Cyborg non sa chi sei su Telegram e non deve saperlo; l'automazione non
sa il calendario e non deve saperlo. Una fonte sola: la card.

L'evento porta `data`, `giorno` («giovedì 24 dicembre»), `rifiuti` (i nomi
come nella card), `sigle`, `titolo`, `messaggio`, `card` e `testo` — la frase
già pronta, così chi scrive l'automazione non può ricostruirla diversa da
quella del pannello. Come prima, la sera prima di un giorno vuoto **non parte
niente**: «domani niente» ogni sera è il modo più rapido per far spegnere le
notifiche.

### Il riepilogo della domenica: `cyborg_dashboard.raccolta`

Un servizio che risponde (`SupportsResponse.ONLY`, verificato su core
2026.12.2) alla domanda «cosa esce nei prossimi N giorni?», dalle stesse
regole della card. Parametri `giorni` (1–31, default 7, a partire da domani)
e `includi_oggi`. Risponde con `ritiri` (data, giorno, rifiuti, card),
`quanti` e `testo` pronto da mandare.

### L'orario di esposizione è del comune della card

La frase «da esporre stasera, entro le 6 di domattina» era **scritta fissa**
sull'orario di Martinengo. Dopo il trasloco avrebbe dato ogni sera l'orario
del paese vecchio, con sicurezza. Ora è il campo **ESPORRE ENTRO LE** della
card; vuoto vuol dire «il comune non dà un orario» e l'avviso non se ne
inventa uno. Una card salvata prima che il campo esistesse continua a dire le
6, come prima.

E nell'editor c'è finalmente la sezione **AVVISO DELLA SERA PRIMA**: acceso/
spento, a che ora, entro che ora esporre. Fino a ieri l'orario dell'avviso
esisteva nello schema ma non c'era nessun posto dove cambiarlo.

### Lo schema importato porta le sue feste

IMPORTA UNO SCHEMA lasciava sempre le eccezioni com'erano. Giusto per uno
schema scritto a mano, sbagliato per un calendario comunale completo: le
feste **sono** parte del calendario, e importare le regole senza le feste
vuol dire importare un calendario sbagliato proprio quei giorni.

Ora: se lo schema porta `exceptions`, **sostituiscono** quelle di prima (che
parlano del calendario vecchio); se non le porta, restano le tue. Una festa
che nomina un bidone inesistente lo perde, una data impossibile non entra.
Lo schema può portare anche `remind_at` ed `expose_by`.

`MAX_WASTE_EXCEPTIONS = 120` è dichiarato ora anche nel pannello, uguale al
server, con un test che li confronta: al tetto il campo AGGIUNGI UNA DATA
sparisce e dice qual è il massimo. E il server al tetto tiene le **prime 120
date**, non le prime 120 nell'ordine in cui il browser le aveva inserite —
difetto reinserito apposta, la suite lo vede.

### Prove

- `tests/fixtures/raccolta-ghisalba.json`: i sedici giorni dal 16 al 31
  dicembre 2026 come li elenca il sito del Comune di Ghisalba, letti **da
  tutte e due** le suite (JavaScript e Python).
- `tests/raccolta_ha.test.py` (nuovo, 18): l'evento e il servizio con Home
  Assistant sostituito da controfigure sulle firme di core 2026.12.2.
  Togliendo l'`async_fire` cadono 8 asserzioni.
- `tests/waste.test.py` 23 → 35, `tests/frontend.test.js` 1724 → 1736,
  `tests/schema.test.py` esteso.
- **La CI non faceva girare `waste.test.py` né `fleet.test.py`**, scritte
  per la 0.69 e la 0.70. Una prova che la CI non lancia protegge solo chi si
  ricorda di lanciarla a mano: aggiunte, con la nuova.

## [0.80.0] - 2026-12-21

«Tutte le modifiche devono poter essere eseguite anche da cellulare: ad oggi
non è così, le card non riesco a modificarle.» Non era una difficoltà: era
**impossibile**. Misurato su uno schermo da 390×844, in modifica le card
toccabili erano **zero**.

### Il foglio che si apriva a vuoto

Su schermo stretto (sotto i 1200px) l'editor non è la colonna di destra del
desktop: è un **foglio** che sale dal basso e copre l'86% dello schermo, con
un velo scuro sopra tutto il resto. Fin qui è giusto — è il modo in cui si
configura una cosa su un telefono.

Lo sbaglio era **quando** si apriva: appena si entrava in modifica, *senza
niente di selezionato*. E un foglio aperto a vuoto non ha niente da mostrare
se non la Struttura della pagina, mentre intanto copre esattamente le card
che devi poter toccare per sceglierne una.

Da telefono quindi: tocchi MODIFICA, lo schermo si riempie di Struttura, e
sotto ci sono le tue card che non raggiungi più. L'unica via era uscire dalla
modifica. **Il foglio esiste per mostrare quello che hai scelto; aperto a
vuoto copre solo quello che devi scegliere.**

### Cosa è cambiato

- In modifica **senza niente di selezionato** il foglio e il velo non si
  aprono: le card restano in chiaro e toccabili, ognuna col suo CONFIGURA.
- Si tocca CONFIGURA su una card → il foglio sale **su quella card**.
- Chiudendolo si torna alle card, **ancora in modifica**: tre stati, non due
  (foglio Struttura aperto → si chiude; card selezionata → si deseleziona;
  niente selezionato → si esce dalla modifica).
- La Struttura della pagina — titolo, icona, tema, ordine delle pagine — non
  sparisce: ha il suo pulsante **STRUTTURA** nella barra, e si apre quando la
  chiedi tu. Il pulsante compare solo sotto i 1200px: sul desktop la
  Struttura è già nella colonna di destra, e un pulsante che apre quello che
  è già aperto è rumore.

### Le misure, non le impressioni

Il difetto è stato reinserito apposta per verificare che la prova lo vedesse:
con il foglio che si riapre a vuoto, `card toccabili: 0`, foglio 726px su 844,
velo su tutto lo schermo — e tre asserzioni rosse.

Cinque nuove asserzioni per il foglio, e tre per lo scenario che aveva
descritto a parte: telefono, editor del Flusso energetico, AGGIUNGI CARICO,
si cerca «presa» digitando tasto per tasto, si sceglie, e poi arrivano **dieci
stati di fila in due secondi** come in una casa vera. L'entità scelta non si
toglie per nessuno dei dieci giri e il foglio resta su quella card.
`tests/visual/shoot.js`: 505 → **513** asserzioni.

## [0.79.0] - 2026-12-06

«Carico sulla dashboard la presa ufficio, me la salva, e dopo un po' me la
toglie. È la terza volta.» Non era un'impressione: era un **tetto fisso a
otto**, applicato dal server e ignoto al pannello.

### Il nono carico

In `core/schema.py` i carichi del Flusso energetico finivano in un `[:8]`
scritto a mano, senza nome e senza commento. Nel frontend il pulsante
**AGGIUNGI CARICO** non aveva **nessun** tetto.

Quindi: si aggiunge il nono, l'editor lo mostra, il salvataggio va a buon fine
senza un errore — e al caricamento dopo non c'è più. Sempre **l'ultimo
aggiunto**, perché il taglio tiene i primi otto in ordine di lista. Oscar ne
ha nove: Lavatrice, Elettrodomestici DX, Lavastoviglie, Bagno, Elettrodomestici
SX, Phon, Asciugatrice, Microonde e **Ufficio**. Spariva sempre Ufficio.

**Un tetto applicato in un posto e ignoto all'altro non è un limite: è una
trappola.** Il difetto non è il numero otto, è che i due lati non si
parlavano.

### Cosa è cambiato

- `MAX_FLOW_DEVICES = 16`, dichiarato in `core/schema.py` **e** in
  `cyborg-dashboard.js`, con scritto in entrambi che i due numeri devono
  restare uguali.
- Al tetto il pulsante AGGIUNGI CARICO **sparisce** e al suo posto c'è scritto
  qual è il massimo e cosa fare. Un pulsante premibile oltre il limite accetta,
  salva e lascia che il server butti via in silenzio.
- Il rilevamento automatico dalla Dashboard Energia usava anche lui un `8`
  scritto a mano: ora usa la costante.

### Un test che verificava il difetto

`tests/schema.test.py` conteneva `assert len(f["devices"]) == 8`. Non era un
test sbagliato per distrazione: era la fotografia del comportamento, scattata
senza chiedersi se quel comportamento fosse giusto. Ora dice `== 13` su 13
righe buone — *non si taglia niente* — e una riga nuova legge
`MAX_FLOW_DEVICES` dal **frontend** e lo confronta con quello del server: se
qualcuno ne cambia uno solo, la suite cade.

Nella suite visiva: nove carichi si disegnano tutti e nove, a nove il pulsante
c'è ancora, al tetto sparisce e compare la frase. Il massimo lo legge dal
sorgente, non è scritto a mano nel test.

### L'altro difetto: non l'ho trovato

«Apro la card, voglio modificare, e se non clicco per pochi secondi la
schermata si resetta o addirittura si chiude.» **Non sono riuscito a
riprodurlo**, e non spaccio una modifica a caso per una correzione.

Provato e misurato: dodici stati di fila sull'editor del Flusso con la ricerca
aperta — scorrimento fermo a 400, editor aperto, selezione intatta, nessun
errore. Prima, con la card Sistema, dieci stati da computer e da telefono:
stesso esito. Escluso anche che il server riscriva la dashboard da solo: gli
unici due scrittori sono il salvataggio dal pannello e il modulo delle
rinomine, e quello si attiva solo su una rinomina vera (l'ultima raffica è del
18 novembre).

Resta da capire, e serve un dato che qui non ho.

- frontend 1724, visiva **505**, pannello 28, raccolta 23, impianti 49,
  consumi 8, rinomine 26, websocket 23, rilascio 10

## [0.78.1] - 2026-11-28

### La diretta delle videocamere non va piu' a scatti

La «diretta» della card Videocamere usava `camera_proxy_stream`, l'MJPEG di
Home Assistant. Una camera che non ha un MJPEG proprio (EZVIZ, qualunque RTSP)
lo produce cosi': chiede un fermo immagine, lo manda, ne chiede un altro, e
per ogni fermo immagine parte un ffmpeg che si collega alla telecamera,
aspetta un fotogramma e muore. Uno o due secondi a fotogramma: la diretta a
scatti.

- **Il flusso vero.** Le camere che dichiarano `STREAM` ora usano il lettore di
  Home Assistant stesso (la sua card «picture-entity» in vista live): WebRTC
  tramite go2rtc, circa mezzo secondo di ritardo, oppure HLS. Il fotogramma
  singolo resta solo per le anteprime.
- **Ripiego.** Se la camera non dichiara `STREAM`, o il lettore non e'
  disponibile, si torna all'MJPEG di prima, una volta sola.
- **Un solo flusso.** Finche' il lettore nativo non e' montato non parte
  nemmeno l'MJPEG: due flussi sulla stessa camera erano un doppio carico.
- **Niente ridisegni sotto la diretta.** Un ridisegno della card ricostruiva
  tutto l'HTML e riavviava il video ad ogni stato nuovo. Finche' la diretta e'
  aperta la card dietro non si ridisegna (e' scurita e coperta); il lettore
  continua a ricevere `hass`. Alla chiusura la pagina si aggiorna.

Test: frontend 1724 (6 nuovi: lettore nativo, ripiego, niente ridisegno,
camera senza STREAM).

## [0.78.0] - 2026-11-25

«Quando configuro una card, se vado giù col cursore dopo un po' torna in
alto.» Non era lo scorrimento: erano i **cursori**.

### Tre cursori ridisegnavano tutta la pagina a ogni movimento

In `[data-view-prop]` il ramo di fallback era `else apply()`. Tre cursori della
mappa — **altezza muri**, **spessore muri**, **distanza fra i piani** — cadevano
lì e facevano un render **completo** a ogni evento `input`: misurato,
**venti passi di trascinamento = venti ridisegni**.

Due conseguenze, e la seconda è quella che si vedeva:

1. l'`<input>` viene distrutto e ricreato **sotto il dito**, quindi il
   trascinamento si interrompe da solo;
2. quei tre valori cambiano l'**altezza della mappa**, quindi cambia l'altezza
   della pagina. Il ripristino dello scorrimento viene tagliato sulla nuova
   altezza e la vista salta in cima. È il *«dopo un po' torna in alto»*.

### La regola c'era già, scritta in quattro posti, e in uno era sbagliata

Gli altri cursori la rispettavano, con tanto di commento: *«onchange sul
rilascio: quello salva e ridisegna tutto»*, *«un render completo qui
sostituirebbe il cursore che si sta tenendo premuto»*. Dal vivo si aggiorna
solo ciò che costa niente — una variabile CSS, il numero nell'etichetta — e si
salva al rilascio.

Ora vale per tutti. I numeri nelle etichette della camera hanno un bersaglio
(`data-view-lab`) che segue il cursore: senza, il numero resterebbe fermo
durante il trascinamento e il cursore sembrerebbe rotto — ed è così che si
finisce per rimettere il ridisegno.

### Lo stesso difetto, nascosto, nella pianta di fondo

`[data-underlay-prop]` muoveva l'immagine dal vivo **se la trovava**, e
altrimenti cadeva su `this._touch()`. Quando `.fp-underlay` non è nel documento
— per esempio perché il robot non ha ancora pubblicato la mappa — ogni pixel di
trascinamento faceva un render intero. Senza immagine da muovere ora non si
muove niente: si aspetta il rilascio.

### Cosa ho escluso, con misure

Prima di trovarlo ho provato a riprodurre lo scorrimento che salta, e **non si
riproduce**: dieci stati di fila da computer e da telefono lasciano l'editor
esattamente dove sta. Quelle tre asserzioni restano nella suite, perché ora
coprono una strada che prima non guardava nessuno.

Escluso anche il `ResizeObserver` dell'impaccamento (richiama solo la misura,
mai un render) e il timer «torna a casa» del chiosco (`_isKiosk()` è vero solo
per gli utenti non amministratori).

### Verifica

Quattro asserzioni nuove che contano i **ridisegni**, non guardano una
schermata: zero durante venti passi, l'etichetta che segue, **uno** al
rilascio, e l'editor fermo. Rimesso `else apply()`, la suite cade con
`{"durante":20,"dopo":21}`.

Da dire con onestà: nel banco di prova il salto dello scorrimento non si vede
nemmeno col difetto rimesso, perché la finestra è più corta della pagina vera.
Quello che il test misura è la **causa** — i venti ridisegni — non il sintomo.

- frontend 1713, visiva **500**, pannello 28, raccolta 23, impianti 49,
  consumi 8, rinomine 26, websocket 23, rilascio 10

## [0.77.1] - 2026-11-25

### Un clic su un sensore apre il sensore, non la centrale

Toccando una riga dell'elenco sensori della card Allarme si apriva prima il
pannello di Alarmo (disattiva, in casa, fuori casa). Il clic della riga saliva
fino alla card, che apriva anche i propri dettagli, coprendo quelli del sensore.
Ora la card ignora i clic che hanno gia' un gesto proprio (`data-more-info`,
`data-toggle-entity`); il resto della card apre la centrale come prima.

Test: scena visuale su DOM vero (un solo evento «dettagli» per clic; provato
che fallisce senza la correzione).

## [0.77.0] - 2026-11-25

### Nuova card «Consumi per dispositivo»: chi ha consumato, e quando

Nata da una domanda di Oscar: «stanotte alle 3 il contatore segnava 3 kW, chi
e' stato?». La card Andamento disegna una linea per grandezza: le linee si
incrociano, non si sommano, e quello che nessuna presa misura non compariva.

- **Il generale e' la pila.** I carichi misurati sono impilati uno sopra
  l'altro e in cima c'e' **«Non misurato»** = generale meno somma dei carichi.
  Sui dati veri della notte del 24/11: asciugatrice 01:40-04:05 (1,5 kWh) e
  uno spunto di 2,26 kW alle 03:05 che nessuna presa vedeva.
- **Zoom trascinando**, come lo Storico di Sentinella; doppio clic o «Togli
  zoom» per uscire. Lo zoom **rilegge** i dati al passo giusto, non ingrandisce
  le medie: fino a 3 ore storico grezzo (lo spunto vero), fino a 3 giorni
  statistiche a 5 minuti (solo dentro la loro vita: il recorder le cancella
  dopo `keep_days`, e un grafico vuoto direbbe «nessun consumo»), poi orarie
  e giornaliere. La card dice a parole quale risoluzione sta usando.
- **Mirino**: fermandosi su un istante, il generale, il suo picco
  nell'intervallo e ogni carico che stava consumando.
- **Eventi riconosciuti** sopra il grafico: cicli dei dispositivi con orario e
  kWh, picchi non misurati, lunghi tratti di «Non misurato». Toccarli porta lo
  zoom li'. I picchi brevi ripetuti si raggruppano in una riga sola.
- **Legenda con i kWh** del periodo e la quota di ciascuno; ogni voce si
  accende e si spegne. Il picco del generale resta tratteggiato.
- Contatore e prese si **scelgono** nell'editor: la card propone i candidati
  (contatore dal nome, prese dal pannello Energia), non li applica (vincolo 7).
  Fino a 12 carichi; un carico nidificato dentro un altro scelto non viene
  contato due volte.
- SVG scritto a mano alla larghezza vera, decimali dell'asse presi dal passo,
  nessuna libreria, nessuna animazione.

Test: `frontend077` 59, `consumption` 8, visiva `consumi.js` 21 (scene
90-95); suite esistenti invariate e verdi.

## [0.76.0] - 2026-11-25

### Anteprime delle videocamere: piccola, media, grande

In Sicurezza una videocamera sola si vedeva minuscola, in Stanza enorme. La
card Videocamere usava `auto-fill` con colonne da 168 px: su una card larga
crea colonne vuote e lascia l'unica camera in una sola di esse.

Nuova scelta nell'editor, **GRANDEZZA ANTEPRIME**:

- **Piccola** — la griglia fitta di prima, per tante camere su un tablet.
- **Media** (predefinita) — una camera fino a 560 px, centrata; due
  affiancate finché ci stanno.
- **Grande** — tutta la larghezza, come nella card Stanza.

Lo schema riporta a «media» un valore sconosciuto.

## [0.75.1] - 2026-11-25

### I nomi dei due stati li scegli tu, e «a riposo» non esiste piu'

Un contatto SONOFF senza `device_class` (ZHA lo lascia cosi') compariva come
«a riposo»: su una porta non vuol dire niente.

- **Nomi scelti da te.** Nell'editor della card, «NOMI DEGLI STATI»: per ogni
  sensore due caselle, ON e OFF (ad esempio «Porta aperta» / «Porta chiusa»).
  Vuoto = nome automatico, mostrato in grigio come suggerimento. Il colore non
  cambia: l'attenzione segue lo stato vero, non la parola. Un sensore che non
  risponde dice sempre «non risponde». Salvati nella card (`zone_labels`,
  max 40 caratteri, validati dallo schema).
- **Senza classe e senza nome scelto: ON / OFF**, lo stato com'e', invece di una
  parola inventata.
- **Il tipo dato in Alarmo fa da ripiego.** Se in Alarmo hai detto che il
  sensore e' una porta, una finestra, un movimento o una manomissione e Home
  Assistant non ha la classe, la card usa quel tipo: la porta chiusa si legge
  «chiuso» da sola. La `device_class`, quando c'e', vince; il tipo «other» non
  inventa nulla.

Test: frontend 1713, schema, visual.

## [0.75.0] - 2026-11-24

### La card Sicurezza elenca ogni sensore e dice cosa fa per l'allarme

Prima la card scriveva «N sensori, tutto a posto»: una porta chiusa, un
movimento che l'allarme ignora e un sensore che Alarmo non conosce
apparivano uguali. Adesso ogni sensore e' una riga con **due** risposte:

- **com'e' il contatto**, con parole del sensore: aperto / chiuso,
  movimento / nessun movimento, integro / manomesso, asciutto / bagnato;
- **che cosa fa per l'allarme**: attivo, non attivo nella modalita' corrente
  («non attivo in In casa»), sempre attivo, escluso, disattivato in Alarmo,
  non gestito da Alarmo. A centrale disarmata dice in quali modalita' si
  attivera'.

In cima stanno i sensori che chiedono attenzione (guasti, aperture, esclusi,
non gestiti). La riga di sintesi dice quanti sensori l'allarme sta usando
davvero, non «tutto a posto».

- **Dove lo legge.** Dal comando websocket `alarmo/sensors` di Alarmo (non e'
  riservato agli amministratori: funziona anche con l'utente del chiosco) e
  dagli attributi del pannello (`arm_mode`, `bypassed_sensors`). Si attiva
  solo se il pannello ha la firma di Alarmo; su altre centrali la lista
  mostra il solo stato fisico e non parte alcuna chiamata. Rilettura al piu'
  ogni 30 s, solo mentre la card e' disegnata.
- **Onesta'.** Se Alarmo non risponde la card lo dice, non mostra ruoli
  inventati.
- **Niente si perde.** Un sensore che Alarmo protegge ma la cui classe non e'
  fra quelle note compare comunque (solo in modo automatico: un elenco scelto
  a mano resta quello che hai scelto).
- Il sensore di movimento e di presenza erano gia' fra le classi riconosciute.

Test: frontend 1700, visual 489 (scena nuova «79b»).

## [0.74.0] - 2026-11-18

Dopo il trasloco: rinomine, stanze nuove, una casa vecchia rimasta dentro HA.
Tre cose chieste da Oscar e un difetto trovato strada facendo.

### Una rinomina in Home Assistant non rompe piu' la plancia

Il dashboard salva gli entity_id. Home Assistant li lascia rinominare ma non
avvisa chi li usa: dopo il trasloco la card Monitoraggio mostrava
`sensor.lavatrice_potenza` scritto in chiaro con «—» accanto, e duecento
rinomine in arrivo avrebbero fatto lo stesso su mezza plancia.

Nuovo `core/renames.py`: ascolta `entity_registry_updated` (verificato su core
2026.11.1: `old_entity_id` c'e' **solo** quando l'id cambia davvero) e
riscrive i riferimenti nel dashboard salvato.

- **Stringa intera, mai sottostringa.** Rinominare `sensor.x` non deve toccare
  `sensor.x_2`. Rimessa apposta la sostituzione «dentro il testo»: la prova
  fallisce su tre asserzioni.
- **Anche le chiavi.** Colori per entita', gerarchia dei carichi: lo schema
  usa l'id come chiave in piu' punti, e un colore attaccato a un id morto e'
  un colore perso.
- **Una raffica, un salvataggio.** Duecento rinomine in due secondi diventano
  una sola revisione: duecento revisioni avrebbero mandato in conflitto ogni
  schermo aperto duecento volte. Le catene `a→b→c` si risolvono.
- **Gli schermi aperti lo sanno.** Nuovo `cyborg_dashboard/subscribe`: il
  pannello rilegge da solo, a meno che non abbia modifiche in sospeso: in quel
  caso non sovrascrive niente, e al salvataggio il percorso di conflitto gia'
  esistente prende la versione del server.

Le preferenze **Energia** di Home Assistant invece non seguono le rinomine
(il core aggiorna solo i propri sensori di potenza): vanno riallineate a
mano. Verificato sul sorgente, non supposto.

### Card Stanza: trovare i dispositivi

«Il programma dovrebbe trovarle in base al nome, e se non le trova devo poter
cercare l'entita' per nome, sennò ci metto anni.» Nell'editor della stanza:

- **Suggeriti dal nome**: gli apparecchi che nel nome dicono la stanza.
  Parole intere: «Bagno brutto» non prende «Presa Bagno bello», «Camera da
  letto» non prende «Videocamera». Una stanza composta («Salotto & Cucina»)
  basta per meta'.
- **Cerca per nome**: in tutta la casa, anche cio' che sta in un'altra stanza,
  con scritto dove sta adesso.
- **Una riga per apparecchio**, non per entita': una presa Shelly ne ha
  quindici. Il pulsante assegna l'area all'apparecchio **in Home Assistant**,
  quindi lo vedono anche la mappa e le altre card.
- Niente si sposta da solo (vincolo 7): e' un elenco, sposta solo il tocco.

### Termostato: l'editor non si apriva

Due difetti, non una funzione mancante:

1. Un'unita' `climate` scelta in passato e poi sparita faceva leggere
   `.attributes` di `undefined`: l'**editor intero** non si apriva. La card da
   correggere era proprio quella impossibile da toccare.
2. La X degli interruttori di sospensione toglieva per **posizione** nella
   lista salvata, mentre la lista mostrata contava solo le entita' esistenti:
   con una voce sparita in mezzo, il clic ne cancellava un'altra e quella
   visibile restava li' per sempre.

Ora le voci sparite si vedono, in ambra, con scritto «non esiste più in Home
Assistant», e la X toglie per id. Rimesso il difetto: quattro prove rosse.

### Mappa 3D: la pianta del robot sotto le stanze

Un'entita' `image.` (la mappa di Ecovacs) stesa sul pavimento, sotto le
stanze, per ricalcarle sopra. Trasparenza, larghezza, spostamento e rotazione
dall'editor della mappa; alla prima scelta prende la larghezza della casa.
Un `<img>` con la propria opacita' e non un'opacita' sul mondo, che
appiattirebbe il 3D (lezione della 0.58). Solo `image.`: una telecamera e'
un flusso. Schema: `view.underlay`, normalizzato e con limiti.

### Trappola pagata

`_roomCandidates` esisteva gia' (stanze della mappa 3D): il metodo nuovo con
lo stesso nome lo sovrascriveva **in silenzio**, e i suggerimenti tornavano
vuoti. In una classe JavaScript vince l'ultima definizione, senza errori.
L'ha trovato la prova nuova, non l'occhio. Rinominato `_roomCardCandidates`.

### Verifica

- frontend **1668** · nuove 0.74 **32** · rinomine **26** · visiva **478**
  · pannello 28 · websocket 23 · raccolta 23 · impianti 49 · rilascio 10
- Le due suite nuove entrano nella CI che taglia la Release.
- Guardati gli scatti dell'editor della stanza, del termostato con un'unita'
  sparita e della mappa con la pianta di fondo.

## [0.73.0] - 2026-10-11

«Non rispetta le regole, non dovrebbero allinearsi plastica/vetro con la
carta.» Le regole erano scritte male, **ma il difetto è che l'editor lo ha
lasciato fare in silenzio.**

### Cosa produceva quella configurazione

Due cadenze sbagliate, e la seconda non l'aveva vista nessuno:

| regola scritta | effetto |
|---|---|
| Carta · gio · **ogni settimana** | si somma a plastica/vetro un giovedì su due |
| Rifiuto residuo + pannolini · mer · **una sì e una no** | **salta un mercoledì su due** |

La prima si vede: due bidoni lo stesso giorno. La seconda no, ed è la peggiore
delle due — un doppione costa un viaggio in cortile, un ritiro saltato costa il
ritiro. È la stessa asimmetria già scritta nel codice della cadenza senza
ancora, e qui si è presentata dall'altra parte.

### L'anteprima sotto ogni regola

Un editor che non mostra **cosa produce** una regola obbliga a salvare e andare
a guardare il risultato — e un errore di cadenza si vede *solo* dal risultato.
Oscar se n'è accorto leggendo la card e insospettendosi, che è il modo peggiore
di scoprirlo.

Ora sotto ogni regola ci sono le **prossime quattro date** che genera. Le date
in cui esce anche altro sono accese in ambra, con sotto scritto **con cosa**.
Davanti alla regola della carta si legge `gio 15 · gio 22 · gio 29 · gio 5`,
due accese, *«insieme a Plastica, Vetro e lattine»*: in un secondo.

Due raccolte lo stesso giorno **non sono un errore** — residuo e pannolini
escono insieme — quindi non si vieta niente e non si corregge niente: si mostra
il fatto e chi guarda decide. Vietarlo sarebbe il sistema che decide al posto
dell'utente.

Una regola che non produce nulla nei prossimi dodici mesi lo dice al posto di
restare muta. Una data annullata da un'eccezione si vede **barrata**: non
sparisce (sembrerebbe che la regola non scatti) e non si mostra normale
(sarebbe una bugia proprio nel punto in cui si verifica la regola).

### Verifica

Le asserzioni nuove sono costruite sulle **regole vere di Oscar**, copiate
dalle sue schermate: una verifica che l'anteprima mostra la carta ogni giovedì
e con cosa si somma, un'altra che il residuo salta un mercoledì su due.
Corrette le due cadenze, le stesse asserzioni dicono che il giovedì non si
somma più e il mercoledì non salta più.

La suite visiva non si limita alla schermata: scorre l'editor fino alle regole
e **misura** le pastiglie — quattro date per regola, due accese sulla regola
sbagliata, zero su quella giusta. Due accese e non quattro, e non zero: un
segnale che si accende sempre o mai non è un segnale.

- frontend **1668**, visiva **478** (scena nuova `89-raccolta-anteprima`),
  pannello 28, raccolta 23, impianti 49, websocket 23, rilascio 10

## [0.72.0] - 2026-10-11

«Ogni tanto esce *Errore di configurazione*.» La causa era una riga nostra, e
il fatto che fosse **intermittente** era il pezzo di informazione più
importante: non è il codice che sbaglia ogni tanto, è un download che ogni
tanto non arriva.

### Un megabyte riscaricato a ogni apertura

Il modulo del pannello era servito con `cache_headers=False`. Verificato sul
sorgente di core 2026.9.2 (`components/http/server.py`):

```python
StaticPathConfig(url_path, path, cache_headers: bool = True)
_STATIC_CLASSES = {True: CachingStaticResource, False: web.StaticResource}
```

Con `False` si usa `web.StaticResource`, che **non manda nessun
`Cache-Control`**: il browser riprende il file ogni volta. E il file è grande
**un megabyte**, e `add_extra_js_url` lo carica su **ogni pagina del
frontend**, non solo sul pannello.

Da telefono, sotto VPN, con una tacca di segnale, un trasferimento interrotto
lascia il custom element non definito — e a quel punto Home Assistant mostra
*Errore di configurazione*, che è esattamente quello che succedeva.

### Una protezione sopravvissuta al suo motivo

`cache_headers=False` era stato messo **prima** che l'URL del modulo portasse
un'impronta del file. All'epoca aveva ragione: senza impronta, un browser che
teneva in cache il modulo restava col codice vecchio dopo un aggiornamento, e
spegnere la cache era l'unico modo per evitarlo.

Da quando `_cache_key()` mette nell'URL **versione + sha256 dei byte spediti**,
quel rischio non esiste più: un file diverso è un URL diverso. La protezione è
rimasta in piedi dopo che il motivo era sparito, e da lì in avanti ha solo
fatto danni. Ora la cache è quella di fabbrica — un mese.

### Due asserzioni che vanno lette come una sola

In `tests/panel.test.py`:

- la chiamata **non** passa `cache_headers=False`;
- l'URL del modulo **porta l'impronta** del file.

Sono una **coppia**. La cache si può lasciare accesa *solo* perché l'URL
cambia col contenuto: chi un giorno togliesse l'impronta dovrebbe rispegnere
la cache, e viceversa. Separarle vorrebbe dire poter rompere una delle due
senza accorgersene.

Primo tentativo di test sbagliato, e vale la pena dirlo: cercava
`cache_headers=False` in tutto il sorgente e falliva sul **commento** che
spiega perché quella riga è stata tolta. Ora legge la chiamata vera con `ast`.
Un test che legge i commenti non verifica il programma, verifica la prosa.

### Verifica
- pannello **28** asserzioni, frontend 1659, visiva 474, raccolta 23,
  impianti 49, websocket 23, rilascio 10
- rimesso `cache_headers=False`: la suite cade su
  `un megabyte a ogni apertura non si regge`

## [0.71.0] - 2026-10-05

«Clicco sulle notifiche e non mi porta nella sezione dedicata.» Erano due cose:
la notifica della raccolta **non esisteva**, e nessuna notifica portava da
nessuna parte.

### Il promemoria della sera prima

Alle 20:00 il pannello è chiuso. Un avviso che esiste solo finché qualcuno
guarda lo schermo non è un avviso, è una scritta — quindi questo gira dentro
Home Assistant, che è acceso comunque. Si arma all'orario scritto sulla card
con `async_track_time_change`, non con un controllo periodico: un ciclo sbaglia
in due modi opposti, troppo raro e salta la sera, troppo fitto e consuma
trecentosessantacinque giorni l'anno per mandare trenta avvisi.

Il testo dice la cosa che cambia il comportamento. Non «domani passano» ma
**«da esporre stasera, entro le 6 di domattina»**, che è quello che c'è scritto
sul foglio del comune. E **la sera prima di un giorno senza ritiri non arriva
niente**: «domani niente» tutte le sere è il modo più rapido per far
disattivare le notifiche.

### La duplicazione che non si poteva evitare, resa rumorosa

Le regole ora sono valutate in **due posti**: nel frontend per disegnare la
card, e in `core/waste.py` perché l'avviso deve partire col pannello chiuso.
*La stessa condizione scritta in due posti diversi diverge sempre* — è una
regola che in questo progetto è già costata.

Qui non si poteva evitare: un browser chiuso non calcola niente, e
l'alternativa era non avere la funzione. Allora la divergenza non si evita, si
rende **rumorosa**: le due implementazioni leggono lo **stesso campione**,
`tests/fixtures/raccolta.json` — **187 giorni** di calendario vero, scritti a
mano dal PDF del gestore e *non generati dal codice che devono verificare*. Se
una delle due si sposta, una delle due suite cade.

Verificato mettendo la settimana ISO solo nella versione Python: cade quella, e
dice `2027-01-07: ['carta'] invece di ['plastica','vetro']`. Verificato
alterando un giorno del campione: cadono **tutte e due**.

### Una notifica che porta alla card

Un bersaglio è un **riferimento**, e un riferimento marcisce: la card viene
cancellata, la sezione si sposta di pagina, la pagina sparisce. Portare
l'utente su una pagina a caso è peggio che non portarlo da nessuna parte,
perché gli fa credere di aver capito male lui.

Quindi: le coordinate si scrivono **dove si sa dove sta la card**, cioè nel
codice che genera l'avviso, invece di farle indovinare al pannello per
somiglianza di testo. E si **verificano al momento del clic**, non a quello
della scrittura: la freccia compare solo se il bersaglio esiste ancora. Una
freccia che non porta da nessuna parte è una promessa rotta, e si prova due o
tre volte prima di concludere che è rotta.

Comanda l'**identificativo della sezione**, non l'indice di pagina salvato: una
sezione si sposta di pagina dall'editor, e un numero scritto tre settimane fa
non lo sa. Arrivati, la sezione chiusa si apre (se no la card resta nascosta) e
la card si accende per due secondi e mezzo — poi si spegne, perché un bordo
acceso per sempre smette di dire «è questa» e diventa un difetto grafico.

Andare a vedere un avviso vuol dire averlo letto: il contatore si aggiorna da
solo, se no resta acceso un numero che mente.

### E quelli che Cyborg non ha scritto — che sono il caso vero

Primo tentativo sbagliato per difetto: il collegamento valeva **solo** per gli
avvisi generati da Cyborg. Ma la notifica della raccolta, nella pratica, arriva
da un'**automazione Telegram** — e quella non potrà mai portarsi dietro delle
coordinate. Un collegamento che funziona solo sugli avvisi nostri funziona
quasi mai.

Quindi, quando le coordinate non ci sono, si deducono. Ma **non** per
somiglianza di testo: le parole con cui una card si fa riconoscere vengono
dalla sua **configurazione** — i nomi dei bidoni li ha scritti l'utente — non
da un vocabolario inventato nel codice. Una parola che compare nell'avviso ed è
la stessa che lui ha dato a un suo bidone non è una somiglianza: *è la stessa
parola*.

Tre vincoli, e il terzo è quello che conta:

- **minimo quattro lettere** — le sigle dei turni sono di una o due, e
  accettarle aggancerebbe qualunque testo;
- **confine di parola** — «carta» non si aggancia dentro «scartare»;
- **si risponde solo quando la risposta è una sola.** Due card che potrebbero
  essere quella giusta non fanno metà ragione a testa: fanno una scommessa, e
  una scommessa che ogni tanto apre la card sbagliata è peggio di nessun
  collegamento, perché smetti di fidarti anche di quelli giusti. Nel dubbio la
  freccia non compare.

Il bersaglio **scritto vince sempre** su quello dedotto — chi ha generato
l'avviso sapeva dove stava la card, qui invece si sta leggendo del testo. Ma
se lo scritto è morto (card cancellata) si ripiega sulla deduzione invece di
non portare da nessuna parte. E il titolo del pulsante dice **dove porta prima
di toccarlo**: su un bersaglio dedotto è l'unica cosa che distingue «ti porto
dove vuoi tu» da «ti porto dove credo io».

Il messaggio vero di Oscar è dentro la suite, copiato dalla sua schermata.

### Un avviso che non è uscito di casa non dice «inviato via»

`async_add_local()` scrive nel registro gli avvisi che **Cyborg genera da sé**,
che non passano da nessun servizio `notify` e quindi nessun evento porterebbe
lì. Ma il frontend conosceva due provenienze, inviato e ricevuto, e scriveva
«inviato via Raccolta rifiuti» sotto un promemoria che non è partito verso
nessun telefono. Ora sono **tre**: *promemoria di Cyborg* è la terza. È il
genere di bugia che si scopre il giorno che ci si fida e il telefono non ha
squillato.

### Verifica
- frontend **1659**, visiva **474** (scena nuova `88-notif-vai`),
  raccolta **23** (nuova), impianti 49, pannello 25, websocket 23, rilascio 10
- rimessi tre difetti, la suite cade dove deve: bersaglio non verificato ->
  `una card cancellata non produce un salto nel vuoto`; deduzione che sceglie
  il primo candidato -> `nel dubbio, niente`; parole di una lettera ->
  `le parole corte non agganciano`

### Nota
Gli avvisi si riarmano a ogni salvataggio della dashboard. Un orario cambiato
nell'editor che non riarma niente è un guasto che si scopre la sera che
l'avviso non arriva, cioè troppo tardi.

## [0.70.0] - 2026-10-04

Tre difetti segnalati da Oscar, e il primo era mio e grosso.

### L'anno che diventava «0002»

Scrivendo la data in una regola della Raccolta, il campo tornava indietro con
l'anno a `0002` e le cifre successive finivano nel segmento sbagliato.

La causa non è nel campo: è in **`_touch()`**, che chiamava `render()` dritto.
Ogni `onchange` ricostruiva tutto l'HTML, quindi **distruggeva e ricreava
l'`<input>` mentre lo stavi usando**. Un `<input type="date"> `commette il
valore parziale appena arriva una cifra nell'anno; il ridisegno rimetteva il
campo col giorno riselezionato, e da lì in poi scrivevi nel posto sbagliato.

`_scheduleRender` **aveva già** questa protezione — è quella messa quando «la
card sembrava avere i tic» — ma vale solo per i ridisegni che arrivano da
`set hass`. Le modifiche dell'utente passavano da un'altra strada. *La stessa
condizione scritta in due posti diversi diverge sempre*, e qui è divergita.

Ora `_touch()` rimanda il ridisegno finché c'è un campo di testo a fuoco e la
finestra di interazione è aperta. Solo i campi: un `<button>` non entra, se no
la conferma a due tocchi comparirebbe in ritardo.

**Il difetto valeva per ogni campo di ogni editor**, non solo per le date della
Raccolta. Si notava lì perché un campo data è l'unico che si scrive a segmenti.

### Un anno implausibile non è una data

`_clean_day()` accettava `0002-10-04`, che per Python è una data vera. Nessuno
la scrive apposta: è quello che resta quando il browser commette l'anno mentre
lo stai ancora digitando. Salvarla significa ancorare una regola all'anno 2 e
non capire più perché l'alternanza è sfasata. Ora si accettano solo gli anni
fra **2000 e 2100**, estremi compresi.

### I numeri del mese nei Turni non si leggevano

`.sh-dnum` stava a `opacity:.75` su una casella già tinta dal colore della
card. Accanto a una pastiglia di turno satura l'occhio va sulla pastiglia, e il
numero — che è **la coordinata della griglia**, cioè quello che dice dove stai
guardando — restava un'ombra. Opacità piena, 12px, e i giorni fuori mese a un
contrasto più basso ma ancora leggibili.

### Importare uno schema invece di riscriverlo

Campo nuovo in fondo all'editor della Raccolta: si incolla uno schema già
scritto e diventa bidoni e regole, che poi si correggono da sopra.

**Non è una sincronizzazione**: non va a prendere niente in rete, quello che
entra si vede subito e si può cambiare. Ma è testo arrivato da fuori, quindi si
tratta come i dati di un sensore e non come configurazione già buona — regole
che nominano bidoni inesistenti scartate, giorni fuori scala puliti, date
impossibili azzerate, bidoni doppi fusi. Le **eccezioni non si toccano**: sono
le feste già segnate a mano, e uno schema nuovo non ne sa niente.
Un'importazione che fallisce **lo dice**: un pulsante che non fa niente lascia
credere di aver premuto male.

### Impianti: l'ossatura

Prima parte del pannello di monitoraggio della flotta clienti.

- **`core/fleet.py`**: registro su uno Store **separato** da quello della
  plancia (cicli di vita e rischi diversi: un errore di migrazione sulla
  dashboard di casa non deve potersi portare via i clienti), snapshot
  normalizzato uguale per tutti e tre i canali, vitalità, regola «la linea è
  mia».
- **Secondo pannello** nella barra laterale, `require_admin=True` — sono case
  di altri. Stesso web component e stesso modulo del pannello di casa: il nome
  di un custom element si definisce una volta per documento, quindi un secondo
  elemento sarebbe un no-op silenzioso.
- Comandi websocket `cyborg_dashboard/fleet` e `/fleet/save`, entrambi
  riservati agli amministratori. Il salvataggio restituisce quello che è stato
  salvato **davvero**, non un `ok`.

Decisioni che i test difendono:

- **Quattro stati di vitalità, non tre.** Un impianto che pubblica senza dire
  *quando* non è vivo e non è morto: è configurato male, e `senza_orologio` lo
  dice. Contarlo come `ok` sarebbe la bugia più comoda del pannello.
- **«La linea è mia» guarda il quando, non solo il quanti.** Dieci impianti su
  venti caduti nello stesso quarto d'ora sono un guasto nostro; gli stessi
  dieci caduti in giorni diversi sono dieci clienti da richiamare. Il test che
  conta è quello che verifica il **falso**.
- **Un `#` o un `+` in un identificativo non è un nome brutto**: è un carattere
  jolly MQTT, e un impianto chiamato `casa/#` leggerebbe i messaggi di tutti
  gli altri. Si sanifica una volta sola, nel modello.
- **Una lettura illeggibile sparisce invece di diventare zero.** Uno zero entra
  nelle somme e nei grafici come se fosse una misura vera — è lo stesso difetto
  già pagato sullo script delle temperature dei dischi.

Manca ancora la vista del pannello Impianti nel frontend: la voce compare nella
barra laterale ma mostra la plancia. **È la prossima.**

### Verifica
- frontend **1633**, visiva **474**, impianti **49** (nuova), pannello **25**,
  websocket 23, rilascio 10, schema v25
- rimesso ciascuno dei quattro difetti, la suite cade dove deve: `-> 1` sul
  ridisegno, `AssertionError` sull'anno 2, e due sulla regola della linea

## [0.69.0] - 2026-10-03

La card **Raccolta rifiuti**. E una decisione che vale la pena scrivere: il
calendario **non** si sincronizza dal sito del gestore.

### Perché niente sincronizzazione automatica

Il calendario del comune è una **griglia a colori**. Il testo del PDF contiene
solo «1 Mercoledi, 2 Giovedi, 3 Venerdi…»: il tipo di rifiuto non è scritto da
nessuna parte, **è il colore della cella**. L'ho verificato sul PDF vero di
Martinengo — per estrarlo ho dovuto renderizzare la pagina in immagine e
guardarla.

Quindi «sincronizziamolo dal sito» non è una scelta di gusto che si potrebbe
fare meglio: un sincronizzatore dovrebbe fare analisi d'immagine su un PDF che
cambia impaginazione ogni sei mesi, e si romperebbe **in silenzio**. Una card
che smette di aggiornarsi senza dirlo è peggio di una card che non c'è.

Qui il calendario sono **regole**: *questi bidoni, in questi giorni, da questa
data a quest'altra, ogni settimana o a settimane alterne*, più le **eccezioni
per singola data** quando il gestore sposta un ritiro per una festa. Si scrive
una volta a semestre, in trenta secondi, e non c'è niente che possa rompersi
di nascosto.

### Due trappole, trovate sul calendario vero

**L'alternanza non si può scrivere sulla parità della settimana ISO.** Il 2026
ha **53** settimane ISO: la 53 e la 1 del 2027 sono entrambe dispari, quindi
una regola «settimane dispari» darebbe **carta due giovedì di fila** a cavallo
d'anno e poi resterebbe sfasata per sempre. Si contano le settimane da una
**data di ancoraggio**, che non ha confini d'anno da attraversare. Rimettendo
la regola ISO la suite fallisce con `-> carta` sul 7 gennaio: verificato.

**Le settimane si contano in UTC.** Nella settimana del cambio d'ora una
divisione per sette giorni fatta su date locali sbaglia, perché quella
settimana dura 167 o 169 ore. Due volte l'anno, in silenzio.

### Date vere, non date dalla forma giusta

`DAY_RE` controllava la **forma** e non l'esistenza: `2026-13-45` passava. Non
è innocuo — in un `<input type="date">` una data impossibile non si può
mostrare e la casella appare **vuota**, mentre continua a filtrare la regola.
Una casella vuota che filtra è il difetto peggiore: non c'è niente da guardare
che spieghi perché non esce nulla. Ora c'è `_clean_day()`, che prova davvero a
costruire la data.

### Dettagli che vengono dal foglio del comune

- Il PDF dice che i rifiuti vanno esposti **entro le 06:00** del giorno del
  ritiro: il momento in cui la card serve è la **sera prima**. Quando il ritiro
  è domani il riquadro si accende e dice *da esporre stasera*. Accendersi
  sempre non sarebbe un avviso.
- Una card **senza regole** dice che va configurata, non «nessun ritiro». Sono
  due cose diverse e una delle due è una bugia.
- Una cadenza alterna **senza data di partenza** vale ogni settimana invece di
  tirare a indovinare: sbagliare per eccesso costa un viaggio in cortile,
  sbagliare per difetto costa il ritiro.
- Un'eccezione con **lista vuota** significa «quel giorno niente», diverso
  dall'assenza della data, che significa «vale la regola».
- Cancellare un bidone lo toglie anche dalle regole e dalle eccezioni che lo
  nominavano, se no resterebbe una sigla che non corrisponde più a nulla.

### Verifica

Le 30 asserzioni nuove non usano dati inventati: ricostruiscono **sei mesi** del
calendario vero di Martinengo da cinque regole, e controllano tutti e **27 i
giovedì** uno per uno, il sabato dell'organico che finisce il **12 settembre**
(non il 30, che è quando cambia l'orario del centro di raccolta — due date
diverse sullo stesso foglio), il cavallo d'anno e il cambio dell'ora.

- schema **v25**, frontend **1618** asserzioni, visiva **474** misure
- tre scene nuove: `85-raccolta`, `86-raccolta-vuota`, `87-raccolta-ed`

### Non ancora fatto
La **notifica** della sera prima: richiede un lavoro lato integrazione
(un'attività giornaliera) che è una versione a sé. Oggi la card risponde quando
la apri.

## [0.68.0] - 2026-09-25

La 0.67.0 aveva ragione sulla direzione della luce e torto su come applicarla.
Guardando il render finale tre stanze su cinque — balcone, camera, bagno — non
erano *spente*: erano **sparite**. Questa versione corregge quell'errore, che è
un errore di formula, non di gusto.

### Ambiente più direzionale, non ambiente per direzionale

Il chiaroscuro dei muri era `(0,7 + 0,55·luce) · faccia`. Sembra innocuo:
moltiplica tutto per l'orientamento del muro. Ed è precisamente il difetto,
perché moltiplica **anche la componente ambientale**.

La luce ambientale è luce rimbalzata: arriva da tutte le parti, non ha una
direzione, e quindi **non deve dipendere da come è girato il muro**. Con la
vecchia formula, il muro di una stanza a luci spente girato dalla parte opposta
al sole finiva a `0,7 · 0,55 = 0,385`. Su questo fondo scuro un muro a 0,385
non si distingue dalla pagina.

Ora i due termini si **sommano**: `0,46 + 0,34·faccia + 0,52·luce`.

| | vecchia | nuova |
|---|---|---|
| spenta, faccia in ombra | 0,385 | **0,647** |
| spenta, faccia al sole | 0,700 | **0,800** |
| accesa, faccia al sole | 1,250 | **1,320** |

Il muro non scende mai sotto ~0,65, e la differenza fra la faccia al sole e
quella in ombra resta ~0,15: il volume si legge ancora, ma nessuna stanza
scompare. Stessa correzione sui serramenti, che avevano la stessa forma.

### Il pavimento di una stanza senza luci

Sempre nella 0.67.0 avevo abbassato la base del pavimento a `0,48` per togliere
il bagliore della cucina bianca, che tirava l'occhio dentro la scatola invece
che sull'edificio. È stato **troppo**: il cemento del balcone, che non ha luci,
diventava un rettangolo nero. Base a `0,60`; il massimo a luce piena resta
`1,20` come prima, quindi il bagliore della cucina non torna.

### Un test che guarda il CSS, non solo il JavaScript

Le asserzioni sul chiaroscuro misuravano `shade`, il numero geometrico — ed era
giusto. Sbagliato era **il modo in cui il CSS lo usava**, che nessun test
guardava. Le dieci asserzioni nuove leggono la `calc()` vera dal foglio di
stile e la valutano ai quattro angoli: stanza spenta / accesa × faccia in ombra
/ al sole. Una in particolare afferma che l'ambiente **non** dipende
dall'orientamento, cioè esattamente la proprietà che la vecchia formula
violava.

Rimettendo la vecchia formula la suite fallisce con `-> 0.385`: verificato.

### In breve
- frontend 1588 asserzioni, visiva 474 misure, websocket 23, pannello 15
- nessun cambiamento funzionale: solo numeri di luce

## [0.67.0] - 2026-09-25

*«La mappa fa ancora schifo.»* Cinque cose, e nessuna riguarda il 3D: erano
tutte scelte di luce e di colore sbagliate.

### 1. Il contorno che non toccava niente
Ogni stanza aveva un contorno al neon **a quota pavimento**, mentre i muri
arrivano sessanta pixel più in su. In prospettiva diventava un parallelogramma
luminoso **staccato sotto la stanza**: la figura più sbagliata della scena, e
quella che la faceva leggere come un diagramma. Alzarlo in cima ai muri non
basta — la prospettiva lo ingrandisce e finisce comunque fuori dal bordo.

Coi muri accesi il bordo della stanza lo disegnano i muri. Il contorno resta
per i due casi in cui è l'unica cosa che lo dice: **muri spenti**, e **stanza
selezionata o ingrandita**.

### 2. La luce viene da una direzione sola, come il sole
Il chiaroscuro dei muri era `1 − 0,2·|sin(angolo)|`: una formula **simmetrica**,
che dava lo stesso grigio al muro a nord e a quello a sud. Quattro pareti
illuminate uguali non sono un volume, sono un rettangolo.

Ora la normale di ogni lato si confronta con una direzione di luce fissa. Non
con `max(0, cos)`, che spegnerebbe metà delle pareti: con **mezzo Lambert**, che
lascia il lato in ombra al 55% — come in una stanza vera, dove l'ombra è
riempita dalla luce rimbalzata. Le due facce opposte si bilanciano sullo stesso
valore, ed è quello che dimostra che la sorgente è **una**.

### 3. I muri sono intonaco, non plastica colorata
Il colore della stanza veniva spalmato su pavimento, muri e contorno: cinque
stanze facevano cinque scatole fluorescenti, e la scena si leggeva come un
grafico a torta in tre dimensioni. Il colore serve a **riconoscere** una
stanza, non a dipingerla — ora resta un velo sui muri e pieno solo sulla
targhetta e sul contorno.

### 4. Il pavimento non è più la cosa più chiara dello schermo
Era una superficie orizzontale sotto una luce radente, e brillava più di
qualunque muro: tirava l'occhio *dentro* la scatola invece che sull'edificio.
Si è abbassata la **base** della formula già legata alla luce — non un filtro
fisso sopra, che avrebbe cancellato la differenza fra acceso e spento (che la
suite visiva misura).

### 5. Il basamento è la sagoma dell'edificio, non un rettangolo
Ogni piano aveva un rettangolone grigio largo quanto tutto il disegno, e le
stanze ci stavano sopra **come casse su un vassoio**. Ora ogni stanza posa su
un ripiano sporgente di quindici pixel, e i ripiani delle stanze vicine si
sovrappongono fino a **fondersi in un'unica massa** — che è quello che fa una
soletta vera. Una stanza staccata, tipo un balcone, resta un ripiano a sé:
anche quello è vero.

L'ombra di contatto non è più una per stanza — cinque macchie con le cuciture
in mezzo. Si disegna **una volta sola** sul basamento con `drop-shadow`, che
segue la silhouette di tutto l'insieme.

E le targhette sono più piccole: a bassa scala coprivano il pavimento della
stanza che stavano annunciando.

### Verifiche
Le asserzioni sul chiaroscuro sono state **riscritte, non aggiustate**: quella
vecchia diceva *«i muri paralleli hanno la stessa luce»*, che era esattamente
il difetto. Adesso verificano che due facce opposte siano diverse, che le
coppie si bilancino, e che nessuna parete finisca al buio o bruci. 1578
asserzioni più 474 misurate in Chromium.

### E una cosa che non c'entra con la mappa
Una prova dei turni aveva le date scritte a calendario fisso e passava solo
nella settimana in cui era stata scritta. Ora si costruisce **relativa a
oggi**: un test con una soglia di calendario fissa non sorveglia niente, mente
e basta.

## [0.66.0] - 2026-09-22

**Le note del giorno sui turni.** Tieni premuto su un giorno e scrivi con chi
lavori, un paziente critico, dove vai in trasferta e a che ora torni.

### Il gesto, che è tutto il lavoro
Tenere premuto e toccare sono due significati dello stesso gesto, e la
difficoltà sta nel non confonderli:

- **500 ms**, come le pastiglie della mappa 3D: sotto, resta un tocco che
  dipinge il turno;
- **più di 10 px di movimento annulla**, perché su un telefono la griglia si
  scorre e uno scorrimento non deve mai aprire niente;
- dopo che la pressione lunga è scattata, il click che il browser manda subito
  dopo viene **ingoiato**. Senza, il giorno verrebbe *anche* dipinto — ed è il
  difetto che renderebbe la funzione inutilizzabile;
- il menu contestuale del browser viene soppresso, o su un telefono si
  mangerebbe il gesto.

### Quattro campi, e nessuno obbligatorio
**Nota**, **dove**, **dalle**, **alle**. Per un turno normale basta la nota;
per una trasferta contano il luogo e gli orari. Un'ora scritta male (`25:00`)
vale come non scritta invece di finire sulla card.

I campi **non sono legati al modello mentre si scrive**: si leggono solo
quando si preme SALVA. È la ragione per cui la tastiera non fa saltare niente
— un ridisegno a ogni carattere sostituirebbe il campo in uso e sposterebbe il
cursore, cioè il difetto chiuso in 0.57.0 che qui sarebbe rientrato dalla
finestra.

### Dove si vede
- Un **angolo** nella casella, non un'icona: una casella di calendario è larga
  venti pixel, e un'icona lì dentro coprirebbe il turno — l'informazione
  principale — per annunciarne una secondaria.
- **La nota di oggi in testa alla card**: una nota che si vede solo tenendo
  premuto sulla casella giusta è una nota che nessuno legge la mattina.
- Nel suggerimento della casella, col nome della persona quando il turnario ne
  porta più di una.

### Dettagli
Schema **v24**: `notes` è una mappa **parallela** a `data`, non dentro. In
`data` un giorno vale una sigla; cambiarne la forma vorrebbe dire migrare ogni
dashboard esistente e riscrivere la strada veloce che ridipinge una sola
casella. Assente vuol dire semplicemente «nessuna nota». Una nota vuota si
cancella da sola: se restasse, la casella porterebbe il segnalino senza avere
niente da dire.

Comprende anche la **0.65.0**: Home Assistant a volte manda il solo codice
`no_update_available` invece della frase, e finiva tale e quale nell'avviso
rosso — una stringa di programma davanti all'utente.

### Verifiche
23 asserzioni nuove (1576) più 9 sullo schema, e due scatti nuovi in Chromium
(`80-turni`, `81-turni-nota`). Lo screenshot ha trovato una cosa che nessuna
asserzione misura: i campi del pannello non ereditano lo stile dell'editor, e
il browser li disegnava col suo grigio chiaro in mezzo a un pannello scuro.

## [0.65.0] - 2026-09-22

Correzione minima, nessuna fretta: si porta con il prossimo rilascio che ha
qualcosa di sostanzioso dentro.

Home Assistant, quando non c'è niente da installare, manda a volte la frase
(*«No update available for update.cyborg_dashboard_update»*) e a volte il solo
**codice** (`no_update_available`). Il pannello cercava solo la frase, quindi
il codice finiva fra gli errori veri e compariva **tale e quale** nell'avviso
rosso: una stringa di programma davanti a chi usa la dashboard, che è sempre
un difetto — e in una dashboard destinata a un cliente è peggio.

Ora si guardano sia il messaggio sia il codice, e si accettano entrambe le
scritture.

Vale per un caso raro: dalla 0.63.0 l'installazione passa il numero di
versione, quindi quella risposta arriva solo se GitHub non ha risposto e il
pannello ha dovuto chiedere senza numero.

### Verifiche
2 asserzioni nuove (1555). Rimettendo il difetto — la ricerca della sola
frase — la suite fallisce.

## [0.64.0] - 2026-09-22

Tre correzioni, e la prima è un errore che ha fatto perdere tempo a chi la
usava.

### «MASSIMO DI LINEE» non esisteva, dove serviva
La 0.62.0 aveva insegnato alla card a dichiarare le linee che non disegna, e
a scrivere *«si alza in MODIFICA → la card → MASSIMO DI LINEE»*. Ma quel campo
viene disegnato **solo per le due modalità automatiche** — *Segui le stanze* e
*Tutte di un tipo*. Con **Scelte da me** il taglio a otto veniva applicato lo
stesso, e il comando per alzarlo non c'era. Mandare qualcuno a cercare una
cosa che nella sua modalità non esiste è peggio che tacere.

La correzione non è aggiungere il campo mancante: è **togliere il limite**.
Una lista scelta a mano è già una decisione dell'utente, entità per entità;
tagliarla a otto è il sistema che decide al posto suo. Il tetto a otto serve
alle modalità automatiche, dove l'elenco può esplodere da solo — *«tutte le
temperature della casa»* può voler dire quaranta linee che nessuno ha chiesto.

Ora in **Scelte da me** si disegna quello che hai scelto, fino al tetto
assoluto di venti; a farlo rispettare è già il pulsante che aggiunge, che si
spegne quando sei pieno. E se venti non bastano, la nota lo dice **senza**
mandarti a cercare un comando che lì non c'è.

### Minimo e massimo: adesso c'è scritto a cosa servono
Sono la **scala verticale**, non il numero di linee. Lasciati vuoti si adatta
da sola. Si fissano solo per leggere **due grafici diversi con lo stesso
metro**: senza, uno che va da 27 a 36 e uno che va da 40 a 78 riempiono
entrambi l'altezza e sembrano uguali. La card Grafico aveva già questa riga,
la card Storico a confronto no.

### Due tocchi per eliminare
*«Mi è capitato di cancellare una card per sbaglio.»* Un cestino che esegue al
primo tocco, in un pannello dove si tocca in continuazione, è una trappola — e
quello che porta via non torna indietro.

Il pulsante stesso diventa la domanda: **TOCCA ANCORA PER ELIMINARE**, pieno
di rosso e pulsante. Niente finestra di sistema: un `confirm()` blocca tutto
il browser e su un telefono compare al centro dello schermo, lontano dal dito.

Si **disarma da solo dopo cinque secondi**, perché un pulsante che resta
armato all'infinito è di nuovo una trappola, solo spostata al tocco
successivo. Armarne un altro disarma il primo: due cestini accesi insieme sono
due trappole invece di una.

Vale per card, sezioni, pagine e stanze. Per sezioni e pagine il testo dice
anche **cosa** si porta via — *«SEZIONE E CARD»*, *«la pagina e tutto quello
che contiene»* — perché lì il danno è più grande di quello che un cestino
lascia intendere.

### Verifiche
19 asserzioni nuove (1553). Rimettendo i difetti — il taglio a otto sulle liste
scelte a mano, e il cestino che salta la conferma — la suite fallisce
rispettivamente 2 e 1 asserzioni.

## [0.63.0] - 2026-09-22

*«C'è la 0.62.0»* diceva il pannello, giustamente. Si premeva **INSTALLA E
RIAVVIA** e Home Assistant rispondeva **«No update available»**. Tre volte di
fila.

### Perché
`update.install` senza numero di versione fa confrontare a Home Assistant la
versione installata con quella che conosce **l'entità di HACS** — e HACS guarda
GitHub sul proprio orologio, dell'ordine della mezz'ora. Quindi: il pannello
sapeva, HACS no, e vinceva HACS.

La 0.61.0 aveva risolto solo metà del problema. Aveva insegnato al pannello a
**chiedere a GitHub** invece che a HACS — e quella parte funzionava, il
riquadro diceva il vero — ma poi, al momento di installare, tornava a
dipendere da HACS senza accorgersene.

### La correzione
Si dice a Home Assistant **quale** versione installare, passando il tag letto
da GitHub (`v0.62.0`). Con il numero esplicito HACS non ha voce in capitolo: il
download parte, e infatti l'entità si aggiorna **durante** l'installazione.

Il comando `cyborg_dashboard/release` ora restituisce anche `tag_raw`, cioè il
tag com'è scritto su GitHub, `v` compresa. `0.62.0` serve per confrontare,
`v0.62.0` per installare: sono due usi diversi dello stesso dato e vanno tenuti
separati.

### E un messaggio che si contraddiceva da solo
Quando Home Assistant rispondeva *«No update available»*, il pannello scriveva
*«Ho guardato: non c'era niente di nuovo da scaricare»* — **sotto** un riquadro
che annunciava la versione nuova. Due frasi opposte sullo stesso schermo.

Ora la stessa risposta di Home Assistant viene letta in due modi, perché copre
due situazioni diverse:

- GitHub non ha niente di nuovo → *«Ho guardato: non c'era niente di nuovo.»*
- GitHub ha qualcosa di nuovo → *«Home Assistant dice che non c'è niente da
  installare, ma su GitHub c'è la 0.62.0: HACS non se n'è ancora accorto.»*

La seconda non smentisce la card: **accusa il componente giusto**.

### Verifiche
3 asserzioni nuove (1534). Rimettendo il difetto — l'installazione senza numero
di versione — la suite fallisce.

## [0.62.0] - 2026-09-22

Il grafico «Storico a confronto» disegnava **otto** delle dodici grandezze
scelte e non lo diceva. Un grafico che mostra due terzi di quello che gli hai
chiesto e tace non è incompleto: è **falso**, perché chi lo guarda crede di
vedere tutto.

### Quello che non è disegnato adesso si dichiara
Sotto il grafico compare una riga ambra con il conto esatto, e **due cause
contate separatamente** — perché hanno due rimedi diversi:

- *«3 grandezze scelte non sono disegnate: il massimo è 8 linee. Si alza in
  MODIFICA → la card → MASSIMO DI LINEE.»*
- *«2 non esistono più in Home Assistant.»*

Tenerle insieme vorrebbe dire far alzare il limite per sempre a qualcuno che
sta aspettando una linea che non tornerà mai.

Prima l'avviso stava **solo nell'editor**, cioè nel posto in cui non guardi
quando stai leggendo il grafico.

### Il tetto passa da 12 a 20 linee
Dodici era un numero tondo scelto per leggibilità, ed è sbagliato per il caso
vero: un mini PC con **dodici core** più i sensori dei dischi supera la
dozzina, e restare fuori per un posto è assurdo. La tavolozza passa a **venti
tinte distinte**: quando i colori finiscono le linee si ripetono, e due
grandezze diverse dello stesso colore sono peggio di una linea in meno.

Il valore **predefinito resta 8**: oltre le otto un piano cartesiano smette di
confrontare e comincia a nascondere. Ma è una scelta dell'utente, non un muro.

### Verifiche
11 asserzioni nuove (1532). Rimettendo i due difetti — la nota tolta dal corpo
della card, e il conteggio di quelle tagliate azzerato — la suite fallisce
rispettivamente 1 e 4 asserzioni.

## [0.61.0] - 2026-09-22

Il pannello degli aggiornamenti diceva *«sei già all'ultima pubblicata»* mentre
su GitHub c'era la versione dopo. Non era rotto il pulsante: era falso il
cartello.

### Perché mentiva
Leggeva l'entità `update.` di HACS. Ma **HACS guarda GitHub sul proprio
orologio** — dell'ordine della mezz'ora — e quell'entità riporta quello che
HACS ha *in memoria*, non quello che c'è adesso. La risposta era vera trenta
minuti prima. *Un numero che non sta in piedi non si mostra lo stesso.*

Paradosso conseguente: `INSTALLA`, che sembrava inutile perché «non c'era
niente da installare», era l'unico pulsante che obbligava HACS a guardare
GitHub davvero.

### Adesso si chiede a GitHub
Comando nuovo dell'integrazione, `cyborg_dashboard/release`: interroga le
release di GitHub e restituisce l'ultima pubblicata. L'indirizzo del
repository si legge dal **manifest**, non è scritto nel codice — chi fa un
fork interroga il proprio. La risposta si tiene dieci minuti (le API pubbliche
di GitHub danno 60 richieste l'ora per IP); un errore si tiene un minuto solo,
perché restare incollati a un guasto di rete vuol dire dire «non lo so» a
lungo dopo che la linea è tornata. **CONTROLLA ORA** salta la cache: quando uno
preme un pulsante si aspetta che vada a guardare.

### Tre numeri, che sono tre cose diverse
Confonderli era il difetto:

| | |
|---|---|
| **in esecuzione** | la versione che Home Assistant ha caricato |
| **sul disco** | quella che HACS ha scaricato ma non è ancora attiva |
| **su GitHub** | quella che esiste, chiesta a GitHub |

Da qui quattro stati, e nessuno dei quattro è una bugia:

- **manca il riavvio** — i file nuovi ci sono ma HA esegue ancora i vecchi.
  L'azione principale diventa *Riavvia*, e il pannello spiega perché non basta
  ricaricare: Python non rilegge un modulo già in memoria.
- **c'è la X** — *Installa e riavvia*.
- **sei alla X, ed è l'ultima** — detto come fatto, **con l'ora** in cui è
  stato verificato.
- **non lo so** — GitHub non ha risposto. Il pannello lo dichiara, mostra quel
  che risulta a HACS e avverte che può essere indietro. Non dice mai «sei
  aggiornato» per difetto.

### Dettagli che si vedono solo quando sbagliano
- **Uno SHA di commit non si confronta con un numero di versione.** Finché un
  repository non ha release HACS lavora a SHA: paragonare `1674bfc` a `0.60.0`
  dà «diverso» per sempre, e il pannello resterebbe a dire «manca il riavvio»
  a vita. Due cose non confrontabili si ignorano.
- **«No update available» non è un guasto**: è la risposta. Viene riportata
  come tale, e dopo si rilegge GitHub.
- `v0.60.0` e `0.60.0` sono la stessa versione.
- Il controllo parte **una volta per caricamento di pagina**, così la pastiglia
  in testata si accende da sola senza che nessuno apra niente; due schede
  aperte non fanno due richieste, grazie alla cache del backend.

### Verifiche
`tests/websocket.test.py` (23 asserzioni) estrae le funzioni pure da
`websocket.py` con `ast` ed esegue il codice vero, e la CI la lancia. Sezione
57 riscritta: 1521 asserzioni in tutto, più 474 misurate in Chromium.

## [0.60.0] - 2026-09-22

Le versioni hanno un numero, non uno SHA. Nessuna modifica al pannello: cambia
come il progetto si pubblica.

### Il problema
Finora questo repository non aveva **nessuna GitHub Release**. HACS, quando non
trova release, ripiega sui primi sette caratteri dell'ultimo commit: nel
pannello degli aggiornamenti si leggeva `1674bfc → c494284`. Funziona, ma
nessuno — men che meno un cliente — può guardare due SHA e capire se è avanti
o indietro.

### La soluzione: GitHub le taglia da solo
`.github/workflows/release.yml` gira a ogni spinta su `main`:

1. **prima le prove** — coerenza della versione, schema, pannello, notifiche e
   le 1502 asserzioni della logica;
2. **poi la release**, ma solo se sono verdi. Legge il numero da
   `manifest.json`, controlla che la `vX.Y.Z` non ci sia già (così ri-lanciarlo
   non fa danni) e la pubblica con le note prese dalla **voce del CHANGELOG di
   quella versione**.

Le note non si scrivono due volte: una nota scritta due volte diverge sempre.
`.github/estrai_changelog.py` ritaglia la sezione giusta, e se quella voce non
c'è il processo **si ferma** invece di pubblicare una release vuota.

Nessun token da incollare: `GITHUB_TOKEN` lo fornisce GitHub al workflow e `gh`
è già sui runner. Nessuna azione di terze parti che un giorno può sparire —
solo `actions/checkout`, che è di GitHub.

### Una prova nuova che vale per sempre
`tests/release.test.py` (10 asserzioni) controlla che `CYBORG_BUILD` nel
javascript e `version` nel manifest **siano lo stesso numero**. Quando
divergono, il pannello dichiara in testata una versione che non è quella
installata e la diagnosi di qualunque altro problema parte da un dato falso:
è già costato un giro intero. Ora la CI si rifiuta di pubblicare.

Controlla anche che la voce del CHANGELOG esista, non sia vuota, non sbordi
nella versione precedente e sia **la prima in cima** — un changelog in cui
l'ultima versione non è in alto è un changelog che qualcuno leggerà al
contrario.

### Cosa cambia per chi aggiorna
Dalla prossima pubblicazione il pannello degli aggiornamenti mostrerà
`0.60.0` al posto di uno SHA. Se HACS dovesse restare agganciato al ramo
`main`, basta una sola volta *Ridownload* scegliendo la versione dall'elenco.

## [0.59.0] - 2026-09-22

*«Non mi piace sta cosa che dopo aver avviato il cmd devo dipendere da te.»*
Giusto. Pubblicare una versione e non poterla installare da soli vuol dire non
aver finito il lavoro — e vale a maggior ragione per un cliente, che di HACS
non sa nemmeno dove stia.

### La versione in testata è diventata un pulsante
Il numero accanto al sottotitolo (`v0.59.0`) adesso si tocca. Quando su GitHub
c'è qualcosa di nuovo diventa **ambra e respira**: è l'unica animazione della
testata, per questo si nota, e dice *AGGIORNAMENTO* a parole — non solo col
colore, perché un avviso affidato a una sfumatura non è un avviso.

### Tre passi, in italiano, con scritto quanto durano
Il pannello che si apre mostra la versione **installata** e quella **su
GitHub**, affiancate, e tre comandi:

- **CERCA AGGIORNAMENTI** — chiede a HACS di riguardare GitHub adesso. Serve
  perché HACS non ci guarda in continuazione: senza questo, dopo una
  pubblicazione si resta ad aspettare senza sapere quanto.
- **INSTALLA E RIAVVIA** — scarica e poi riavvia Home Assistant. È l'azione
  principale e occupa da sola tutta la riga.
- **SOLO SCARICA** — per chi vuole scegliere quando riavviare. Il pannello lo
  dice chiaro: entra in funzione al prossimo riavvio.

Con niente da installare resta comunque **RIAVVIA HOME ASSISTANT**, che è il
passo che serve dopo un «solo scarica».

### I dettagli che si vedono solo quando sbagliano
- L'entità di HACS si cerca **prima per entity_id e poi per nome**: su una
  macchina diversa può chiamarsi `..._update_2`, e cercare solo il primo è il
  difetto che si manifesta a casa del cliente e mai qui.
- **Se lo scaricamento fallisce non si riavvia lo stesso**, e il motivo si
  legge.
- **Un riavvio che taglia la connessione non è un guasto**: l'errore che arriva
  è il riavvio stesso. Chiamarlo fallimento farebbe premere il pulsante due
  volte.
- Mentre sta lavorando il pannello **non si lascia chiudere**: lo si chiuderebbe
  proprio nel momento in cui dice l'unica cosa utile.
- Senza HACS non resta muto: spiega che quella copia va sostituita a mano.
- Lo stato dell'aggiornamento è nella firma di ridisegno, quindi la pastiglia
  **si accende da sola** senza ricaricare la pagina.
- L'opacità del sottotitolo è passata dal contenitore al testo: su `.sub`
  dimezzava anche la pastiglia, e un avviso ambra al 50% non è un avviso.

### Verifiche
33 asserzioni nuove (1502), sezione 57, più 474 misurate in Chromium con due
scatti nuovi. Rimettendo il difetto «riavvia comunque dopo un errore» la suite
fallisce 3 asserzioni.

## [0.58.0] - 2026-09-21

*«La mappa 3D è terribile.»* Il difetto più grosso non era il 3D: era che una
porta era un **lato intero** di tipo "porta". Una stanza con una porta aveva
una parete di quattro metri fatta di porta, e una finestra era una parete di
vetro. Ecco perché la pianta sembrava un diagramma e non una casa.

### Le aperture sono buchi nel muro
Porte, porte finestre, finestre, basculanti e passaggi ora sono **rettangoli
ritagliati dentro un lato**. Il lato si spezza da solo nei pezzi di muro che
restano: le due spalle ai fianchi, il **parapetto** sotto la finestra — il cui
coronamento è il davanzale — e l'**architrave** sopra. Senza architrave una
finestra sembra un taglio fino al tetto; senza parapetto sembra una porta.

Dentro il vano sta il serramento: vetro con il montante centrale per le
finestre, un'anta con la maniglia per le porte, le doghe per il basculante.
Il **passaggio** non ne ha nessuno: è un vano, e si deve vedere attraverso.

Con la luce accesa il vetro si illumina e **si vede da fuori**: guardando la
casa dall'alto si capisce che c'è qualcuno in quella stanza prima di leggere
qualunque etichetta.

### Solo gli spigoli del vano sono accesi
Prima ogni muro aveva il suo bordo luminoso su tutti i lati. Con sette pezzi
per muro invece di uno, la stessa regola avrebbe trasformato la casa in una
griglia di fil di ferro. Ora si accende solo la **spalletta**, cioè il taglio
di muro che si affaccia sul vano: un pilastro fra due finestre ne ha due,
quello all'angolo una sola. Tutto il resto è muro.

### Si configurano dall'editor, non dal file
Sotto ogni lato c'è un **+**. La prima apertura di un lato è una porta, dalla
seconda in poi una finestra — è l'ordine in cui si costruisce davvero una
stanza — e viene messa di fianco alle precedenti, non sopra. Quattro cursori:
posizione lungo il lato, larghezza, davanzale, altezza. Trascinandoli si
ridisegnano **solo i muri di quella stanza**: un ridisegno completo a ogni
pixel sostituirebbe il cursore che si sta tenendo premuto e il trascinamento
si interromperebbe da solo.

Tutto in **percentuale del lato**, mai in centimetri: così le finestre restano
al loro posto quando la stanza viene ridimensionata trascinando una maniglia.
Dodici aperture per stanza, e al dodicesimo il **+** si spegne invece di non
fare niente. Due aperture accavallate non si fondono: la seconda viene
ignorata finché non la sposti — fonderle produrrebbe buchi che nessuno ha
chiesto.

### Verifiche
Schema v23. 46 asserzioni nuove (1469) più 474 misurate in Chromium, con due
scatti nuovi: la casa con le aperture e il suo editor.

## [0.57.0] - 2026-09-21

Dal telefono la dashboard aveva i tic: la card si muoveva sotto il dito e
compilare i turni era una lotta. Tre cause diverse, tutte e tre risolte.

### 1. Il ridisegno non arriva mentre stai toccando
Una pagina con dei sensori di potenza riceve uno stato nuovo ogni due secondi,
e finora ogni stato nuovo ricostruiva tutto l'`innerHTML`. Su un computer non
si nota; su un telefono il nodo che stai toccando viene distrutto e ricreato
sotto il dito: la pagina sobbalza e il tocco finisce nel vuoto.

Ora, finché c'è un dito sullo schermo — e per mezzo secondo dopo che l'hai
tolto, un secondo e due decimi se stai scrivendo in un campo — il ridisegno
**aspetta**. Non si perde: si rimanda, e arriva in un colpo solo con lo stato
più recente. Dieci aggiornamenti durante un tocco diventano un ridisegno solo.

### 2. Dipingere un turno cambia una casella, non la pagina
Ogni tocco su un giorno chiamava `render()`: la griglia intera buttata via e
rifatta per un carattere. Ora cambia la sola casella toccata (sigla, colore
del turno, colore della persona) e la riga in cima solo quando può davvero
essere cambiata — il giorno di oggi, o più di una persona sul turnario.
Se la casella non è sullo schermo — un'altra vista, un'altra pagina — si
ricade sul ridisegno completo, che è lento ma non sbaglia mai.

### 3. Due schermi non si rubano più la revisione
Il telefono in mano e il computer aperto sulla stessa dashboard sono la norma.
Finora uno salvava, l'altro aveva in mano una revisione vecchia e si prendeva
*«Il dashboard è stato modificato altrove»* — un banner rosso che non diceva
cosa fare, e sui turni (che si salvano da soli mentre uno dipinge) la modifica
andava perduta senza che nessuno se ne accorgesse.

Ora, al primo conflitto, si rilegge il dashboard dal server, ci si **rimettono
sopra i turni appena dipinti** — un giorno per volta, chiave per chiave — e si
riprova **una volta sola**. Sullo stesso giorno vince l'ultimo tocco. Tutto il
resto (card spostate, sezioni, colori) resta la versione del server: quella è
una modifica strutturale che due schermi non devono fare insieme, e lì è
giusto fermarsi. Se anche la seconda prova fallisce il banner c'è ancora, ma
dice cosa fare e avverte che le modifiche non salvate si perdono.

### Verifiche
42 asserzioni nuove (1423) — sezioni 54 e 55 — più le 474 misurate in
Chromium. Rimettendo ognuno dei tre difetti la suite fallisce: 7, 7 e 8
asserzioni rispettivamente.

## [0.56.0] - 2026-09-21

Card **Turni**: il turnario si dipinge. Niente account, niente eventi da compilare.

### Perché non bastava un calendario
Un calendario chiede, per ogni voce, titolo + data + ora inizio + ora fine:
**sei campi per dire «martedì pomeriggio»**. Ma un turnario non è fatto di
eventi diversi fra loro — è un piccolo insieme di turni **ripetuti** su dei
giorni. La domanda giusta non è «che evento metto qui», è «che turno fa oggi»:
due tocchi, il turno e il giorno.

### Come funziona
- **I tipi di turno si dichiarano una volta**: sigla, nome, colore, orari, e se
  conta come tempo libero. Di fabbrica ci sono già M / P / N / R con gli orari
  tipici: si può cominciare senza configurare niente.
- **Il calendario si dipinge**: scegli il turno nella barra, tocchi i giorni.
  Toccare due volte lo stesso turno lo toglie; c'è anche la gomma.
- **Si salva da solo**, con un secondo di ritardo: dieci tocchi di fila fanno
  **una** scrittura, non dieci. Chi inserisce i turni può non essere il
  proprietario della dashboard, e chiedergli di premere SALVA dopo trenta
  tocchi vuol dire perdere trenta tocchi.
- **La rotazione**: se il turnario è ciclico, scrivi la sequenza una volta
  (`M P N R`), il giorno di partenza e per quante settimane — e copre mesi in
  un clic. La rotazione è la regola, i cambi sono le eccezioni che correggi a
  dita.
- **Fino a quattro persone**, ognuna col suo colore. Con due, la card risponde
  alla domanda che nessun calendario sa fare: **«prossimo giorno libero
  insieme»**, incrociando i turnari.

### Niente da configurare fuori
Il dato sta nel dashboard: **nessuna integrazione, nessun account Google,
nessun OAuth, nessun server**. Un anno per due persone sono ~15 KB. Lo schema
scarta i giorni più vecchi di due anni, le sigle duplicate (renderebbero
ambiguo ogni giorno dipinto) e le persone senza id.

### Dettagli che si vedono solo quando sbagliano
- **La chiave del giorno è locale, non UTC.** `toISOString()` alle 01:00 di
  martedì in Italia scriverebbe lunedì: il turno di una persona è un fatto del
  suo giorno, non del meridiano di Greenwich.
- **«Libero» vuol dire un turno dichiarato riposo**, non «non ho scritto
  niente»: il vuoto è ignoranza, non tempo libero.
- **Rinominare una sigla riscrive i giorni già dipinti**, altrimenti il
  calendario si svuoterebbe a sorpresa.
- **Il bordo sinistro di ogni fascia porta il colore della persona**, il corpo
  quello del turno: con due turnari sovrapposti, senza bordo non si sa quale
  riga sia di chi.

### Prove
30 asserzioni nuove (1381) e 474 misurate in Chromium. Schema v22.

## [0.55.0] - 2026-09-21

Card **Calendari**: giorno, settimana, mese. E i turni si riconoscono da soli.

### La card
Nuovo tipo di card e nuovo modello di sezione (**Calendari**, famiglia «una
card sola, già piena»). Legge **qualunque** calendario di Home Assistant —
nessuno scelto vuol dire tutti — e lo mostra in tre viste che restano sulla
card, con avanti/indietro e un **OGGI** che compare solo quando serve.

- **Giorno**: l'elenco delle voci con l'orario a parole.
- **Settimana**: sette colonne, lunedì per primo (in Italia la settimana parte
  di lunedì; `getDay()` dice domenica, e va corretto).
- **Mese**: sei settimane intere, fino a tre voci per casella e `+N` per il
  resto.

### I turni
Un turnario non è un calendario qualunque: le voci si ripetono e si
riconoscono dal nome. **Mattino, pomeriggio, sera, notte, riposo, ferie,
malattia** vengono riconosciuti e colorati sempre allo stesso modo — anche
scritti con **una lettera sola** (M, P, N, R), che è come li scrive mezzo
mondo. Il colore del turno vince su quello del calendario: è l'informazione
che si guarda da lontano.

La lettera sola si confronta sulla **stringa intera**, mai cercata dentro le
parole: una «N» dentro «Nonno compleanno» non è un turno di notte, e questo è
un test.

### Dettagli che si vedono solo quando sbagliano
- **La fine di un evento di giornata intera è esclusiva**: un giorno solo
  arriva come `21 → 22`. Senza togliere un minuto, «Ferie» colorava anche il
  giorno dopo.
- **La legenda descrive quello che è disegnato, non la cache**: nella vista
  giorno gli eventi caricati sono quelli della finestra, ma disegnati solo
  quelli del giorno — una legenda costruita sulla cache annunciava un turno
  che non si vedeva.
- **La navigazione non si salva.** È stato della camera, come il fuoco sulla
  mappa: scriverla nel dashboard vorrebbe dire ritrovare marzo aperto due
  settimane dopo. La **vista**, invece, è una scelta e si salva.

### Verificato sul sorgente, non a memoria
`homeassistant/components/calendar/__init__.py` della **2026.9.2**:
`CalendarEventView` serve `GET /api/calendars/<entity_id>?start=&end=`, con
start ed end **obbligatori**, e restituisce ogni evento con `start`/`end` nella
forma `{dateTime}` oppure `{date}` per le giornate intere.

### Se Home Assistant non ha calendari
La card non resta muta: dice **dove** si aggiungono e **quale scegliere** —
Calendario locale, Google Calendar, CalDAV, Remote Calendar — con la differenza
che conta fra loro. La card legge qualunque sorgente: cambiare idea dopo non
costa niente qui.

### Prove
31 asserzioni nuove (1351) e 474 misurate in Chromium. Schema v21:
`calendars[]`, `view`, `colors{}`.

## [0.54.0] - 2026-09-20

L'ultima ora — e le tre cose che si rompevano solo su una finestra così stretta.

### Il periodo richiesto
**1 ora** entra fra i periodi, prima di 6 ore, 24 ore, 3 giorni, 7 giorni. Vale
per la card **Andamento** (le schede sopra il grafico e la tendina dell'editor)
e per la card **Grafico**, che fino a ieri guardava *sempre* le ultime 24 ore
senza che si potesse dirlo: adesso ha il suo PERIODO, e scrive sotto la linea
quale sta mostrando.

### Le tre cose che una finestra di un'ora rompe

Aggiungere la voce all'elenco sarebbe stato un minuto. Il lavoro è che a
un'ora **tre cose smettevano di funzionare**, e nessuna si vedeva a 24 ore:

1. **L'asse del tempo scriveva cinque volte la stessa ora.** L'etichetta era
   fissa a `HH:00`: su una finestra di sessanta minuti diventava
   `11:00 12:00 12:00 12:00 12:00`. Adesso la granularità segue la finestra —
   minuti sotto le due ore, ore tonde fino a tre giorni, giorni oltre.
2. **Una lettura che non cambia spariva.** Con `minimal_response` il recorder
   restituisce *un solo campione* quando nell'intervallo non è successo niente,
   e il grafico scartava le serie con meno di due punti: su un'ora capita di
   continuo — un termostato fermo, una tensione stabile — e il risultato era un
   grafico vuoto quando la risposta giusta era «è piatta». Un campione solo ora
   diventa una riga piatta, nel grafico e nella sparkline.
3. **La cache durava cinque minuti fissi.** Su sette giorni è niente; su
   un'ora è l'**8%** della finestra, cioè storia visibilmente vecchia proprio
   dove si guarda cosa sta succedendo adesso. Ora la cache dura un
   sessantesimo della finestra, fra mezzo minuto e cinque.

### Due difetti trovati per strada
- **Le schede del periodo sparivano mentre lo storico caricava**, e con loro il
  modo di cambiare finestra: proprio quando uno vuole stringere a un'ora
  perché a 24 non vede niente, il comando non c'era. Adesso si disegnano
  sempre, anche sopra un grafico vuoto o in errore.
- **La cache della sparkline era per entità, non per (entità + periodo)**: due
  card sulla stessa grandezza con periodi diversi si rubavano il risultato, e
  vinceva la prima arrivata.

### Prove
9 asserzioni nuove (1320) e 474 misurate in Chromium. Rimettendo i difetti la
suite fallisce con `["11:00","12:00","12:00","12:00","12:00"]` e col grafico
vuoto: esattamente quello che si sarebbe visto.

### Dove l'«ultima ora» NON è stata messa, e perché
- **Analisi economica**: i suoi periodi sono di *calendario* (oggi, settimana,
  mese, anno) perché la bolletta arriva per mese solare. «Ultima ora» contro
  una tariffa non vuol dire niente.
- **Bande «ultime 24 ore»** della card Sistema e della card Monitoraggio: sono
  costruite sulle **statistiche orarie** di Home Assistant, dove un'ora è *un
  solo bucket* — una banda di un punto. Per farle a un'ora servono le
  statistiche a 5 minuti (`period: "5minute"`), che sono un'altra chiamata e
  un'altra scala: è un lavoro a sé, non un'opzione da aggiungere all'elenco.

## [0.53.0] - 2026-09-13

La memoria non era al 100%, e la mappa era coperta dalle sue stesse etichette.

### 1. «MEMORIA 100%» era un errore di accoppiata, e la card lo nascondeva
Nella card Sistema la casella **MEMORIA TOTALE** era impostata su
`/hostroot disk size` — **la dimensione di un disco**, 220,6 GiB. Diviso per
1753,9 MiB di memoria usata fa **795%**, che la card tagliava a 100 e mostrava
in rosso. La riga delle ultime 24 ore, che non tagliava niente, scriveva
`771% – 833%`: due conti della stessa cosa, e nessuno dei due vero.

Il difetto vero non è la scelta sbagliata — è che **la card la faceva sembrare
giusta**. Adesso:

- **`_sysMemInfo()` controlla le unità.** 1753 MiB «su» 220,6 GiB non è una
  percentuale: sono due grandezze diverse. Quando le unità non combaciano la
  card scrive **quali due entità** non vanno d'accordo e con che unità, invece
  di disegnare un anello rosso.
- **Usata non può superare il totale.** Oltre il 105% l'accoppiata è sbagliata
  per definizione: trattino e spiegazione, non un 100% inventato.
- **Nuova casella «MEMORIA IN PERCENTUALE»** (schema v20). Se l'apparecchio la
  pubblica già calcolata — e Glances lo fa, `Utilizzo della memoria` = 11,1% —
  **vince su tutto il resto**: la calcola chi conosce la macchina, con la sua
  definizione di «occupata» (cache e buffer esclusi). Viene trovata da sola.
- **La riga dei limiti e l'anello leggono lo stesso totale.** Erano due calcoli
  separati, ed è esattamente per questo che dicevano numeri diversi.
- Nell'editor, sotto le caselle della memoria, ora c'è **il conto vivo**:
  «Adesso: 11,1% — dal sensore in percentuale». Una percentuale sbagliata vista
  sulla card è un enigma; vista accanto alle due entità che la producono è ovvia.

### 2. Mappa 3D: i muri hanno uno spessore, e le etichette si sono ritirate
Il difetto più grosso non era il 3D: erano **trenta pastiglie sovrapposte alla
pianta**. Sei etichette per stanza coprivano esattamente la geometria che
dovevano descrivere.

- **Muri come volumi.** Ogni lato era un piano ruotato di 90°: visto dall'alto
  spariva in una riga di un pixel. Adesso ha tre superfici — faccia esterna,
  faccia interna e **coronamento** in cima, la striscia orizzontale che è
  l'unica cosa che dice «questo muro ha uno spessore». Nuovo cursore
  **SPESSORE MURI** (3-30, di fabbrica 9).
- **Etichette in sintesi** (di fabbrica): al massimo quattro per stanza, in
  quest'ordine — ciò che è fuori posto (una porta aperta, un allagamento, un
  fumo), la temperatura, e **una sola** pastiglia «N accese» al posto di tre
  «ON» affiancati. Il resto non sparisce: è dentro la stanza, che si apre
  toccandone il nome. In un clic si torna a **Tutte**, o si spengono con
  **Nessuna**.

### Prove
20 asserzioni nuove (1311) e 474 misurate in Chromium. Rimettendo il difetto
della memoria la suite fallisce con `pct: 100`, cioè lo schermo di partenza.

### Ancora da fare sulla mappa
Arredi come volumi estrusi, e porte e finestre come **aperture dentro il muro**
invece che come tipi di lato. Sono il passo successivo: questa versione mette
la casa in piedi, non la arreda.

## [0.52.0] - 2026-09-12

Tre cose che lo schema sapeva fare e l'editor non diceva.

### 1. «Perché la lavatrice non può stare sotto l'interruttore FEM?»
Perché **ci stava già**. L'interruttore FEM è il sensore collegato a **Casa**,
cioè la radice dello schema: ogni carico senza un padre gli sta sotto per
costruzione. Offrirlo nell'elenco «compreso dentro» sarebbe stato un doppione
della voce vuota.

Il vero difetto era il **disegno**: la parentela dichiarata nell'analisi
economica puntava a quell'entità, e la card la disegnava come un **ramo nuovo**
sotto Casa — con la stessa identica lettura. Risultato: 356 W appesi a 356 W, la
somma dei rami più alta del totale di casa e il «Non misurato» sparito.

- un carico dichiarato sotto il sensore di Casa è una **radice**, non un figlio
  di un nodo duplicato;
- il sensore di Casa non viene disegnato come carico nemmeno se lo si aggiunge
  a mano fra i carichi monitorati;
- con un **generale** diverso da Casa, chi stava sotto Casa passa al generale;
- la voce vuota adesso si chiama **«— sta sotto Casa —»**, e sotto l'elenco c'è
  la frase che spiega perché quel sensore non compare fra le scelte.

E per i casi veri in cui un padre **esiste ma non è fra i carichi monitorati**
(il generale, o un quadro dichiarato nell'analisi economica), l'elenco ha un
gruppo nuovo — **«Contatori a monte, non fra i carichi»** — perché un elenco che
non contiene ciò che il disegno usa sta mentendo.

### 2. «Illuminazione e Luci: qual è la differenza?»
Nessuna, a leggere le etichette. Tutta, a guardare cosa fanno: **Luci** crea
UNA card con dentro tutte le luci; **Illuminazione** crea UNA CARD PER OGNI
luce. Lo stesso valeva per i due **Clima**.

La griglia dei modelli ora è divisa in due famiglie dichiarate:

- **UNA CARD SOLA, GIÀ PIENA** — Stanze, Tutte le luci, Temperature, Controllo
  clima, Monitoraggio, Economia, Mini PC · Server
- **UNA CARD PER OGNI ENTITÀ TROVATA** — Sicurezza, Energia, Clima,
  Illuminazione, Presenza, Aperture, Irrigazione · Giardino

Ogni descrizione dice in maiuscolo quante card produce. Nessuna etichetta è più
uguale a un'altra.

### 3. Nuovo modello «Irrigazione · Giardino»
Come «Aperture»: oggi in questa casa non esiste nessuna entità `valve` né un
relè d'irrigazione, quindi non produce niente. Il giorno che arriva la
centralina la sezione si costruisce da sola.

Riconosce elettrovalvole (`valve`), relè e pulsanti col nome da giardino
(irrigazione, settore, prato, orto, aiuola, goccia), l'**umidità del terreno**
(`sensor` + `device_class: moisture`, che è il contenuto d'acqua del suolo, non
l'umidità dell'aria) e i sensori di pioggia.

### Prove
14 asserzioni nuove (1293 in totale) più 474 misurate in Chromium. Rimettendo
il difetto del punto 1, la suite fallisce disegnando l'interruttore generale
come ramo da 2180 W con il resto della casa inghiottito: esattamente lo schermo
di partenza.

## [0.51.0] - 2026-09-06

Le prese Shelly del phon non sono zone d'allarme.

### Il difetto
La card della sicurezza annunciava «4 non rispondono» ed elencava, sotto DA
GUARDARE, quattro entità della stessa presa: Surriscaldamento, Sovracorrente,
Sovratensione, Sovra potenza. La presa era staccata dalla rete, quindi tutte e
quattro erano `unavailable`, e il riconoscimento automatico delle zone le aveva
prese per sensori dell'impianto.

Motivo: cercava **tutti** i `binary_sensor` con una `device_class` fra quelle
riconosciute, e fra quelle c'era `problem`. Ma `problem` non è una classe di
sicurezza: è la classe con cui **qualunque** apparecchio dice «ho qualcosa che
non va». Shelly la usa per i propri quattro allarmi elettrici, e li marca anche
`entity_category: diagnostic` — cioè dichiara lui stesso che parlano di sé, non
della casa.

### La correzione
Due filtri, non uno, perché uno solo lascia sempre un buco:

- la classe `problem` (e `safety`) **non viene più proposta da sola** — resta
  però scegliibile a mano, perché un rilevatore tecnico vero marcato `problem`
  esiste;
- ogni entità con una `entity_category` (diagnostica o configurazione) è fuori
  dal riconoscimento automatico.

Il primo funziona subito; il secondo appena il registro entità è caricato. Se il
registro non c'è ancora, il difetto non torna comunque.

### L'utente sceglie, non il sistema
Nell'editor della centrale compare un cassetto **«ALTRI n SENSORI, TENUTI
FUORI»**: elenca esattamente ciò che il riconoscimento ha scartato, dice quali
sono diagnostica, e ognuno si accende con un clic. Escludere non è nascondere.

### Una funzione sola invece di tre copie
La stessa condizione era scritta tre volte — nella card, nell'editor e nel
gestore del pulsante di esclusione. Ora è `_alarmAutoZones()`, letta da tutte e
tre: tre copie della stessa regola divergono sempre, ed è la seconda volta in
due versioni che questo difetto si presenta.

### Prove
7 nuove asserzioni (1274 in totale). Rimettendo il difetto la suite fallisce
con `<b>6</b> non rispondono`, cioè esattamente lo schermo di partenza.

## [0.50.0] - 2026-09-06

Quella griglia non era l'elenco delle tue sezioni, e non lo diceva.

### Il difetto: due posti, due vocabolari, la stessa azione
In alto quattro pulsanti — STANZE, LUCI, TEMPERATURE, CLIMA. Nell'editor della
pagina una griglia di riquadri colorati — Sicurezza, Energia, Clima,
Illuminazione, Presenza, Monitoraggio, Economia, Sistema. Sembravano due metà
dello stesso elenco, e nessuna delle due diceva cosa fosse.

Non erano l'elenco delle sezioni della dashboard: erano **modelli con cui
crearne una nuova**. Ora la griglia lo scrive («questi non sono le tue
sezioni»), **ogni modello dice cosa creerà**, e **i quattro generatori della
barra stanno anche nella griglia** — un posto solo dove guardare.

### Il modello Sistema è nato prima della card Sistema
Costruiva una sezione di trenta card `sensor` pescando le entità **per nome**
con una regex. Dalla 0.47.0 esiste una card che parte dall'**apparecchio** e
trova tutto da sola: adesso il modello crea **quella**, con l'apparecchio già
suggerito (quello con più letture numeriche). Suggerito, non imposto: resta una
casella dell'editor come le altre, e senza un apparecchio adatto la card nasce
da collegare a mano invece di inventarsi qualcosa.

Il modello si chiama **«Mini PC · Server»**, che è il nome con cui uno lo cerca.

I punteggi di quel modello **restano**, e servono: rivendicano i sensori
diagnostici in composizione automatica, altrimenti la temperatura della CPU
finisce fra quelle delle stanze. Ora però rivendicano e basta — una card sola,
non trenta.

### Nuovo modello: Aperture
Tapparelle, tende e basculanti. In questa casa non esiste ancora **nessuna**
entità `cover`, quindi oggi non produce niente: il giorno che arrivano gli
attuatori la sezione si popola da sola invece di doverla inventare allora.

### Verificato
- 1267 asserzioni frontend, 474 misurate in Chromium.
- Provato che il modello Mini PC crea **una** card di tipo `system` e non una
  per sensore, e che la temperatura della CPU **non** finisce fra le
  temperature delle stanze né come card singola da nessuna parte.

## [0.49.0] - 2026-09-05

La centrale risponde anche alla domanda vera: **posso inserire?**

### Zone e sensori, sopra i pulsanti
Una centrale è un'entità; un impianto vero è trenta. Quello che serve prima di
inserire non è lo stato della centrale — quello si vede — ma quale contatto è
aperto, quale sensore ha la batteria a terra e quale ha smesso di rispondere.

Sopra i pulsanti compaiono ora delle pastiglie: **in allarme**, **manomessi**,
**aperte**, **non rispondono**, **batteria scarica**. Se non c'è niente da dire,
una riga sola: *«N sensori, tutto a posto»* — non cinque pastiglie a zero. Le
aperture aperte sono anche elencate per nome e stanza, perché inserendo la
centrale le escluderà o rifiuterà, e conviene saperlo **prima** di premere.

### Nessuna marca nel codice
Il riconoscimento è per **`device_class`** — porta, finestra, basculante,
movimento, presenza, urto, rumore, fumo, gas, monossido, allagamento,
manomissione, guasto — e mai per nome o per integrazione. Il giorno che la
centrale cambia marca, questa parte non cambia una riga.

La **batteria** viene cercata sull'**entità sorella dello stesso apparecchio**,
non fra gli attributi del contatto: è dove la mettono quasi tutte le
integrazioni, e guardare solo negli attributi vuol dire non trovarla mai. Stessa
strada per la manomissione. La soglia di «scarica» è tua (di fabbrica 20%).

Come sempre: l'elenco trovato da solo si può riscrivere a mano, sensore per
sensore, e un elenco vuoto torna a significare «trovali tu».

### Verificato
- 1255 asserzioni frontend, **474 misurate** in Chromium: che le zone stiano
  **sopra** i pulsanti (la domanda viene prima del gesto), che un'apertura
  aperta sia ambra e non verde, che le pastiglie siano abbastanza grandi da
  toccarle, che niente esca dalla card, e che escludendo un sensore la lista
  trovata diventi davvero una lista scritta a mano.
- Schema v19.

## [0.48.0] - 2026-09-05

Spostare una card dove vuoi, e leggere ogni numero contro i suoi limiti.

### «Sposta in…» addosso alla card
Spostare una card in un'altra sezione **si poteva già fare**, ma solo da dentro
CONFIGURA, tre livelli sotto, fra NOME e ICONA — e **solo verso le sezioni della
pagina che si stava guardando**. Quella seconda parte è il difetto vero:
«porta Mini PC fuori da Monitoraggio» quasi sempre vuol dire portarlo in una
sezione che su quella pagina non esiste ancora, e un elenco di destinazioni che
si ferma al bordo della pagina risponde a una domanda che nessuno ha fatto.

Ora, in modifica, **ogni card porta addosso un «SPOSTA IN…»**, accanto alle
frecce e a CONFIGURA — dove sta già la mano di chi riordina. L'elenco è
raggruppato per pagina e comprende **ogni sezione di ogni pagina**; quella in
cui la card sta già è marcata *«è qui»* e non si può scegliere. Una pagina senza
sezioni — la mappa 3D — non compare, perché non è un posto dove una card possa
andare.

Se la card finisce su un'altra pagina, **il pannello di modifica si chiude**:
tenerlo aperto significherebbe modificare qualcosa che non è più sullo schermo.

### Stato contro i limiti, nella card Sistema
Un numero da solo non dice se è normale. 33 °C vuol dire una cosa se la macchina
è stata fra 28 e 34 tutto il giorno, un'altra se un'ora fa toccava 74.

Sotto gli anelli c'è ora **una pista per ogni lettura** — CPU, GPU, memoria,
ogni disco, ogni temperatura — con sopra tre cose:

- le **soglie** disegnate come fasce di sfondo (ambra l'attenzione, rossa
  l'allarme), così si vede *quanto* manca al limite e non solo che non lo si è
  raggiunto;
- **dove quella lettura è stata nelle ultime 24 ore**, come barra pallida;
- **dov'è adesso**, come tacca, del colore della soglia in cui cade.

Le statistiche a lungo termine portano già `min` e `max` per bucket su tutto ciò
che ha `state_class: measurement`: **una sola interrogazione** per tutte le
letture insieme, e nessuno storico da tenere per conto nostro.

Tre stati, tre frasi diverse: sta ancora leggendo, il recorder non risponde,
oppure alcune letture non hanno statistiche. Disegnano la stessa cosa — nessuna
barra pallida — ma non sono la stessa cosa, e tacere in tutti e tre i casi
lascerebbe a indovinare.

La memoria è l'unica percentuale **calcolata** e non letta: le sue statistiche
arrivano in MiB e vengono riportate sulla stessa scala con cui è calcolata la
lettura di adesso. Senza, la barra pallida finirebbe a fondo pista per un
valore che vale il 25%.

Si spegne dall'editor con una spunta: è una scelta, non un obbligo.

### Verificato
- 1230 asserzioni frontend, **462 misurate** in Chromium: che la tacca del disco
  all'80,7 % cada davvero all'80,7 % della pista, che la fascia d'attenzione
  cominci esattamente sulla soglia e non a occhio, che l'intervallo delle 24 ore
  stia dove dicono le statistiche, che la tacca non esca mai dalla pista
  nemmeno a fondo scala, e che una card spostata su un'altra pagina sparisca
  davvero da dove stava.

## [0.47.0] - 2026-09-04

Card **Sistema**: un computer sorvegliato per quello che è, non per le
grandezze elettriche che non ha.

### Perché una card a sé e non il Monitoraggio
Il monitoraggio è costruito su grandezze normate — 230 V ±10% secondo EN 50160,
soglie di temperatura sui quadri. La RAM in MiB e un disco pieno all'80% non
stanno in quella tassonomia: infilarceli peggiora entrambe le card, ed è il
motivo per cui il mini PC lì dentro sembrava «un po' random».

### Si sceglie l'apparecchio, non novanta entità
La card parte dall'oggetto giusto: **un dispositivo di Home Assistant**. Scelto
quello, trova da sola fra le sue entità carico CPU e GPU, memoria usata/libera/
totale, swap, temperature, dischi, rete, code di lettura e scrittura, container
attivi e da quanto è accesa la macchina.

**Trovare non è decidere.** Ogni casella ha la sua tendina, e l'opzione
automatica scrive nero su bianco *cosa* ha trovato («trovato da solo: Utilizzo
della CPU»), così si vede se ha preso la cosa giusta prima di fidarsi.
Temperature e dischi si spengono uno per uno con un occhio: al primo tocco la
lista trovata diventa una lista tua, e un elenco vuoto torna a significare
«cercale tu» invece di «non mostrarne nessuna» — altrimenti dall'editor non si
tornerebbe più indietro.

### Le trappole di un vero server, gestite
- **Lo stesso disco sotto tre punti di mount.** In un container `/etc/hosts`,
  `/etc/hostname` e `/etc/resolv.conf` sono legami al disco di sistema: senza
  deduplica la card elencava quattro volte lo stesso 80,7 %. Due mount con
  dimensione e occupato identici sono lo stesso disco, e vengono contati una
  volta sola.
- **Loopback e ponti Docker non sono traffico**: `lo`, `br-*`, `veth*` restano
  fuori dalla rete. Sono la macchina che parla con se stessa.
- **Le partizioni ripetono il disco che le contiene**: se c'è `sda`, allora
  `sda1` e `sda2` sono la stessa coda vista in due punti. Resta l'aggregato.
- **Il load average non è una percentuale**: `Carico CPU 0.03` è un numero di
  processi, e non viene scambiato per `Utilizzo della CPU 7,5 %`.
- **Swap e memoria dei container non sono memoria di sistema.**
- **La percentuale di memoria** si ricava dal totale quando c'è, altrimenti da
  usata + libera: è la stessa cosa, ed è meglio che dichiarare «non
  disponibile» un dato che si ha sotto un'altra forma.

### Soglie tue
Attenzione e allarme per CPU, memoria, disco e temperatura — verde, ambra,
rossa. Sono valori, non verità: un disco al 90 % su una macchina che scrive log
è normale, su un database no. Una soglia lasciata vuota **non è zero**: zero
accenderebbe l'allarme sempre.

### Verificato
- 1200 asserzioni nella suite frontend, **443 misurate** in Chromium headless:
  che l'arco dell'anello copra davvero il 7,5 % della circonferenza per un
  valore di 7,5, che il disco all'80,7 % sia ambra e la CPU al 7,5 % verde,
  che la barra sia lunga l'80,7 % della sua pista, che sul telefono gli anelli
  vadano a capo invece di stringersi fino a diventare illeggibili.
- Schema v18, con la migrazione provata in andata e ritorno.

## [0.46.0] - 2026-08-30

Il contatore generale, e i grafici che smettono di mescolare megabyte e megabit.

### Contatore generale: una dichiarazione invece di venti
Chi ha un interruttore generale misurato vedeva **il generale e la lavatrice
come due rami paralleli della casa** — un impianto che non esiste — finché non
dichiarava a mano, carico per carico, «questo sta sotto quello».

Ora c'è un campo solo, nell'editor del flusso: **CONTATORE GENERALE**. Dichiarato
una volta, **ogni carico che non ha già un padre gli finisce sotto**. Le
parentele dichiarate continuano a vincere: il generale risponde solo per chi non
ha ancora una risposta.

Sotto il generale compare **Altri carichi**: quello che il generale legge e i
suoi figli non spiegano. È un numero vero — i carichi non misurati a valle — non
un arrotondamento fra sensori. Un generale dichiarato ma inesistente, o senza
lettura di potenza, lascia i carichi dove sono invece di appenderli al vuoto.

### Il tipo di grandezza comprende l'unità
Home Assistant mette sotto `data_rate` **sia i MB/s di un disco sia i Mbit/s di
una scheda di rete**, e sotto `data_size` sia la RAM in uso sia la dimensione di
una partizione. Il grafico «tutte di un tipo» li metteva su un asse solo e non
confrontava niente — mentre il suggerimento della card prometteva il contrario.

Il tipo è ora la coppia **classe + unità**: `Velocità dati · MB/s` e `Velocità
dati · Mbit/s` sono due voci distinte. Di conseguenza:

- la **memoria** (`data_size · MiB`) si separa dalla dimensione dei dischi;
- il **carico della CPU** — che non ha nessuna `device_class`, solo un `%` —
  smette di essere invisibile: prima non era nascosto, era proprio assente.

Una card scritta prima porta la classe senza unità: continua a valere e a
significare «tutte le unità di questa classe», ed è offerta come tale
nell'editor.

### Cercare invece di scorrere
Il selettore «aggiungi una grandezza» era una tendina con **tutte** le entità
numeriche dell'impianto. Su un impianto vero non è un elenco, è un muro.
Ora c'è un **campo di ricerca**: cerca fra nome, entity_id, **dispositivo**,
stanza e unità, a parole in qualunque ordine — `mini pc memoria` trova quello
che si sta cercando anche se il nome dell'entità non contiene le due parole
insieme.

### «Tutto un dispositivo», in un colpo solo
Il riempimento in blocco offre ora anche **ogni dispositivo con più di una
lettura numerica**. È il modo di dire «il mini PC» senza sceglierne novanta a
mano. Le entità di servizio (versione firmware, potenza del segnale) restano
fuori, e le letture sono ordinate per unità: se il tetto delle linee taglia,
taglia dentro un'unità sola.

### Verificato
- 1157 asserzioni nella suite frontend, **416 misurate** in Chromium headless.
- Il difetto del generale è nei test in entrambe le direzioni: senza, tre rami
  affiancati; con, un ramo solo e i conti che tornano (il generale è la somma
  dei suoi figli, «Altri carichi» compreso).

## [0.45.0] - 2026-08-30

Analisi economica **nel tempo**: grafico di confronto, mese specifico, batteria.

### Due difetti corretti prima di aggiungere qualsiasi cosa
Il pannello leggeva le statistiche come *ultimo `sum` meno primo `sum`*. Due
conseguenze, entrambe reali:

1. **Il primo bucket della finestra spariva dai totali.** Su trenta giorni era
   un giorno intero di consumo mai contato; su "oggi" era la prima ora.
2. **Le fasce orarie erano sbagliate di un'ora.** L'energia veniva attribuita
   alla fascia dell'ora *precedente*, e le due ore che contano davvero sono
   proprio i confini: le 8 e le 19. Consumo delle 8, che è F1, veniva
   fatturato come F2.

Ora si legge il campo **`change`** di `recorder/statistics_during_period`, che
dichiara quanta energia è passata *dentro* il bucket. È lo stesso campo che
somma il frontend di Home Assistant per calcolare la crescita di un contatore
(`calculateStatisticSumGrowth`). `sum` resta solo come ripiego per un recorder
che non lo restituisse. C'è un test che rimette il difetto e cade.

### Periodi di calendario, non finestre mobili
"30 giorni" è diventato **"Mese"**, e vuol dire *agosto*, non gli ultimi trenta
giorni. La bolletta arriva per mese solare: senza questo, il confronto con la
bolletta — che è lo scopo dichiarato della card — non era possibile. Stessa
cosa per Giorno, Settimana (che comincia di **lunedì**) e Anno.

Accanto ai quattro tab c'è ora una **navigazione avanti/indietro**:
`‹ Luglio 2026 ›`. È navigazione, non configurazione: **vive in memoria e non
finisce nel dashboard salvato**, così un tablet a muro che si riapre non resta
bloccato su marzo. Cambiare scala la azzera.

### Il grafico storico
Una colonna per ogni ora / giorno / mese del periodo, disegnata **a mano in
SVG**: nessuna libreria, nessuna dipendenza che un giorno può sparire.

- **Barra di sinistra: quello che ha consumato la casa**, divisa in azzurro
  (comprato dalla rete) e ambra (venuto dal sole). *La parte ambra è il
  risparmio, nel punto in cui è successo.*
- **Barra di destra: quello che ha prodotto l'impianto**, divisa in ambra
  (rimasto in casa) e verde (immesso in rete).
- Le colonne sono prese dal **calendario**, non dai dati: un giorno senza
  statistiche resta una colonna vuota invece di sparire e far scivolare tutte
  le altre di un posto.
- **Toccando una colonna ci si entra dentro**: dall'anno al mese, dal mese al
  giorno. È il modo naturale di chiedere "e in marzo quanto?".
- Le etichette sono HTML sotto l'SVG, non testo dentro: l'altezza del grafico è
  in pixel e non segue la larghezza della card, e i numeri non si stirano.

### Confronto col periodo precedente
`rispetto a luglio 2026 · consumo −3% · produzione +4% · energia −3,12 €`.
Il periodo precedente **non è una seconda interrogazione**: è la stessa,
cominciata una finestra prima e tagliata al confine. Contro un periodo vuoto
non viene dichiarata nessuna variazione: +1400% contro zero non è
un'informazione.

### Batteria di accumulo
Due nuovi contatori facoltativi, **carica** e **scarica** (schema v17), rilevati
anche dalla Dashboard Energia con un clic. Con l'accumulo collegato:

    consumo di casa = prelievo − immissione + produzione + scarica − carica
    autoconsumo     = produzione + scarica − carica − immissione

Senza batteria i due termini valgono zero e la formula torna esattamente quella
di prima. La **perdita di ciclo** (carica maggiore di scarica, tipicamente un
decimo) non viene nascosta: abbassa l'autoconsumo, che è dove finisce davvero,
ed è scritta a parole perché nessuno la scambi per un errore di misura.

### Coerenza dei colori
Le righe sotto il grafico usano ora **gli stessi colori del grafico**: azzurro
la rete, ambra il sole rimasto in casa, verde quello immesso. Prima l'ambra
voleva dire "immissione" nelle righe e "sole" nel grafico, nella stessa card.
La batteria è viola: è l'unica voce che nel grafico non ha una barra propria.

### Verificato
- `recorder/statistics_during_period` accetta `change` in `types` e `hour`,
  `day`, `month` in `period` — schema letto dal sorgente di core 2026.8.3.
- `BatterySourceType`: `stat_energy_from` è la **scarica**, `stat_energy_to` la
  **carica** — letto dal sorgente, stessa convenzione della rete.
- 1141 asserzioni nella suite frontend, **405 misurate** in Chromium headless
  (geometria e stili calcolati, non immagini), più schema, pannello, notifiche.

## [0.44.0] - 2026-08-30

Modalita' chiosco per i tablet a muro — scelta A: **una dashboard sola**.

### Perche' A
Dal tablet in camera devi poter accendere le luci della sala. Quindi i tablet
vedono **le stesse pagine**, non una configurazione separata da tenere
allineata: cambia solo cosa compare e chi puo' modificare.

### Chi e' in chiosco
Un utente di Home Assistant **non amministratore**. Quello e' un confine di
permessi vero; il pannello decide solo cosa disegnare dentro quel confine.
**L'assenza di `hass.user` vale amministratore, mai chiosco**: indovinare al
contrario chiuderebbe fuori il proprietario dal suo stesso editor la prima
volta che Home Assistant consegna l'oggetto in ritardo, e da dentro il pannello
non ci sarebbe modo di tornare indietro.

### Cosa cambia sul tablet
- **Niente editor**: nessun MODIFICA, nessun salvataggio, nessuna maniglia di
  trascinamento, e il pannello di modifica non viene nemmeno costruito.
- **Pagine e sezioni**: ognuna ha la sua spunta *si vede sui tablet*, decisa da
  te. Chi non ha la chiave (una pagina scritta prima di oggi) resta **visibile**:
  nasconderla da sola sarebbe il sistema che decide al posto tuo.
- **Nessuna pagina abilitata** non lascia uno schermo muto: lo dice a parole.
- **Schermo scuro dopo N minuti** e **ritorno alla prima pagina dopo N minuti**,
  entrambi a scelta e entrambi **spenti di fabbrica**: uno schermo che si
  spegne da solo senza essere stato chiesto e' un guasto, non una funzione.
  Il tocco che riaccende **non preme** quello che c'era sotto.
- **ANTEPRIMA CHIOSCO** nell'editor della pagina: vedi esattamente quello che
  vede un tablet, senza cambiare niente, e si esce dal pulsante in alto.
- I comandi restano comandi: una card di una luce, su un tablet, si tocca e si
  accende. Verificato.

### Nota sulla sicurezza
Il confine reale e' l'utente non amministratore (piu' `local_only` se vuoi
limitare l'accesso alla rete di casa). La barra laterale ridotta e' cosmetica.
Un `panel_custom` **non puo'** essere la dashboard predefinita di Home
Assistant: per far partire un tablet direttamente qui serve una dashboard
Lovelace con una vista `panel` e una sola card `custom:cyborg-dashboard`.

Schema v16.

### Verifiche
1080 asserzioni frontend (22 nuove sul chiosco), 368 misurate in Chromium, piu'
schema, notifiche e chiave di cache.

## [0.43.0] - 2026-08-26

La bolletta vera: fasce orarie, voci fisse, IVA. Piu' la gerarchia in un posto
solo e le letture del monitoraggio scelte a mano.

### Tariffa monoraria o multifascia F1/F2/F3
Fasce verificate su **due fonti indipendenti**, non a memoria:
- **F1** lun-ven 08:00-19:00, festivi esclusi
- **F2** lun-ven 07:00-08:00 e 19:00-23:00; **sabato 07:00-23:00**
- **F3** lun-sab 23:00-07:00, piu' **tutta la domenica e i festivi nazionali**

- In multifascia il sistema legge le statistiche **ora per ora** e capisce da
  solo dove e' finita l'energia: e' l'unica granularita' che possa dirlo, un
  secchio giornaliero non sa se quei kWh sono andati alle undici del mattino o
  a mezzanotte. Home Assistant tiene le statistiche orarie per sempre, quindi
  la domanda ha risposta su tutto lo storico.
- **Pasquetta compresa.** E' l'unico festivo nazionale mobile e vale F3: il
  calcolo della Pasqua (Meeus) e' verificato su tre anni — 2024 il 31 marzo,
  2026 il 5 aprile, 2027 il 28 marzo. Sbagliarlo significa fatturare male un
  lunedi all'anno, l'errore silenzioso che rende inutile un confronto.
- Un contatore che si azzera non produce consumo negativo.

### Le voci che rendono la card confrontabile con la bolletta
- **Voci fisse** — canone, quota di commercializzazione, quota potenza — al
  giorno, al mese o all'anno, **riproporzionate al periodo mostrato** usando il
  mese e l'anno gregoriani medi, cosi' un totale su "30 giorni" non deriva
  perche' febbraio e' corto. 90 € di canone annuo su 30 giorni fanno 7,39 €.
- **IVA** su energia e quote fisse; l'immissione si sottrae **dopo**, perche'
  il ritiro dedicato non e' una voce su cui il cliente paga l'IVA.
- Nella card: le tre fasce con kWh, percentuale ed euro sotto la riga del
  prelievo, il riquadro **Totale stimato in bolletta** con tutte le voci, e nel
  piede il **prezzo medio effettivo**.
- **Il prezzo monorario resta dov'era**: le tre fasce vivono altrove, quindi non
  ci sono due verita' per lo stesso numero e cambiare modo non fa reinserire
  nulla. Se il recorder non risponde la card torna al prezzo unico **e lo
  dichiara**, invece di mostrare zero.

### La gerarchia dei carichi in un posto solo
Nuova sezione **GERARCHIA DEI CARICHI** nell'editor della pagina: ogni contatore
una volta sola, raggruppato per grandezza, con il suo padre — e la nota *via …*
quando la parentela arriva dall'altro sensore dello stesso apparecchio. Le card
restano per dichiararla al volo: e' sempre la stessa mappa.

### Il monitoraggio: quali letture vedere
- **Il difetto**: la card trovava le letture da sola in base al `device_class` e
  non c'era **nessun modo** di dire quali vedere sotto Tensioni, Correnti,
  Temperature, Batterie. L'elenco a mano esisteva gia' nel codice, ma senza un
  comando che lo scrivesse e senza che lo schema lo salvasse: due pezzi su tre.
- Ora ogni gruppo attivo ha il suo elenco con l'occhio acceso/spento. Il primo
  tocco converte il gruppo da automatico a **scelto da te** — senza quella
  conversione, spegnere un occhio su un elenco trovato da solo non avrebbe
  niente su cui scrivere e non farebbe nulla.
- **AUTOMATICO** riporta il gruppo com'era. Il **massimo per gruppo** vale solo
  in automatico: su un elenco scelto a mano sarebbe un modo di nascondere in
  silenzio qualcosa che e' stato chiesto espressamente.
- Un'entita' scelta che poi sparisce da Home Assistant resta nell'elenco,
  marcata *assente*: altrimenti non ci sarebbe modo di toglierla.
- Schema v15.

### Verifiche
1057 asserzioni frontend, 368 misurate in Chromium — fra cui che la somma delle
tre fasce sia esattamente il costo del prelievo e che il totale del riquadro sia
davvero la somma delle righe sopra.

## [0.42.0] - 2026-08-26

«Compreso dentro» anche nell'editor del flusso energetico.

### Non era ridondanza: era la meta' mancante
L'editor dell'analisi economica offriva la parentela ("compreso dentro"),
quello del flusso energetico **no**: nome, icona e cestino, punto. Dichiararla
di la' e vederla applicata di qua funzionava dalla 0.38.0, ma non c'era modo di
dichiararla **qui**, ne' di verificare che fosse arrivata. Era esattamente
l'asimmetria che ha prodotto tre segnalazioni di fila.

### Novita'
- Ogni carico monitorato ha il suo menu **COMPRESO DENTRO**, con gli altri
  carichi della card e "— è un carico a sé —". Un carico non compare fra i
  propri possibili padri.
- **Il doppio controllo e' visivo, non manuale.** La parentela dichiarata
  nell'analisi economica — che ragiona in kWh — risulta **gia' scelta** qui,
  sui watt, con l'etichetta *già dichiarato nell'analisi economica*. Non si
  riscrive: si vede.
- Un padre che **non e' fra i carichi di questa card** viene detto invece che
  taciuto: *dipende da X, che non è fra questi carichi: viene disegnato lo
  stesso come padre*.
- Se la scelta locale e la mappa condivisa **divergono**, la card lo segnala e
  offre **ALLINEA**, che toglie la scelta locale e lascia parlare la mappa —
  senza dover indovinare quale delle due fosse quella giusta.
- Scegliere qui scrive nella **mappa condivisa di tutta la dashboard**: una
  sola verita', due posti da cui dichiararla e da cui controllarla. Gli anelli
  vengono spezzati subito, non in quattro punti che devono ricordarsene.

### Verifiche
994 asserzioni frontend, 341 misurate in Chromium — fra cui: scegliere un padre
dal menu trasforma davvero il nodo in un figlio nel disegno (un nodo di primo
livello in meno, uno di secondo in piu'), la scelta finisce sia sulla card sia
nella mappa condivisa, e tornando a "carico a sé" il disegno torna piatto.

## [0.41.0] - 2026-08-26

Due difetti che avevo introdotto io: la pagina che salta in cima e i cerchi
ancora fuori misura.

### La pagina saltava in alto a ogni tocco
- **Causa: il layout a incastro di 0.39.0.** Con le card a incastro la griglia
  ha righe da 6 px, e finche' ogni card non ha dichiarato quante gliene servono
  la pagina e' alta **una frazione del vero**. Il ripristino dello scorrimento
  girava *prima* di quella dichiarazione: il valore veniva tosato dall'altezza
  minuscola e la vista schizzava in cima. Misurato: scorrimento a 1240 px, dopo
  un ridisegno **0**.
- La sequenza e' ora: contenuto → aggancio dei comandi → **calcolo delle
  altezze** → ripristino dello scorrimento, tutto prima che il browser
  disegni. Misurato: 1240 → 1240.
- Prova permanente: scorri a meta' pagina, tocca una riga del pannello delle
  linee, e devi essere ancora li' — con la riga toccata **sotto il dito**.
  Rimessa la vecchia sequenza, la prova fallisce: non e' un'asserzione che
  passa da sola.

### I cerchi del flusso energetico erano ancora fuori misura
- 0.40.0 aveva allungato il riquadro per fare posto, ma i dischi erano rimasti
  **in pixel fissi**: su un telefono il riquadro e' 330 px e un disco da 104 px
  ne occupava un terzo, contro un quinto sul desktop.
- Il disco e' ora dichiarato nelle **stesse unita' del disegno** (`cqw`, cioe'
  una frazione del riquadro), esattamente come le coordinate: un nodo tiene la
  sua proporzione a ogni larghezza. Sul telefono il disco di CASA passa da 104
  a 57 px.
- Il pavimento e' **18 px**, non 22: il raggio codifica la potenza, e un
  pavimento che morde presto appiattisce la differenza fra una lampada da 25 W
  e un'asciugatrice da 160 W. Misurato: a 22 px i due venivano 11 e 13 pixel e
  l'ordine di grandezza smetteva di leggersi — che e' proprio quello che le
  dimensioni servono a dire.
- Con i dischi in proporzione l'allungamento verticale serve molto meno: da
  1.38 a **1.15**, quel tanto che basta a fare posto alle scritte, che restano
  a misura fissa per restare leggibili.
- Prova permanente: il disco deve pesare **la stessa frazione del riquadro** su
  telefono e desktop (scarto sotto il 3%).

### Verifiche
978 asserzioni frontend, 331 misurate in Chromium, piu' schema, notifiche e
chiave di cache.

## [0.40.0] - 2026-08-26

Il flusso energetico si legge anche sul telefono.

### Il difetto
I nodi del diagramma sono HTML posizionato in **percentuale** sopra un disegno
che si rimpicciolisce, ma i dischi e le scritte erano in **pixel fissi**. Su un
telefono il riquadro passa da 560 a 330 px mentre le pastiglie restano grandi
uguali: si accavallano. Con la gerarchia dei carichi finalmente rispettata
(0.38.0) il caso peggiore e' diventato il piu' comune — un padre e un figlio
incolonnati — e l'etichetta del padre finiva **sotto** il disco del figlio.
Misurato: 60x7 px di sovrapposizione su uno schermo da 390 px, zero su desktop.

La prova che c'era gia' non lo vedeva perche' misurava **solo foglie
affiancate**: nessuno aveva mai misurato una colonna padre-figlio su schermo
stretto.

### La correzione
- Su una card stretta (sotto i 460 px) il disegno viene **allungato in
  verticale**: le stesse percentuali cadono piu' distanti, i tracciati si
  stirano — il viewBox e' gia' `preserveAspectRatio="none"` — e le scritte
  restano leggibili invece di rimpicciolirsi con il resto. Rimpicciolire tutto
  in proporzione sarebbe stato piu' semplice e avrebbe reso le etichette da
  10 px alte 6.
- Il rapporto d'aspetto del riquadro passa **dallo stile inline al CSS**
  (`--vb`): un attributo `style` inline batte ogni foglio di stile, quindi la
  container query non avrebbe mai potuto vincerlo. E' la stessa trappola gia'
  pagata sui muri della mappa 3D.
- **Larghezza dei nomi e distanza fra i nodi erano la stessa variabile.** Sono
  due cose diverse: un figlio unico non ha nessuno accanto, quindi il suo nome
  puo' usare tutto lo spazio del padre. Con le due confuse "Friggitrice ad
  aria" usciva "Friggitrice a..." con mezzo diagramma vuoto intorno.

### Verifiche
Nuova prova permanente: telefono da 390 px, gerarchia aperta, **ogni** disco,
etichetta e valore confrontati a coppie con tutti gli altri. Zero
sovrapposizioni, nessun nome tagliato, figlio sotto il padre e staccato,
diagramma dentro lo schermo — e su schermo largo il disegno non viene allungato
inutilmente. 977 asserzioni frontend, 325 misurate in Chromium.

## [0.39.0] - 2026-08-26

Uno zero che non era uno zero, le card che si incastrano, le linee che scegli tu.

### L'asciugatrice a 0 W mentre gira
- **Il difetto sta nella presa, non nella dashboard** — ma la dashboard lo
  raccontava come se fosse vero. Misurato sullo storico: la presa Tuya riporta
  `0.0 W` per una quarantina di secondi mentre la macchina lavora (11:18:59
  zero, 11:19:41 di nuovo 172 W; 11:56:09 zero, 11:56:51 di nuovo 165 W) e il
  contatore di energia sale dritto per tutto il tempo. Il dato e' **fresco**,
  quindi nessun controllo di obsolescenza lo prende: e' semplicemente falso.
- Uno zero viene ora **coperto con l'ultima lettura reale**, per al massimo due
  minuti, e **solo finche' l'interruttore che alimenta quel carico e' acceso**.
  Quel limite e' cio' che rende il ponte onesto: senza, una macchina che ha
  davvero finito continuerebbe a mostrare i suoi watt. Con, spegnere e'
  istantaneo e un buco di trasmissione e' invisibile — che e' il verso giusto.
- Un valore coperto si vede che lo e': contorno punteggiato e la spiegazione
  passando sopra.

### Le card si incastrano
- La griglia ha ora una traccia di riga fine (6 px) e ogni card **dichiara
  quante righe occupa**, misurata dal vero: una card bassa non prenota piu'
  l'altezza della piu' alta che le sta accanto, e quella dopo scivola su.
  Le altezze vengono **rimisurate** quando cambiano da sole — un fotogramma di
  telecamera che arriva, un grafico che riceve lo storico, una sezione che si
  apre.
- **Quello che non fa, e perche'**: un vano largo tre colonne resta vuoto se
  tutte le card rimaste ne occupano quattro. E' geometria, non un errore: per
  chiudere anche quelli servono larghezze che si incastrino, ed e' una scelta
  che spetta a te. Misurato: area riempita in aumento, sezione piu' corta,
  nessun buco peggiorato.
- Si puo' spegnere (`theme.pack`) se in qualche pagina l'ordine visivo non
  convince.

### Tenendo premuto un grafico scegli le linee
- **Pressione prolungata** (500 ms, la stessa soglia delle card di Home
  Assistant) sull'area del grafico: si apre l'elenco delle linee, una per una,
  con occhio acceso/spento. Col mouse funziona anche il tasto destro.
- La scelta e' **salvata sulla card**, non nella sessione: fatta sul tablet in
  cucina, e' ancora li' domani e sull'altro tablet.
- **Tutte** / **Nessuna** per ripartire, e l'ultima linea accesa non si puo'
  spegnere: un paio di assi vuoto col pannello chiuso sarebbe un vicolo cieco.
- Schema v13: `hidden_series` per card.

### Verifiche
- 977 asserzioni frontend, 317 misurate in Chromium (fra cui il riempimento
  reale della griglia e le sovrapposizioni fra card), piu' schema, notifiche e
  chiave di cache.

## [0.38.0] - 2026-08-26

Quello che sta funzionando adesso, e da quanto davvero.

### Accesi e spenti
- La card **Stanza** si raggruppa per stato: **Accesi** in cima, **Spenti**
  sotto. Spegni un carico e si sposta da solo nella sezione di sotto, dove lo
  riaccendi. Il vecchio raggruppamento per tipo resta disponibile per card, dal
  selettore "Come raggruppare".
- Fuori dalle due sezioni restano **videocamere, centrale di allarme e letture
  numeriche**: una telecamera non e' "spenta" perche' e' in idle e un contatto
  porta non e' un carico da accendere.
- La classificazione non e' `state == "on"`. Una tapparella conta la
  **posizione** (su parecchie integrazioni una tapparella ferma a zero riporta
  ancora `open`); clima, ventole e umidificatori contano `off`/`unavailable`;
  un media player conta anche `standby`.
- Nell'editor: **Mostra tutto / Nascondi tutto** e il conteggio dei visibili.
  Un `input_boolean` nascosto non compare ne' fra gli accesi ne' fra gli spenti.
- Ogni riga di stanza ha ora **44 px di altezza minima**. Le righe senza il
  pulsante-icona tondo (clima, sicurezza) collassavano a 33 px: il bersaglio
  piu' piccolo della pagina, e quello che si tocca di piu'.

### La gerarchia dei carichi vale in tutte le card
- **Il difetto**: la gerarchia era una mappa `entity -> entity`. Ma una presa
  intelligente pubblica **due** entita' per un solo carico — `..._potenza` in W
  e `..._energia` in kWh. Dichiarando "compreso dentro" nell'analisi economica,
  che ragiona in kWh, il flusso energetico — che disegna watt — non vedeva
  niente: stessa presa, stesso cavo, due entity_id. La friggitrice finiva
  **accanto** alla presa che la alimenta invece che sotto.
- Ora la parentela e' un fatto dell'**apparecchio**: dichiarata su una
  qualunque delle sue entita', vale per tutte, e il padre viene ritradotto nel
  sensore della stessa grandezza che la card sta disegnando — watt con watt,
  kWh con kWh, e a parita' di grandezza si preferisce la stessa unita' (W e kW
  sono la stessa cosa fisica ma non lo stesso numero).
- **Schema v12**: la semina della mappa condivisa dalle card riparte una volta.
  La v10 girava solo per le dashboard piu' vecchie di 10, quindi un padre
  dichiarato *dopo* quella migrazione non arrivava mai alla mappa condivisa.

### "Acceso da" dice la verita'
- **Il difetto**: `last_changed` non misura da quando il carico e' acceso.
  Home Assistant ripristina le entita' all'avvio e le timbra con l'ora del
  **ripristino**. Verificato sull'impianto: due ore dopo un riavvio, cinque
  interruttori portavano lo stesso `last_changed` al millisecondo, e la card
  diceva "da 2 h 44" per tutti — che e' da quanto e' acceso Home Assistant.
- Il recorder invece non riscrive la storia all'avvio. Una sola chiamata per
  tutta la card recupera l'orario vero: l'asciugatrice era partita alle 08:25,
  la cantinetta due giorni prima.
- Un **blip di rete** — la cantinetta persa per tre decimi di secondo — non
  azzera il conteggio; uno spegnimento vero si'. Senza recorder si ripiega su
  `last_changed` invece di lasciare un buco. La storia viene richiesta una
  volta per entita' e ripetuta solo a un cambio di stato reale: una card che si
  ridisegna a ogni aggiornamento non deve diventare una raffica di query.

### Verifiche
- 953 asserzioni frontend, 297 misurate in Chromium, 15 sulla chiave di cache,
  piu' schema e notifiche.
- Corretta una trappola nota nel codice nuovo: le righe di storia compresse
  portano l'epoch in **secondi come numero**, e `Date.parse(numero)` lo
  converte in stringa e lo legge come anno — la stessa famiglia di
  `Date.parse(0)` che aveva gia' prodotto "9731 giorni".

## [0.37.0] - 2026-08-26

I dispositivi che Home Assistant non ha messo in nessuna stanza.

### Il problema
Un interruttore acceso e funzionante — il piano a induzione — non compariva
sotto Cucina. Non era un errore della dashboard: quel dispositivo, in Home
Assistant, **non era assegnato ad alcuna area**, né sull'entità né
sull'apparecchio. Nessuna stanza poteva trovarlo, e nulla lo diceva: spariva
e basta. Sull'impianto reale non era un caso isolato — 269 entità su 382 non
hanno un'area, e fra queste ci sono il CDZ, il contatto della porta e i
comandi della videocamera.

### Novità
- **L'editor della stanza avverte da solo**: "N dispositivi di Home Assistant
  non hanno un'area: nessuna stanza può trovarli."
- Sotto la ricerca dispositivi compare il blocco **SENZA AREA IN HOME
  ASSISTANT**, ordinato mettendo davanti quello che si comanda (luci,
  interruttori, clima, tapparelle) e lasciando in fondo i sensori. Automazioni,
  persone, telefoni e diagnostica restano fuori: non sono roba da stanza.
- Ogni riga si può **aggiungere a mano alla stanza** oppure **archiviare
  nell'area con un tocco**. Il pulsante lo dice chiaramente: cambia Home
  Assistant, non solo la dashboard, e sposta **tutto l'apparecchio** — la presa
  con i suoi quattro sensori — non la singola entità.
- Lo stesso blocco compare nell'editor della **card Stanza**, dove l'unica cosa
  sensata da fare è assegnare l'area, perché quella card segue l'area.
- Un rifiuto di Home Assistant viene **detto**, non ingoiato in silenzio.

### Copia vecchia nel browser
- L'indirizzo del modulo ora porta **un'impronta del file**, non la sola
  versione: `?v=0.37.0-<hash>`. Stesso file, stesso indirizzo e nessun
  download inutile; un solo byte diverso, indirizzo nuovo e ricarica
  garantita. Prima, una modifica senza cambio di versione lasciava il browser
  sul modulo già importato — e un modulo ES già importato non viene mai
  riletto, qualunque cosa dicano le intestazioni di cache.
- L'avviso **"SVUOTA LA CACHE"** ora funziona anche quando il pannello è
  montato come card di Lovelace, dove `panel.config` non esiste: la versione
  dichiarata dall'integrazione viene letta da `hass.panels`.

### Verifiche
- `config/device_registry/update` (device_id + area_id) e
  `config/entity_registry/update` (entity_id + area_id) verificati sul
  sorgente di core 2026.8.3, non a memoria.
- 904 asserzioni frontend, 285 misurate in Chromium, 15 sulla chiave di cache
  del pannello, più schema e notifiche. Tutte verdi.

## [0.36.0] - 2026-08-26

Ogni giorno del meteo ha le sue ore.

### Il problema
Aprendo un giorno futuro si vedevano i totali — massima, minima, pioggia,
vento — ma non l'andamento ora per ora. Il dato però c'era già: i fornitori
mandano 48-72 ore di previsione oraria, e il pannello ne teneva **solo le
prime dodici**, quelle della striscia in cima. Domani e dopodomani venivano
scaricati e buttati via.

### Novità
- **Aprendo un giorno compaiono le sue ore**, con la stessa curva e lo stesso
  indicatore al puntatore della striscia principale: temperatura, condizione,
  probabilità di pioggia e vento su ogni ora di quel giorno.
- Le ore sono selezionate per **giorno di calendario locale**, non per una
  finestra di ore: «domani» vuol dire da mezzanotte a mezzanotte dov'è la casa,
  non «fra 24 e 48 ore».
- Oltre l'orizzonte della previsione oraria il pannello **lo dice**, invece di
  mostrare uno spazio vuoto senza spiegazione.

### Verifiche
874 asserzioni frontend e **271 misurate** in Chromium (5 nuove), con un
fornitore simulato che manda 60 ore: che oggi abbia le sue ore, che domani
abbia le **sue** e non quelle di oggi, che domani parta da mezzanotte e non
dall'ora attuale, e che il quinto giorno — fuori dall'orizzonte — dichiari il
motivo invece di restare vuoto.


## [0.35.0] - 2026-08-26

Mappa 3D: materiali e luce vera. Primo dei due passaggi.

### La scelta, e perché ho cambiato idea
Avevo raccomandato la strada dell'**immagine renderizzata**. Ripensandoci non
la consiglio più, per due motivi che pesano più della fedeltà:

1. **Un'immagine renderizzata è morta.** Non può mostrare una luce accesa, non
   si abbassa col dimmer, non diventa notte. Tutto quello che la casa sta
   *facendo* deve tornarci sopra come targhetta — cioè esattamente la confusione
   di simboli da cui questa dashboard cerca di allontanarsi.
2. **Costa un modello 3D per ogni cliente.** Mezza giornata a installazione non
   scala su un prodotto da rivendere.

Quindi lo sforzo va dove il fotorealismo non ha risposta: **luce, stato,
movimento**. Una scena generata può fare l'unica cosa che il render non può —
essere illuminata dalle luci vere.

### Novità
- **Materiali del pavimento**, disegnati in CSS: parquet, piastrelle, cemento,
  tappeto, pietra, prato, acqua. Nessun file immagine da ospitare, niente che
  possa sparire. Dedotti dal nome della stanza (bagno → piastrelle, camera →
  parquet, garage → cemento) e sovrascrivibili nell'editor della stanza.
- **Luce reale.** Pavimento e muri prendono colore e intensità dalle lampadine
  che sono davvero accese: un dimmer al 30% illumina la stanza al 30%, una
  lampadina calda la fa calda, una stanza con tutto spento resta al buio. Una
  luce accesa su quattro non illumina come quattro. Il colore viene dalla
  temperatura dichiarata dalla lampadina.
- **Pozza di luce** sul pavimento, gettata dall'alto e sfumata verso i bordi.
- **Ombre di contatto** sotto ogni stanza e **occlusione ambientale** alla base
  dei muri. Senza, i volumi galleggiavano e la scena si leggeva come forme
  colorate piatte — che è buona parte di quello che la faceva sembrare uno
  schema invece di una casa.

### Due difetti trovati mentre la costruivo
- **`filter` su un elemento `preserve-3d` appiattisce tutta la scena 3D.**
  Avevo messo il bagliore della stanza illuminata sulla stanza stessa: i muri
  collassavano e ogni segnaposto finiva altrove. L'hanno preso i test del
  tocco, che hanno smesso di trovare quello che cliccavano. Il bagliore ora sta
  sul pavimento, che è una foglia e non ha niente di 3D sotto.
- **Uno stile inline batte qualunque regola del foglio di stile.**
  L'ombreggiatura geometrica di ogni muro era scritta come `filter` inline, per
  cui la luce della stanza non poteva raggiungerli qualunque cosa dicesse il
  CSS. Ora quella è una proprietà personalizzata e il foglio di stile
  moltiplica le due cose.

### Verifiche
874 asserzioni frontend (12 nuove) e **266 misurate** in Chromium (9 nuove).
Le nuove misurano i **pixel**, non le classi: che il pavimento acceso sia
davvero più chiaro di quello spento, che lo siano anche i muri, che la pozza di
luce compaia solo da accesa, che abbassando il dimmer la luminosità calcolata
scenda davvero, e che due stanze accanto con luci diverse si distinguano nella
stessa immagine.

### Il prossimo passaggio
Arredi come volumi semplici (letto, divano, tavolo, piano cucina) posizionabili
per stanza. È quello che fa leggere una stanza *come* una stanza, e senza è il
limite di quanto lontano può arrivare questa mappa.


## [0.34.0] - 2026-08-26

Due difetti veri sul flusso energetico, e il test che avrebbe dovuto
prenderli era scritto male.

### Il figlio non stava sotto il padre
La 0.33 ha unificato la gerarchia, ma restava un caso scoperto: **se il carico
padre non è fra i dispositivi della card Flusso, il figlio non ha niente sotto
cui stare** e ricadeva silenziosamente in cima, in parallelo agli altri. È il
tuo caso: la presa che misura la friggitrice era dichiarata nell'analisi
economica ma non nell'elenco del diagramma.

Ora, se il padre dichiarato ha una lettura di potenza vera, **viene tirato
dentro il diagramma da solo**. Hai detto che quel carico dipende da quello:
disegnare il figlio senza il padre è disegnare mezzo fatto, e non ha senso
chiederti di elencare la stessa presa due volte.

### Non si leggeva l'ordine di grandezza
Due tentativi sbagliati, e il secondo è quello interessante.

Il primo era il codice originale: curva giusta (radice quadrata, perché un
cerchio si legge da quanto inchiostro ha) ma **intervallo troppo stretto** —
25 W accanto a 196 W venivano 26 px contro 38 px, su un telefono
indistinguibili.

Il secondo l'ho scritto io ieri: **puro proporzionale all'area**.
Teoricamente corretto e peggiore nella pratica — appena un nodo domina, per
esempio un «Non misurato» da 1,5 kW accanto a carichi da decine di watt, tutti
gli altri cerchi finiscono sul minimo di leggibilità e tornano identici fra
loro. Lo stesso difetto, raggiunto dalla parte opposta.

Quindi: curva a radice quadrata su un **intervallo largo**. L'ordinamento è
sempre leggibile e la proporzione è onesta dentro la banda — il compromesso
che fa ogni grafico a cerchi scalati quando i dati veri hanno un elemento
dominante.

### Il test era scritto male
L'asserzione che doveva impedire le targhette accavallate **raggruppava i nodi
per fascia orizzontale** prima di confrontarli. Ma i nodi hanno raggi diversi,
quindi le loro targhette stanno ad altezze diverse: due targhette che si
toccavano finivano in gruppi diversi e non venivano mai confrontate. Ora il
confronto è fra **tutte le coppie**, con vera intersezione di rettangoli.

Aggiunta anche una scena che riproduce il caso reale — quattro carichi, quei
nomi, quelle potenze, 390 px — e verifica che le targhette non si tocchino,
che un carico sei volte più grande abbia un cerchio visibilmente più grande, e
che **più watt non disegnino mai un cerchio più piccolo**.

### Verifiche
862 asserzioni frontend, suite schema, suite notifiche e **257 misurate** in
Chromium (6 nuove), due esecuzioni consecutive identiche.


## [0.33.0] - 2026-08-24

La gerarchia dei carichi si dichiara una volta sola. Schema alla versione 10.

### Il bug
Avevi impostato la gerarchia e il flusso energetico continuava a disegnare i
due carichi **in parallelo**. Non era il disegno a sbagliare: la stessa cosa —
«questo carico è dentro quello» — era **memorizzata in due posti diversi**, la
lista dispositivi della card Analisi economica e quella della card Flusso.
Dichiararla in una lasciava l'altra completamente all'oscuro. Ed è anche il
motivo per cui non ricordavi dove si facesse: si fa in due posti.

Ma «la friggitrice è dentro la presa» è un fatto sull'**impianto**, non su una
card. Ora è così: una mappa unica a livello di dashboard, letta da entrambe le
card. La versione 10 dello schema la **semina da sola** con quello che avevi
già dichiarato, quindi la tua configurazione non va rifatta — comincia
semplicemente a valere anche nel flusso. Il `parent` scritto su una singola
card continua a funzionare e ha la precedenza quando c'è.

I cicli vengono spezzati alla lettura togliendo **un solo anello**, non
svuotando la mappa: il resto di quello che hai dichiarato resta valido.

### Correzione di disegno
**I due carichi si accavallavano**, con le targhette fuse in
«Friggitrice ad ariaCantinetta». Due cause: con due o tre carichi la
spaziatura restava quella pensata per otto, e il limite di larghezza delle
targhette era **un valore fisso in pixel** — 104 px sono un terzo di un
telefono e un sesto di un monitor, mentre il diagramma è posizionato in
**percentuale**. Ora pochi carichi si prendono lo spazio che hanno, e ogni
targhetta è limitata alla larghezza dello **spazio che le compete**, calcolata
dalla spaziatura stessa.

### Verifiche
862 asserzioni frontend, suite schema (con la migrazione v10, la mappa ripulita
dai dati sporchi e l'invariante «nessun ciclo»), suite notifiche e **251
misurate** in Chromium (8 nuove). Fra le nuove: che un figlio dichiarato
**solo** nella mappa condivisa venga disegnato come figlio e su una riga più
bassa del padre, e che su uno schermo da 390 px nessuna targhetta si accavalli
con la vicina.

Sistemata anche l'instabilità di tre asserzioni mie, che leggevano un'opacità
**mentre la dissolvenza era in corso**: la suite ora passa quattro volte di
fila senza variazioni.


## [0.32.0] - 2026-08-24

Seguire una linea col cursore, un meteo che dice di dove parla, e
l'ordine dentro le card deciso da te.

### Grafici: la linea sotto il puntatore si stacca dalle altre
Quattro linee che si incrociano su un piano solo diventano illeggibili nel
momento esatto in cui ti serve un numero da una di esse.

Passando il cursore: la linea più vicina **si ingrossa e mantiene il suo
bagliore**, le altre **si attenuano** — attenuate, non nascoste, così gli
incroci che stavi leggendo restano lì. Una **guida verticale** segna l'istante,
un **punto** si posa su ogni curva, e sotto compare la **lettura** con l'ora e
il valore di ogni grandezza, quella seguita in evidenza e nel suo colore. Si
accende anche la voce di legenda corrispondente.

I valori sono **campioni veri del recorder**, il più vicino nel tempo: non
interpolo fra due misure, perché un numero inventato fra due letture su un
grafico diagnostico è peggio che nessun numero. Il puntatore **non ridisegna la
card**: un ridisegno per movimento ricostruirebbe l'SVG sotto il dito.

### Meteo
- **Il pannello dice di che posto parla.** Prima aveva per titolo il nome
  dell'entità — «Forecast Casa Oscar» — che è un'etichetta scritta da qualcuno,
  non un luogo. Ora sotto il titolo ci sono **nome della posizione e coordinate
  reali** dalla configurazione di Home Assistant, più il **fornitore** ricavato
  dall'attribuzione (met.no): quando due entità meteo non vanno d'accordo,
  sapere quale servizio parla cambia tutto.
- **La curva delle prossime ore ha una scala**: gradi sull'asse verticale, ore
  su quello orizzontale, massimo e minimo etichettati. Prima era una sparkline
  senza asse, stirata per riempire il riquadro — la pendenza dipendeva dalla
  finestra, non dal tempo.
- **Lo stesso indicatore al puntatore**, con ora, temperatura, condizione,
  probabilità di pioggia e vento. Il punto si aggancia a un'ora reale della
  previsione: fra due ore il fornitore non dice niente, e inventarlo sarebbe
  finzione.
- **I giorni si aprono.** Ogni riga mostra **solo i campi che quel giorno ha
  davvero**: chi manda vento e nuvolosità li vede, chi manda solo massima e
  minima vede due voci — non sei etichette mezze vuote.

### L'ordine dentro la card
Nella card Controllo temperatura decidi tu cosa viene prima, **la riga di
sospensione compresa**: sopra le unità, in mezzo, o in fondo. Frecce su/giù
nell'editor, più la scelta fra una e due colonne. Quello che aggiungi domani
entra in coda senza che tu rifaccia l'ordine.

### Correzioni
- **«0 °C impostata» e «ora null°».** Un'unità spenta riporta `temperature:
  null`, e `Number(null)` è **0** — finito, quindi passava ogni controllo. La
  card annunciava con sicurezza un valore che non esiste. È la **terza volta**
  che questa trappola produce un bug visibile in questo progetto (prima l'asse
  di un grafico collassato a zero, poi una soglia), quindi ora c'è **una sola
  funzione** `num()` usata ovunque uno stato diventi un numero, e non ci sarà
  una quarta.
- **I risultati della ricerca nell'editor erano deformati**: usavo un nome di
  classe inventato, senza nessuna regola CSS, quindi le righe perdevano
  l'impaginazione e nome ed entity_id finivano appiccicati su una riga
  centrata. Ora usano le righe standard del resto dell'editor.

### Verifiche
862 asserzioni frontend, suite schema, suite notifiche e **245 misurate** in
Chromium (35 nuove). Fra le nuove, col puntatore vero: che una sola linea vada
a fuoco ed sia **misurabilmente** più spessa e più opaca, che i punti cadano
tutti sullo stesso istante, che spostandosi in verticale cambi la linea
seguita, e che uscendo torni tutto com'era. Sul meteo: che un numero più caldo
stia **più in alto** (scala verificata per posizione, non perché le etichette
sembrano ordinate) e che un giorno con meno dati mostri **meno voci, non
trattini**.


## [0.32.0] - 2026-08-24

Seguire una linea col cursore, e un meteo che dice di dove parla.

### Grafici: la linea sotto il puntatore si stacca dalle altre
Quattro linee che si incrociano su un piano solo diventano illeggibili nel
momento esatto in cui ti serve un numero da una di esse.

Ora passando il cursore sul grafico: la linea più vicina **si ingrossa e
mantiene il suo bagliore**, le altre **si attenuano** — attenuate, non
nascoste, così gli incroci che stavi leggendo restano lì. Una **guida
verticale** segna l'istante sotto il puntatore, un **punto** si posa su ogni
curva a quell'istante, e sotto compare la **lettura**: l'ora e il valore di
ogni grandezza, con quella seguita in evidenza e nel suo colore. Anche la voce
di legenda corrispondente si accende.

I valori mostrati sono **campioni veri del recorder**, il più vicino nel tempo
al punto in cui sei: non interpolo fra due misure, perché un numero inventato
fra due letture su un grafico diagnostico è peggio che nessun numero.

Il puntatore **non ridisegna la card**: tocca direttamente i nodi già a
schermo. Un ridisegno per ogni movimento del mouse ricostruirebbe l'SVG sotto
il dito, e il grafico combatterebbe col cursore invece di seguirlo.

### Meteo: luogo e scala
- **Il pannello dice di che posto parla.** Prima aveva per titolo il nome
  dell'entità — «Forecast Casa Oscar» — che è un'etichetta scritta da qualcuno,
  non un luogo. Ora sotto il titolo compaiono il **nome della posizione e le
  coordinate reali** prese dalla configurazione di Home Assistant, più il
  **fornitore** ricavato dall'attribuzione dell'entità (met.no, nel tuo caso):
  quando due entità meteo non vanno d'accordo, sapere quale servizio parla
  cambia tutto.
- **La curva delle prossime ore ha una scala.** Prima era una sparkline senza
  asse: una linea che sale dice che qualcosa cresce, e nient'altro. Su un
  pannello meteo la domanda è «quanto farà caldo alle quattro», e una curva
  senza numeri non può rispondere. Ora ci sono i gradi sull'asse verticale, le
  ore su quello orizzontale, e **massimo e minimo etichettati** sul punto.
  Niente più `preserveAspectRatio="none"`: la vecchia curva si stirava per
  riempire il riquadro, quindi la pendenza che mostrava dipendeva dalla
  finestra, non dal tempo.

### Verifiche
855 asserzioni frontend, suite schema, suite notifiche e **230 misurate** in
Chromium (20 nuove). Le nuove usano il puntatore vero: che una sola linea vada
a fuoco, che sia **misurabilmente** più spessa e più opaca delle altre, che i
punti di riferimento cadano tutti sullo stesso istante, che spostandosi in
verticale cambi la linea seguita, e che uscendo dal grafico torni tutto com'era.
Sul meteo: che un numero più caldo stia **più in alto** — la scala verificata
per posizione, non perché le etichette sembrano ordinate.


## [0.31.0] - 2026-08-24

Due difetti dell'ultima versione, entrambi della stessa famiglia: il
sistema che decide al posto tuo. Schema alla versione 9.

### Le stanze non si erano divise
La 0.30 creava una sezione per stanza, ma **solo su una dashboard nuova**. Il
controllo che evita i doppioni vedeva le aree già presenti dentro la vecchia
fisarmonica «Stanze» e si rifiutava di fare qualsiasi cosa: chi aveva già la
dashboard — cioè esattamente chi ne aveva bisogno — premeva il pulsante,
leggeva «ogni stanza ha già la sua sezione» e non vedeva cambiare niente.
Mancava la migrazione.

**Ora la divisione avviene sul documento**, alla versione 9: una sezione fatta
*solo* di card stanza, e più d'una, viene sostituita **sul posto** dalle
sezioni che conteneva — stessa pagina, stessa posizione, stesso ordine, ogni
stanza col suo nome e la sua icona, solo la prima aperta. Una sezione che
mescola una stanza con altre card è un layout costruito apposta e non viene
toccata. Il pulsante STANZE fa la stessa conversione subito, senza aspettare
un riavvio.

### «Scale - Override Manuale» non c'entra niente col clima
La card Clima si popolava da sola cercando parole come «manuale» nei nomi. Così
un override delle luci delle scale è finito fra i comandi del condizionatore,
perché nel nome c'è scritto «Manuale».

**Un dominio è un fatto, un nome è un'opinione.** Dedurre da un dominio va
bene: `climate.*` *è* un termostato. Dedurre da un nome no: il nome è una
stringa che qualcuno ha scritto, non una dichiarazione di cosa fa l'entità.

Quindi ora **nessun interruttore entra nella card da solo**. I candidati
trovati dal nome compaiono nell'editor come **suggerimenti**, con scritto che
sono indizi, e si accettano con un clic. La riga di sospensione non compare
finché non ne scegli almeno uno. Vale lo stesso principio già applicato ai
comandi che non comandano: il sistema può proporre, non decidere.

### Verifiche
855 asserzioni frontend, suite schema (con la migrazione v9: sostituzione sul
posto, ordine conservato, sezioni miste non toccate, id unici, idempotenza) e
**210 misurate** in Chromium — fra cui che «Scale - Override Manuale» resti nei
suggerimenti e non entri mai nella card, e che accettarne uno costi un clic.


## [0.30.0] - 2026-08-24

Una sezione per stanza, e il controllo del clima dove serve.

### Stanze: una sezione ciascuna
Prima era **una sola** sezione «Stanze»: aprirla rovesciava tutta la casa sullo
schermo in un colpo, chiuderla nascondeva la casa intera. Non c'era modo di
dire «fammi vedere il bagno e basta», che è l'unica cosa che si chiede a un
elenco di stanze.

Ora **ogni stanza è una sezione propria**: intestazione, colore, apertura,
posizione nell'ordine e voce nel menù «sposta in una pagina» — quindi una
stanza può anche diventare una pagina a sé. Solo la prima nasce aperta.

**Idempotente sull'area**: rilancia STANZE dopo aver creato una stanza nuova in
Home Assistant e vengono aggiunte *solo* quelle nuove. Una stanza che avevi
spostato in un'altra pagina non ritorna come doppione. È il caso «stanze
future», e deve funzionare senza rifare quello che avevi già sistemato.

### Controllo temperatura (pulsante CLIMA)
Sulla domanda «panoramica o sezione temperature»: **sezione temperature**, e
non è un compromesso. L'analisi e l'azione vanno insieme — leggere «balcone
28,9°» e poi dover navigare altrove per accendere il condizionatore è la
frattura che rende scomoda una dashboard. E siccome dalla 0.23 le sezioni si
trascinano ovunque e si spostano in pagine proprie, metterla qui non ti
vincola: se domani la vuoi in panoramica è **un trascinamento, non un
rifacimento**. Una sola card, collocabile ovunque — così la scelta non è più
una forchetta fra due implementazioni.

- **Una card per unità**: acceso/spento, temperatura impostata con −/+ e
  cursore, modalità, e ventola / programma / flusso **solo su chi li dichiara**.
  Verificato sulle tue due: il CDZ Storm espone 953 (temperatura, ventola,
  programma, flusso, on/off, flusso orizzontale), il termostato 385
  (temperatura, on/off) — e infatti il secondo non mostra una ventola che non
  ha.
- **I limiti li detta l'unità.** Uno dei tuoi va 8-30 °C a passi di 1, l'altro
  1-7 a passi di 0,5: qualunque intervallo scritto nel codice ne avrebbe reso
  uno incontrollabile.
- **La sospensione delle automazioni sta in cima, con una frase intera.**
  `input_boolean.automazioni_cdz_disattivate` non è un dispositivo, è uno
  **stato dell'impianto**: con quello attivo il resto della casa smette di
  decidere per te. Merita la prima riga della card e la scritta «le automazioni
  NON intervengono», non di confondersi con una presa in fondo a una stanza.
  Viene riconosciuto da solo, o lo scegli tu.
- **Trascinare il cursore non manda una chiamata per pixel.** Solo il valore su
  cui si ferma il dito parte, dopo 320 ms: molti condizionatori ignorano una
  raffica di comandi, la temperatura torna indietro e si legge come «la
  dashboard non funziona».

### Correzioni
- **Ogni automazione veniva scambiata per un interruttore di sospensione**: il
  riconoscimento cercava «automation» dentro l'entity_id, e il nome del dominio
  contiene già quella parola. Ora si guarda solo il nome vero.
- **La riga di sospensione non compariva mai su una card appena creata**:
  `Array.isArray([])` è vero, quindi la lista vuota non ricadeva sul
  rilevamento automatico.
- **La temperatura non si poteva regolare a unità spenta.** Era una
  restrizione inventata dalla card: `supported_features` dichiara
  TARGET_TEMPERATURE e non dice «solo mentre gira». Impostare il valore e poi
  accendere è il modo normale di usare un termostato.

### Verifiche
851 asserzioni frontend (37 nuove), suite schema, suite notifiche e **205
misurate** in Chromium (22 nuove) — fra cui che rilanciare STANZE aggiunga solo
le stanze nuove, che i limiti del cursore vengano dall'unità e non dal codice,
e che premere «+» produca **una sola** chiamata a Home Assistant.


## [0.29.0] - 2026-08-23

Niente comandi che non comandano, e il confronto smette di essere
una card sulle temperature.

### Correzioni
- **«Videocamera salotto» in Altro non faceva niente, giustamente.** Era una
  riga-interruttore, e quella videocamera non si può accendere: dichiara
  `supported_features 2` — solo streaming, senza `ON_OFF` — quindi
  `camera.turn_on` andava a vuoto. **Verificato sull'istanza reale.** Stessa
  cosa per la centrale di allarme, che di servizio `toggle` non ne ha proprio
  uno. Ora una riga che non può comandare **non mostra il comando**: apre i
  dettagli e basta, e l'icona-pulsante sparisce del tutto. Un'icona che sembra
  un comando e non fa niente è peggio di nessuna icona — insegna che la
  dashboard è rotta.
- **«INATTIVO» non era una diagnosi.** Una videocamera che funziona riporta lo
  stato `idle`, tradotto alla lettera in «inattivo»: verissimo e completamente
  fuorviante, perché la telecamera sta benissimo, semplicemente non sta
  trasmettendo a nessuno in quell'istante. Ora dice **in linea**, *sta
  registrando*, *in diretta* o *non raggiungibile*.
- **Anche sulla mappa 3D** un tocco su una videocamera non prova più a
  spegnerla.

### Novità
- **Le videocamere hanno il loro blocco nella card Stanza, con l'anteprima.**
  Una videocamera in una stanza è un'immagine, non una riga di testo: si vede
  l'ultimo fotogramma e al tocco si apre la diretta.
- **La centrale ha il suo blocco «Sicurezza»** nella card Stanza, con lo stato
  a colori e il tocco che apre i comandi veri.
- **Il confronto andamenti non è più una card sulle temperature.** Il
  riempimento in blocco era un pulsante fisso «aggiungi tutte le temperature
  delle stanze»: ora è **una scelta del tipo di grandezza** — tensioni,
  correnti, potenze, temperature, qualunque `device_class` esista davvero
  nell'impianto, **coi nomi in italiano** e il conteggio delle entità. La
  scorciatoia delle stanze resta, perché per le temperature ambiente dà nomi
  migliori («Bagno» invece di «Sensore T&U Bagno Temperatura»).
- Il testo a vuoto della card non fa più esempi domestici: spiega le tre
  strade. Un installatore che confronta le temperature di quattro motori o le
  tensioni di tre fasi non deve combattere con una card che presuppone «casa».

### Verifiche
814 asserzioni frontend (44 nuove), suite schema, suite notifiche e **183
misurate** in Chromium (6 nuove). Fra le nuove: che una videocamera senza
`ON_OFF` non produca nessun comando mentre una che lo dichiara resti
comandabile, che «Altro» non contenga più videocamere e centrali, e che
scegliendo un tipo diverso dalla temperatura il grafico si riempia davvero di
quel tipo.


## [0.28.0] - 2026-08-23

L'allarme non è un interruttore.

### Il problema
La centrale era disegnata come un cursore on/off. È una bugia con tre teste:

1. **«Acceso» non è uno stato che un allarme ha.** Le centrali si armano in una
   **modalità** — in casa, fuori casa, notte, vacanza, parziale — e un cursore
   non può esprimere quale, quindi ne sceglieva una per te senza dirtelo.
2. **Metà degli stati sono transizioni.** `arming` e `pending` sono i tempi di
   uscita e di ingresso, `triggered` vuol dire che la sirena sta suonando. Un
   interruttore a due posizioni non ha dove metterli: mostrava una delle sue
   due posizioni — quella sbagliata — mentre la casa contava alla rovescia.
3. **Molte centrali chiedono un codice.** Un cursore non ha modo di chiederlo,
   quindi la chiamata falliva e basta.

### Novità
- **Card «Centrale allarme».** Stato a parole e a colori, e **un pulsante per
  ogni modalità che la centrale dichiara davvero di avere**, letta da
  `supported_features`. La tua espone in casa, fuori casa e sirena: vedi
  esattamente quelle tre, né una in meno né una in più.
- **Da armato, «Disarma» diventa il primo pulsante.** Con la sirena che suona,
  il tasto che ti serve dev'essere sotto il pollice, non quarto in fila.
- La **modalità in corso è mostrata e disattivata**, non riproposta: la card
  risponde insieme a «cosa sta facendo» e «cosa posso fare».
- **Conto alla rovescia e allarme in corso si vedono.** Sono le uniche due cose
  della card che si muovono, così non si possono scambiare per uno stato fermo.
- **Tastierino** quando la centrale dichiara `code_format` o
  `code_arm_required`. Il codice vive solo in memoria, **non entra mai nel
  documento salvato** e viene cancellato subito dopo l'uso: una dashboard è
  sincronizzata, esportata e leggibile da chiunque la apra.
- **Antipanico solo tenendo premuto 1,2 s**, e solo se la centrale dichiara
  `TRIGGER`. Un comando che sveglia i vicini non deve essere raggiungibile da
  un pollice che sfiora lo schermo in tasca.

### Correzioni
- **Una card `control`, `status` o `entità` puntata su una centrale disegna ora
  la centrale**, non il cursore. La tua card esistente si corregge da sola,
  senza toccare niente: un tipo di card che non può dire la verità sulla
  propria entità non deve disegnare.
- La composizione automatica crea una card allarme vera invece di una targhetta
  di stato che diceva «disarmato» senza darti modo di farci niente.

### Verifiche
Bit delle funzionalità **verificati sull'istanza reale** leggendo i selettori
che i servizi di `alarm_control_panel` dichiarano: `alarm_arm_home` vuole 1,
`alarm_arm_away` 2, `alarm_arm_night` 4, `alarm_trigger` 8,
`alarm_arm_custom_bypass` 16, `alarm_arm_vacation` 32.

784 asserzioni frontend (25 nuove), suite schema, suite notifiche e **177
misurate** in Chromium (18 nuove) — fra cui, con eventi pointer reali, che **un
tocco sull'antipanico non faccia scattare la sirena** e che tenendolo premuto
invece sì.


## [0.27.0] - 2026-08-23

Guardare un dispositivo senza azionarlo. Schema alla versione 8.

### Il problema
Toccare «luci scale» sulla mappa 3D le spegneva, e non c'era modo di chiedere
i dettagli. L'azione al tocco era stata sistemata in 0.21.0 sulle **righe delle
card**, ma la mappa ha un proprio percorso di tocco che non passava di lì ed è
rimasto **cablato**: qualunque cosa fosse comandabile, si comandava.

Peggio: la card **Illuminazione** mostrava nell'editor il menù «Azione al
tocco» e le sue righe **ignoravano completamente il valore**. Una tendina che
non faceva niente — il modo migliore per convincere l'utente che la funzione
sia rotta ovunque.

### Correzioni
- **La mappa 3D ha la sua azione al tocco** (nell'editor della mappa):
  *Accendi/spegni* oppure *Apri i dettagli*. Vale per le icone dei
  dispositivi e per l'elenco sotto la mappa.
- **Tenendo premuto (500 ms) si fa sempre l'altra cosa.** Pressione prolungata
  e non un secondo pulsante perché un'icona sulla mappa è un cerchio da 38 px
  sopra un muro: un controllo gemello lì accanto renderebbe la mappa
  illeggibile proprio agli ingrandimenti in cui serve di più. Trascinare non
  conta come pressione prolungata — quello è spostare la mappa — e il clic che
  segue il rilascio **non** esegue anche l'azione breve.
- **Nell'elenco sotto la mappa il pulsante opposto è visibile**, perché lì lo
  spazio c'è e un comando che si vede batte uno che bisogna sapere. Ce l'hanno
  solo le cose comandabili: un termometro non ha niente da accendere, e
  fingere il contrario sarebbe un pulsante che non funziona.
- **La card Illuminazione onora davvero l'azione al tocco.**

### Migrazione (schema v8)
Le card `lights` esistenti hanno `row_action` salvato da build che quel campo
non leggevano, quindi quel valore **non porta nessuna intenzione**. Farlo
funzionare così com'era avrebbe **invertito** ogni card di illuminazione già
installata: il nome avrebbe cominciato a spegnere le luci, cioè esattamente il
difetto segnalato. La migrazione lo riporta una volta sola a *Apri i dettagli*,
che riproduce ciò che era sullo schermo. Le card `room`, dove l'impostazione
funzionava, non vengono toccate.

### Verifiche
- 759 asserzioni frontend (14 nuove), suite schema (con la migrazione v8 e il
  fatto che una scelta fatta a v8 vada rispettata), suite notifiche, e **159
  misurate** in Chromium (12 nuove).
- Le nuove misurate usano **eventi pointer reali**: pressione breve, pressione
  tenuta 700 ms, e pressione trascinata. Verificano ai punti di uscita — la
  chiamata di servizio e l'evento `hass-more-info` — cosa riceverebbe davvero
  Home Assistant, non cosa sembra a schermo.


## [0.26.0] - 2026-08-23

Gli avvisi si possono leggere, segnare e buttare via. Uno alla volta.

### Il problema
Il registro avvisi era in sola lettura: un elenco che cresceva e basta.
L'unica operazione esistente era «svuota tutto», che è il contrario di quello
che serve — buttare via anche l'allarme che non hai ancora visto non è fare
ordine, è perdere informazione.

### Novità
- **Stato letto / da leggere per ogni avviso.** Un tocco sul testo lo segna
  letto, un altro lo rimette fra i da leggere. I letti restano in elenco ma
  sbiadiscono; i da leggere portano un pallino e una barra di colore sul
  bordo. Nasconderli sarebbe peggio: «dov'è finito» diventerebbe la domanda
  successiva.
- **Eliminazione singola.** Ogni avviso ha la sua croce.
- **Filtro TUTTE / DA LEGGERE**, con i conteggi in chiaro sulle linguette.
- **SEGNA TUTTI LETTI** e **PULISCI I LETTI**. La pulizia è la scopa che
  svuota la casella *senza toccare niente di non letto*: è la differenza fra
  fare ordine e perdere un allarme.
- **Le notifiche persistenti di Home Assistant hanno il loro tasto elimina**,
  che chiama `persistent_notification.dismiss`. Non hanno stato di lettura e
  la card non finge che ce l'abbiano: non sono sue, sono di Home Assistant.

### Analisi
- **Lo stato «letto» sta sul server, accanto all'avviso, non nel browser.**
  Un avviso letto sul telefono deve risultare letto anche sul tablet a muro, e
  deve sopravvivere a un browser che pulisce i propri dati. È l'unica versione
  in cui due schermi non possono essere in disaccordo.
- Quando qualcosa cambia, il registro dice a tutti i pannelli aperti di
  rileggere invece di mandare una differenza. Il payload sono pochi kilobyte;
  un pannello che mostra un avviso già eliminato è un bug peggiore di un
  giro di rete in più.
- Il tocco aggiorna **subito** la copia locale e poi conferma col server: la
  riga risponde sotto il dito, e se la chiamata fallisce il rilettura
  successiva rimette le cose a posto entro un giro.
- Gli avvisi salvati **prima** di questa versione partono come **letti**.
  Metterli fra i da leggere accoglierebbe l'utente con un contatore di 120
  avvisi «nuovi» del mese scorso, che è peggio che inutile.

### Verifiche
- Nuova suite `tests/notifications.test.py` (22 asserzioni) sul registro:
  che una pulizia non porti mai via un non letto, che un'operazione a vuoto
  non svegli i pannelli, che un socket morto si tolga di mezzo da solo invece
  di fermare il registro, e che le voci senza il campo `read` vengano lette
  come già lette.
- 745 asserzioni frontend (22 nuove) e **147 misurate** in Chromium (13
  nuove), fra cui: che la croce elimini quella riga e nessun'altra, che il
  letto sia *misurabilmente* più spento del da leggere, che la riga degli
  aggiornamenti non finga di essere eliminabile, e che su schermo da 390 px
  le croci restino dentro lo schermo e sopra i 20 px di lato.


## [0.25.0] - 2026-08-23

Il grafico di confronto non è più un elenco fisso: segue le stanze da solo.
Schema alla versione 7.

### Il problema
La card «Confronto andamenti» faceva già la cosa giusta — più linee sullo
stesso piano cartesiano, una scala verticale sola — ma teneva un **elenco di
entità scelto una volta**. Un elenco scelto una volta è una fotografia, e una
fotografia non può rispondere a «oggi quattro stanze, domani dieci»: il
sensore che installi il mese prossimo non entra nel grafico, e niente sullo
schermo spiega perché. Andava aggiunto a mano, una tendina alla volta.

### Novità
- **Tre modalità per decidere da dove arrivano le linee** (segmentato in cima
  all'editor del grafico):
  - **Segui le stanze** — le stesse stanze della card Temperature, sonda
    esterna compresa. Aggiungi un sensore a un'area e la linea compare da
    sola, senza riaprire l'editor. È la modalità con cui nasce il grafico
    creato dal pulsante TEMPERATURE.
  - **Tutte di un tipo** — segue un `device_class` (temperatura, umidità,
    potenza…) su tutta l'istanza, ordinate per stanza. Il menù elenca solo le
    classi che esistono davvero qui, con quante entità le portano.
  - **Scelte da me** — il comportamento di prima, congelato apposta.
- **Il tetto passa da 8 a 12 linee**, con il numero massimo impostabile.
  Oltre le otto un piano cartesiano smette di confrontare e comincia a
  nascondere: il limite resta, ma ora è una tua decisione dentro un tetto
  dichiarato. Aggiunti quattro colori distinti per le linee 9-12.
- **Passare a «scelte da me» materializza quello che c'è a schermo**, invece
  di svuotare il grafico nel momento in cui chiedi di comandarlo tu.
- Nella modalità manuale, **AGGIUNGI TUTTE LE TEMPERATURE DELLE STANZE**
  riempie l'elenco in un colpo solo.

### Correzioni
- **Il grafico «segui le stanze» restava vuoto dopo un semplice ricaricamento
  della pagina.** Le modalità automatiche dipendono dal registro aree, che
  viene letto pigramente: se nient'altro nella pagina lo aveva già chiesto,
  la ricerca non aveva niente su cui lavorare e la card mostrava per sempre
  «scegli le grandezze». Ora è la card stessa a richiederlo.
- **Seguendo un `device_class`, la temperatura esterna veniva tagliata via dal
  limite di linee.** Non avendo area finiva in fondo all'ordinamento, quindi
  era la prima a cadere fuori: si perdeva esattamente la linea per cui il
  confronto esiste. Ora le sonde esterne sono ordinate per prime.

### Verifiche
- 723 asserzioni frontend (21 nuove) e **134 misurate** in Chromium (8 nuove).
  Fra le nuove: che una stanza aggiunta *dopo* la creazione della card entri
  da sola nel grafico, che aggiungerla non ricolori le linee già presenti, e
  — misurando i rettangoli reali dei tracciati — che tutte le linee stiano
  dentro **lo stesso** riquadro di disegno e si sovrappongano in orizzontale,
  cioè che siano davvero sullo stesso piano cartesiano e non affiancate.


## [0.24.0] - 2026-08-23

La sezione Temperature c'era, ma sceglieva male e ti lasciava fuori
l'esterno. Corretta alla radice.

### Correzioni
- **Veniva scelto il sensore sbagliato dentro una stanza.** La ricerca
  prendeva il *primo* sensore di temperatura dell'area, e l'ordine del
  registro entità non dice niente sulla rilevanza. Nel tuo bagno c'è una
  Shelly Plug che pubblica la temperatura del proprio chip: bastava che fosse
  elencata per prima e la card avrebbe annunciato il bagno a 46 °C. Ora i
  candidati vengono **ordinati per merito**: chi misura anche l'umidità dallo
  stesso dispositivo è un sensore ambientale e vince; chi si chiama
  presa/relè/CPU/batteria/inverter sta misurando se stesso e viene retrocesso.
  A parità, vince il nome più corto — il sensore principale di un dispositivo
  è quasi sempre quello senza qualificatori aggiunti.
- **La temperatura esterna era strutturalmente esclusa.** In Home Assistant
  non esiste un'area «fuori», quindi `sensor.temperatura_esterna` non
  appartiene a nessuna e la ricerca per aree non poteva vederla: proprio il
  confronto dentro/fuori che avevi chiesto era l'unico impossibile. Ora i
  sensori che parlano dell'esterno entrano **in cima**, con l'icona del sole,
  perché l'esterno è il riferimento contro cui si leggono le stanze.
- **L'umidità viene abbinata per dispositivo, non per area.** Due sensori
  nella stessa stanza possono discordare; accoppiare temperatura e umidità
  dello stesso apparecchio evita che una card descriva due posti diversi.

### Novità
- **Elenco delle stanze modificabile a mano.** Prima l'editor mostrava cosa
  era stato rilevato e basta. Ora c'è **SCEGLI LE STANZE A MANO**: nome,
  icona, sensore di temperatura e sensore di umidità per ogni riga, con
  spostamento su/giù, aggiunta e rimozione. I menù propongono **tutti** i
  sensori, area o non area — è così che ci metti dentro l'esterno o un
  sensore che Home Assistant non ha classificato. Un pulsante riporta al
  rilevamento automatico.
- Prendere il comando **parte dall'elenco già rilevato**, non da una lista
  vuota: chi personalizza quasi sempre vuole correggere una riga su cinque,
  non riscriverle tutte.

### Verifiche
- 702 asserzioni frontend (16 nuove) e **126 misurate** in Chromium (7 nuove).
  Le nuove riproducono la disposizione reale dei sensori di casa tua — sonda
  esterna senza area, bagno con la Shelly Plug elencata per prima, camera con
  due sensori di temperatura — e verificano che il bagno legga il sensore a
  muro e non il chip della presa.


## [0.23.0] - 2026-08-23

L'ordine delle schede e delle sezioni lo decidi tu.

### Novità
- **Riordino delle schede in alto trascinandole.** In modifica ogni scheda
  della barra (Dashboard, Mappa 3D, Energia, …) diventa afferrabile: la
  trascini dove vuoi e un segno luminoso mostra in anticipo dove finirà. Il
  rilascio è un **inserimento**, non uno scambio: portare Energia in prima
  posizione fa scalare le altre di uno invece di scambiarla con quella che
  c'era. Restando sulla pagina che stavi guardando, non su quella che ha
  ereditato il suo numero.
- **Frecce ◀ ▶ sulla scheda attiva.** Gli eventi di trascinamento HTML5 non
  esistono su uno schermo touch, quindi da telefono e da tablet il riordino
  passa dalle frecce. Sono solo sulla scheda attiva: una coppia su ogni scheda
  trasformerebbe la barra in una fila di frecce senza più i titoli.
- **Riordino delle sezioni dentro una pagina, sempre trascinando.** La maniglia
  è l'intestazione della sezione, come la barra del titolo di una finestra —
  non l'intera sezione, altrimenti si porterebbe dietro anche le card, che
  hanno già un loro riordino.
- Il pannello **PAGINE** dice ora esplicitamente che quell'ordine è l'ordine
  della barra in alto e che la prima pagina è quella che si apre all'avvio.

### Correzioni
- **La suite visiva stava testando una copia vecchia del pannello.** Il file
  che il banco di prova carica in Chromium era una copia aggiornata a mano, e
  una copia aggiornata a mano prima o poi è vecchia: la suite dichiarava verde
  del codice che non era quello in spedizione. È il falso negativo più caro che
  esista, ed è la stessa classe di problema della risorsa Lovelace non
  versionata di 0.21.0. Ora la copia viene rifatta dal sorgente **a ogni
  esecuzione**, e la build usata viene stampata in testa al log.

### Verifiche
- 686 asserzioni frontend, suite schema completa, **119 asserzioni misurate**
  in Chromium (18 nuove sull'ordine): fra queste un vero trascinamento HTML5
  con `DataTransfer`, la verifica che il rilascio sulla metà sinistra inserisca
  davanti e non scambi, che il segno di inserimento sia visibile, che le frecce
  siano larghe almeno 24 px e che fuori modifica non resti nessuna maniglia.


## [0.22.0] - 2026-08-23

Tre richieste, tutte e tre chiuse: entità libere nell'illuminazione, la mappa
che finalmente si lascia cliccare, e la sezione Temperature.

### Novità
- **Illuminazione: puoi scegliere qualsiasi entità, non solo `light.*`.**
  Molte luci sono pilotate da una presa o da un relè, quindi restringere la
  sezione al dominio `light` significava lasciare fuori metà dell'impianto.
  L'editor ora ha un selettore **Tutte le luci / Scelte da me**: nella seconda
  modalità cerchi fra `light`, `switch`, `input_boolean` e `fan` e componi
  l'elenco a mano. Le righe si adattano da sole a cosa hanno davanti — una
  presa non mostra il cursore di intensità né il pannello colore, perché non
  li ha — e il comando viene instradato sul dominio reale dell'entità
  (`switch.turn_on` per una presa, `light.turn_on` per una luce). Anche
  l'accensione/spegnimento di gruppo raggruppa per dominio: prima un unico
  `light.turn_on` ignorava in silenzio tutte le prese dell'elenco.

- **Sezione Temperature (pulsante TEMPERATURE nella barra di modifica).**
  Una scheda per stanza con temperatura in evidenza, umidità, giudizio
  (fresco / caldo / secco / umido / ok) e un indicatore su una **scala comune
  12–34 °C**: la scala fissa è il punto, perché è ciò che rende due stanze
  confrontabili a colpo d'occhio invece di darti sei grafici scollegati. Le
  stanze vengono trovate da sole dalle aree di Home Assistant che hanno un
  sensore di temperatura, l'umidità viene appaiata dalla stessa area. Le
  soglie di comfort sono modificabili. Il pulsante crea in un colpo solo la
  card comfort **e** il grafico storico delle stesse stanze, già compilato.

### Correzioni
- **La mappa 3D non si lasciava cliccare («non mi fa cliccare su balcone, su
  cucina, è molto bagato»).** Due cause reali, non una: l'area sensibile di
  ogni stanza era il suo **rettangolo di ingombro**, non la sua sagoma, quindi
  una stanza a L rubava i clic ai vicini; e le targhette fluttuanti, più larghe
  della stanza, coprivano tutto quello che avevano sotto. Ora la sagoma reale
  (`clip-path`) è l'area sensibile, i clic che la mancano **cadono sulla stanza
  sotto** invece di essere assorbiti, la stanza selezionata passa sopra le
  altre, e in modifica le targhette spariscono del tutto.
- **«Devo poterle modificare tutte».** Con stanze sovrapposte o su piani
  diversi, alcune restavano irraggiungibili col solo clic sulla mappa. Ora
  **l'elenco completo delle stanze** è presente sia nell'editor della pagina
  sia in quello della stanza: qualunque stanza è a un clic, sovrapposizioni
  comprese.

### Verifiche
- 666 asserzioni frontend, suite schema completa, **101 asserzioni misurate**
  in Chromium headless (geometria reale, non screenshot): fra queste, che ogni
  stanza sovrapposta possieda almeno un pixel cliccabile, che l'indicatore
  Temperature segua il valore sulla scala condivisa, e che nessuna scheda
  debordi a 300 px di larghezza.


## [0.21.0] - 2026-08-23

Sette segnalazioni, tre delle quali erano bug veri.

### Correzioni
- **«Apri i dettagli» non funzionava: l'interruttore cambiava stato.** Le righe
  dei dispositivi nelle card Stanza, Attivi ora e Luci erano cablate su
  "accendi/spegni" e ignoravano l'azione scelta. Non si poteva ispezionare un
  relè senza azionarlo, che su una caldaia o un cancello non è un problema
  estetico. Ora **la riga fa quello che dici tu**, e **l'icona fa sempre
  l'altra cosa**: comando e dettagli restano entrambi a un tocco, senza menù.
- **«Quando clicco mi si abbassa la visuale».** Il ripristino dello scorrimento
  conosceva quattro contenitori scritti a mano: scorrere a metà l'elenco dei
  dispositivi di una stanza e toccare un occhio riportava l'elenco in cima. Ora
  ogni contenitore scorrevole dichiara una chiave e viene ripristinato — e un
  elenco nuovo non può più essere dimenticato, perché finché non dichiara la
  chiave non scorre in proprio.
- **Il cursore della mappa 3D.** La scena porta un'animazione di 0,28 s sulla
  trasformazione, che serve ai pulsanti della barra ma durante il
  trascinamento faceva inseguire la casa con un terzo di secondo di ritardo e
  continuare a girare dopo che il dito si era fermato — «gira come vuole lui».
  Ora l'animazione viene sospesa per la durata del gesto, e la sensibilità è
  passata da 0,4 a 0,55 gradi per pixel: un giro completo in circa la larghezza
  di un telefono.

### Mappa 3D: ruotare le stanze
- **Maniglia di rotazione** su ogni stanza selezionata: la giri con il mouse
  per metterla nella posizione vera. Scatta di 5°, con **Shift** gira libera.
  C'è anche un cursore nel pannello.
- L'angolo è calcolato **nello spazio della pianta**, non sullo schermo: la
  scena è ruotata e inclinata, e un angolo schermo farebbe girare la stanza a
  velocità diverse a seconda di dove ti trovi, e al contrario oltre i 90° di
  camera.
- Ridimensionamento, vertici e posizioni dei dispositivi ora tengono conto
  della rotazione: senza, trascinare il lato di una stanza girata la spostava
  in diagonale.

### Sezioni: dove vivono
- Ogni sezione può stare **dentro una pagina** insieme alle altre oppure
  diventare una **scheda tutta sua** accanto a Dashboard e Mappa 3D. Si sceglie
  dal pannello della sezione, sezione per sezione. Energia accanto alla mappa,
  se è lì che la vuoi.
- La nuova scheda nasce accanto a quella di origine, non in fondo, e prende
  nome e icona della sezione. La pagina lasciata vuota viene rimossa — ma mai
  l'ultima, e mai la Mappa 3D.

### Attivi ora: scegli tu cosa vedere
- Selezione **entità per entità**, non più solo per dominio. Un interruttore
  che in realtà è una funzione di una videocamera — luce infrarossa,
  registrazione, modalità silenziosa — è tecnicamente acceso ma non è un
  dispositivo di casa.
- L'elenco è **raggruppato per dispositivo** con un interruttore unico per
  tutto il dispositivo, perché quel rumore arriva sempre un dispositivo alla
  volta. Elenca anche ciò che ora è spento, così lo escludi prima che si
  accenda.
- È una lista di **esclusione**: un dispositivo installato domani compare da
  solo.

### Illuminazione
- Pulsante **LUCI** nella barra in alto: crea la sezione Illuminazione già
  puntata su tutte le luci di casa. Se esiste già, la seleziona invece di
  farne una seconda.

### «Le modifiche non le vedo applicate»
Causa trovata, ed era reale. Una versione precedente registrava il pannello
anche come **risorsa Lovelace con un URL senza versione**, come rete di
sicurezza contro "Custom element doesn't exist". Si è rivelata l'opposto: un
URL senza versione il browser lo tiene in cache a tempo indeterminato, viene
caricato per primo e **si prende il nome dell'elemento** — un custom element si
può definire una volta sola, quindi ogni copia successiva, compreso il modulo
versionato del pannello, veniva ignorata in silenzio. Risultato: la dashboard
continuava a eseguire codice vecchio mentre l'integrazione dichiarava la
versione nuova.

- La risorsa senza versione viene **rimossa**, e l'integrazione ora la ripulisce
  da sola a ogni avvio se qualcuno la ricrea.
- Il pannello **scrive sempre la build in esecuzione** accanto al sottotitolo
  (`v0.21.0`): la risposta più veloce a "l'aggiornamento è arrivato?" è poterlo
  leggere sullo schermo.
- Se la build in esecuzione e la versione dell'integrazione non coincidono, il
  pannello lo **dice in testa**, con entrambi i numeri, invece di lasciare il
  problema a indovinare.

### Verifica
- 623 asserzioni sulla logica del pannello, schema completo, **91 asserzioni
  geometriche misurate** in Chromium headless — fra cui che ruotare cambia
  davvero la proiezione a schermo, che il pannello non torna in cima a ogni
  clic e che durante il trascinamento la scena non ha inerzia.

## [0.20.0] - 2026-08-23

L'auto elettrica entra nel sistema: dichiarata una volta, presente ovunque.

### Auto elettriche
Un'auto in carica è il carico più grande che una casa avrà mai — 7,4 kW su una
wallbox domestica, 22 kW in trifase — e a differenza di ogni altro carico è un
**accumulo**: la domanda non è "quanto sta assorbendo" ma "quanto è piena e
quando è pronta". Le due cose stanno su entità diverse, spesso di integrazioni
diverse. Per questo l'auto si dichiara **una volta sola**, a livello di
dashboard, e viene letta da tutti e tre i posti in cui serve.

- **Card Auto elettrica** — anello di carica con la percentuale, stato
  (in carica / collegata / scollegata), potenza alla colonnina, autonomia,
  obiettivo di carica come tacca sulla barra, e **tempo stimato alla carica**.
  Comandi di avvio/arresto e limite di corrente quando l'impianto li espone.
- **Mappa 3D** — l'auto compare **dentro il garage**, con il suo simbolo, la
  barra dello stato di carica e il fulmine quando sta caricando. Si vede dalla
  pianta, senza entrare nella stanza, e si trascina dove è parcheggiata
  davvero. Un garage è una stanza come le altre: quello che lo rende un garage
  è che dentro c'è un'auto (e un lato basculante, dalla 0.18.0).
- **Flusso energetico** — l'auto entra da sola nel sotto-albero dei consumi,
  con il suo colore e la sua percentuale sotto il nodo. Se il sensore della
  wallbox era già stato aggiunto a mano come carico generico, **non viene
  contato due volte**.
- **Rilevamento automatico**: Cyborg cerca in Home Assistant la batteria
  dell'auto e la potenza della colonnina e propone la configurazione.
- Funziona anche con **una sola wallbox e nessuna integrazione dell'auto**:
  mostra semplicemente meno, senza inventare niente.
- Più auto: fino a otto.

### Onestà dei numeri
- Il tempo alla carica viene calcolato solo quando **ogni termine è reale**:
  capacità dichiarata, potenza che scorre, obiettivo sopra il livello attuale.
  Senza capacità il tempo non compare invece di essere stimato a caso. Oltre le
  24 ore non viene mostrato, perché un conto alla rovescia di 50 ore non è
  un'informazione. La stima non tiene conto del rallentamento oltre l'80% ed è
  dichiarata come stima.
- Una capacità fuori scala viene **scartata**, non limitata: un numero sbagliato
  produrrebbe una stima sicura di sé e sbagliata.
- Una batteria di cui l'impianto non pubblica il livello resta "—", non zero:
  chi deve decidere se partire ha bisogno che le due cose restino distinte.
- Senza un sensore dedicato, "in carica" si deduce dalla potenza sopra i 400 W:
  sotto quella soglia una colonnina è a riposo, non sta caricando.

### Correzione
- **Il dashboard di fabbrica non era idempotente.** Le pagine predefinite non
  passavano dal loro stesso normalizzatore: al primo salvataggio veniva scritto
  un documento diverso da quello che il caricamento successivo produceva dallo
  stesso input, e chi confronta le revisioni vedeva una modifica fantasma.

### Verifica
- 586 asserzioni sulla logica del pannello, schema completo, **85 asserzioni
  geometriche misurate** in Chromium headless — fra cui che l'anello è
  davvero al 62% del cerchio, che la barra nel garage è proporzionale allo
  stato di carica, e che l'auto non finisce dietro il muro del garage.

## [0.19.0] - 2026-08-23

La sezione Stanze, e il confronto andamenti che ora disegna davvero le linee.

### Nuova sezione: Stanze
- **Una card per ogni stanza**, con un solo pulsante: *STANZE* nella barra in
  alto crea una card per ogni area di Home Assistant.
- Ogni card raccoglie i dispositivi della sua area e li mette in ordine di
  significato: le **letture** (temperatura, umidità, potenza) in testa, poi
  **Luci** — con intensità, colore e temperatura per chi le supporta — **Clima**
  con temperatura attuale e impostata, **Aperture** con apri/ferma/chiudi e la
  posizione, **Prese e interruttori**, e infine *Altro*.
- La card **segue l'area**: un dispositivo spostato in quella stanza in Home
  Assistant compare qui da solo, senza toccare la dashboard. Le entità di
  diagnostica e configurazione restano fuori, e ogni dispositivo ha un occhio
  per nasconderlo.
- Spegnimento di tutte le luci della stanza dall'intestazione del gruppo.

### Correzioni
- **Il confronto andamenti non disegnava nessuna linea.** Con la scala
  verticale in automatico il limite era `null`, e `Number(null)` è `0` — un
  numero finito. Il grafico si tarava quindi fra -0,6 e +0,6 e tutte le linee
  finivano fuori dal riquadro. Ora "automatico" è distinto da "zero".
- La legenda del grafico troncava i nomi a poche lettere.
- `max_readings: 0` sulla card stanza tornava a 4: `||` tratta lo zero come
  "non impostato", e zero letture in testa è una scelta legittima.

### Verifica
- 544 asserzioni sulla logica del pannello, schema completo, **71 asserzioni
  geometriche misurate** in Chromium headless.

## [0.18.0] - 2026-08-23

Lati della stanza, soglie che decidi tu, confronto degli andamenti.

### Mappa 3D — i lati della stanza
- Ogni lato di una stanza può essere quello che è davvero: **muro, porta
  finestra, finestra, porta, basculante, ringhiera, scala, o aperto**. Un
  balcone non ha quattro muri: ha un muro con una porta finestra e una
  ringhiera sugli altri tre lati, e ora la mappa lo dice.
- Ogni tipo ha la sua altezza e la sua trasparenza: la ringhiera è alta poco
  più di metà ed è traforata, le vetrate si vedono attraverso, un lato aperto
  non disegna niente.
- Si sceglie lato per lato dal pannello della stanza, che indica anche
  l'orientamento (nord/est/sud/ovest) e la lunghezza di ciascun lato.

### Monitoraggio — le soglie le imposti tu
- Ogni gruppo (tensioni, correnti, temperature, frequenza, fattore di potenza,
  batterie) ha **quattro soglie modificabili**: avviso sotto/sopra, allarme
  sotto/sopra.
- I valori predefiniti restano le norme — EN 50160 per tensione e frequenza,
  0,90 per il fattore di potenza — e l'intestazione del gruppo dichiara sempre
  **quali numeri sta usando** e se sono di norma o personalizzati. Lasciando un
  campo vuoto si torna alla norma.
- Un armadio server che sta a 78 °C non è un guasto e un inverter che declassa
  sopra i 60 °C lo è: la stessa soglia per tutti era sbagliata in entrambi i
  casi.
- Il fattore di potenza viene valutato in modulo: -0,95 vale come +0,95, il
  segno dice solo se il carico è induttivo o capacitivo.
- Una soglia illeggibile nel file salvato torna alla norma invece di
  **sparire**: un documento corrotto non deve disarmare un controllo.

### Nuova card: confronto andamenti
- Fino a **otto grandezze sullo stesso grafico**, con una sola scala verticale:
  è quella che rende leggibile "il bagno è più freddo del soggiorno". La
  temperatura esterna contro quelle di soggiorno, bagno e soppalco, per dire.
- Periodo 6 ore / 24 ore / 3 giorni / 7 giorni, colore per linea, scala
  verticale automatica o fissata a mano.
- La legenda mostra il valore attuale e il minimo/massimo del periodo per ogni
  linea.

### Verifica
- 525 asserzioni sulla logica del pannello, schema completo, **59 asserzioni
  geometriche misurate** in Chromium headless.

## [0.17.0] - 2026-08-23

Correzioni ai difetti segnalati, telefono incluso, più le notifiche Telegram
negli avvisi e il dettaglio per dispositivo nell'analisi economica.

### Correzioni
- **Il gauge del contatore disegnava l'arco al contrario oltre il 50%.** La
  bandiera SVG *large-arc* veniva alzata appena il valore superava metà scala,
  e il browser prendeva la strada lunga attorno al cerchio: 266° invece di 94°.
  Da qui i due "blob" staccati al posto dell'arco. Sotto il 50% era corretto,
  ed è per questo che era sfuggito.
- **La mappa 3D non si adattava al telefono.** Lo zoom è un numero di pixel per
  unità di pianta: quello giusto su un pannello da 1500px fa uscire la casa da
  uno schermo da 390px. Ora la vista si adatta da sola alla larghezza reale, e
  c'è un pulsante *adatta allo schermo*.
- **Sul telefono non si poteva interagire con le stanze.** Ogni elemento che ha
  un gesto proprio ora lo rivendica (`touch-action`), altrimenti se lo prendeva
  lo scroll della pagina. In più: **trascina lo sfondo per ruotare la casa,
  pizzica per zoomare**, maniglie e vertici ingranditi per il dito.
- **Entrando in una stanza sul telefono i dispositivi si accavallavano.** Le
  targhette con nome e valore sono uscite dalla scena e sono diventate un
  **elenco sotto la mappa**, leggibile a qualsiasi larghezza. Sul telefono la
  barra dei comandi sta su una riga sola.
- **L'anteprima delle videocamere si rompeva.** L'aggiornamento riutilizzava
  l'URL precedente, con dentro il token di accesso: quando Home Assistant lo
  ruota, ogni richiesta successiva torna 401 e il browser disegna la sua icona
  di immagine rotta — il "?" sopra il riquadro. Ora il token viene riletto a
  ogni aggiornamento. Tolto anche il `loading="lazy"` che ritardava la prima
  immagine fino allo scroll, e un errore di caricamento ora si spiega invece di
  mostrare un'icona rotta. Nuova opzione **anteprime sempre in diretta**.
- **Doppio conteggio dei carichi.** Nell'analisi economica ogni contatore può
  ora dichiarare di essere **compreso dentro** un altro: la friggitrice dentro
  la presa cucina, la presa cucina dentro il quadro FEM. Solo i carichi radice
  entrano nel totale, i figli restano elencati e annidati, e ogni padre mostra
  anche quanto consuma **al netto dei figli**. Prima 200 + 60 + 20 faceva 280
  kWh di kilowattora contati fino a tre volte.
- **Le stanze mostravano tutte le entità.** Le entità di diagnostica e
  configurazione (versioni firmware, RSSI, pulsanti di riavvio) non entrano più
  nella stanza — Home Assistant le marca già come tali. E ogni dispositivo ha
  un **occhio** nell'editor della stanza per nasconderlo o mostrarlo. La lista
  è di esclusione, così un dispositivo aggiunto domani all'area compare da solo.
- Un'entità senza `last_changed` risultava accesa "da 9731 giorni":
  `Date.parse(0)` non è 0, è l'anno 2000.

### Avvisi
- **Le notifiche Telegram arrivano negli avvisi della Panoramica.** Home
  Assistant non conserva nulla di ciò che invia; Cyborg ora registra ogni
  chiamata ai servizi `notify` e `telegram_bot` — quindi Telegram, app mobile,
  push web ed e-mail con un solo aggancio — e le ripropone nella card, anche
  dopo un riavvio. In tempo reale, via sottoscrizione.
- Si distingue ciò che è **partito** da casa da ciò che è **arrivato** al bot.
- Nota tecnica: l'evento `telegram_sent` esiste ma non contiene il testo del
  messaggio, solo chat_id e message_id. Per un elenco di avvisi è inutile, ed è
  il motivo per cui la sorgente è la chiamata al servizio.

### Attivi ora
- Riscritta. Un elenco piatto che mescola una lampada dimmerata, una tapparella
  aperta, una pompa di calore in deumidificazione e una cassa in pausa non dice
  niente. Ora è **raggruppata**: luci, prese, clima, aperture, media, pulizia,
  sirene. Ogni riga dice **dov'è** (la stanza) e **da quando**, e ogni gruppo ha
  il suo spegnimento in blocco.

### Analisi economica
- **Voce per ogni dispositivo**: quanti kWh e quanti euro nel periodo, con la
  quota sul consumo di casa e il **non misurato** dichiarato apertamente.
- Le sorgenti sono separate dai carichi e valorizzate alla tariffa di
  immissione.
- **Importazione dalla Dashboard Energia** dei dispositivi individuali, con un
  clic. Corretto anche il rilevamento della rete: esistono due formati di
  configurazione in Home Assistant e ne veniva letto uno solo.

### Nuove sezioni
- **Luci** — tutte le luci per stanza, con accensione, intensità, colore,
  temperatura in kelvin ed effetti. I comandi compaiono in base a ciò che ogni
  corpo illuminante dichiara di saper fare, quindi le RGB che installerai
  avranno i loro comandi senza toccare niente.
- **Irrigazione** — zone con avvio a tempo, umidità del terreno e sensore
  pioggia.
- **Orari** per luci e zone, eseguiti da Home Assistant e non dal browser: una
  valvola aperta "per dieci minuti" si chiude anche se chiudi la pagina,
  blocchi il telefono o riavvii il sistema a metà ciclo.

### Verifica
- 503 asserzioni sulla logica del pannello, schema completo, **53 asserzioni
  geometriche misurate** in Chromium headless — di cui 14 su uno schermo da
  390px, dove prima non veniva provato niente.

## [0.16.0] - 2026-08-23

La mappa 3D diventa un edificio: si ridimensiona, cambia forma, sale e scende
di piano, e ci si entra dentro a vedere dove sta ogni dispositivo.

### Mappa: piani veri
- Ogni stanza ha un **piano**. Dal pannello della stanza la alzi o l'abbassi
  di un piano alla volta, da -3 (interrato) a +8, e nella scena viene
  sollevata davvero: i piani si impilano uno sopra l'altro.
- **Selettore dei piani** sulla mappa quando l'edificio ne ha più di uno:
  isola un piano e gli altri restano visibili in trasparenza, come riferimento,
  invece di sparire.
- **Distanza tra i piani** regolabile (40-400) dal pannello della pagina.
- La prospettiva della scena si adatta all'altezza dell'edificio. Con la
  vecchia prospettiva fissa un palazzo di otto piani avrebbe attraversato il
  piano della camera e i piani alti si sarebbero rovesciati.
- La **configurazione guidata** ora chiede a che piano si trova ogni stanza, e
  dispone ciascun piano sulla propria griglia.

### Mappa: dimensione e forma
- **Otto maniglie** sulla stanza selezionata: quattro angoli e quattro lati.
  Si trascinano direttamente sulla mappa, anche con la vista ruotata, e la
  stanza si ridimensiona con passo di 5 unità.
- **Forme pronte**: rettangolo, due varianti a L, a T, trapezio, smussata.
- **Vertici trascinabili** uno per uno per le stanze non rettangolari, con i
  pallini vuoti a metà lato che aggiungono un vertice dove serve.
- I muri non sono più quattro fissi: ne viene generato uno per ogni lato del
  perimetro, con una luce diversa a seconda dell'orientamento, altrimenti una
  stanza a L si legge come una macchia informe.
- La stanza in modifica nasconde le sue targhette di stato: coprivano proprio
  la geometria che stai spostando.

### Mappa: dispositivi
- **AGGIUNGI DISPOSITIVO** direttamente dalla stanza. Prima bisognava trovare
  e togliere una spunta "automatiche dall'area" prima che il pulsante di
  ricerca comparisse: chi non la trovava concludeva, correttamente, che il
  sistema non permettesse di aggiungere niente.
- La ricerca propone **per prime le entità dell'area della stanza**, senza
  digitare nulla.
- Scegliere un dispositivo converte da solo la stanza da automatica a manuale,
  invece di ignorare il clic.

### Mappa: dentro la stanza
- Toccando il **nome di una stanza** la vista ci entra dentro: zoom calcolato
  sulla stanza e sulla dimensione reale del riquadro, camera traslata sulla
  stanza, gli altri ambienti sfumano e i muri diventano trasparenti, come una
  casa delle bambole aperta.
- Dentro si vedono **tutti** i dispositivi (non i primi sei), ciascuno al
  proprio posto, con nome e valore.
- In modifica, ogni dispositivo si **trascina** dove sta davvero nella stanza.
  La posizione viene salvata; chi non è stato posizionato si dispone da solo.
  Un dispositivo trascinato fuori dal perimetro di una stanza a L viene
  rifiutato.
- Le icone dei dispositivi mantengono la loro dimensione a qualsiasi zoom:
  scalavano con la scena e a zoom 3× diventavano dischi da 110px sovrapposti.

### Schema
- Versione 5. Una dashboard salvata con la versione precedente viene migrata
  senza perdere nulla: le stanze esistenti restano dove sono, al piano terra,
  rettangolari.

### Verifica
- 425 asserzioni sulla logica del pannello, tutti i test di schema, **38
  asserzioni geometriche misurate** in Chromium headless: salto verticale tra
  i piani, simmetria fra salita e discesa, assenza di derive laterali, muri
  generati per una stanza a L, posizione reale delle maniglie, dimensione
  delle icone dentro la stanza.

## [0.15.0] - 2026-08-23

Le azioni al tocco ora fanno davvero quello che promettono, e l'editor spiega
ogni voce.

### Correzione
- **Alcune azioni non funzionavano affatto.** L'editor offriva
  Accendi / Spegni per qualsiasi entità, ma verificato sull'istanza reale:
  il dominio `cover` non ha `turn_on` né `turn_off` (ha `open_cover`,
  `close_cover`, `stop_cover`, `toggle`) e `lock` ha solo `lock`, `unlock`,
  `open` — nessun `toggle`. Toccando una tapparella o una serratura veniva
  chiamato un servizio inesistente e non succedeva nulla, senza alcun errore
  visibile. Su un sensore veniva chiamato `homeassistant.turn_on`, altrettanto
  inutile.
- Ora ogni dominio dichiara le azioni che supporta davvero, con il **nome del
  servizio reale mostrato accanto all'opzione** (`cover.open_cover`), e
  l'editor elenca solo quelle. Un'entità non comandabile lo dice: "un sensore
  non si comanda, si può solo aprirne i dettagli".
- Una card salvata con un'azione non più applicabile (una tapparella con
  "Accendi") **apre i dettagli** invece di chiamare un servizio inesistente.
- Tapparelle e valvole dicono Apri / Chiudi / Ferma, serrature Blocca /
  Sblocca, scene Attiva, script Esegui, pulsanti Premi: le parole del dominio,
  non quelle di una lampadina.

### Chiarezza
- **I tipi di card sono divisi in due gruppi**: quelli che mostrano l'entità
  scelta e le **card autonome** che costruiscono il proprio contenuto e
  l'entità non la usano. Sceglierne una su una card con un'entità collegata
  ora avvisa esplicitamente, invece di ignorarla in silenzio.
- Ogni tipo ha una **descrizione in una riga** sotto la tendina, che cambia con
  la selezione.

### Verifica
- `tests/frontend.test.js`: 350 asserzioni (24 nuove), fra cui che ogni
  servizio dichiarato sia quello vero, che una tapparella non offra Accendi,
  che un'azione obsoleta non chiami più `cover.turn_on`, e che un sensore non
  provochi alcuna chiamata di servizio.

## [0.14.0] - 2026-08-22

Gestione delle pagine, dashboard impostabile come predefinita, analisi
economica dell'energia.

### Correzioni strutturali
- **Non esisteva alcun modo di aggiungere una pagina.** Le pagine venivano
  soltanto da `default_dashboard()`, che si applica a un'installazione nuova e
  a nient'altro: `result.update(data)` sostituisce l'intera lista con quella
  salvata. Ogni pagina aggiunta ai valori predefiniti dopo la prima
  installazione non è mai arrivata a chi aveva già una dashboard — ecco perché
  **la Mappa 3D non compariva**. Ora l'editor di pagina permette di
  aggiungere, rinominare, riordinare ed eliminare pagine, e la migrazione
  aggiunge la pagina Mappa 3D quando manca, senza toccare nulla di
  configurato.
- **"Non mi fa eliminare le card".** L'eliminazione funzionava, ma senza
  salvare tornava tutto com'era e non c'era alcuna indicazione di modifiche in
  sospeso. Ora ogni mutazione marca la configurazione come modificata, la
  testata mostra **MODIFICHE NON SALVATE**, il pulsante SALVA si evidenzia, e
  uscire dalla modalità modifica salva invece di buttare via le modifiche.

### Novità: la dashboard può essere la plancia predefinita
- **Lo stesso componente è ora anche una card Lovelace** (`cyborg-dashboard-card`).
  Un pannello personalizzato e una dashboard Lovelace sono oggetti diversi in
  Home Assistant, e solo una dashboard Lovelace può essere scelta come
  predefinita. Creando una normale dashboard Lovelace con dentro questa sola
  card in modalità Pannello, **quella** si imposta come predefinita.
- Il modulo viene pubblicato su tutte le pagine del frontend con
  `frontend.add_extra_js_url` (verificato in core 2026.8.3): la card è
  disponibile subito, senza aggiungere risorse a mano.

### Novità: analisi economica
- **Spesa netta del periodo** (oggi / 7 giorni / 30 giorni / 12 mesi) con il
  confronto che conta davvero per un impianto fotovoltaico: **quanto avresti
  speso senza**, e quindi quanto hai risparmiato.
- Ripartizione fra prelievo (costo), autoconsumo (costo evitato) e immissione
  (ricavo), con tariffe configurabili.
- I kWh vengono dalle **statistiche a lungo termine**
  (`recorder/statistics_during_period`, verificato in core 2026.8.3), non
  dagli stati istantanei: una potenza non dice quanto è costato un periodo.
  L'energia di una finestra è ultimo meno primo valore del contatore, non la
  somma dei campioni — sommarli conterebbe la lettura del contatore infinite
  volte.
- **Rilevamento dalla Dashboard Energia**, tariffa inclusa: fra più contratti
  di rete viene proposto il prezzo più alto, perché è quello che pesa.
- Nuove sezioni pronte all'uso: **Monitoraggio** ed **Economia**, che si
  aggiungono con la card già dentro.

### Verifica
- `tests/frontend.test.js`: 326 asserzioni (32 nuove su gestione pagine, stato
  di modifica e analisi economica, inclusa la verifica che un ridisegno di
  sfondo non finga modifiche dell'utente).
- `tests/schema.test.py`: la migrazione aggiunge la mappa a una dashboard
  esistente lasciando intatti contenuti e numero di revisione, e non ne
  aggiunge una seconda.

## [0.13.0] - 2026-08-22

Videocamere in diretta e dettaglio meteo.

### Novità
- **Card Videocamere.** Griglia di anteprime; toccandone una si apre la
  **diretta**. Le anteprime sono fermi immagine aggiornati a intervalli e solo
  la camera che apri diventa un flusso: otto connessioni MJPEG simultanee
  saturerebbero un tablet da parete e le camere stesse, per una parete di
  immagini che nessuno sta guardando. L'aggiornamento sostituisce la sorgente
  dell'immagine sul posto, senza ricostruire il DOM, così le anteprime non
  lampeggiano.
- Endpoint verificati sul sorgente di Home Assistant 2026.8.3
  (`components/camera/__init__.py`): `/api/camera_proxy/{id}?token=…` per il
  fermo immagine e `/api/camera_proxy_stream/{id}?token=…` per l'MJPEG, che sta
  dentro un `<img>` senza alcuna libreria. Il token viene letto dagli attributi
  della camera al momento del render, mai messo in cache, perché HA lo ruota.
- **La composizione della Sicurezza guida con le videocamere** invece di una
  card di stato per ciascuna, che non serviva a niente.
- **Dettaglio meteo.** La card meteo ora si apre: temperatura e condizione in
  grande, andamento delle prossime 12 ore con grafico e probabilità di pioggia,
  previsioni a 7 giorni con minime e precipitazioni, e le condizioni attuali —
  percepita, umidità, pressione, vento con rosa dei venti, visibilità, indice
  UV, alba e tramonto. Le previsioni orarie sono sottoscritte solo se l'entità
  dichiara di supportarle (bit 2 di `supported_features`).

### Correzioni
- **Dipendenza implicita da `entity_id` sull'oggetto stato.** Camere e dettaglio
  meteo leggevano l'identificativo dall'oggetto di stato invece di riceverlo:
  funzionava in Home Assistant ma produceva silenziosamente URL
  `/api/camera_proxy/undefined?token=…` con qualunque oggetto stato privo di
  quel campo. Ora l'id viene passato esplicitamente ovunque.

### Verifica
- `tests/frontend.test.js`: 294 asserzioni (24 nuove su camere e dettaglio
  meteo), incluse la distinzione fermo immagine/flusso, la camera non
  disponibile e la formattazione degli orari nel fuso del browser.

## [0.12.0] - 2026-08-22

Correzione critica sulle unità di misura, diagramma ridisegnato e nuova sezione
Monitoraggio.

### Correzione critica
- **Le unità di misura venivano ignorate.** Ogni potenza veniva letta con
  `parseFloat` e trattata come watt: un sensore di casa in kW valeva 0,2 contro
  carichi in W da 246, quindi la casa risultava da 0,2 W e le quote dei carichi
  arrivavano al 136556%. Ora ogni lettura passa per una conversione esplicita
  (W, kW, MW, mW, VA, kVA, var) prima di essere usata in qualunque calcolo.
  Su un prodotto energetico è un errore che invalida ogni numero mostrato: c'è
  una batteria di test dedicata, incluso il caso esatto osservato sul campo.

### Correzione bloccante
- **Configurando, la pagina tornava in cima a ogni tocco.** Ogni interazione
  ricostruisce il DOM e la posizione di scorrimento andava persa: veniva
  salvato solo il focus. Ora vengono salvati e ripristinati anche lo scorrimento
  della pagina, del pannello di modifica e degli elenchi, prima che il browser
  ridisegni.

### Diagramma del flusso ridisegnato
- **Icone vere:** il traliccio per la rete, la casa per la casa, il pannello per
  il fotovoltaico, l'accumulo per la batteria. I nodi sono ora elementi HTML
  sovrapposti al livello SVG, perché l'SVG non può ospitare `<ha-icon>`; il
  livello SVG conserva solo i percorsi e le particelle.
- **Dimensioni proporzionali alla potenza**, con l'*area* del disco
  proporzionale al valore — è così che si legge un cerchio: raddoppiando la
  potenza raddoppia l'inchiostro. Anche lo spessore dei collegamenti segue la
  potenza.
- **Percentuali rimosse.** La geometria dice già la proporzione; i numeri
  percentuali erano rumore (ed erano sbagliati per via del bug sulle unità).
- **I collegamenti si fermano al bordo dei dischi** invece di correre fino ai
  centri, così una linea non attraversa mai l'etichetta del nodo che collega, e
  la lettura dei nodi principali sta dentro il disco.

### Novità: sezione Monitoraggio
- **Cursore di prelievo** contro la potenza contrattuale, con soglia d'ambra
  all'80% e stato rosso oltre il limite, margine residuo in chiaro e preset per
  i contratti domestici italiani (3, 3.3, 4.5, 6, 10, 15 kW).
- **Letture diagnostiche raggruppate** — tensioni, correnti, temperature dei
  dispositivi, frequenza, fattore di potenza, batterie — trovate da sole in base
  al `device_class`.
- **Tolleranze reali, non inventate:** tensione contro EN 50160 (230 V ±10%,
  cioè 207–253 V), frequenza 50 Hz ±1%, temperature oltre 70 °C in avviso e
  oltre 85 °C in allarme, fattore di potenza sotto 0,90 segnalato perché
  penalizzabile. Le letture fuori tolleranza salgono in cima al gruppo: su un
  pannello diagnostico denso il punto è individuare la lettura sbagliata, non
  leggerle tutte.
- La composizione della Panoramica aggiunge la sezione e riusa il sensore di
  rete già individuato per il flusso, senza richiederlo due volte.

### Verifica
- `tests/frontend.test.js`: 270 asserzioni (22 nuove su unità di misura e
  monitoraggio, incluse le soglie normative e il caso kW/W osservato).
- Verifica in Chromium con misura di raggi e spessori.

## [0.11.0] - 2026-08-22

Configurazione guidata anche per la mappa 3D.

### Novità
- **La mappa 3D chiede quante stanze ci sono e cosa c'è dentro.** Stessa
  procedura passo passo del flusso energetico: prima quali stanze esistono,
  poi una schermata per stanza con le entità che ci compaiono, infine il
  riepilogo e la creazione della pianta.
- **Le stanze non sono più vincolate alle aree di Home Assistant.** Le aree
  vengono proposte già spuntate, ma se ne possono togliere e soprattutto se ne
  possono scrivere di nuove: una casa senza aree configurate deve comunque
  poter disegnare la sua pianta. Una stanza scritta a mano prende l'icona dal
  nome (Taverna -> scale, Garage -> box) e le sue entità si scelgono
  singolarmente, dato che non ha un'area da cui dedurle.
- **La lunghezza della procedura segue le tue risposte:** togliendo una
  stanza al primo passo, la barra di avanzamento si accorcia.
- Per le stanze collegate a un'area, l'automatico resta consigliato: la
  stanza mostra sempre le entità più utili e si aggiorna da sola quando
  aggiungi dispositivi in Home Assistant. Disattivandolo, la lista parte già
  popolata con quello che l'area produce ora, invece che da zero.
- La mappa vuota apre sulla procedura guidata; "Genera e basta" resta lì per
  chi vuole la scorciatoia.

### Verifica
- `tests/frontend.test.js`: 233 asserzioni (24 nuove sul wizard della mappa,
  incluse la stanza scritta a mano senza area, l'accorciamento della
  procedura e il fatto che l'automatico venga salvato come "automatico" e non
  come una lista congelata).
- Verifica a 390 px in Chromium: la procedura si apre nel pannello a
  scomparsa e avanza correttamente da un passo all'altro.

## [0.10.0] - 2026-08-22

Editor usabile da telefono e configurazione guidata del flusso energetico.

### Correzione bloccante
- **L'editor era irraggiungibile da telefono.** Sotto i 1200 px il pannello
  smetteva di stare a destra e finiva in fondo al documento, sotto tutte le
  card: premere CONFIGURA selezionava davvero la card, ma il pannello si
  apriva diverse schermate più in basso e non lo vedeva nessuno. Ora sotto
  quella soglia è un pannello a scomparsa ancorato in basso, con sfondo
  oscurato, maniglia e chiusura toccando fuori. Su desktop non cambia niente.
  Il difetto c'era perché non avevo mai provato la dashboard a larghezza
  telefono: ora c'è un test che la apre a 390 px, preme CONFIGURA e verifica
  che il pannello sia effettivamente dentro lo schermo.
- L'editor di pagina non aveva alcun pulsante di chiusura: su telefono
  significava restare intrappolati nel pannello.

### Novità
- **Configurazione guidata del flusso energetico**, sul modello della
  procedura di Home Assistant: una domanda per schermata — fotovoltaico,
  accumulo, rete, consumo di casa, carichi, gerarchia — con barra di
  avanzamento, possibilità di saltare ogni passo e di tornare indietro.
  Mostra solo sensori con `device_class: power`, con il valore attuale
  accanto a ciascuno per riconoscerli a colpo d'occhio, e marca come
  **consigliato** quello il cui nome combacia con la domanda. La
  configurazione manuale resta raggiungibile da "Configurazione avanzata".
- **Gerarchia dei consumi.** Un carico può essere dichiarato compreso dentro
  un altro (una presa a valle di un quadro che stai già misurando). Il
  sotto-albero lo disegna su un secondo livello sotto il genitore, con la
  quota calcolata sul genitore e non sulla casa. Soprattutto: **un carico
  annidato non viene sommato al totale misurato**, perché il suo consumo è
  già dentro quello del genitore — contarli entrambi inventerebbe consumo
  inesistente e azzererebbe il "Non misurato".
- Le scelte del wizard vengono salvate alla fine della procedura, senza dover
  premere SALVA separatamente.

### Verifica
- `tests/frontend.test.js`: 209 asserzioni (20 nuove su gerarchia e wizard,
  incluso che un genitore inesistente non inghiotta il figlio e che i cicli
  padre-figlio vengano spezzati).
- Nuovo test a 390 px in Chromium: il pannello è `fixed`, dentro lo schermo,
  con sfondo e maniglia; su desktop resta `sticky` senza sfondo.

## [0.9.0] - 2026-08-22

Il nodo Casa del flusso energetico si apre su un sotto-albero dei carichi.

### Novità
- **Clicca su "Casa" e lo schema si espande**: un ramo animato per ogni
  dispositivo che sta assorbendo potenza in quel momento, con watt, nome e
  quota percentuale sul consumo di casa. I rami hanno la stessa animazione
  proporzionale del resto dello schema, quindi si legge a colpo d'occhio chi
  sta tirando davvero.
- **Nodo "Non misurato".** È il motivo per cui vale la pena aprire l'albero:
  vedere che 1,2 kW di un assorbimento da 1,9 kW non è attribuito a nulla dice
  molto più di un elenco ordinato delle tre prese che per caso hai
  strumentato. Compare solo se lo scarto supera il 5% del consumo di casa con
  un minimo di 25 W — sotto quella soglia è arrotondamento tra contatori, non
  un carico nascosto — e solo se c'è almeno un carico misurato con cui
  confrontarlo.
- **Carichi ordinati dal più assorbente**, e chi è a zero non compare: un albero
  pieno di rami da 0 W nasconde quelli che contano.
- Le foglie sono cliccabili e aprono i dettagli dell'entità. Con l'albero
  aperto l'elenco piatto sotto lo schema sparisce, per non dire due volte la
  stessa cosa.

### Note tecniche
- **L'apertura è stato di sessione, non configurazione.** Salvarla nella card
  avrebbe marcato la dashboard come modificata a ogni clic e trasformato una
  curiosità in una scrittura su disco.
- La firma anti-ridisegno ora include le entità del flusso energetico (rete,
  solare, batteria, casa e ogni carico). Senza, l'albero sarebbe rimasto
  congelato finché non cambiava un'entità mostrata da un'altra card.

### Verifica
- `tests/frontend.test.js`: 189 asserzioni (20 nuove sul sotto-albero:
  ordinamento, esclusione dei carichi a zero, calcolo e soglia del resto non
  misurato, somma dei rami uguale al totale di casa, apertura che non sporca
  la configurazione salvata).

## [0.8.0] - 2026-08-22

Pagina Panoramica: meteo, presenze, notifiche, dispositivi accesi e flusso
energetico in una schermata sola.

### Novità
- **Quattro nuovi tipi di card**, non una schermata speciale. Meteo, Attivi
  ora, Notifiche e Presenze sono card normali rese dallo stesso motore a
  sezioni di tutto il resto, quindi si possono mettere in qualsiasi sezione
  invece di restare prigioniere di una pagina "overview".
- **Meteo** con condizioni correnti tradotte, temperatura, vento, pressione e
  striscia delle previsioni a 5 giorni. Le previsioni arrivano da
  `weather/subscribe_forecast`, sottoscritto solo se l'entità dichiara di
  supportarle (bit 1 di `supported_features`): chiederle a un'entità che non
  le espone restituisce un errore.
- **Attivi ora**: tutto ciò che sta funzionando davvero, ordinato dal cambio
  di stato più recente, con un tocco per spegnere. Un clima acceso, una
  tapparella aperta e una luce accesa sono tutti "attivi": quali domini
  contano è configurabile, perché la risposta cambia da casa a casa.
- **Notifiche** persistenti di Home Assistant in tempo reale, più il conteggio
  degli aggiornamenti disponibili.
- **Presenze**: chi è in casa, con foto quando c'è.
- **"COMPONI PANORAMICA"** costruisce la pagina in un click e collega solo le
  card che hanno qualcosa dietro: una tile meteo vuota o una card presenze
  senza persone configurate è peggio di nessuna card.
- La dashboard nuova parte con tre pagine: Panoramica, Cyborg, Mappa 3D.

### Correzioni
- **Le card corte venivano stirate** all'altezza della più alta della riga:
  una card di stato finiva con il badge in fondo e mezzo riquadro vuoto. Ora
  ogni card ha la sua altezza naturale (l'esempio dell'allarme: da 362 a 98 px).
- **Stati in italiano ovunque.** `DISARMED` diceva così; ora dice "Disarmato".
  Idem `PLAYING` -> "In riproduzione", `HEAT COOL` -> "Automatico", `DRY` ->
  "Deumidifica", `OPEN` -> "Aperto". Il vocabolario per device class resta
  prioritario: un sensore porta a "on" dice "Aperta", non "Acceso".

### Note tecniche
- Le sottoscrizioni WebSocket sono gestite da un piccolo registro con chiave e
  chiuse in `disconnectedCallback`. Sottoscrivere dentro un render aprirebbe
  uno stream a ogni ridisegno e li perderebbe tutti; senza la chiusura il
  pannello continuerebbe a ricevere previsioni su un elemento ormai staccato.

### Verifica
- `tests/frontend.test.js`: 169 asserzioni (30 nuove su panoramica e
  vocabolario degli stati, inclusa la verifica che una sottoscrizione venga
  aperta una sola volta e che le card composite non risultino "non
  configurate").
- `tests/visual/`: rendering reale in Chromium, altezze delle card misurate,
  zero errori di console.

## [0.7.0] - 2026-08-22

Rifinitura della dashboard a sezioni e nuova card Flusso energetico.

### Novità
- **Card "Flusso energetico".** Schema animato di Solare / Rete / Batteria /
  Casa, con particelle che scorrono lungo i percorsi a velocità proporzionale
  alla potenza, più l'elenco dei carichi monitorati con la loro quota sul
  consumo di casa. È SVG inline con `<animateMotion>`: l'animazione la gestisce
  il browser fuori dal thread principale, quindi un tablet a parete che tiene
  la card aperta tutto il giorno non spende JavaScript né batteria. Nessuna
  libreria grafica, nessuna dipendenza.
- **Il consumo di casa è calcolato, non richiesto:** solare + prelievo +
  scarica batteria − immissione − carica batteria. Chi ha il contatore di rete
  e quello del fotovoltaico sa già cosa assorbe la casa; pretendere un quarto
  sensore che quasi nessun impianto ha avrebbe lasciato la card vuota. Se il
  sensore "Casa" c'è, ha la precedenza.
- **Segni configurabili per sorgente.** Le convenzioni cambiano da contatore a
  contatore, quindi ogni sorgente ha una spunta "inverti segno" invece di una
  supposizione: immissione e prelievo, carica e scarica, si raddrizzano senza
  toccare i template.
- **Rilevamento dalla Dashboard Energia.** `energy/get_prefs` conserva
  statistiche in kWh, ma uno schema dal vivo vuole potenze in W: le statistiche
  vengono usate come indizio di nome per trovare il sensore di potenza dello
  stesso dispositivo. Quello che non si aggancia resta da collegare a mano,
  invece di essere indovinato male.
- **La composizione automatica mette il flusso in testa alla sezione Energia**
  e prova subito ad agganciarlo: un tipo di card chiamato "energyflow" che
  bisogna sapere di dover aggiungere sarebbe stato di fatto invisibile.

### Correzioni
- **Lo stato era stampato due volte.** Sotto il titolo di una card compariva il
  valore, che il corpo della card ripeteva subito sotto: un sensore di potenza
  diceva "760" e poi "760 W". La riga ora dice *che cosa* è la lettura
  (Potenza, Temperatura, Luce...), non di nuovo il numero.
- **Card troppo alte e vuote:** altezza minima da 118 a 98 px e spaziature
  ridotte; una card sensore era per un terzo aria.
- **Stati leggibili da un essere umano:** una porta ora dice "Aperta"/"Chiusa"
  invece di "ON"/"OFF", e lo stesso vale per movimento, presenza, allagamento,
  fumo, gas, serratura — sia sulle card sia sulle targhette della mappa 3D.
- Le pastiglie della card Clima erano illeggibili: contrasto alzato.

### Verifica
- `tests/frontend.test.js`: 139 asserzioni (37 nuove su flusso energetico e
  leggibilità degli stati, incluso il calcolo del consumo di casa con segni
  diritti e invertiti, entità mancanti e configurazione vuota).
- `tests/visual/`: rendering reale in Chromium headless, 9 asserzioni
  geometriche, zero errori di console.

## [0.6.0] - 2026-08-22

Mappa 3D della casa, costruita dentro Cyborg senza alcuna dipendenza esterna.

### Novità
- **Pagine multiple con tab.** Una pagina ora dichiara un `type`: `sections`
  (la dashboard a card) oppure `floorplan` (la mappa 3D). L'installazione
  standard ne monta due, navigabili dai tab in testata.
- **Mappa 3D isometrica in CSS 3D puro.** Niente Three.js, niente Babylon.js,
  niente WebGL, niente libreria vendorizzata: le stanze sono volumi estrusi
  con pavimento e quattro muri, resi con `transform: rotateX()/rotateZ()` e
  composti dalla GPU. Motivazione: zero codice di terzi significa zero rischio
  di licenza e di supply-chain su un prodotto destinato alla rivendita, e un
  tablet economico da parete regge 60fps dove una scena WebGL scalderebbe e
  scatterebbe. La geometria di un appartamento sono scatole: un renderer
  poligonale qui non aggiunge nulla.
- **Generazione della pianta dalle aree di Home Assistant.** Un pulsante legge
  il registro aree e crea una stanza per area, con nome, icona dedotta dal
  nome (Soggiorno -> divano, Bagno -> doccia, ...) e colore distinto.
- **Entità collegate da sole.** Le targhette di una stanza escono dal registro
  entità: l'area effettiva di un'entità è il suo `area_id` con fallback su
  quello del dispositivo — la stessa logica di HA core
  (`helpers/entity_registry.py`), senza la quale la maggior parte delle entità
  resterebbe non assegnata, perché in pratica l'area si imposta sul
  dispositivo. Le entità sono ordinate per rilevanza (clima, luci,
  temperatura, tapparelle, aperture, ...) e limitate a 6 per stanza.
- **Targhette leggibili sempre.** Ogni stanza ha un unico cartellino
  controruotato rispetto alla camera, quindi resta frontale a qualsiasi
  rotazione. Le luci e gli interruttori si accendono toccandoli.
- **Trascinamento delle stanze.** Il delta del puntatore viene riportato in
  coordinate di pianta invertendo la trasformazione del mondo, altrimenti
  trascinando verso destra con la vista ruotata la stanza scivolerebbe in
  diagonale.
- **Controlli camera:** rotazione, inclinazione, zoom, altezza muri, muri e
  nomi on/off, e passaggio immediato tra vista isometrica e pianta dall'alto.

### Correzioni
- Gli id generati di default per stanze, sezioni e card venivano numerati
  sull'indice della lista grezza: elementi malformati scartati lasciavano
  buchi (`room-1`, `room-4`). Ora la numerazione segue la lista filtrata.

### Verifica
- `tests/frontend.test.js`: 102 asserzioni (30 nuove sulla mappa 3D, incluso
  il controllo che `unprojectDelta` inverta esattamente la trasformazione del
  mondo su quattro configurazioni di camera).
- `tests/visual/`: la pagina viene renderizzata in Chromium headless e
  misurata — 9 asserzioni geometriche verificano che in pianta non ci sia
  deformazione prospettica, che in isometrica il pavimento sia schiacciato,
  che i muri salgano sopra il pavimento invece di penderci sotto, e che le
  targhette prendano nome ed entità dal registro aree.

## [0.5.0] - 2026-08-22

Riscrittura dell'architettura della dashboard: le sezioni diventano oggetti di
primo livello. È la versione che rende Cyborg una dashboard domotica vera e
non un elenco piatto di card scollegate.

### Novità
- **Sezioni di primo livello (schema v3).** Prima una card portava una stringa
  `section` libera e il raggruppamento veniva ricostruito a ogni render: due
  refusi ("Energia"/"energia") producevano due blocchi distinti e una sezione
  non poteva esistere senza card dentro. Ora la pagina possiede
  `sections[]`, ogni sezione ha id stabile, titolo, icona, colore accento e
  stato compresso/espanso, e possiede il proprio elenco ordinato di card.
- **Migrazione automatica v2 -> v3.** Le dashboard esistenti vengono convertite
  al caricamento raggruppando le card per il vecchio campo `section` (merge
  case-insensitive, vince la prima grafia vista). Nessuna riconfigurazione
  manuale, nessuna card persa.
- **Composizione automatica.** Un pulsante analizza il registro entità di Home
  Assistant e costruisce Sicurezza / Energia / Clima / Illuminazione /
  Presenza / Sistema già popolate. Ogni entità viene assegnata a una sola
  sezione (assegnazione per punteggio, vince il match più alto) e le entità
  `unavailable`/`unknown` sono escluse.
- **Gestione completa delle sezioni dall'editor:** crea da preset o vuota,
  rinomina, cambia icona e colore, riordina su/giù, comprimi, elimina.
- **Le card si spostano tra sezioni** da una tendina nell'editor della card.
- **Nuovi tipi di card:** `climate` (temperatura attuale + target + modalità),
  `gauge` (barra percentuale) e `chart` (sparkline reale delle ultime 24h via
  il comando core `history/history_during_period` — nessuna dipendenza
  esterna).
- **Dimensione al posto delle coordinate.** Le card dichiarano solo
  Piccola/Media/Grande/Piena e fluiscono nell'ordine dell'elenco; si riordinano
  con le frecce. Le vecchie coordinate x/y/w/h obbligavano a ragionare in
  matematica di griglia e producevano card sovrapposte o invisibili.

### Prestazioni e affidabilità
- **Re-render mirato.** `set hass` ora confronta una firma calcolata solo sulle
  entità effettivamente presenti in dashboard. Con 380 entità il pannello non
  ricostruisce più il DOM a ogni aggiornamento di un sensore che non stai
  nemmeno mostrando.
- **Il focus non si perde più mentre scrivi** nell'editor: posizione del cursore
  e campo attivo vengono ripristinati dopo il repaint.
- **Suite di test.** `tests/schema.test.py` (migrazione, idempotenza, input
  malformati) e `tests/frontend.test.js` (72 asserzioni: composizione
  automatica, rendering di ogni tipo di card, escaping XSS, mutazioni,
  firma anti-rerender, bilanciamento dei tag, ricerca, tap action, sparkline).

## [0.4.2] - 2026-08-22

Fix del fix precedente (0.4.1), individuato subito dopo il deploy leggendo
i log reali dell'istanza invece di assumere che il reload fosse pulito.

### Fix
- **Chiamata bloccante nell'event loop durante la registrazione del
  pannello.** `_integration_version()` (introdotta in 0.4.1 per il
  cache-busting del modulo JS) leggeva `manifest.json` da disco in modo
  sincrono dentro `async_register_panel`, una coroutine eseguita
  nell'event loop di Home Assistant. Il core lo segnalava con
  `Detected blocking call to open ... inside the event loop` — un warning
  oggi, un errore bloccante nelle versioni future di HA. La lettura ora
  passa da `hass.async_add_executor_job()`, eseguita nel thread pool.

## [0.4.1] - 2026-08-22

Fix di caching del pannello: dopo un aggiornamento via HACS, il browser
poteva continuare a eseguire la versione JS precedente del pannello anche
a distanza di ore, dando l'impressione che le modifiche non fossero mai
arrivate mentre lato server erano già installate correttamente.

### Fix
- **Il modulo JS del pannello non veniva ricaricato dal browser dopo un
  aggiornamento.** `panel_custom.async_register_panel` carica
  `cyborg-dashboard.js` come modulo ES tramite `import()` dinamico. Un
  browser non ridefinisce mai un custom element già registrato in un
  documento, quindi se il tab della dashboard restava aperto (o veniva solo
  navigato via SPA, senza reload completo) da prima dell'update, l'utente
  continuava a vedere il componente vecchio in memoria — indipendentemente
  dal fatto che HACS avesse già scritto il file nuovo su disco e
  dall'header `cache_headers=False` già presente sulla static path. Ora
  `module_url` include `?v=<versione da manifest.json>`: ogni bump di
  versione produce un URL diverso, quindi il browser è costretto a
  scaricare e rivalutare il modulo nuovo al prossimo caricamento del
  pannello, senza dover contare su un hard refresh manuale dell'utente.

## [0.4.0] - 2026-08-22

Questa versione è quella che fa funzionare per la prima volta il salvataggio
reale della dashboard. Tutti i problemi sotto erano presenti da prima, mai
notati perché il frontend non arrivava mai a mostrare un errore leggibile.

### Fix critici
- **`cyborg_dashboard/get` e `.../save` fallivano su ogni chiamata.**
  `async_register_websocket()` registrava i comandi WebSocket con una firma
  di `async_register_command()` che lascia lo schema di validazione a
  `None`; l'API di Home Assistant chiama `schema(msg)` prima di invocare
  l'handler, quindi ogni chiamata falliva con
  `TypeError: 'NoneType' object is not callable`. Il frontend interpretava
  il fallimento del `get` come "dashboard non caricabile" e mostrava sempre
  la configurazione di default — è per questo che la dashboard si chiamava
  sempre "NEXUS" invece di mostrare le tue card salvate: **non erano mai
  state salvate per davvero**.
- **Il pannello sidebar andava in crash a ogni reload dell'integrazione**
  (es. dopo un aggiornamento HACS): `ValueError: Overwriting panel
  cyborg-dashboard`. La registrazione del pannello non era idempotente e
  non veniva mai rimossa in `async_unload_entry`.
- **Il frontend non veniva proprio parsato dal browser.**
  `www/cyborg-dashboard.js` dichiarava due volte, a livello di modulo, le
  stesse funzioni (`coerceNumber`, `evaluateRule`, `resolveRuleStyle`) — un
  `SyntaxError` fatale che impediva il caricamento dell'intero componente.
- **Il Property Editor andava in crash aprendo una card**
  (`ReferenceError: DEFAULT_STATES is not defined`) — variabile morta, mai
  dichiarata, rimossa.

### Novità
- **Concorrenza ottimistica sul salvataggio.** Il dashboard porta ora un
  campo `revision`; se due editor (o due tab) provano a salvare sullo stesso
  stato di partenza, il secondo salvataggio viene rifiutato con un errore
  invece di sovrascrivere silenziosamente il primo (last-write-wins solo se
  il client non specifica la revision attesa, per compatibilità).
- Rinominato il titolo di default della dashboard da "NEXUS" a "Cyborg".

## [0.3.1] e precedenti

Non tracciate in questo changelog (introdotto a partire dalla 0.4.0).
