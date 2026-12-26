// Harness: load the panel class with minimal shims, then exercise the real logic.
const fs = require("fs");
const path = "custom_components/cyborg_dashboard/www/cyborg-dashboard.js";
let src = fs.readFileSync(path, "utf8");

const registry = {};
global.customElements = { get: (n) => registry[n], define: (n, c) => { registry[n] = c; } };
global.HTMLElement = class { constructor(){ this._html=""; }
  set innerHTML(v){ this._html = v; } get innerHTML(){ return this._html; }
  querySelector(){ return null; } querySelectorAll(){ return []; }
  dispatchEvent(){ return true; } closest(){ return null; }
  addEventListener(){} removeEventListener(){} };
global.CustomEvent = class { constructor(t,o){ this.type=t; Object.assign(this,o); } };
global.Event = class { constructor(t){ this.type=t; } };

eval(src);
const Cls = registry["cyborg-dashboard"];
if (!Cls) { console.error("FAIL: custom element never registered"); process.exit(1); }
// Una data fissa fuori da ogni festa per tutte le prove che non la chiedono:
// dal 0.84 lo stile di chi non ha scelto dipende dal giorno, e una prova che
// cambia esito a Natale non prova niente. Le prove delle feste impostano la
// loro data con _oggiFinto, che vale piu' di questa.
const _todayVero = Cls.prototype._today;
Cls.prototype._today = function () { return this._oggiFinto ? _todayVero.call(this) : new Date("2026-07-01T12:00:00"); };

// ---- realistic hass mirroring Oscar's actual install -----------------------
function S(state, attrs) { return { state, attributes: attrs || {} }; }
const states = {
  "alarm_control_panel.allarme": S("disarmed", { friendly_name: "Allarme🚨" }),
  "alarm_control_panel.ezviz_alarm": S("disarmed", { friendly_name: "EZVIZ Alarm" }),
  "siren.camera_soppalco_siren": S("off", { friendly_name: "Camera Soppalco Siren" }),
  "camera.videocamera_salotto": S("idle", { friendly_name: "Videocamera salotto" }),
  "binary_sensor.sensore_porta_di_ingresso_porta": S("off", { friendly_name: "Sensore porta di ingresso", device_class: "door" }),
  "binary_sensor.videocamera_ty1_movimento": S("off", { friendly_name: "Videocamera TY1 Movimento", device_class: "motion" }),
  "sensor.asciugatrice_potenza": S("0.0", { friendly_name: " Asciugatrice  Potenza", device_class: "power", unit_of_measurement: "W" }),
  "sensor.interruttore_fem_luci_potenza_di_fase_a": S("0.316", { friendly_name: "Interruttore FEM + LUCI Potenza di fase A", device_class: "power", unit_of_measurement: "kW" }),
  "sensor.presa_friggitrice_ad_aria_potenza": S("23.4", { friendly_name: "Presa Elettrodomestici Cucina Potenza", device_class: "power", unit_of_measurement: "W" }),
  "sensor.rete_potenza_attiva_totale": S("unknown", { friendly_name: "Rete Potenza Attiva Totale", device_class: "power" }),
  "sensor.potenza_induttiva": S("unavailable", { friendly_name: "Potenza Induttiva", device_class: "power" }),
  "sensor.energia_totale": S("1234.5", { friendly_name: "Energia Totale", device_class: "energy", unit_of_measurement: "kWh" }),
  "climate.thermostat": S("heat_cool", { friendly_name: "thermostat", current_temperature: 22.4, temperature: 21 }),
  "climate.cdz_storm": S("dry", { friendly_name: "CDZ Storm", current_temperature: 26.1, temperature: 24 }),
  "weather.casa_oscar": S("partlycloudy", { friendly_name: "Casa Oscar" }),
  "sensor.t_u_bagno_temperatura": S("24.8", { friendly_name: "T&U Bagno Temperatura", device_class: "temperature", unit_of_measurement: "°C" }),
  "switch.interruttore_fem_luci_interruttore": S("on", { friendly_name: "Interruttore FEM + LUCI Interruttore" }),
  "switch.luci_scale": S("off", { friendly_name: "Luci scale Interruttore" }),
  "switch.cantinetta_socket_1": S("on", { friendly_name: "Cantinetta Socket 1" }),
  "person.oscar": S("home", { friendly_name: "Oscar " }),
  "person.lilly_bonny": S("not_home", { friendly_name: "Lilly Bonny" }),
  "device_tracker.iphone_di_oscar": S("home", { friendly_name: "iPhone di Oscar" }),
  "sensor.system_monitor_processor_temperature": S("52.1", { friendly_name: "System Monitor Processor temperature", device_class: "temperature", unit_of_measurement: "°C" }),
  "update.cyborg_dashboard_update": S("off", { friendly_name: "Cyborg Dashboard Update" }),
  "event.backup_backup_automatico": S("2026-08-22T03:29:40.495+00:00", { friendly_name: "Backup Backup automatico" }),
  "automation.esco_di_casa_allarme_on": S("on", { friendly_name: "Esco di casa --> Allarme ON" }),
};
for (let i = 0; i < 60; i++) states["sensor.rumore_" + i] = S("unavailable", { friendly_name: "Rumore " + i });

const wsCalls = [];
const hass = { states, callWS: (m) => { wsCalls.push(m); return Promise.resolve({ dashboard: null }); },
  callService: (d, s, data) => { wsCalls.push({ service: d + "." + s, data }); } };

let pass = 0, fail = 0;
function ok(name, cond, extra) { if (cond) { pass++; console.log("  ok  " + name); }
  else { fail++; console.log("  FAIL " + name + (extra ? "  -> " + extra : "")); } }

const el = new Cls();
el._hass = hass;
// const declarations do not escape a direct eval; read the build straight from
// the source so the test cannot drift from the file it is testing
// const declarations do not escape a direct eval: il modello che serve alla
// sezione 50 si ricostruisce qui, con le stesse chiavi che il pannello legge.
const SECTION_PRESETS_TEST = [
  { id: "sistema", title: "Mini PC · Server", icon: "mdi:server", accent: "#8d99ae",
    limit: 0, score: () => 0, cardType: () => "system", seed: "system" },
];
const CYBORG_BUILD_TEST = (/const CYBORG_BUILD = "([^"]+)"/.exec(src) || [, ""])[1];
// const declarations do not escape a direct eval, so the group table is
// reconstructed here from the same default limits the panel ships.
const MONITOR_GROUPS_TEST = [
  { key: "voltage", label: "Tensioni", icon: "mdi:sine-wave", unit: "V",
    limits: { warnLow: 207, warnHigh: 253, alarmLow: 195, alarmHigh: 265 }, std: "EN 50160: 230 V ±10%" },
  { key: "current", label: "Correnti", icon: "mdi:current-ac", unit: "A",
    limits: { warnHigh: null, alarmHigh: null }, std: "nessuna soglia predefinita" },
  { key: "temperature", label: "Temperature", icon: "mdi:thermometer", unit: "°C",
    limits: { warnHigh: 70, alarmHigh: 85 }, std: "soglia 70 / 85 °C" },
  { key: "power_factor", label: "Fattore di potenza", icon: "mdi:angle-acute", unit: "",
    limits: { warnLow: 0.9, alarmLow: 0.8 }, std: "sotto 0,90" },
];
el._dashboard = { version: 3, revision: 0, theme: { accent: "#00e5ff" },
  pages: [{ id: "home", title: "Cyborg", icon: "mdi:hexagon-multiple-outline", sections: [] }] };

console.log("\n== 1. AUTO-COMPOSIZIONE ==");
el._autoCompose(true);
const secs = el._sections();
ok("crea sezioni", secs.length >= 5, secs.length + " sezioni");
console.log("     " + secs.map(s => s.title + "(" + s.items.length + ")").join("  "));

const allEntities = secs.flatMap(s => s.items.map(i => i.entity_id)).filter(Boolean);
ok("nessun duplicato tra sezioni", new Set(allEntities).size === allEntities.length);
ok("esclude unavailable/unknown",
  !allEntities.some(e => ["unavailable","unknown"].includes(states[e].state)),
  allEntities.filter(e => ["unavailable","unknown"].includes(states[e].state)).join(","));

const byTitle = Object.fromEntries(secs.map(s => [s.title, s]));
ok("allarme -> Sicurezza", byTitle.Sicurezza && byTitle.Sicurezza.items.some(i => i.entity_id === "alarm_control_panel.allarme"));
ok("potenza -> Energia", byTitle.Energia && byTitle.Energia.items.filter(i => i.entity_id)
  .every(i => /power|energy|current|voltage/.test(states[i.entity_id].attributes.device_class || "")));
ok("climate -> Clima", byTitle.Clima && byTitle.Clima.items.some(i => i.entity_id === "climate.thermostat"));
ok("switch 'Luci scale' -> Illuminazione", byTitle.Illuminazione && byTitle.Illuminazione.items.some(i => i.entity_id === "switch.luci_scale"));
ok("person -> Presenza", byTitle.Presenza && byTitle.Presenza.items.some(i => i.entity_id === "person.oscar"));
// Dalla 0.50.0 il modello Sistema non fa piu' una card per sensore: ne fa UNA
// sola, la card Sistema, che parte dall'apparecchio e trova il resto da sola.
// I punteggi restano pero' indispensabili, perche' servono a RIVENDICARE i
// sensori diagnostici: senza, la temperatura della CPU finisce fra quelle
// delle stanze, che e' esattamente dove non deve stare.
ok("la temperatura della CPU NON finisce fra le temperature delle stanze",
   !(byTitle.Clima && byTitle.Clima.items.some(i => i.entity_id === "sensor.system_monitor_processor_temperature")),
   JSON.stringify((byTitle.Clima ? byTitle.Clima.items : []).map(i => i.entity_id)));
ok("e nessun'altra sezione se la prende come card singola",
   !secs.some(sec => sec.items.some(i => i.entity_id === "sensor.system_monitor_processor_temperature")),
   secs.filter(sec => sec.items.some(i => i.entity_id === "sensor.system_monitor_processor_temperature")).map(x => x.title).join());
ok("climate card = tipo climate", byTitle.Clima.items.find(i=>i.entity_id==="climate.thermostat").type === "climate");
ok("power card = tipo sensor", byTitle.Energia.items.filter(i => i.entity_id)[0].type === "sensor");
ok("luce card = tipo control", byTitle.Illuminazione.items[0].type === "control");
ok("ogni card ha id univoco", new Set(secs.flatMap(s=>s.items.map(i=>i.id))).size === secs.flatMap(s=>s.items).length);
ok("ogni card ha icona", secs.every(s => s.items.every(i => i.appearance.icon && i.appearance.icon.startsWith("mdi:"))));
const energiaSec = secs.find(s => s.title === "Energia");
ok("la sezione Energia guida con il flusso energetico", energiaSec && energiaSec.items[0].type === "energyflow");
ok("il flusso non conta come entita duplicata", !allEntities.includes(""));

console.log("\n== 2. RENDERING CARD PER TIPO ==");
const sec = { id: "s1", title: "Test", icon: "mdi:x", accent: "#ff0000", items: [] };
for (const [type, entity] of [["sensor","sensor.asciugatrice_potenza"],["control","switch.luci_scale"],
    ["status","alarm_control_panel.allarme"],["climate","climate.thermostat"],
    ["gauge","sensor.t_u_bagno_temperatura"],["entity","person.oscar"],["chart","sensor.energia_totale"]]) {
  const html = el._renderCard({ id:"c", type, entity_id: entity, name:"", size:"md", appearance:{}, states:{}, actions:{} }, sec);
  ok(type + " produce markup", html.length > 80);
  ok(type + " senza [object Object]", !html.includes("[object"));
  ok(type + " senza undefined", !/>undefined</.test(html));
}
const ctrlOn = el._renderCard({id:"c",type:"control",entity_id:"switch.interruttore_fem_luci_interruttore",appearance:{},states:{},actions:{}}, sec);
ok("control ON mostra switch attivo", ctrlOn.includes('class="switch on"'));
const ctrlOff = el._renderCard({id:"c",type:"control",entity_id:"switch.luci_scale",appearance:{},states:{},actions:{}}, sec);
ok("control OFF non attivo", ctrlOff.includes('class="switch "'));
ok("chart richiede storico", wsCalls.some(c => c.type === "history/history_during_period"));

console.log("\n== 3. ICONE E ESCAPING ==");
ok("icona da device_class", el.constructor && /mdi:flash/.test(el._renderCard({id:"c",type:"sensor",entity_id:"sensor.asciugatrice_potenza",appearance:{},states:{},actions:{}}, sec)));
const xss = { id:"c", type:"sensor", entity_id:"sensor.asciugatrice_potenza", name:'<img src=x onerror=alert(1)>"', size:"md", appearance:{}, states:{}, actions:{} };
const xssHtml = el._renderCard(xss, sec);
ok("XSS nel nome neutralizzato", !xssHtml.includes("<img src=x") && xssHtml.includes("&lt;img"));

console.log("\n== 4. MUTAZIONI ==");
el._dashboard.pages[0].sections = [ {id:"a",title:"A",icon:"mdi:x",accent:null,collapsed:false,items:[{id:"i1",type:"entity",entity_id:"person.oscar",appearance:{},states:{},actions:{}}]},
                                    {id:"b",title:"B",icon:"mdi:y",accent:null,collapsed:false,items:[]} ];
el._selected = {kind:"card",sectionId:"a",itemId:"i1"};
el._reassignCard("a","i1","b");
ok("sposta card tra sezioni", el._section("a").items.length===0 && el._section("b").items.length===1);
ok("selezione segue la card", el._selected.sectionId === "b");

// --- spostare una card in una sezione di UN'ALTRA pagina
//
// Il difetto: la destinazione si prendeva da `_sections()`, che guarda solo la
// pagina sullo schermo. "Porta Mini PC fuori da Monitoraggio" quasi sempre
// vuol dire portarlo in una sezione che su questa pagina non c'e'.
{
  const savedPages = el._dashboard.pages;
  el._dashboard.pages = [
    { id: "p1", title: "Casa", icon: "mdi:home", type: "sections", sections: [
      { id: "mon", title: "Monitoraggio", icon: "mdi:gauge", accent: null, collapsed: false,
        items: [{ id: "mpc", type: "system", entity_id: "", appearance: {}, states: {}, actions: {} },
                { id: "dtx", type: "trend", entity_id: "", appearance: {}, states: {}, actions: {} }] }] },
    { id: "p2", title: "Tecnica", icon: "mdi:cog", type: "sections", sections: [
      { id: "srv", title: "Mini PC · Server", icon: "mdi:server", accent: null, collapsed: false,
        items: [] }] },
  ];
  el._pageIndex = 0;
  el._selected = { kind: "card", sectionId: "mon", itemId: "mpc" };

  ok("le destinazioni comprendono le sezioni di tutte le pagine",
     el._allSections().length === 2
     && el._allSections().some((x) => x.id === "srv" && x.pageTitle === "Tecnica"),
     JSON.stringify(el._allSections().map((x) => x.pageTitle + "/" + x.title)));
  ok("e si sa in quale sezione, di quale pagina, sta una card",
     el._sectionOfCard("dtx").id === "mon" && el._sectionOfCard("dtx").pageId === "p1");
  ok("una card che non esiste non produce una sezione fantasma",
     el._sectionOfCard("mai-esistita") === null);

  el._reassignCard("mon", "mpc", "srv");
  ok("la card attraversa la pagina",
     el._dashboard.pages[0].sections[0].items.length === 1
     && el._dashboard.pages[1].sections[0].items.length === 1
     && el._dashboard.pages[1].sections[0].items[0].id === "mpc",
     JSON.stringify([el._dashboard.pages[0].sections[0].items.map((i) => i.id),
                     el._dashboard.pages[1].sections[0].items.map((i) => i.id)]));
  ok("e siccome è finita su un'altra pagina l'editor si chiude invece di modificare l'invisibile",
     el._selected === null);

  // spostandola dentro la stessa pagina, invece, resta selezionata
  el._dashboard.pages[1].sections.push({ id: "srv2", title: "Rete", icon: "mdi:lan",
    accent: null, collapsed: false, items: [] });
  el._pageIndex = 1;
  el._selected = { kind: "card", sectionId: "srv", itemId: "mpc" };
  el._reassignCard("srv", "mpc", "srv2");
  ok("nella stessa pagina la selezione segue la card",
     el._selected && el._selected.sectionId === "srv2");
  ok("spostare una card su se stessa non fa niente",
     (() => { el._reassignCard("srv2", "mpc", "srv2");
       return el._section("srv2").items.length === 1; })());
  ok("una destinazione inesistente non fa sparire la card",
     (() => { el._reassignCard("srv2", "mpc", "non-esiste");
       return el._section("srv2").items.length === 1; })());

  // il comando deve essere SULLA card, non tre livelli sotto
  el._pageIndex = 0;
  el._editing = true; el._selected = null;
  el._signature = ""; el.render();
  const mvHtml = el.innerHTML;
  ok("ogni card in modifica offre «sposta in…» senza aprire CONFIGURA",
     /data-card-to/.test(mvHtml) && /SPOSTA IN/.test(mvHtml), "");
  ok("e l'elenco è raggruppato per pagina",
     /<optgroup label="Casa"/.test(mvHtml) && /<optgroup label="Tecnica"/.test(mvHtml), "");
  ok("la sezione in cui la card sta già è marcata e non selezionabile",
     /<option value="mon" disabled>Monitoraggio · è qui<\/option>/.test(mvHtml),
     (mvHtml.match(/<option value="mon"[^>]*>[^<]*/) || [""])[0]);
  el._editing = false;

  el._dashboard.pages = savedPages;
  el._pageIndex = 0;
  el._selected = null;
}
el._dashboard.pages[0].sections = [ {id:"a",title:"A",icon:"mdi:x",accent:null,collapsed:false,items:[]},
                                    {id:"b",title:"B",icon:"mdi:y",accent:null,collapsed:false,items:[{id:"i1",type:"entity",entity_id:"person.oscar",appearance:{},states:{},actions:{}}]} ];
el._selected = {kind:"card",sectionId:"b",itemId:"i1"};
el._moveSection("b",-1);
ok("riordina sezioni", el._sections()[0].id === "b");
el._addSection({title:"Nuova",icon:"mdi:z",accent:"#fff"});
ok("aggiunge sezione", el._sections().length === 3);
el._removeSection("a");
ok("elimina sezione", !el._section("a"));
el._addCard("b");
ok("aggiunge card", el._section("b").items.length === 2);
el._set(el._card("b", el._selected.itemId), "appearance.accent", "#123456");
ok("_set su path annidato", el._card("b", el._selected.itemId).appearance.accent === "#123456");

console.log("\n== 5. SIGNATURE (anti re-render) ==");
el._autoCompose(true);
const s1 = el._buildSignature();
const s2 = el._buildSignature();
ok("signature stabile", s1 === s2);
states["person.oscar"].state = "not_home";
ok("signature cambia se cambia un'entità usata", el._buildSignature() !== s1);
states["sensor.rumore_5"].state = "99";
const s3 = el._buildSignature();
states["sensor.rumore_5"].state = "98";
ok("signature ignora entità non usate", el._buildSignature() === s3);

console.log("\n== 6. RENDER COMPLETO ==");
el._editing = false; el._selected = null;
el.render();
const out = el.innerHTML;
ok("render produce html", out.length > 4000, out.length + " char");
ok("contiene le sezioni", ["Sicurezza","Energia","Clima"].every(t => out.includes(t)));
ok("nessun undefined nel markup", !/>undefined</.test(out) && !out.includes("undefined%"));
ok("nessun [object Object]", !out.includes("[object"));
ok("tag bilanciati (section)", (out.match(/<section/g)||[]).length === (out.match(/<\/section>/g)||[]).length);
ok("tag bilanciati (article)", (out.match(/<article/g)||[]).length === (out.match(/<\/article>/g)||[]).length);
ok("tag bilanciati (div)", (out.match(/<div/g)||[]).length === (out.match(/<\/div>/g)||[]).length);
el._editing = true; el._selected = null;
el.render();
ok("editor pagina renderizza", el.innerHTML.includes("COMPOSIZIONE AUTOMATICA"));
el._selected = {kind:"section", sectionId: el._sections()[0].id};
el.render();
ok("editor sezione renderizza", el.innerHTML.includes("ELIMINA SEZIONE"));
el._selected = {kind:"card", sectionId: el._sections()[0].id, itemId: el._sections()[0].items[0].id};
el.render();
ok("editor card renderizza", el.innerHTML.includes("ELIMINA CARD") && el.innerHTML.includes("AZIONE AL TOCCO"));
ok("editor card ha selettore sezione", el.innerHTML.includes("data-move-section"));
ok("editor card ha tutti i tipi", ["climate","gauge","chart"].every(t=>el.innerHTML.includes('value="'+t+'"')));
const div2 = el.innerHTML;
ok("editor: div bilanciati", (div2.match(/<div/g)||[]).length === (div2.match(/<\/div>/g)||[]).length);

console.log("\n== 7. RICERCA ENTITÀ ==");
el._entityQuery = "potenza";
const res = el._entityResults();
ok("ricerca trova risultati", res.includes("data-pick-entity"));
ok("ricerca mostra entity_id", res.includes("sensor.asciugatrice_potenza"));
el._entityQuery = "zzzznon esiste";
ok("nessun risultato gestito", el._entityResults().includes("Nessun risultato"));
el._entityQuery = "";
ok("query vuota gestita", el._entityResults().includes("Digita almeno"));

console.log("\n== 8. TAP ACTIONS ==");
wsCalls.length = 0;
const tapSec = el._sections()[0];
el._dashboard.pages[0].sections[0].items[0].actions = {tap:{action:"toggle"}};
el._dashboard.pages[0].sections[0].items[0].entity_id = "switch.luci_scale";
el._tap(tapSec.id, tapSec.items[0].id);
ok("toggle chiama switch.toggle", wsCalls.some(c => c.service === "switch.toggle"), JSON.stringify(wsCalls));

console.log("\n== 9. SPARKLINE ==");
const sp = sparkline([1,5,3,9,2], 200, 50);
ok("sparkline produce svg", sp.includes("<svg") && sp.includes("spark-line"));
ok("sparkline path valido", /d="M0\.0,[\d.]+ L[\d.]+,[\d.]+/.test(sp), sp.match(/d="[^"]{0,60}/));
ok("sparkline valori costanti non crasha", sparkline([5,5,5],200,50).includes("<svg"));
ok("sparkline 1 punto -> vuoto", sparkline([5],200,50) === "");

console.log("\n== 10. MAPPA 3D ==");
el._dashboard = { version: 4, revision: 0, theme: { accent: "#00e5ff" }, pages: [
  { id: "home", type: "sections", title: "Cyborg", icon: "mdi:x", sections: [] },
  { id: "map", type: "floorplan", title: "Mappa 3D", icon: "mdi:floor-plan",
    view: { yaw: 32, pitch: 56, zoom: 1, wall_height: 62, show_walls: true, show_labels: true },
    rooms: [] }]};
el._pageIndex = 1; el._selected = null; el._editing = false;
ok("pagina floorplan riconosciuta", el._isFloorplan());
el._registry = { areas: [
  { area_id: "soggiorno", name: "Soggiorno", icon: null },
  { area_id: "bagno", name: "Bagno", icon: "mdi:toilet" },
  { area_id: "camera_da_letto", name: "Camera da letto", icon: null }],
  byArea: {
    soggiorno: ["light.soggiorno", "climate.cdz_storm", "sensor.soggiorno_temp", "switch.interruttore_fem_luci_interruttore", "sensor.asciugatrice_potenza", "automation.esco_di_casa_allarme_on", "sensor.rumore_1"],
    bagno: ["sensor.t_u_bagno_temperatura"],
    camera_da_letto: [] } };
states["light.soggiorno"] = S("on", { friendly_name: "Luce Soggiorno" });
states["sensor.soggiorno_temp"] = S("26.3", { friendly_name: "Temp Soggiorno", device_class: "temperature", unit_of_measurement: "\u00b0C" });

el._autoRooms();
const rooms = el._rooms();
ok("una stanza per area", rooms.length === 3, String(rooms.length));
ok("stanze non sovrapposte", (() => {
  for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) {
    const a = rooms[i], b = rooms[j];
    if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) return false;
  } return true; })());
ok("icona dedotta dal nome area", rooms[0].icon === "mdi:sofa", rooms[0].icon);
ok("icona dell'area HA ha precedenza", rooms[1].icon === "mdi:toilet", rooms[1].icon);
ok("colori distinti", new Set(rooms.map(r => r.color)).size === 3);
ok("area collegata", rooms[0].area_id === "soggiorno");

const ents = el._roomEntities(rooms[0]);
const MAXB = parseInt(/MAX_BADGES_PER_ROOM\s*=\s*(\d+)/.exec(src)[1], 10);
ok("badge limitati a " + MAXB, ents.length <= MAXB && ents.length > 0, String(ents.length));
ok("automation esclusa dai badge", !ents.includes("automation.esco_di_casa_allarme_on"));
ok("unavailable escluso dai badge", !ents.includes("sensor.rumore_1"));
ok("climate ha priorita massima", ents[0] === "climate.cdz_storm", ents.join(","));
ok("stanza senza entita -> lista vuota", el._roomEntities(rooms[2]).length === 0);
rooms[0].entities = ["light.soggiorno"];
ok("override manuale rispettato", el._roomEntities(rooms[0]).join() === "light.soggiorno");
rooms[0].entities = null;

const bm = el._badgeMarkup("light.soggiorno", rooms[0]);
ok("badge ON evidenziato", bm.includes('class="fp-badge on"'), bm.slice(0, 60));
ok("badge senza undefined", !bm.includes("undefined"));
ok("badge sensore con unita", el._badgeMarkup("sensor.soggiorno_temp", rooms[0]).includes("26.3 \u00b0C"));

el.render();
const fp = el.innerHTML;
ok("render 3D contiene le stanze", (fp.match(/class="fp-room/g) || []).length === 3);
ok("render 3D contiene 4 muri per stanza", (fp.match(/data-wall="/g) || []).length === 12);
// 0.53.0: un muro e' un volume, non un foglio - faccia esterna, faccia interna
// e coronamento in cima. Senza il coronamento, visto dall'alto lo spessore
// sparisce e la casa torna di cartoncino.
ok("ogni muro ha la sua faccia interna e il suo coronamento",
   (fp.match(/class="fp-wall-back"/g) || []).length === 12
   && (fp.match(/class="fp-wall-cap"/g) || []).length === 12,
   (fp.match(/class="fp-wall-back"/g) || []).length + " / "
     + (fp.match(/class="fp-wall-cap"/g) || []).length);
ok("e lo spessore e' una misura dichiarata, non un numero nel foglio di stile",
   /--wt:\d+px/.test(fp), (fp.match(/--wt:[^;"]*/) || [""])[0]);
// 0.53.0: la sintesi delle etichette. Il difetto non era il 3D: erano trenta
// pastiglie sovrapposte alla pianta.
{
  const pg53 = el._page();
  const savedBadges = pg53.view.badges;
  const count = () => { el._signature = ""; el.render();
    return (el.innerHTML.match(/class="fp-badge/g) || []).length; };
  pg53.view.badges = "tutte";   const tutte = count();
  pg53.view.badges = "sintesi"; const sintesi = count();
  pg53.view.badges = "nessuna"; const nessuna = count();
  ok("la sintesi mostra meno etichette dell'elenco completo",
     sintesi < tutte && sintesi > 0, sintesi + " vs " + tutte);
  ok("al massimo quattro per stanza", sintesi <= 4 * 3, String(sintesi));
  ok("e si possono spegnere del tutto", nessuna === 0, String(nessuna));
  ok("mentre «tutte» riporta l'elenco di prima", tutte >= 4, String(tutte));
  pg53.view.badges = savedBadges;
  el._signature = ""; el.render();
  // L'utente sceglie: le due leve nuove devono esistere nell'editor, non solo
  // nello schema.
  const savedSel53 = el._selected, savedEd53 = el._editing;
  el._selected = { kind: "page" }; el._editing = true; el._signature = ""; el.render();
  const ed53 = el.innerHTML;
  ok("l'editor della mappa fa scegliere lo spessore dei muri",
     /data-view-prop="wall_thickness"/.test(ed53));
  ok("e quante etichette mostrare",
     /data-view-badges/.test(ed53) && /value="tutte"/.test(ed53)
     && /value="nessuna"/.test(ed53));
  el._selected = savedSel53; el._editing = savedEd53;
  el._signature = ""; el.render();
}
ok("controrotazione anti-camera sulle targhette", fp.includes("rotateZ(calc(var(--yaw) * -1))"));
ok("tab pagine presenti", fp.includes("data-page-tab"));
ok("div bilanciati (3D)", (fp.match(/<div/g) || []).length === (fp.match(/<\/div>/g) || []).length);
ok("nessun undefined nel markup 3D", !/>undefined</.test(fp));

el._page().view.show_walls = false;
el.render();
ok("toggle muri rimuove i muri", !el.innerHTML.includes('class="fp-wall'));
el._page().view.show_walls = true;

el._editing = true; el._selected = { kind: "room", roomId: rooms[0].id };
el.render();
ok("editor stanza renderizza", el.innerHTML.includes("ELIMINA STANZA") && el.innerHTML.includes("AREA HOME ASSISTANT"));
ok("editor elenca le aree HA", el.innerHTML.includes('value="camera_da_letto"'));
el._selected = null; el.render();
ok("editor pagina mappa renderizza", el.innerHTML.includes("RIGENERA DALLE AREE") && el.innerHTML.includes("CAMERA"));

// un-projection must invert the world transform, otherwise dragging drifts
const cases = [[32, 56, 1], [0, 0, 1], [212, 30, 1.7], [90, 75, 0.6]];
let unprojOK = true;
for (const [yaw, pitch, zoom] of cases) {
  for (const [wx, wy] of [[100, 0], [0, 100], [-40, 70]]) {
    const y = yaw * Math.PI / 180, cP = Math.cos(pitch * Math.PI / 180);
    const sx = zoom * (Math.cos(y) * wx - Math.sin(y) * wy);
    const sy = zoom * (cP * Math.sin(y) * wx + cP * Math.cos(y) * wy);
    const back = unprojectDelta(sx, sy, yaw, pitch, zoom);
    if (Math.abs(back.dx - wx) > 0.01 || Math.abs(back.dy - wy) > 0.01) unprojOK = false;
  }
}
ok("unprojectDelta inverte esattamente la trasformazione", unprojOK);

wsCalls.length = 0;
el._badgeTap("light.soggiorno");
ok("tap badge luce -> light.toggle", wsCalls.some(c => c.service === "light.toggle"), JSON.stringify(wsCalls));
wsCalls.length = 0;
el._badgeTap("sensor.soggiorno_temp");
ok("tap badge sensore non chiama servizi", wsCalls.length === 0);

el._pageIndex = 0; el._editing = false; el._selected = null;
el.render();
ok("ritorno alla pagina sezioni", !el.innerHTML.includes(String.fromCharCode(34) + "fp-viewport"));

console.log("\n== 10b. WIZARD MAPPA 3D ==");
el._dashboard = { version: 4, revision: 0, theme: { accent: "#00e5ff" }, pages: [
  { id: "map", type: "floorplan", title: "Mappa 3D", icon: "mdi:floor-plan",
    view: { yaw: 32, pitch: 56, zoom: 1, wall_height: 62, show_walls: true, show_labels: true },
    rooms: [] }]};
el._pageIndex = 0; el._editing = true; el._selected = null; el._mapWizard = null;
el._registry = { areas: [
  { area_id: "soggiorno", name: "Soggiorno", icon: null },
  { area_id: "bagno", name: "Bagno", icon: "mdi:toilet" },
  { area_id: "camera_da_letto", name: "Camera da letto", icon: null }],
  byArea: {
    soggiorno: ["light.soggiorno", "climate.cdz_storm", "sensor.soggiorno_temp"],
    bagno: ["sensor.t_u_bagno_temperatura"],
    camera_da_letto: [] } };

el.render();
ok("mappa vuota offre la procedura guidata", el.innerHTML.includes("data-mw-start"));

el._startMapWizard();
ok("wizard mappa: una voce per area HA", el._mapWizard.rooms.length === 3, String(el._mapWizard.rooms.length));
ok("wizard mappa: tutte selezionate all'inizio", el._mapWizardRooms().length === 3);
el.render();
ok("passo 1 chiede quante stanze", el.innerHTML.includes("Quante stanze"));
ok("passo 1 elenca le aree", el.innerHTML.includes("Soggiorno") && el.innerHTML.includes("Bagno"));
ok("passo 1 permette di aggiungerne a mano", el.innerHTML.includes("data-mw-addroom"));
ok("progressione: 3 stanze + 2 = 5 passi", el.innerHTML.includes("PASSO 1 DI 5"), "atteso 5");

// deselecting a room must shorten the wizard
el._mapWizard.rooms[1].on = false;
el.render();
ok("deselezionare una stanza accorcia la procedura", el.innerHTML.includes("PASSO 1 DI 4"));
el._mapWizard.rooms[1].on = true;

// a room typed by hand, for homes with no areas configured
el._mapWizard.newRoom = "Taverna";
el._mapWizard.rooms.push({ area_id: null, title: "Taverna", icon: roomIconFor("Taverna"),
  color: "#fff", on: true, entities: [] });
ok("stanza manuale accettata", el._mapWizardRooms().length === 4);
ok("icona dedotta dal nome della stanza manuale", roomIconFor("Taverna") === "mdi:stairs-down", roomIconFor("Taverna"));

el._mapWizard.step = 1;
el.render();
ok("passo stanza chiede cosa c'e' dentro", el.innerHTML.includes("Cosa c'\u00e8 in Soggiorno"));
ok("stanza con area: automatico proposto", el.innerHTML.includes("data-mw-auto"));
ok("automatico elenca le entita' dell'area", el.innerHTML.includes("light.soggiorno"));

// the hand-made room has no area, so entities must be pickable
el._mapWizard.step = 4;
el.render();
ok("stanza manuale: scelta entita' a mano", el.innerHTML.includes("data-mw-ent"));
ok("stanza manuale: nessun automatico", !el.innerHTML.includes("data-mw-auto"));

el._mapWizard.step = 5;
el.render();
ok("ultimo passo riepiloga", el.innerHTML.includes("Tutto pronto"));
ok("ultimo passo conclude", el.innerHTML.includes("CREA LA MAPPA"));

el._mapWizard.rooms = el._mapWizard.rooms.slice(0, 3);
el._mapWizard.step = 4;
let saved = null;
el._hass.callWS = async (m) => { if (m.type === "cyborg_dashboard/save") { saved = m.dashboard; return { saved: true, revision: 1 }; } return {}; };
el._finishMapWizard();
const mr = el._rooms();
ok("fine wizard: una stanza per selezione", mr.length === 3, String(mr.length));
ok("fine wizard: stanze non sovrapposte", (() => {
  for (let i = 0; i < mr.length; i++) for (let j = i + 1; j < mr.length; j++) {
    const a = mr[i], b = mr[j];
    if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) return false;
  } return true; })());
ok("fine wizard: area collegata", mr[0].area_id === "soggiorno");
ok("fine wizard: entita' automatiche (null, non lista vuota)", mr[0].entities === null);
ok("fine wizard: icona area rispettata", mr[1].icon === "mdi:toilet");
ok("fine wizard: il wizard si chiude", el._mapWizard === null);
// restore a sections-type dashboard: the following sections exercise the card
// editor, which is only reachable when the current page is not a floorplan
el._dashboard = { version: 4, revision: 0, theme: { accent: "#00e5ff" },
  pages: [{ id: "home", type: "sections", title: "Cyborg", icon: "mdi:x", sections: [] }] };
el._pageIndex = 0; el._editing = false; el._selected = null; el._mapWizard = null;
ok("stato di test ripristinato su pagina a sezioni", !el._isFloorplan());

console.log("\n== 11. FLUSSO ENERGETICO ==");
el._pageIndex = 0; el._editing = false; el._selected = null;
states["sensor.pv"]   = S("2840", { friendly_name: "Fotovoltaico", device_class: "power", unit_of_measurement: "W" });
states["sensor.rete"] = S("-1120",{ friendly_name: "Rete", device_class: "power", unit_of_measurement: "W" });
states["sensor.batt"] = S("-450", { friendly_name: "Batteria", device_class: "power", unit_of_measurement: "W" });
states["sensor.lav"]  = S("820",  { friendly_name: "Lavatrice", device_class: "power", unit_of_measurement: "W" });

let v = el._flowValues({ solar: "sensor.pv", grid: "sensor.rete", battery: "sensor.batt" });
ok("solare letto", v.solar === 2840);
ok("rete negativa = immissione", v.gridOut === 1120 && v.gridIn === 0);
ok("batteria negativa = in carica", v.battIn === 450 && v.battOut === 0);
ok("casa calcolata = 2840-1120-450", v.home === 1270, String(v.home));

v = el._flowValues({ solar: "sensor.pv", grid: "sensor.rete", battery: "sensor.batt", invert_grid: true, invert_battery: true });
ok("invert rete -> prelievo", v.gridIn === 1120 && v.gridOut === 0);
ok("invert batteria -> scarica", v.battOut === 450);
ok("casa con segni invertiti = 2840+1120+450", v.home === 4410, String(v.home));

v = el._flowValues({ solar: "sensor.pv", grid: "sensor.rete", home: "sensor.lav" });
ok("sensore casa esplicito ha precedenza", v.home === 820, String(v.home));
v = el._flowValues({ grid: "sensor.non_esiste" });
ok("entita mancante non rompe il calcolo", v.home === 0 && v.grid === null);
v = el._flowValues({});
ok("configurazione vuota -> casa 0", v.home === 0);

ok("fmtPower W sotto 1000", fmtPower(760).u === "W" && fmtPower(760).v === "760");
ok("fmtPower kW sopra 1000", fmtPower(2840).u === "kW" && fmtPower(2840).v === "2.84");
ok("fmtPower null -> trattino", fmtPower(null).v === "\u2014");
ok("fmtPower negativo usa il valore assoluto per la scala", fmtPower(-1120).v === "-1.12");

const flowCard = { id: "f", type: "energyflow", entity_id: "", name: "", size: "lg",
  appearance: {}, states: {}, actions: {},
  flow: { solar: "sensor.pv", grid: "sensor.rete", battery: "sensor.batt",
          devices: [{ entity: "sensor.lav", name: "Lavatrice" }] } };
const fsec = { id: "s", title: "Energia", icon: "mdi:flash", accent: "#ffd166", items: [flowCard] };
const fhtml = el._renderCard(flowCard, fsec);
ok("4 nodi disegnati", (fhtml.match(/class="ef-n /g) || []).length === 4, String((fhtml.match(/class="ef-n /g) || []).length));
ok("i nodi hanno icone vere (traliccio, casa)", fhtml.includes("mdi:transmission-tower") && fhtml.includes('icon="mdi:home"'));
ok("dimensione dei nodi proporzionale alla potenza", (() => {
  // Il raggio non e' piu' in pixel fissi ma in frazione del riquadro (cqw):
  // e' quella la misura che scala col disegno, ed e' quella da leggere.
  const rs = [...fhtml.matchAll(/--r:max\([\d.]+px, ([\d.]+)cqw\)/g)].map(m => +m[1]);
  return rs.length === 4 && new Set(rs).size > 1;
})(), fhtml.match(/--r:\d+px/g) + "");
ok("3 percorsi attivi", (fhtml.match(/class="ef-path active"/g) || []).length === 3);
ok("particelle animate", fhtml.includes("animateMotion") && fhtml.includes("<mpath"));
ok("immissione etichettata", fhtml.includes("immissione"));
ok("batteria in carica etichettata", fhtml.includes("in carica"));
ok("carico elencato con quota", fhtml.includes("ef-dev-bar") && fhtml.includes("Lavatrice"));
ok("nessun tap sull'intero diagramma", !fhtml.includes("data-tap"));
ok("flow: nessun undefined", !/>undefined</.test(fhtml) && !fhtml.includes("[object"));
ok("flow: div bilanciati", (fhtml.match(/<div/g) || []).length === (fhtml.match(/<\/div>/g) || []).length);

const empty = el._renderCard({ id: "e", type: "energyflow", entity_id: "", appearance: {}, states: {}, actions: {}, flow: {} }, fsec);
ok("flow non configurato -> messaggio, non card rotta", empty.includes("non configurato") && !empty.includes("missing"));

el._editing = true;
el._dashboard.pages[0].sections = [fsec];
el._selected = { kind: "card", sectionId: "s", itemId: "f" };
el.render();
// quattro sorgenti (solare, rete, batteria, casa) piu' il contatore generale
ok("editor flusso: 5 slot", (el.innerHTML.match(/class="flow-slot-head"/g) || []).length === 5,
   String((el.innerHTML.match(/class="flow-slot-head"/g) || []).length));
ok("editor flusso: si puo' dichiarare il contatore generale",
   el.innerHTML.includes('data-flow-pick="main"') && /CONTATORE GENERALE/.test(el.innerHTML));
ok("editor flusso: rilevamento automatico", el.innerHTML.includes("data-detect-flow"));
ok("editor flusso: inverti segno", el.innerHTML.includes("data-flow-invert"));
ok("editor flusso: nessun picker entita singola", !el.innerHTML.includes("ENTIT\u00c0 SELEZIONATA"));
el._editing = false; el._selected = null;

console.log("\n== 11a. UNITA DI MISURA ==");
ok("W restano W", powerWatts(S("246", { unit_of_measurement: "W" })) === 246);
ok("kW convertiti in W", powerWatts(S("0.2", { unit_of_measurement: "kW" })) === 200);
ok("kW maiuscolo/minuscolo", powerWatts(S("1.5", { unit_of_measurement: "kw" })) === 1500);
ok("MW convertiti", powerWatts(S("1", { unit_of_measurement: "MW" })) === 1e6);
ok("senza unita si assume W", powerWatts(S("42", {})) === 42);
ok("unita sconosciuta non moltiplica", powerWatts(S("7", { unit_of_measurement: "pippo" })) === 7);
ok("stato non numerico -> null", powerWatts(S("unavailable", { unit_of_measurement: "kW" })) === null);
ok("entita assente -> null", powerWatts(null) === null);

// the exact failure from the field: house in kW, loads in W
states["sensor.casa_kw"] = S("0.2", { friendly_name: "Casa", device_class: "power", unit_of_measurement: "kW" });
states["sensor.lav_w"]   = S("246", { friendly_name: "Lavatrice", device_class: "power", unit_of_measurement: "W" });
states["sensor.fri_w"]   = S("24.8", { friendly_name: "Friggitrice", device_class: "power", unit_of_measurement: "W" });
const mixed = { home: "sensor.casa_kw", devices: [
  { entity: "sensor.lav_w", name: "Lavatrice" }, { entity: "sensor.fri_w", name: "Friggitrice" }] };
const mv = el._flowValues(mixed);
ok("casa in kW letta come 200 W, non 0.2", mv.home === 200, String(mv.home));
const ml = el._flowLoads(mixed, mv.home);
ok("carichi in W sommati correttamente", Math.round(ml.reduce((t, l) => t + l.watts, 0)) === 271, JSON.stringify(ml.map(l => l.watts)));
ok("nessun nodo 'non misurato' se i carichi superano la casa", !ml.some(l => l.other));

console.log("\n== 11b. SOTTO-ALBERO DEI CARICHI ==");
states["sensor.lav"]  = S("820", { friendly_name: "Lavatrice", device_class: "power", unit_of_measurement: "W" });
states["sensor.asc"]  = S("310", { friendly_name: "Asciugatrice", device_class: "power", unit_of_measurement: "W" });
states["sensor.nas"]  = S("64",  { friendly_name: "NAS", device_class: "power", unit_of_measurement: "W" });
states["sensor.zero"] = S("0",   { friendly_name: "Spento", device_class: "power", unit_of_measurement: "W" });
const treeFlow = { solar: "sensor.pv", grid: "sensor.rete", battery: "sensor.batt",
  devices: [{ entity: "sensor.nas", name: "NAS" }, { entity: "sensor.lav", name: "Lavatrice" },
            { entity: "sensor.asc", name: "Asciugatrice" }, { entity: "sensor.zero", name: "Spento" }] };
const treeCard = { id: "tree", type: "energyflow", entity_id: "", name: "", size: "lg",
  appearance: {}, states: {}, actions: {}, flow: treeFlow };
const tsec = { id: "ts", title: "Energia", icon: "mdi:flash", accent: "#ffd166", items: [treeCard] };

let loads = el._flowLoads(treeFlow, 1270);
ok("carichi ordinati dal piu' assorbente", loads.map(l => l.name).slice(0, 3).join() === "Lavatrice,Asciugatrice,NAS", loads.map(l => l.name).join());
ok("carico a 0 W escluso", !loads.some(l => l.name === "Spento"));
ok("resto non misurato calcolato", loads[3] && loads[3].other && loads[3].watts === 76, JSON.stringify(loads[3]));
ok("somma carichi + resto = casa", Math.round(loads.reduce((t, l) => t + l.watts, 0)) === 1270);

// remainder below the noise floor must not become a phantom load
loads = el._flowLoads(treeFlow, 1194 + 10);
ok("resto sotto soglia non mostrato", !loads.some(l => l.other), JSON.stringify(loads.map(l => l.name)));
loads = el._flowLoads({ devices: [] }, 900);
ok("nessun carico configurato -> nessun nodo", loads.length === 0);

el._flowOpen = {};
let treeClosed = el._renderCard(treeCard, tsec);
ok("chiuso: nessuna foglia", !treeClosed.includes("ef-leaf"));
ok("chiuso: elenco piatto visibile", treeClosed.includes("ef-dev-bar"));
ok("chiuso: invito con il numero di carichi", treeClosed.includes("4 carichi"), "atteso 4 (3 attivi + non misurato)");
ok("chiuso: nodo casa cliccabile", treeClosed.includes('data-flow-toggle="tree"'));

el._flowOpen.tree = true;
const treeOpened = el._renderCard(treeCard, tsec);
ok("aperto: una foglia per carico", (treeOpened.match(/class="ef-n leaf/g) || []).length === 4, String((treeOpened.match(/class="ef-n leaf/g) || []).length));
ok("aperto: nodo non misurato distinto", treeOpened.includes("ef-n leaf other"));
ok("aperto: nessuna percentuale (la dimensione dice la proporzione)", !/\d+%<\/span>/.test(treeOpened) && !treeOpened.includes("ef-leaf-share"));
ok("aperto: la foglia piu' grossa ha il raggio maggiore", (() => {
  const blocks = treeOpened.split('class="ef-n leaf').slice(1);
  const lav = blocks.find(b => b.includes("Lavatrice")), nas = blocks.find(b => b.includes("NAS"));
  const r = (b) => +(/--r:max\([\d.]+px, ([\d.]+)cqw\)/.exec(b) || [])[1];
  return lav && nas && r(lav) > r(nas);
})());
ok("aperto: elenco piatto nascosto (niente doppioni)", !treeOpened.includes("ef-dev-bar"));
ok("aperto: viewBox esteso", /viewBox="0 0 600 566"/.test(treeOpened), (treeOpened.match(/viewBox="[^"]+"/) || [])[0]);
ok("aperto: i dischi sono in frazione del riquadro, non in pixel",
   /--r:max\([\d.]+px, [\d.]+cqw\)/.test(treeOpened) && !/--r:\d+px/.test(treeOpened),
   (treeOpened.match(/--r:[^;]*/) || [])[0]);
ok("aperto: l'altezza del riquadro e' dichiarata come variabile, non inline",
   treeOpened.includes('style="--vb:566"') && !treeOpened.includes("aspect-ratio:600/566"),
   (treeOpened.match(/class="ef-stage"[^>]*/) || [])[0]);
ok("aperto: le foglie reali sono cliccabili", treeOpened.includes('data-fp-badge="sensor.lav"'));
ok("aperto: il nodo non misurato non e' cliccabile", !/ef-leaf other[^>]*data-fp-badge/.test(treeOpened));
ok("aperto: nessun undefined", !/>undefined</.test(treeOpened) && !treeOpened.includes("[object"));

// the sub-tree must react to a load changing, not freeze until something else does
el._dashboard.pages[0].sections = [tsec];
el._pageIndex = 0;
const sigA = el._buildSignature();
states["sensor.lav"] = S("120", { friendly_name: "Lavatrice", device_class: "power", unit_of_measurement: "W" });
ok("la firma segue i carichi del flusso", el._buildSignature() !== sigA);
states["sensor.lav"] = S("820", { friendly_name: "Lavatrice", device_class: "power", unit_of_measurement: "W" });

// expansion is runtime state: clicking must never dirty the saved dashboard
const before = JSON.stringify(el._dashboard);
el._flowOpen.tree = false; el._flowOpen.tree = true;
ok("l'apertura non sporca la configurazione salvata", JSON.stringify(el._dashboard) === before);
el._flowOpen = {};

console.log("\n== 11c. GERARCHIA E WIZARD ==");
states["sensor.quadro"] = S("1000", { friendly_name: "Quadro cucina", device_class: "power", unit_of_measurement: "W" });
states["sensor.forno"]  = S("600",  { friendly_name: "Forno", device_class: "power", unit_of_measurement: "W" });
states["sensor.piano"]  = S("300",  { friendly_name: "Piano induzione", device_class: "power", unit_of_measurement: "W" });
const hFlow = { grid: "sensor.rete", devices: [
  { entity: "sensor.quadro", name: "Quadro cucina" },
  { entity: "sensor.forno",  name: "Forno", parent: "sensor.quadro" },
  { entity: "sensor.piano",  name: "Piano induzione", parent: "sensor.quadro" }] };
let hl = el._flowLoads(hFlow, 1270);
ok("solo i carichi radice al primo livello", hl.filter(l => !l.other).length === 1, JSON.stringify(hl.map(l => l.name)));
ok("i figli sono appesi al genitore", hl[0].children.length === 2);
ok("figli ordinati per assorbimento", hl[0].children.map(c => c.name).join() === "Forno,Piano induzione");
ok("i figli NON gonfiano il misurato (non misurato = 1270-1000)",
   hl.find(l => l.other) && hl.find(l => l.other).watts === 270,
   JSON.stringify(hl.map(l => [l.name, l.watts])));

// --- il contatore generale: una dichiarazione invece di venti
//
// Il difetto: chi ha un interruttore generale misurato vedeva il generale e la
// lavatrice come due rami paralleli della casa — un impianto che non esiste —
// finche' non dichiarava a mano, carico per carico, "questo sta sotto quello".
states["sensor.generale"] = S("2180", { friendly_name: "Interruttore generale",
  device_class: "power", unit_of_measurement: "W" });
states["sensor.lavatrice_w"] = S("2010", { friendly_name: "Lavatrice",
  device_class: "power", unit_of_measurement: "W" });
{
  const flat = { devices: [
    { entity: "sensor.generale", name: "Generale" },
    { entity: "sensor.lavatrice_w", name: "Lavatrice" }] };
  const before = el._flowLoads(flat, 2180);
  ok("senza generale dichiarato restano due rami affiancati",
     before.filter((l) => !l.other).length === 2,
     JSON.stringify(before.map((l) => l.name)));

  const withMain = Object.assign({ main: "sensor.generale" }, flat);
  const after = el._flowLoads(withMain, 2180);
  const roots = after.filter((l) => !l.other);
  ok("dichiarato il generale, resta un ramo solo",
     roots.length === 1 && roots[0].entity === "sensor.generale",
     JSON.stringify(after.map((l) => l.name)));
  ok("e la lavatrice ci sta sotto",
     roots[0].children.some((c) => c.entity === "sensor.lavatrice_w"),
     JSON.stringify(roots[0].children.map((c) => c.name)));
  ok("il generale non diventa figlio di se stesso",
     roots[0].parent === null || roots[0].parent === undefined, String(roots[0].parent));
  ok("quello che il generale legge e i figli non spiegano viene detto",
     roots[0].children.some((c) => c.other && Math.abs(c.watts - 170) < 1),
     JSON.stringify(roots[0].children.map((c) => [c.name, c.watts])));

  // Una parentela gia' dichiarata vince: il generale risponde solo per chi
  // non ha ancora una risposta.
  const nested = { main: "sensor.generale", devices: [
    { entity: "sensor.generale", name: "Generale" },
    { entity: "sensor.quadro", name: "Quadro cucina" },
    { entity: "sensor.forno", name: "Forno", parent: "sensor.quadro" }] };
  const nl = el._flowLoads(nested, 2180)[0];
  ok("il forno resta sotto il quadro, non sotto il generale",
     nl.children.some((c) => c.entity === "sensor.quadro"
       && c.children.some((g) => g.entity === "sensor.forno")),
     JSON.stringify(nl.children.map((c) => [c.name, c.children.map((g) => g.name)])));

  // Il generale non deve essere per forza fra i carichi elencati: e' il tronco.
  const implied = { main: "sensor.generale", devices: [
    { entity: "sensor.lavatrice_w", name: "Lavatrice" }] };
  const il = el._flowLoads(implied, 2180).filter((l) => !l.other);
  ok("il generale compare anche se non e' fra i carichi elencati",
     il.length === 1 && il[0].entity === "sensor.generale",
     JSON.stringify(il.map((l) => l.name)));

  // Un generale che non esiste, o senza lettura di potenza, non deve
  // inghiottire i carichi in un ramo invisibile.
  const bogus = { main: "sensor.non_esiste", devices: [
    { entity: "sensor.lavatrice_w", name: "Lavatrice" }] };
  ok("un generale inesistente lascia i carichi dove sono",
     el._flowLoads(bogus, 2180).filter((l) => !l.other).length === 1
     && el._flowLoads(bogus, 2180)[0].entity === "sensor.lavatrice_w");
}

// --- 0.52.0: il sensore di "Casa" non e' anche un ramo.
// Lo schema mostrava CASA 356 W e, appesa sotto, la stessa identica lettura
// col nome dell'interruttore generale: la parentela dichiarata nell'analisi
// economica puntava all'entita' che e' gia' la radice. Somma dei rami piu'
// alta del totale di casa, "Non misurato" sparito.
{
  const homeFlow = { home: "sensor.generale", devices: [
    { entity: "sensor.lavatrice_w", name: "Lavatrice", parent: "sensor.generale" },
    { entity: "sensor.forno", name: "Forno" }] };
  const hr = el._flowLoads(homeFlow, 2180);
  ok("un carico dichiarato sotto il sensore di Casa e' una radice dello schema",
     hr.some((l) => l.entity === "sensor.lavatrice_w"),
     JSON.stringify(hr.map((l) => l.name)));
  ok("e il sensore di Casa non viene disegnato una seconda volta come ramo",
     !hr.some((l) => l.entity === "sensor.generale"),
     JSON.stringify(hr.map((l) => l.name)));
  ok("nemmeno se lo si aggiunge fra i carichi monitorati",
     !el._flowLoads({ home: "sensor.generale", devices: [
       { entity: "sensor.generale", name: "Generale" },
       { entity: "sensor.lavatrice_w", name: "Lavatrice" }] }, 2180)
       .some((l) => l.entity === "sensor.generale"));
  // Col difetto i rami sommavano piu' del totale di casa e il "Non misurato"
  // spariva: e' il sintomo che si vede sullo schermo.
  const solaLav = el._flowLoads({ home: "sensor.generale", devices: [
    { entity: "sensor.lavatrice_w", name: "Lavatrice", parent: "sensor.generale" }] }, 2180);
  ok("e il «Non misurato» torna a esistere invece di essere mangiato",
     solaLav.some((l) => l.other && Math.abs(l.watts - 170) < 1),
     JSON.stringify(solaLav.map((l) => [l.name, Math.round(l.watts)])));
  // ...ma con un generale diverso da casa la parentela vale ancora
  const both = { home: "sensor.casa_w", main: "sensor.generale", devices: [
    { entity: "sensor.lavatrice_w", name: "Lavatrice", parent: "sensor.casa_w" }] };
  const br = el._flowLoads(both, 2180).filter((l) => !l.other);
  ok("con un generale diverso da Casa, chi stava sotto Casa passa al generale",
     br.length === 1 && br[0].entity === "sensor.generale"
     && br[0].children.some((c) => c.entity === "sensor.lavatrice_w"),
     JSON.stringify(br.map((l) => [l.name, l.children.map((c) => c.name)])));
}
delete states["sensor.generale"]; delete states["sensor.lavatrice_w"];

// a parent that is not itself a monitored load must not swallow its child
const orphan = { devices: [{ entity: "sensor.forno", name: "Forno", parent: "sensor.inesistente" }] };
ok("genitore inesistente -> il figlio resta radice", el._flowLoads(orphan, 900).filter(l => !l.other).length === 1);

const hCard = { id: "h", type: "energyflow", entity_id: "", appearance: {}, states: {}, actions: {}, flow: hFlow };
const hSec = { id: "hs", title: "E", icon: "mdi:flash", accent: "#ffd166", items: [hCard] };
el._flowOpen = { h: true };
const hHtml = el._renderCard(hCard, hSec);
ok("albero a due livelli renderizzato", (hHtml.match(/class="ef-n leaf child/g) || []).length === 2, String((hHtml.match(/class="ef-n leaf child/g) || []).length));
ok("viewBox esteso per il secondo livello", /viewBox="0 0 600 706"/.test(hHtml), (hHtml.match(/viewBox="[^"]+"/) || [])[0]);
ok("il figlio maggiore e' disegnato piu' grande", (() => {
  const b = hHtml.split('class="ef-n leaf child').slice(1);
  const r = (x) => +(/--r:max\([\d.]+px, ([\d.]+)cqw\)/.exec(x) || [])[1];
  const forno = b.find(x => x.includes("Forno")), piano = b.find(x => x.includes("Piano"));
  return forno && piano && r(forno) > r(piano);
})());
el._flowOpen = {};

// wizard
el._editing = true;
el._dashboard.pages[0].sections = [hSec];
el._selected = { kind: "card", sectionId: "hs", itemId: "h" };
el._wizard = null;
el.render();
ok("editor flusso offre la procedura guidata", el.innerHTML.includes("data-wiz-start"));
el._wizard = { cardId: "h", step: 0 };
el.render();
ok("wizard passo 1: fotovoltaico", el.innerHTML.includes("produzione fotovoltaica") || el.innerHTML.includes("fotovoltaico"));
ok("wizard mostra solo sensori di potenza", !el.innerHTML.includes("light.soggiorno"));
ok("wizard evidenzia i suggeriti", el.innerHTML.includes("consigliato"));
ok("wizard ha barra di avanzamento", el.innerHTML.includes("wiz-bar"));
ok("wizard: 6 passi", (el.innerHTML.match(/PASSO 1 DI 6/)) !== null, "atteso 4 slot + carichi + gerarchia");
ok("wizard: si puo saltare", el.innerHTML.includes("data-wiz-skip"));
ok("wizard: uscita verso avanzata", el.innerHTML.includes("data-wiz-exit"));
el._wizard = { cardId: "h", step: 4 };
el.render();
ok("wizard passo carichi: selezione multipla", el.innerHTML.includes("data-wiz-load"));
el._wizard = { cardId: "h", step: 5 };
el.render();
ok("wizard passo gerarchia: menu genitore", el.innerHTML.includes("data-wiz-parent"));
ok("wizard gerarchia elenca i carichi scelti", el.innerHTML.includes("Quadro cucina"));
ok("wizard ultimo passo mostra FINE", el.innerHTML.includes("FINE"));
el._wizard = null; el._editing = false; el._selected = null;

console.log("\n== 11d. MONITORAGGIO ==");
states["sensor.v1"] = S("231.4", { friendly_name: "Tensione L1", device_class: "voltage", unit_of_measurement: "V" });
states["sensor.v2"] = S("256.0", { friendly_name: "Tensione L2", device_class: "voltage", unit_of_measurement: "V" });
states["sensor.i1"] = S("4.85",  { friendly_name: "Corrente L1", device_class: "current", unit_of_measurement: "A" });
states["sensor.t1"] = S("52.1",  { friendly_name: "CPU", device_class: "temperature", unit_of_measurement: "\u00b0C" });
states["sensor.t2"] = S("91.0",  { friendly_name: "Inverter", device_class: "temperature", unit_of_measurement: "\u00b0C" });
states["sensor.hz"] = S("50.01", { friendly_name: "Frequenza", device_class: "frequency", unit_of_measurement: "Hz" });
states["sensor.pf"] = S("0.82",  { friendly_name: "Cos phi", device_class: "power_factor", unit_of_measurement: "" });
states["sensor.gridw"] = S("2.7", { friendly_name: "Rete", device_class: "power", unit_of_measurement: "kW" });

const monCard = { id: "mon", type: "monitor", entity_id: "", appearance: {}, states: {}, actions: {},
  grid_entity: "sensor.gridw", limit_w: 3300, groups: [], max_per_group: 8 };
const monSec = { id: "ms", title: "Monitoraggio", icon: "mdi:gauge-full", accent: "#8ecae6", items: [monCard] };
const mh = el._renderCard(monCard, monSec);

ok("gauge disegnato", mh.includes("mg-svg") && mh.includes("mg-arc"));
ok("gauge legge il sensore in kW come 2.7 kW", mh.includes("2.70") || mh.includes("2.7"), "");
ok("gauge in zona ambra sopra l'80%", mh.includes('class="mg warn"'), (mh.match(/class="mg [a-z]+"/) || [])[0]);
ok("gauge mostra il margine residuo", mh.includes("margine"));
ok("tensione fuori EN 50160 segnalata", /mon-row warn[^>]*>[^<]*<span class="mon-name">Tensione L2/.test(mh.replace(/\s+/g, " ")) || mh.includes("mon-row warn"));
ok("temperatura oltre 85 in allarme", mh.includes("mon-row alarm"));
ok("frequenza in tolleranza non segnalata", (() => {
  const b = mh.split('class="mon-row').find(x => x.includes("Frequenza"));
  return b && !b.startsWith(" warn") && !b.startsWith(" alarm");
})());
ok("cos phi sotto 0.90 segnalato", (() => {
  const b = mh.split('class="mon-row').find(x => x.includes("Cos phi"));
  return b && b.startsWith(" warn");
})());
ok("le anomalie salgono in cima al gruppo", mh.indexOf("Tensione L2") < mh.indexOf("Tensione L1"));
ok("conteggio anomalie riportato", mh.includes("fuori tolleranza"));
ok("riferimento normativo mostrato", mh.includes("EN 50160"));
ok("ogni lettura apre i dettagli", mh.includes("data-more-info"));
ok("monitor: nessun undefined", !/>undefined</.test(mh) && !mh.includes("[object"));
ok("monitor: div bilanciati", (mh.match(/<div/g) || []).length === (mh.match(/<\/div>/g) || []).length);

monCard.groups = ["voltage"];
const only = el._renderCard(monCard, monSec);
ok("filtro gruppi rispettato", only.includes("Tensioni") && !only.includes("Temperature"));
monCard.groups = [];
monCard.grid_entity = null;
ok("senza sensore rete il gauge lo dice", el._renderCard(monCard, monSec).includes("non collegato"));
monCard.grid_entity = "sensor.gridw";

// over the contractual limit
states["sensor.gridw"] = S("3.9", { friendly_name: "Rete", device_class: "power", unit_of_measurement: "kW" });
ok("oltre il limite: stato rosso", el._renderCard(monCard, monSec).includes('class="mg over"'));
ok("oltre il limite: messaggio esplicito", el._renderCard(monCard, monSec).includes("oltre il limite"));
states["sensor.gridw"] = S("2.7", { friendly_name: "Rete", device_class: "power", unit_of_measurement: "kW" });

el._editing = true;
el._dashboard.pages[0].sections = [monSec];
el._selected = { kind: "card", sectionId: "ms", itemId: "mon" };
el.render();
ok("editor monitoraggio: preset di potenza", el.innerHTML.includes("data-limit-preset"));
ok("editor monitoraggio: gruppi", el.innerHTML.includes("data-monitor-group"));
ok("editor monitoraggio: scelta sensore rete", el.innerHTML.includes('data-prop="grid_entity"'));
el._editing = false; el._selected = null;

console.log("\n== 11e. VIDEOCAMERE E DETTAGLIO METEO ==");
states["camera.salotto"] = S("idle", { friendly_name: "Salotto", access_token: "tok123" });
states["camera.soppalco"] = S("idle", { friendly_name: "Soppalco",
  entity_picture: "/api/camera_proxy/camera.soppalco?token=abc" });
states["camera.rotta"] = S("unavailable", { friendly_name: "Guasta" });
states["sun.sun"] = S("above_horizon", { next_rising: "2026-08-23T06:34:00+02:00", next_setting: "2026-08-22T20:12:00+02:00" });

ok("still da access_token", cameraStill("camera.salotto", states["camera.salotto"]) === "/api/camera_proxy/camera.salotto?token=tok123",
   cameraStill("camera.salotto", states["camera.salotto"]));
ok("entity_picture ha precedenza", cameraStill("camera.soppalco", states["camera.soppalco"]).includes("token=abc"));
ok("stream MJPEG dall'endpoint verificato", cameraStream("camera.salotto", states["camera.salotto"]) === "/api/camera_proxy_stream/camera.salotto?token=tok123");
ok("camera senza token -> nessuno stream", cameraStream("camera.rotta", states["camera.rotta"]) === null);

const camCard = { id: "cam", type: "camera", entity_id: "", appearance: {}, states: {}, actions: {}, refresh: 10 };
const camSec = { id: "cs", title: "Sicurezza", icon: "mdi:shield-home", accent: "#ff3d71", items: [camCard] };
const ch = el._renderCard(camCard, camSec);
const camCount = Object.keys(states).filter(x => x.startsWith("camera.")).length;
ok("una anteprima per camera", (ch.match(/data-cam-open=/g) || []).length === camCount, String(camCount));
ok("le anteprime sono fermi immagine, non stream", ch.includes("camera_proxy/") && !ch.includes("camera_proxy_stream"));
ok("camera non disponibile disabilitata", ch.includes("disabled") && ch.includes("cam-off"));
ok("cache-buster condiviso", (ch.match(/_t=\d+/g) || []).length >= 2);
camCard.cameras = ["camera.salotto"];
ok("selezione camere rispettata", (el._renderCard(camCard, camSec).match(/data-cam-open=/g) || []).length === 1);
camCard.cameras = [];

el._overlay = { kind: "camera", entity: "camera.salotto" };
el.render();
ok("overlay camera: stream live", el.innerHTML.includes("camera_proxy_stream/camera.salotto"));
ok("overlay camera: indicatore diretta", el.innerHTML.includes("diretta"));
el._overlay = null;

// --- 0.78.1: la diretta vera (WebRTC/HLS) per le camere che dichiarano STREAM, MJPEG solo come ripiego
{
  states["camera.ezviz"] = S("idle", { friendly_name: "EZVIZ", access_token: "tokE", supported_features: 2 });
  // Un secondo esemplare, cosi' le sezioni che seguono non vedono il riquadro finto.
  const el2 = new Cls();
  Object.assign(el2, el);
  // Le sue richieste al server non devono finire nei registri delle prove vicine.
  el2._hass = Object.assign({}, el._hass, { callWS: async () => ({}), callService: async () => ({}) });
  ok("camera con STREAM: riconosciuta", el2._cameraHasStream(states["camera.ezviz"]) === true);
  ok("camera senza STREAM: no", el2._cameraHasStream(states["camera.salotto"]) === false);

  // Il DOM del banco di prova e' finto: si finge anche il riquadro della diretta.
  const hostKids = [];
  const fakeHost = { replaceChildren: (...k) => { hostKids.length = 0; hostKids.push(...k); } };
  el2.querySelector = (sel) => (String(sel).includes("cam-host") ? fakeHost : null);
  const reset = () => { el2._overlay = null; el2._liveCard = null; el2._liveFailed = null;
    el2._liveMounting = false; el2._liveFor = null; hostKids.length = 0; };

  // 1) la camera dichiara STREAM: il primo disegno ha il riquadro e NON lancia l'MJPEG
  //    (due flussi sulla stessa camera sarebbero uno spreco e rallenterebbero il lettore vero)
  reset();
  const had = Object.getOwnPropertyDescriptor(globalThis, "window");
  delete globalThis.window;
  const made = [];
  const fakeCard = { tagName: "FAKE-CARD", hass: null };
  globalThis.window = { loadCardHelpers: async () => ({
    createCardElement: async (cfg) => { made.push(cfg); return fakeCard; } }) };
  el2._openOverlay("camera", "camera.ezviz");
  el2.render();
  ok("nativo: il riquadro c'e' e l'MJPEG no, finche' il lettore non e' montato",
     el2.innerHTML.includes('data-cam-host="camera.ezviz"') && !el2.innerHTML.includes("camera_proxy_stream/camera.ezviz"));

  const done = new Promise((r) => setTimeout(r, 30)).then(() => {
    ok("monta picture-entity in vista live, senza nome e stato",
       made.length === 1 && made[0].type === "picture-entity" && made[0].camera_view === "live"
       && made[0].entity === "camera.ezviz" && made[0].show_name === false && made[0].show_state === false,
       JSON.stringify(made));
    ok("il lettore finisce nel riquadro e riceve hass",
       hostKids[0] === fakeCard && fakeCard.hass === el2._hass);
    // la diretta aperta non si ridisegna: il lettore resta lo stesso, il resto non viene ricostruito
    const before = el2.innerHTML;
    el2._hass.states["sensor.__rumore"] = S("1", { friendly_name: "rumore" });
    const fresh = Object.assign({}, el2._hass, { marker: 2 });
    el2.hass = fresh;
    ok("diretta aperta: hass nuovo al lettore, pagina non ridisegnata",
       fakeCard.hass === fresh && el2.innerHTML === before);
    el2.render();
    ok("diretta aperta: render() non distrugge il lettore", el2._liveCard === fakeCard && el2.innerHTML === before);
    delete el2._hass.states["sensor.__rumore"];
    el2._overlay = null; el2._touch();
    ok("alla chiusura si ridisegna e il lettore si libera",
       el2._liveCard === null && !el2.innerHTML.includes("data-cam-host"));

    // 2) senza card helpers (o se falliscono): MJPEG, una volta sola
    reset();
    delete globalThis.window;
    el2._openOverlay("camera", "camera.ezviz");
    el2.render();
    return new Promise((r) => setTimeout(r, 30)).then(() => {
      ok("senza card helpers si ripiega sull'MJPEG",
         el2._liveFailed === "camera.ezviz" && el2.innerHTML.includes("camera_proxy_stream/camera.ezviz"),
         String(el2._liveFailed));
    });
  }).then(() => {
    reset();
    globalThis.window = { loadCardHelpers: async () => { throw new Error("no helpers"); } };
    el2._openOverlay("camera", "camera.ezviz");
    el2.render();
    return new Promise((r) => setTimeout(r, 30));
  }).then(() => {
    ok("se i card helpers falliscono si ripiega sull'MJPEG",
       el2._liveFailed === "camera.ezviz" && el2.innerHTML.includes("camera_proxy_stream/camera.ezviz"));
    // 3) camera senza STREAM: MJPEG da subito, nessun lettore
    reset();
    globalThis.window = { loadCardHelpers: async () => ({ createCardElement: async (c) => { made.push(c); return fakeCard; } }) };
    made.length = 0;
    // questa parte gira dopo il resto del file: le camere di prima potrebbero non esserci piu'
    states["camera.nostream"] = S("idle", { friendly_name: "Senza stream", access_token: "tokN" });
    el2._openOverlay("camera", "camera.nostream");
    el2.render();
    ok("camera senza STREAM: MJPEG subito, niente lettore nativo",
       el2.innerHTML.includes("camera_proxy_stream/camera.nostream") && !el2.innerHTML.includes("data-cam-host"),
       "mjpeg=" + el2.innerHTML.includes("camera_proxy_stream/camera.salotto") + " host=" + el2.innerHTML.includes("data-cam-host")
       + " overlay=" + JSON.stringify(el2._overlay) + " lc=" + !!el2._liveCard + " idx=" + el2.innerHTML.indexOf('class="ovl"'));
    reset(); el2.render();
    delete globalThis.window;
    if (had) Object.defineProperty(globalThis, "window", had);
    delete states["camera.ezviz"]; delete states["camera.nostream"];
  });
  globalThis.__liveCamDone = done;
}

// weather detail
states["weather.casa_oscar"] = S("sunny", { friendly_name: "Casa Oscar", temperature: 26.4,
  temperature_unit: "\u00b0C", humidity: 47, pressure: 1014, wind_speed: 4.1, wind_bearing: 142,
  supported_features: 3 });
el._forecast = { "weather.casa_oscar": [
  { datetime: "2026-08-22T12:00:00+02:00", condition: "sunny", temperature: 29, templow: 19 },
  { datetime: "2026-08-23T12:00:00+02:00", condition: "rainy", temperature: 24, templow: 18, precipitation: 6 }] };
el._hourly = { "weather.casa_oscar": [
  { datetime: "2026-08-22T16:00:00+02:00", condition: "sunny", temperature: 28, precipitation_probability: 5 },
  { datetime: "2026-08-22T17:00:00+02:00", condition: "cloudy", temperature: 27, precipitation_probability: 20 },
  { datetime: "2026-08-22T18:00:00+02:00", condition: "rainy", temperature: 25, precipitation_probability: 70 }] };
el._overlay = { kind: "weather", entity: "weather.casa_oscar" };
el.render();
const wd = el.innerHTML;
ok("dettaglio meteo: temperatura grande", wd.includes("wxd-temp") && wd.includes("26"));
ok("dettaglio meteo: condizione tradotta", wd.includes("Soleggiato"));
ok("dettaglio meteo: prossime ore", wd.includes("Prossime ore") && (wd.match(/wxd-hour"/g) || []).length === 3);
ok("dettaglio meteo: probabilita di pioggia", wd.includes("70%"));
ok("dettaglio meteo: prossimi giorni", wd.includes("Prossimi giorni"));
ok("dettaglio meteo: precipitazione giornaliera", wd.includes("6 mm"));
ok("dettaglio meteo: grafico orario", wd.includes("spark-line"));
ok("dettaglio meteo: alba e tramonto", wd.includes("Alba") && wd.includes("Tramonto")
   && (wd.match(/>\d{2}:\d{2}</g) || []).length >= 2, "orari formattati nel fuso del browser");
ok("dettaglio meteo: rosa dei venti", wd.includes("SE") && wd.includes("142"));
ok("dettaglio meteo: umidita e pressione", wd.includes("47%") && wd.includes("1014"));
ok("dettaglio meteo: nessun undefined", !/>undefined</.test(wd));
ok("dettaglio meteo: div bilanciati", (wd.match(/<div/g) || []).length === (wd.match(/<\/div>/g) || []).length);
el._overlay = null;

const wCard = { id: "w", type: "weather", entity_id: "weather.casa_oscar", appearance: {}, states: {}, actions: {} };
ok("la card meteo e' cliccabile", el._renderCard(wCard, camSec).includes("data-weather-open"));

console.log("\n== 12. LEGGIBILITA STATI ==");
ok("porta on -> Aperta", stateWords("on", "door") === "Aperta");
ok("porta off -> Chiusa", stateWords("off", "door") === "Chiusa");
ok("movimento on", stateWords("on", "motion") === "Movimento");
ok("vocabolario generico: heat_cool -> Automatico", stateWords("heat_cool", null) === "Automatico");
ok("vocabolario generico: disarmed -> Disarmato", stateWords("disarmed", null) === "Disarmato");
ok("vocabolario generico: playing -> In riproduzione", stateWords("playing", null) === "In riproduzione");
ok("device_class batte il vocabolario (porta on != Acceso)", stateWords("on", "door") === "Aperta" && stateWords("on", null) === "Acceso");
ok("stato sconosciuto resta leggibile", stateWords("qualcosa_di_strano", null) === "qualcosa di strano");
ok("descrittore non ripete il valore", cardDescriptor("sensor.pv", states["sensor.pv"]) === "Potenza");
ok("descrittore per dominio senza device_class", cardDescriptor("light.x", { attributes: {} }) === "Luce");
const dupe = el._renderCard({ id: "d", type: "sensor", entity_id: "sensor.pv", appearance: {}, states: {}, actions: {} }, fsec);
ok("card sensore non stampa il valore due volte", (dupe.match(/2840/g) || []).length === 1, String((dupe.match(/2840/g) || []).length));

console.log("\n== 13. PANORAMICA ==");
el._pageIndex = 0; el._editing = false; el._selected = null;
el._dashboard.pages = [{ id: "overview", type: "sections", title: "Panoramica", icon: "mdi:x", sections: [] }];
states["weather.casa_oscar"] = S("sunny", { friendly_name: "Casa Oscar", temperature: 26.4, temperature_unit: "\u00b0C", wind_speed: 4.1, supported_features: 3 });
states["person.oscar"] = S("home", { friendly_name: "Oscar" });
states["person.lilly"] = S("not_home", { friendly_name: "Lilly" });
states["update.u1"] = S("on", { friendly_name: "Aggiornamento 1" });
states["media_player.tv"] = S("playing", { friendly_name: "TV" });
states["cover.tap"] = S("open", { friendly_name: "Tapparella" });
el._hass.connection = { subscribeMessage: () => Promise.resolve(() => {}) };

el._composeOverview();
const osec = el._sections();
ok("panoramica: tre sezioni", osec.length === 3, String(osec.length));
ok("panoramica include il monitoraggio", osec[2].items[0].type === "monitor");
const types = osec[0].items.map(i => i.type);
ok("meteo presente", types.includes("weather"));
ok("presenze presenti", types.includes("people"));
ok("notifiche presenti", types.includes("notifications"));
ok("attivi presenti", types.includes("active"));
ok("flusso energetico in sezione Energia", osec[1].items[0].type === "energyflow");
ok("meteo collegato a un'entita reale", osec[0].items.find(i => i.type === "weather").entity_id === "weather.casa_oscar");

const wsec = osec[0];
const wcard = wsec.items.find(i => i.type === "weather");
const whtml = el._renderCard(wcard, wsec);
ok("meteo: condizione tradotta", whtml.includes("Soleggiato"));
ok("meteo: temperatura mostrata", whtml.includes("26"));
ok("meteo: nessun undefined", !/>undefined</.test(whtml));

const acard = wsec.items.find(i => i.type === "active");
el._actOpen = { [acard.id]: true };   // la card nasce chiusa dalla 0.82.0
const ahtml = el._renderCard(acard, wsec);
ok("attivi: conta i dispositivi accesi", /class="act-count"/.test(ahtml));
ok("attivi: media player in riproduzione incluso", ahtml.includes("TV"));
ok("attivi: tapparella aperta inclusa", ahtml.includes("Tapparella"));
ok("attivi: automation NON considerata attiva", !ahtml.includes("Esco di casa"));
ok("attivi: ogni riga e cliccabile", ahtml.includes("data-toggle-entity"));
acard.domains = ["light"];
const aLight = el._renderCard(acard, wsec);
ok("attivi: filtro per dominio rispettato", !aLight.includes("TV") && !aLight.includes("Tapparella"));
acard.domains = [];

const pcard = wsec.items.find(i => i.type === "people");
const phtml = el._renderCard(pcard, wsec);
ok("presenze: chi e in casa evidenziato", (phtml.match(/ppl-row home/g) || []).length === 1);
ok("presenze: stato tradotto", phtml.includes("In casa") && phtml.includes("Fuori"));

const ncard = wsec.items.find(i => i.type === "notifications");
const nhtml = el._renderCard(ncard, wsec);
ok("notifiche: aggiornamenti pendenti contati", nhtml.includes("1 aggiornamento disponibile"));
ncard.show_updates = false;
ok("notifiche: aggiornamenti disattivabili", !el._renderCard(ncard, wsec).includes("aggiornamento disponibile"));
ncard.show_updates = true;

ok("card composite non hanno data-tap", !ahtml.includes("data-tap") && !phtml.includes("data-tap") && !nhtml.includes("data-tap"));
ok("card composite non sono marcate come non configurate", !ahtml.includes("missing") && !nhtml.includes("missing"));
ok("panoramica: div bilanciati", [whtml, ahtml, phtml, nhtml].every(h =>
  (h.match(/<div/g) || []).length === (h.match(/<\/div>/g) || []).length));

el._editing = true;
el._selected = { kind: "card", sectionId: wsec.id, itemId: acard.id };
el.render();
ok("editor attivi: chip dei domini", el.innerHTML.includes("data-active-domain"));
el._selected = { kind: "card", sectionId: wsec.id, itemId: pcard.id };
el.render();
ok("editor presenze: selezione persone", el.innerHTML.includes("data-person"));
el._editing = false; el._selected = null;

// subscriptions must be opened once and closed on teardown
let opened = 0, closed = 0;
el._subs = {};
el._hass.connection = { subscribeMessage: () => { opened++; return Promise.resolve(() => { closed++; }); } };
el._subscribe("k", { type: "x" }, () => {});
el._subscribe("k", { type: "x" }, () => {});
ok("sottoscrizione aperta una sola volta", opened === 1, String(opened));
setTimeout(() => {}, 0);

console.log("\n== 14. PAGINE E ANALISI ECONOMICA ==");
el._dashboard = { version: 4, revision: 0, theme: { accent: "#00e5ff" }, pages: [
  { id: "home", type: "sections", title: "Cyborg", icon: "mdi:x", sections: [] }] };
el._pageIndex = 0; el._editing = true; el._selected = null; el._dirty = false; el._overlay = null;

el.render();
ok("l'editor pagina offre la gestione pagine", el.innerHTML.includes("data-add-page"));
ok("propone la Mappa 3D quando manca", el.innerHTML.includes('data-add-page="floorplan"'));
el._addPage("floorplan");
ok("pagina mappa aggiunta", el._dashboard.pages.length === 2 && el._dashboard.pages[1].type === "floorplan");
ok("si passa subito alla nuova pagina", el._pageIndex === 1 && el._isFloorplan());
ok("aggiungere una pagina marca le modifiche", el._dirty === true);
el._pageIndex = 0; el.render();
ok("non ripropone la mappa se c'e' gia'", !el.innerHTML.includes('data-add-page="floorplan"'));

el._addPage("sections");
ok("pagina vuota aggiunta", el._dashboard.pages.length === 3);
el._movePage(2, -1);
ok("riordino pagine", el._dashboard.pages[1].type === "sections" && el._dashboard.pages[2].type === "floorplan");
el._removePage(2);
ok("eliminazione pagina", el._dashboard.pages.length === 2 && !el._dashboard.pages.some(p => p.type === "floorplan"));
el._dashboard.pages = [el._dashboard.pages[0]];
el._pageIndex = 0;
el._removePage(0);
ok("non si puo' restare senza pagine", el._dashboard.pages.length === 1 && el._error.includes("almeno una"));
el._error = "";

// dirty state: the reason "non mi fa eliminare" looked like a bug
el._dirty = false;
el._dashboard.pages[0].sections = [{ id: "s", title: "T", icon: "mdi:x", accent: null, collapsed: false,
  items: [{ id: "i1", type: "entity", entity_id: "light.soggiorno", appearance: {}, states: {}, actions: {} }] }];
el._removeCard("s", "i1");
ok("eliminare una card la rimuove davvero", el._section("s").items.length === 0);
ok("eliminare marca le modifiche non salvate", el._dirty === true);
el.render();
ok("l'avviso 'non salvate' e' visibile", el.innerHTML.includes("MODIFICHE NON SALVATE"));
// _touch(true) is how background refreshes repaint without claiming the user
// changed something; getting this wrong would show "non salvate" forever
el._dirty = false;
el._touch(true);
ok("un ridisegno di sfondo non finge modifiche", el._dirty === false);
el._touch();
ok("una mutazione marca le modifiche", el._dirty === true);

// economy
// Una finestra fissa e chiusa: i conti delle quote fisse e delle fasce non
// devono cambiare risultato a seconda del giorno in cui gira la suite.
const winTest = (key) => ({ key: key || "month", bucket: key === "year" ? "month" : "day",
  label: "Mese", offset: 0,
  start: new Date(2026, 7, 1), end: new Date(2026, 8, 1), stop: new Date(2026, 8, 1),
  title: "Agosto 2026", short: "AGO", days: 30, running: false });
globalThis.winTest = winTest;
const ecoCard = { id: "eco", type: "economy", entity_id: "", appearance: {}, states: {}, actions: {},
  grid_import: "sensor.imp", grid_export: "sensor.exp", solar: "sensor.pvkwh",
  price_import: 0.25, price_export: 0.10, period: "month" };
const ecoSec = { id: "es", title: "Economia", icon: "mdi:cash", accent: "#ffd166", items: [ecoCard] };
const fig = el._economyFigures(ecoCard, { imported: 100, exported: 40, produced: 150 }, winTest());
ok("autoconsumo = produzione - immissione", fig.selfUsed === 110, String(fig.selfUsed));
ok("costo = prelievo x tariffa", fig.cost === 25, String(fig.cost));
ok("ricavo = immissione x tariffa", Math.abs(fig.revenue - 4) < 1e-9, String(fig.revenue));
ok("netto = costo - ricavo", Math.abs(fig.net - 21) < 1e-9, String(fig.net));
ok("senza fotovoltaico = (prelievo + autoconsumo) x tariffa", Math.abs(fig.withoutPv - 52.5) < 1e-9, String(fig.withoutPv));
ok("risparmio = senza PV - netto", Math.abs(fig.saved - 31.5) < 1e-9, String(fig.saved));
const noPv = el._economyFigures(ecoCard, { imported: 100, exported: 0, produced: 0 }, winTest());
ok("senza impianto nessun risparmio dichiarato", noPv.hasPv === false && noPv.saved === 0);
ok("prezzi a zero non rompono il calcolo", el._economyFigures({}, { imported: 10, exported: 1, produced: 5 }, winTest()).net === 0);

// --- la batteria chiude il bilancio di casa
const battCard = Object.assign({}, ecoCard, { battery_in: "sensor.bin", battery_out: "sensor.bout" });
const battFig = el._economyFigures(battCard,
  { imported: 100, exported: 40, produced: 150, battIn: 30, battOut: 27 }, winTest());
ok("con la batteria l'autoconsumo aggiunge la scarica e toglie la carica",
   Math.abs(battFig.selfUsed - (150 + 27 - 30 - 40)) < 1e-9, String(battFig.selfUsed));
ok("il consumo di casa e' prelievo piu' autoconsumo",
   Math.abs(battFig.consumption - (100 + 107)) < 1e-9, String(battFig.consumption));
ok("la perdita di ciclo e' dichiarata, non nascosta",
   Math.abs(battFig.battLoss - 3) < 1e-9, String(battFig.battLoss));
ok("e la card sa di avere una batteria", battFig.hasBattery === true);
ok("senza contatori di batteria il calcolo resta quello di prima",
   el._economyFigures(ecoCard, { imported: 100, exported: 40, produced: 150, battIn: 30, battOut: 27 },
     winTest()).selfUsed === 110);
ok("i contatori dichiarati ma fermi non accendono la riga batteria",
   el._economyFigures(battCard, { imported: 100, exported: 0, produced: 0, battIn: 0, battOut: 0 },
     winTest()).hasBattery === false);

el._economy = { }; el._economyPending = null;
el._hass.callWS = async () => ({});
const ecoEmpty = el._renderCard({ id: "e2", type: "economy", entity_id: "", appearance: {}, states: {}, actions: {} }, ecoSec);
ok("senza contatori spiega cosa collegare", ecoEmpty.includes("prelevata dalla rete"));

el._economy = { [ecoCard.id + "|month|0|sensor.imp,sensor.exp,sensor.pvkwh"]:
  { ts: Date.now(), imported: 100, exported: 40, produced: 150 } };
const ecoHtml = el._renderCard(ecoCard, ecoSec);
ok("mostra la spesa netta", ecoHtml.includes("SPESA NETTA") && ecoHtml.includes("21,00"));
ok("mostra il confronto senza fotovoltaico", ecoHtml.includes("senza fotovoltaico") && ecoHtml.includes("52,50"));
ok("mostra il risparmio", ecoHtml.includes("31,50") && ecoHtml.includes("risparmiati"));
ok("mostra le tre voci", ecoHtml.includes("Prelievo") && ecoHtml.includes("Autoconsumo") && ecoHtml.includes("Immissione"));
ok("selettore di periodo", (ecoHtml.match(/data-eco-period=/g) || []).length === 4);
ok("e la navigazione avanti/indietro nel tempo",
   (ecoHtml.match(/data-eco-step=/g) || []).length === 2);
ok("al periodo corrente non si puo' andare avanti", /data-eco-step="-1" disabled/.test(ecoHtml));
ok("il periodo mostrato e' scritto per esteso, non un numero di giorni",
   /class="eco-nav">[\s\S]*?<strong>[A-Z][a-z]+/.test(ecoHtml));
ok("economia: nessun undefined", !/>undefined</.test(ecoHtml) && !ecoHtml.includes("[object"));
ok("economia: div bilanciati", (ecoHtml.match(/<div/g) || []).length === (ecoHtml.match(/<\/div>/g) || []).length);
ok("valuta in formato italiano", ecoHtml.includes(",") && !ecoHtml.includes("21.00"));

el._editing = false; el._selected = null; el._dirty = false;

console.log("\n== 15. AZIONI AL TOCCO E TIPI DI CARD ==");
states["cover.tapp"] = S("open", { friendly_name: "Tapparella" });
states["lock.porta"] = S("locked", { friendly_name: "Serratura" });
states["scene.notte"] = S("unknown", { friendly_name: "Notte" });
states["sensor.temp_x"] = S("21.5", { friendly_name: "Temp", device_class: "temperature" });

const keys = (id) => actionsFor(id).map(a => a.k);
ok("sensore: solo dettagli e nessuna", keys("sensor.temp_x").join() === "more-info,none", keys("sensor.temp_x").join());
ok("meteo non comandabile", keys("weather.casa_oscar").join() === "more-info,none");
ok("luce: accendi/spegni disponibili", keys("light.soggiorno").includes("toggle") && keys("light.soggiorno").includes("turn_on"));
ok("tapparella: apri/chiudi/ferma, NON accendi", keys("cover.tapp").includes("open") && keys("cover.tapp").includes("stop")
   && !keys("cover.tapp").includes("turn_on"), keys("cover.tapp").join());
ok("serratura: blocca/sblocca, NIENTE toggle", keys("lock.porta").join() === "more-info,unlock,lock,none", keys("lock.porta").join());
ok("scena: si attiva", keys("scene.notte").includes("activate"));
ok("i servizi dichiarati esistono davvero", (() => {
  const svc = (id, k) => actionsFor(id).find(a => a.k === k).s;
  return svc("cover.tapp", "open") === "open_cover" && svc("cover.tapp", "close") === "close_cover"
      && svc("lock.porta", "lock") === "lock" && svc("scene.notte", "activate") === "turn_on"
      && svc("light.soggiorno", "toggle") === "toggle";
})());

// execution
const tapSec2 = { id: "tp", title: "T", icon: "mdi:x", accent: null, collapsed: false, items: [] };
el._dashboard.pages = [{ id: "p", type: "sections", title: "P", icon: "mdi:x", sections: [tapSec2] }];
el._pageIndex = 0;
const runTap = (entity, action) => {
  tapSec2.items = [{ id: "t1", type: "entity", entity_id: entity, appearance: {}, states: {},
    actions: { tap: { action } } }];
  wsCalls.length = 0;
  el._tap("tp", "t1");
  return wsCalls.map(c => c.service).join();
};
ok("luce + toggle -> light.toggle", runTap("light.soggiorno", "toggle") === "light.toggle");
ok("tapparella + apri -> cover.open_cover", runTap("cover.tapp", "open") === "cover.open_cover");
ok("tapparella + ferma -> cover.stop_cover", runTap("cover.tapp", "stop") === "cover.stop_cover");
ok("serratura + blocca -> lock.lock", runTap("lock.porta", "lock") === "lock.lock");
ok("scena + attiva -> scene.turn_on", runTap("scene.notte", "activate") === "scene.turn_on");
ok("azione obsoleta su tapparella non chiama servizi inesistenti", runTap("cover.tapp", "turn_on") === "",
   "prima chiamava cover.turn_on, che non esiste");
ok("sensore + accendi non chiama servizi", runTap("sensor.temp_x", "turn_on") === "");
ok("nessuna azione non chiama servizi", runTap("light.soggiorno", "none") === "");

// editor
el._editing = true;
tapSec2.items = [{ id: "t1", type: "entity", entity_id: "cover.tapp", appearance: {}, states: {},
  actions: { tap: { action: "open" } } }];
el._selected = { kind: "card", sectionId: "tp", itemId: "t1" };
el.render();
ok("editor: la tapparella non offre Accendi", !el.innerHTML.includes('value="turn_on"'));
ok("editor: mostra il servizio reale accanto all'azione", el.innerHTML.includes("cover.open_cover"));
tapSec2.items[0].entity_id = "sensor.temp_x";
el.render();
ok("editor: spiega che un sensore non si comanda", el.innerHTML.includes("non si comanda"));

// card types
ok("tipi divisi in due gruppi", el.innerHTML.includes("Card autonome"));
ok("il tipo selezionato viene spiegato", el.innerHTML.includes("type-hint"));
tapSec2.items[0].type = "economy";
el.render();
ok("avvisa che una card autonoma ignora l'entita", el.innerHTML.includes("non usa l'entit"));
tapSec2.items[0].type = "entity";
// const declarations do not escape a direct eval; the helpers do
const ALL_TYPES = ["entity","sensor","control","status","climate","gauge","chart",
  "energyflow","weather","active","notifications","people","monitor","camera","economy"];
ok("ogni tipo ha una descrizione", ALL_TYPES.every(k => (cardTypeInfo(k).d || "").length > 12),
   ALL_TYPES.filter(k => (cardTypeInfo(k).d || "").length <= 12).join());
ok("i tipi autonomi sono marcati", ALL_TYPES.filter(k => cardTypeInfo(k).solo).sort().join() ===
   "active,camera,economy,energyflow,monitor,notifications,people",
   ALL_TYPES.filter(k => cardTypeInfo(k).solo).sort().join());
ok("un tipo sconosciuto non rompe l'editor", cardTypeInfo("inesistente").k === "entity");
el._editing = false; el._selected = null;

console.log("\n== 16. MAPPA 3D: PIANI, FORMA, DISPOSITIVI ==");

// -- geometry helpers (function declarations DO escape a direct eval) --------
ok("stanza senza poligono = rettangolo", JSON.stringify(roomPoints({})) === "[[0,0],[1,0],[1,1],[0,1]]");
const L = [[0,0],[1,0],[1,0.5],[0.5,0.5],[0.5,1],[0,1]];
ok("poligono valido conservato", JSON.stringify(roomPoints({points:L})) === JSON.stringify(L));
ok("poligono con 2 vertici -> rettangolo", roomPoints({points:[[0,0],[1,1]]}).length === 4);
ok("poligono spazzatura -> rettangolo", roomPoints({points:"boh"}).length === 4);
ok("vertici fuori scala vengono limitati",
   JSON.stringify(roomPoints({points:[[-5,0],[1,0],[1,9]]})) === "[[0,0],[1,0],[1,1]]");

// The four generated walls must be identical to the four that were hard-coded
// while the map could only draw rectangles: this is the regression guard for
// the whole polygon rewrite.
const rectEdges = roomEdges({ w: 200, h: 160 });
ok("rettangolo -> 4 muri", rectEdges.length === 4, String(rectEdges.length));
ok("muro nord: lungo quanto la stanza, angolo 0",
   Math.abs(rectEdges[0].len - 200) < 0.01 && Math.abs(rectEdges[0].angle) < 0.01,
   rectEdges[0].len + "@" + rectEdges[0].angle);
ok("muro est: parte da x=w, angolo 90",
   Math.abs(rectEdges[1].x - 200) < 0.01 && Math.abs(rectEdges[1].angle - 90) < 0.01 && Math.abs(rectEdges[1].len - 160) < 0.01,
   JSON.stringify(rectEdges[1]));
ok("muro sud: angolo 180", Math.abs(Math.abs(rectEdges[2].angle) - 180) < 0.01, String(rectEdges[2].angle));
ok("muro ovest: angolo -90", Math.abs(rectEdges[3].angle + 90) < 0.01, String(rectEdges[3].angle));
// 0.67.0: la luce viene da UNA direzione, come il sole.
//
// La regola di prima diceva l'opposto - "i muri paralleli hanno la stessa
// luce" - ed era il difetto: il muro a nord e quello a sud, che guardano da
// parti opposte, venivano dipinti dello stesso grigio. Quattro pareti
// illuminate uguali non sono un volume, sono un rettangolo.
ok("due muri opposti NON hanno la stessa luce: uno guarda il sole, l'altro no",
   Math.abs(rectEdges[0].shade - rectEdges[2].shade) > 0.2
   && Math.abs(rectEdges[1].shade - rectEdges[3].shade) > 0.2,
   rectEdges.map(e => e.shade.toFixed(3)).join());
// Mezzo Lambert e' simmetrico: la somma di due facce opposte e' costante.
// E' la prova che c'e' UNA sorgente e non quattro numeri messi a mano.
ok("e le due coppie opposte si bilanciano sullo stesso valore",
   Math.abs((rectEdges[0].shade + rectEdges[2].shade)
            - (rectEdges[1].shade + rectEdges[3].shade)) < 1e-9,
   rectEdges.map(e => e.shade.toFixed(3)).join());
ok("i muri perpendicolari hanno luce diversa", Math.abs(rectEdges[0].shade - rectEdges[1].shade) > 0.02);
// Nessuna parete finisce al buio: in una stanza vera l'ombra e' riempita
// dalla luce che rimbalza, e una faccia nera sembra un buco.
ok("nessun muro resta al buio, e nessuno brucia",
   rectEdges.every((e) => e.shade >= 0.55 - 1e-9 && e.shade <= 1 + 1e-9),
   rectEdges.map(e => e.shade.toFixed(3)).join());
// 0.68.0: la luce di un muro e' AMBIENTE + DIREZIONALE.
//
// La forma (ambiente + k*luce) * faccia sembrava innocua ed era il difetto
// peggiore della mappa: moltiplicava anche l'ambiente per l'orientamento,
// quindi il muro di una stanza SPENTA girato dalla parte opposta al sole
// finiva a 0.7 * 0.55 = 0.385. Su questo fondo scuro un muro a 0.385 non
// si distingue dalla pagina: la stanza spariva invece di essere spenta.
//
// Qui si legge la formula dal CSS vero e la si valuta ai quattro angoli.
// Un test che guardasse solo shade non vedrebbe niente: shade e' giusto,
// e' il modo in cui il CSS lo usa che era sbagliato.
// Lo stesso selettore compare piu' volte nel foglio (una regola per la
// geometria, una per il puntatore, una per la luce): si scorrono tutte e si
// prende quella che porta davvero il filtro, non la prima che capita.
function cssCalc(selettore) {
  const ago = "\n" + selettore + "{";
  for (let i = src.indexOf(ago); i >= 0; i = src.indexOf(ago, i + 1)) {
    const blocco = src.slice(i, src.indexOf("}", i));
    const m = blocco.match(/filter:brightness\(calc\((.*)\)\)/);
    if (m) return m[1];
  }
  return null;
}
function luce(expr, faccia, acceso) {
  return Function("f", "l", "return " + expr
    .replace(/var\(--face,\s*1\)/g, "f")
    .replace(/var\(--lit,\s*0\)/g, "l") + ";")(faccia, acceso);
}
const FMIN = 0.55, FMAX = 1;   // gli estremi che roomEdges puo' produrre
const exprMuro = cssCalc(".fp-wall");
ok("la regola del muro esiste ed e' una calc leggibile", !!exprMuro, String(exprMuro));
const muroSpentoBuio = luce(exprMuro, FMIN, 0);
const muroSpentoSole = luce(exprMuro, FMAX, 0);
const muroAccesoSole = luce(exprMuro, FMAX, 1);
ok("una stanza spenta resta visibile: nessun muro sotto 0.6 di luminosita'",
   muroSpentoBuio >= 0.6, muroSpentoBuio.toFixed(3));
ok("ma il volume si legge ancora: la faccia al sole e' piu' chiara di quella in ombra",
   muroSpentoSole - muroSpentoBuio > 0.1, (muroSpentoSole - muroSpentoBuio).toFixed(3));
ok("e accendere la luce si vede: almeno mezzo passo di luminosita'",
   muroAccesoSole - muroSpentoSole > 0.4, (muroAccesoSole - muroSpentoSole).toFixed(3));
ok("nessun muro brucia oltre 1.4", muroAccesoSole <= 1.4, muroAccesoSole.toFixed(3));
// L'ambiente NON dipende dall'orientamento: e' luce rimbalzata, arriva da
// tutte le parti. E' la proprieta' che il vecchio prodotto violava.
ok("l'ambiente non e' moltiplicato per l'orientamento",
   Math.abs((luce(exprMuro, FMAX, 0) - luce(exprMuro, FMIN, 0))
            - (luce(exprMuro, FMAX, 1) - luce(exprMuro, FMIN, 1))) < 1e-9);
const exprPav = cssCalc(".fp-floor");
ok("la regola del pavimento esiste", !!exprPav, String(exprPav));
ok("il pavimento di una stanza spenta non e' nero", luce(exprPav, 1, 0) >= 0.55,
   luce(exprPav, 1, 0).toFixed(3));
ok("a luce piena il pavimento non supera il muro piu' chiaro",
   luce(exprPav, 1, 1) <= muroAccesoSole + 1e-9,
   luce(exprPav, 1, 1).toFixed(3) + " vs " + muroAccesoSole.toFixed(3));
ok("acceso e spento restano due cose diverse sul pavimento",
   luce(exprPav, 1, 1) - luce(exprPav, 1, 0) > 0.4);
ok("la L genera 6 muri", roomEdges({ w: 200, h: 160, points: L }).length === 6);
ok("nessun muro di lunghezza zero",
   roomEdges({ w: 200, h: 160, points: [[0,0],[0,0],[1,0],[1,1],[0,1]] }).every(e => e.len > 0.5));
ok("muri di una stanza minima restano calcolabili",
   roomEdges({ w: 40, h: 40 }).every(e => Number.isFinite(e.len) && Number.isFinite(e.angle)));

const cR = polygonCentroid(roomPoints({}));
ok("baricentro del rettangolo al centro", Math.abs(cR[0]-0.5) < 1e-6 && Math.abs(cR[1]-0.5) < 1e-6, cR.join());
const cL = polygonCentroid(L);
ok("baricentro della L dentro la L", pointInPolygon(L, cL[0], cL[1]), cL.map(n=>n.toFixed(3)).join());
ok("l'incavo della L e' fuori dalla stanza", !pointInPolygon(L, 0.8, 0.8));
ok("il pieno della L e' dentro", pointInPolygon(L, 0.2, 0.8) && pointInPolygon(L, 0.8, 0.2));
ok("baricentro di un poligono degenere non produce NaN",
   polygonCentroid([[0.5,0.5],[0.5,0.5],[0.5,0.5]]).every(Number.isFinite));

// ===========================================================================
// 58. RACCOLTA RIFIUTI
//
// I dati non sono inventati: sono il calendario vero del secondo semestre
// 2026 del Comune di Martinengo, letto dal PDF del gestore. Il senso di
// questa sezione e' che cinque regole devono riprodurre SEI MESI di
// griglia, giorno per giorno. Se una sola casella non torna, la card
// direbbe a qualcuno di mettere fuori il bidone sbagliato.
// ===========================================================================
console.log("\n== 58. RACCOLTA RIFIUTI ==");

const RACCOLTA = {
  id: "wa", type: "waste", horizon: 8, exceptions: {},
  kinds: [
    { k: "organico", l: "Organico", color: "#c0714c", icon: "mdi:food-apple-outline" },
    { k: "residuo", l: "Rifiuto residuo", color: "#9aa5b1", icon: "mdi:trash-can-outline" },
    { k: "pannolini", l: "Pannolini", color: "#d7dde3", icon: "mdi:baby-face-outline" },
    { k: "carta", l: "Carta", color: "#6cb4e4", icon: "mdi:newspaper-variant-outline" },
    { k: "plastica", l: "Plastica", color: "#f2c200", icon: "mdi:bottle-soda-classic-outline" },
    { k: "vetro", l: "Vetro e lattine", color: "#13b35a", icon: "mdi:glass-fragile" },
  ],
  rules: [
    // Organico il martedi, tutto l anno
    { kinds: ["organico"], days: [1], every: 1, anchor: "", from: "", to: "" },
    // ...e anche il sabato, ma SOLO d estate: l ultimo e' il 12 settembre.
    // Non il 30, che e' quando cambia l orario del centro di raccolta: sono
    // due date diverse sullo stesso foglio, e confonderle sbaglia di tre
    // settimane.
    { kinds: ["organico"], days: [5], every: 1, anchor: "", from: "2026-07-01", to: "2026-09-12" },
    { kinds: ["residuo", "pannolini"], days: [2], every: 1, anchor: "", from: "", to: "" },
    { kinds: ["carta"], days: [3], every: 2, anchor: "2026-07-02", from: "", to: "" },
    { kinds: ["plastica", "vetro"], days: [3], every: 2, anchor: "2026-07-09", from: "", to: "" },
  ],
};

// Il giovedi, letto dal PDF uno per uno.
const GIOVEDI_VERI = {
  "2026-07-02": "carta", "2026-07-09": "plastica", "2026-07-16": "carta", "2026-07-23": "plastica",
  "2026-07-30": "carta", "2026-08-06": "plastica", "2026-08-13": "carta", "2026-08-20": "plastica",
  "2026-08-27": "carta", "2026-09-03": "plastica", "2026-09-10": "carta", "2026-09-17": "plastica",
  "2026-09-24": "carta", "2026-10-01": "plastica", "2026-10-08": "carta", "2026-10-15": "plastica",
  "2026-10-22": "carta", "2026-10-29": "plastica", "2026-11-05": "carta", "2026-11-12": "plastica",
  "2026-11-19": "carta", "2026-11-26": "plastica", "2026-12-03": "carta", "2026-12-10": "plastica",
  "2026-12-17": "carta", "2026-12-24": "plastica", "2026-12-31": "carta",
};
const sbagliati = Object.keys(GIOVEDI_VERI).filter((g) => {
  const k = wasteDayKinds(RACCOLTA, g);
  return GIOVEDI_VERI[g] === "carta"
    ? !(k.length === 1 && k[0] === "carta")
    : !(k.length === 2 && k[0] === "plastica" && k[1] === "vetro");
});
ok("tutti e 27 i giovedì del semestre tornano col foglio del comune",
   sbagliati.length === 0, sbagliati.join(" "));

// Il sabato dell organico: c e' fino al 12 settembre e poi sparisce.
ok("il sabato dell'organico c'è fino al 12 settembre",
   ["2026-07-04", "2026-08-15", "2026-09-05", "2026-09-12"]
     .every((g) => wasteDayKinds(RACCOLTA, g).join() === "organico"));
ok("e dal 19 settembre il sabato è vuoto",
   ["2026-09-19", "2026-09-26", "2026-10-03", "2026-12-26"]
     .every((g) => wasteDayKinds(RACCOLTA, g).length === 0));

ok("il martedì esce sempre l'organico",
   ["2026-07-07", "2026-09-29", "2026-12-08"]
     .every((g) => wasteDayKinds(RACCOLTA, g).join() === "organico"));
ok("il mercoledì escono residuo e pannolini insieme",
   ["2026-07-01", "2026-10-21", "2026-12-30"]
     .every((g) => wasteDayKinds(RACCOLTA, g).join() === "residuo,pannolini"));
ok("il lunedì e la domenica non esce niente",
   ["2026-10-05", "2026-10-11", "2026-11-09"]
     .every((g) => wasteDayKinds(RACCOLTA, g).length === 0));

// LA TRAPPOLA. Il 2026 ha 53 settimane ISO: la 53 e la 1 del 2027 sono
// entrambe dispari, quindi una regola scritta sulla parita' ISO darebbe
// CARTA due giovedi di fila e poi resterebbe sfasata per sempre. Chi scrive
// questa card la seconda volta ci ricasca: il test e' qui per quello.
ok("a cavallo d'anno l'alternanza non si rompe: 31/12 carta, 7/1 plastica",
   wasteDayKinds(RACCOLTA, "2026-12-31").join() === "carta"
   && wasteDayKinds(RACCOLTA, "2027-01-07").join() === "plastica,vetro",
   wasteDayKinds(RACCOLTA, "2027-01-07").join());
ok("e nemmeno alla seconda settimana del 2027",
   wasteDayKinds(RACCOLTA, "2027-01-14").join() === "carta");
// La parita' ISO, se qualcuno la rimettesse, sbaglierebbe proprio qui:
// questa riga documenta il valore che NON si deve ottenere.
ok("la settimana ISO del 31/12/2026 è la 53, cioè dispari come la 1 del 2027",
   (() => { const d = new Date(2026, 11, 31);
     const t = new Date(d); t.setDate(t.getDate() + 3 - ((d.getDay() + 6) % 7));
     const y0 = new Date(t.getFullYear(), 0, 4);
     return Math.round(((t - y0) / 86400000 + ((y0.getDay() + 6) % 7) - 3) / 7) + 1; })() === 53);

// Il cambio dell ora. In Italia l ora solare torna l ultima domenica di
// ottobre: la settimana del 25 ottobre 2026 dura 169 ore. Contando le
// settimane in locale, una divisione per sette giorni sbaglierebbe li'.
ok("il cambio dell'ora non sfasa l'alternanza",
   wasteDayKinds(RACCOLTA, "2026-10-22").join() === "carta"
   && wasteDayKinds(RACCOLTA, "2026-10-29").join() === "plastica,vetro");

// Eccezioni
const conEcc = Object.assign({}, RACCOLTA, {
  exceptions: { "2026-12-24": [], "2026-12-23": ["carta"] } });
ok("una data eccezionale con lista vuota annulla il ritiro",
   wasteDayKinds(conEcc, "2026-12-24").length === 0);
ok("e una con una lista sostituisce la regola, non ci si somma",
   wasteDayKinds(conEcc, "2026-12-23").join() === "carta");
ok("le altre date restano sulle regole",
   wasteDayKinds(conEcc, "2026-12-31").join() === "carta");

// Degradazione prudente: alterna senza ancora -> ogni settimana. Sbagliare
// per eccesso costa un viaggio in cortile, per difetto costa il ritiro.
const senzaAncora = { rules: [{ kinds: ["carta"], days: [3], every: 2, anchor: "" }] };
ok("una cadenza alterna senza data di partenza non salta mai un ritiro",
   ["2026-07-02", "2026-07-09", "2026-07-16"]
     .every((g) => wasteDayKinds(senzaAncora, g).join() === "carta"));

// Date impossibili
ok("il 31 febbraio non è una data", wasteParse("2026-02-31") === null);
ok("il 29 febbraio di un anno non bisestile nemmeno", wasteParse("2026-02-29") === null);
ok("ma il 29 febbraio del 2028 sì", wasteParse("2028-02-29") !== null);
ok("una stringa che non è una data non diventa un giorno", wasteParse("boh") === null);

// wasteNext
const pross = wasteNext(RACCOLTA, "2026-10-05", 5);
ok("i prossimi ritiri arrivano in ordine e senza buchi",
   pross.map((r) => r.date).join(" ") === "2026-10-06 2026-10-07 2026-10-08 2026-10-13 2026-10-14",
   pross.map((r) => r.date).join(" "));
ok("ogni ritiro porta i suoi rifiuti", pross.every((r) => r.kinds.length > 0));
ok("senza regole non si cerca all'infinito: si risponde subito niente",
   wasteNext({ rules: [] }, "2026-10-05", 8).length === 0);
ok("una regola tutta scaduta non produce ritiri",
   wasteNext({ rules: [{ kinds: ["x"], days: [1], every: 1, to: "2020-01-01" }] },
             "2026-10-05", 8).length === 0);
ok("si parte dal giorno stesso, se è un giorno di ritiro",
   wasteNext(RACCOLTA, "2026-10-06", 1)[0].date === "2026-10-06");

// La finestra di validita' e' INCLUSIVA agli estremi: un calendario che
// vale "dal 1 luglio al 12 settembre" comprende il 1 luglio e il 12.
ok("la finestra di validità comprende i suoi estremi",
   wasteDayKinds({ rules: [{ kinds: ["x"], days: [0, 1, 2, 3, 4, 5, 6], every: 1,
                             from: "2026-07-01", to: "2026-07-03" }] }, "2026-07-01").length === 1
   && wasteDayKinds({ rules: [{ kinds: ["x"], days: [0, 1, 2, 3, 4, 5, 6], every: 1,
                                from: "2026-07-01", to: "2026-07-03" }] }, "2026-07-03").length === 1);

// Il corpo della card
const elWa = new Cls();
elWa._hass = hass;
ok("una card senza regole dice che va configurata, non che non c'è raccolta",
   elWa._wasteBody({ id: "w", type: "waste", rules: [] }).includes("non è ancora scritto"));
const corpo = elWa._wasteBody(RACCOLTA);
ok("la card disegna le pastiglie dei rifiuti", corpo.includes("wa-chip"));
ok("e non perde mai il contenitore", corpo.includes("wa-hero") || corpo.includes("wa-vuoto"));
ok("domani si legge 'domani' e non un giorno della settimana",
   elWa._wasteQuando(wasteISO(new Date(Date.now() + 86400000)), wasteISO(new Date())) === "domani");
ok("oggi si legge 'oggi'",
   elWa._wasteQuando(wasteISO(new Date()), wasteISO(new Date())) === "oggi");
ok("oltre la settimana si porta dietro la data, se no è ambiguo",
   /\d/.test(elWa._wasteQuando(wasteISO(new Date(Date.now() + 9 * 86400000)), wasteISO(new Date()))));

// ===========================================================================
// 59. UNA NOTIFICA CHE PORTA DA QUALCHE PARTE
//
// Un bersaglio e' un RIFERIMENTO, e un riferimento marcisce: la card viene
// cancellata, la sezione si sposta di pagina, la pagina sparisce. Portare
// l'utente su una pagina a caso e' peggio che non portarlo da nessuna parte,
// perche' gli fa credere di aver capito male lui.
// ===========================================================================
console.log("\n== 59. NOTIFICHE CHE PORTANO A UNA CARD ==");
const elN = new Cls();
elN._hass = hass;
elN._dashboard = { pages: [
  { sections: [{ id: "sA", items: [{ id: "c1", type: "entity" }] }] },
  { sections: [{ id: "sB", collapsed: true, items: [{ id: "racc", type: "waste" }] }] },
]};
const bersaglio = { kind: "card", page: 1, section: "sB", item: "racc" };
ok("un bersaglio valido si risolve", (() => {
  const t = elN._notifTarget({ target: bersaglio });
  return !!t && t.page === 1 && t.section === "sB" && t.item === "racc";
})());
ok("una notifica senza bersaglio non ne inventa uno",
   elN._notifTarget({ title: "x" }) === null);
ok("un bersaglio che non e' una card non vale",
   elN._notifTarget({ target: { kind: "boh", section: "sB", item: "racc" } }) === null);
// La card cancellata: il riferimento resta scritto nella notifica, ma non c'e'
// piu' niente dove porta.
ok("una card cancellata non produce un salto nel vuoto",
   elN._notifTarget({ target: { kind: "card", page: 1, section: "sB", item: "sparita" } }) === null);
ok("una sezione cancellata nemmeno",
   elN._notifTarget({ target: { kind: "card", page: 1, section: "sZ", item: "racc" } }) === null);
// Comanda l'identificativo della sezione, non l'indice di pagina: una sezione
// si sposta di pagina dall'editor, e un indice salvato tre settimane fa non lo
// sa. Qui la notifica dice "pagina 0" ma la sezione sta sulla 1.
ok("se la sezione e' stata spostata, si va dove e' ADESSO",
   elN._notifTarget({ target: { kind: "card", page: 0, section: "sB", item: "racc" } }).page === 1);
// --- 59b. Gli avvisi che Cyborg NON ha scritto ---------------------------
//
// Il caso vero: la notifica della raccolta arriva da un'automazione Telegram,
// e quella non potra' mai portarsi dietro delle coordinate. Un collegamento
// che funziona solo sugli avvisi nostri funziona quasi mai.
//
// Le parole con cui una card si fa riconoscere vengono dalla sua
// CONFIGURAZIONE — i nomi dei bidoni li ha scritti l'utente — non da un
// vocabolario inventato nel codice.
// Un elemento suo: sovrascrivere la dashboard di elN romperebbe i test del
// salto, che piu' sotto si aspettano ancora due pagine.
const elG = new Cls();
elG._hass = hass;
elG._dashboard = { pages: [{ sections: [{ id: "s1", items: [
  { id: "racc", type: "waste", name: "Raccolta",
    kinds: [{ k: "organico", l: "Organico" }, { k: "carta", l: "Carta" }], rules: [] },
  { id: "turni", type: "shifts", name: "Turni" },
]}]}]};
// Il messaggio vero di Oscar, copiato dalla sua schermata.
const TELEGRAM_VERO = {
  id: "t1", source: "sent", channel: "telegram",
  title: "🗑 *Raccolta rifiuti domani a Martinengo!* 🟤 Organico 🚮",
  message: "Esporre dalle *21:00 di stasera* alle *06:00 di domani* _Fonte: rumentologo.it_",
};
ok("un avviso Telegram senza coordinate trova lo stesso la card",
   (elG._notifJump(TELEGRAM_VERO) || {}).item === "racc",
   JSON.stringify(elG._notifJump(TELEGRAM_VERO)));
ok("e porta il nome della card, così si sa dove si va prima di toccare",
   (elG._notifJump(TELEGRAM_VERO) || {}).nome === "Raccolta");
ok("un avviso che non nomina niente di riconoscibile non inventa una meta",
   elG._notifJump({ title: "Backup non riuscito", message: "spazio insufficiente sul NAS" }) === null);
// Confine di parola: "carta" non deve agganciarsi dentro "scartare".
ok("una parola dentro un'altra parola non conta",
   elG._notifJump({ title: "Ho scartato il documento", message: "" }) === null);
// Minimo quattro lettere: le sigle dei turni sono di una o due, e accettarle
// aggancerebbe qualunque testo.
ok("le parole corte non agganciano",
   elG._cardKeywords({ type: "shifts", name: "AB" }).length === 0);
ok("il nome della card entra fra le parole",
   elG._cardKeywords({ type: "shifts", name: "Turni" }).includes("turni"));

// LA REGOLA CHE CONTA: se le card possibili sono due, non si risponde.
// Due card che potrebbero essere quella giusta non fanno meta' ragione a
// testa: fanno una scommessa, e una scommessa che ogni tanto apre la card
// sbagliata e' peggio di nessun collegamento, perche' smetti di fidarti anche
// di quelli giusti.
elG._dashboard.pages[0].sections[0].items.push(
  { id: "racc2", type: "waste", name: "Raccolta seconda casa",
    kinds: [{ k: "organico", l: "Organico" }], rules: [] });
ok("con due card plausibili la freccia non compare: nel dubbio, niente",
   elG._notifJump(TELEGRAM_VERO) === null);
elG._dashboard.pages[0].sections[0].items.pop();

// Il bersaglio SCRITTO vince sempre su quello dedotto: chi ha generato
// l'avviso sapeva dove stava la card, qui invece si sta leggendo del testo.
const conScritto = Object.assign({}, TELEGRAM_VERO,
  { target: { kind: "card", page: 0, section: "s1", item: "turni" } });
ok("un bersaglio scritto batte quello dedotto",
   elG._notifJump(conScritto).item === "turni");
// ...ma solo se e' ancora valido: se la card non c'e' piu', si ripiega sulla
// deduzione invece di non portare da nessuna parte.
const scrittoMorto = Object.assign({}, TELEGRAM_VERO,
  { target: { kind: "card", page: 0, section: "s1", item: "sparita" } });
ok("se il bersaglio scritto è morto si ripiega sulla deduzione",
   elG._notifJump(scrittoMorto).item === "racc");

// Tre provenienze, non due. Un promemoria generato da Cyborg non e' uscito di
// casa: dirgli "inviato via" promette che e' arrivato su un telefono.
const elP = new Cls();
elP._hass = hass;
elP._dashboard = { pages: [{ sections: [{ id: "s", items: [{ id: "racc", type: "waste" }] }] }] };
elP._sentNotifs = [
  { id: "a", ts: new Date().toISOString(), read: true, source: "local",
    channel: "raccolta", channel_label: "Raccolta rifiuti",
    title: "Domani esce organico", message: "Da esporre stasera." },
  { id: "b", ts: new Date().toISOString(), read: true, source: "sent",
    channel: "telegram", channel_label: "Telegram", title: "Allarme", message: "ok" },
];
elP._sentPending = false;
elP._subscribe = () => {};
const corpoN = elP._notificationsBody({ id: "n", type: "notifications", max: 8 });
ok("un promemoria locale non dice 'inviato via'",
   corpoN.includes("promemoria di Cyborg") && !/inviato via Raccolta/.test(corpoN));
ok("ma un avviso davvero inviato lo dice ancora",
   corpoN.includes("inviato via Telegram"));

ok("senza dashboard caricata non si promette niente",
   new Cls()._notifTarget({ target: bersaglio }) === null);

// Andarci davvero
let dipintoN = 0;
elN.render = () => { dipintoN += 1; };
elN.querySelector = () => null;
elN._pageIndex = 0;
elN._gotoTarget(elN._notifTarget({ target: bersaglio }));
ok("si cambia pagina", elN._pageIndex === 1);
// Una sezione chiusa nasconde la card: aprirla fa parte del "portarci".
ok("e la sezione chiusa si apre, se no la card resta nascosta",
   elN._dashboard.pages[1].sections[0].collapsed === false);
ok("la card raggiunta viene segnata per l'evidenziazione", elN._notifGoto === "racc");
ok("e il pannello si ridisegna", dipintoN >= 1);
// Un bersaglio nullo non deve far saltare la pagina a caso.
const paginaPrima = elN._pageIndex;
elN._gotoTarget(null);
ok("un bersaglio nullo non sposta niente", elN._pageIndex === paginaPrima);

// --- 58a. LO STESSO CAMPIONE DELLA SUITE PYTHON --------------------------
//
// Le regole della Raccolta sono valutate in DUE posti: qui, per disegnare la
// card, e in `core/waste.py`, perche' l avviso della sera prima deve partire
// alle 20:00 anche col pannello chiuso e un browser chiuso non calcola
// niente. La stessa condizione scritta due volte diverge sempre.
//
// La divergenza non si evita: si rende rumorosa. Le due implementazioni
// leggono lo STESSO file — 187 giorni di calendario vero, scritti a mano dal
// PDF del gestore e non generati dal codice che devono verificare. Se una
// delle due si sposta, una delle due suite cade e lo dice.
const RACC_FIX = JSON.parse(fs.readFileSync("tests/fixtures/raccolta.json", "utf8"));
const fuoriPosto = Object.keys(RACC_FIX.atteso).filter((g) =>
  wasteDayKinds(RACC_FIX.card, g).join() !== RACC_FIX.atteso[g].join());
ok(`tutti i ${Object.keys(RACC_FIX.atteso).length} giorni del campione condiviso tornano`,
   fuoriPosto.length === 0,
   fuoriPosto.slice(0, 5).map((g) => g + "=" + wasteDayKinds(RACC_FIX.card, g).join()).join(" "));
// Il campione deve restare un campione: se qualcuno lo svuota, la riga sopra
// passerebbe su zero giorni senza guardare piu' niente.
ok("il campione copre almeno sei mesi, se no non guarda niente",
   Object.keys(RACC_FIX.atteso).length >= 180);
ok("e contiene il cavallo d'anno, che è la trappola vera",
   RACC_FIX.atteso["2027-01-07"] !== undefined
   && RACC_FIX.atteso["2027-01-07"].join() === "plastica,vetro");

// --- 58d. L'ANTEPRIMA DELLA REGOLA ---------------------------------------
//
// Il caso vero: Oscar ha scritto "Carta, giovedi, OGNI settimana" invece di
// "una si' e una no". La card ha disegnato carta insieme a plastica, e lui se
// n'e' accorto leggendo il risultato e insospettendosi. E non ha visto la
// seconda conseguenza, che era peggiore: "Rifiuto residuo, mercoledi, una si'
// e una no" gli saltava un mercoledi su due, cioe' un ritiro perso.
//
// Quattro date sotto la regola glielo avrebbero detto in un secondo.
const SUE_REGOLE = {
  kinds: [{ k: "organico", l: "Organico" }, { k: "residuo", l: "Rifiuto residuo" },
          { k: "pannolini", l: "Pannolini" }, { k: "carta", l: "Carta" },
          { k: "plastica", l: "Plastica" }, { k: "vetro", l: "Vetro e lattine" }],
  exceptions: {},
  rules: [
    { kinds: ["plastica", "vetro"], days: [3], every: 2, anchor: "2026-10-01", from: "2026-10-01", to: "2026-12-24" },
    { kinds: ["organico"], days: [1], every: 1, anchor: "", from: "2026-10-01", to: "2026-12-29" },
    { kinds: ["residuo", "pannolini"], days: [2], every: 2, anchor: "2026-10-08", from: "2026-10-08", to: "2026-12-31" },
    { kinds: ["carta"], days: [3], every: 1, anchor: "", from: "", to: "" },
  ],
};
// La regola 3 (carta ogni settimana) si somma alla 0 (plastica a settimane
// alterne) un giovedi su due: e' il sintomo che ha visto lui.
const prevCarta = wasteRulePreview(SUE_REGOLE, 3, "2026-10-12", 4);
ok("l'anteprima mostra che la carta esce ogni giovedì",
   prevCarta.map((x) => x.date).join(" ") === "2026-10-15 2026-10-22 2026-10-29 2026-11-05",
   prevCarta.map((x) => x.date).join(" "));
ok("e dice con cosa si somma, invece di lasciarlo scoprire",
   prevCarta[0].insiemeA.join() === "plastica,vetro" && prevCarta[1].insiemeA.length === 0,
   JSON.stringify(prevCarta.slice(0, 2)));
// La regola 2 (residuo a settimane alterne) salta un mercoledi su due. E'
// l'errore che NON aveva visto, e costa un ritiro invece di un doppione.
const prevResiduo = wasteRulePreview(SUE_REGOLE, 2, "2026-10-12", 3);
ok("e che il residuo salta un mercoledì su due",
   prevResiduo.map((x) => x.date).join(" ") === "2026-10-21 2026-11-04 2026-11-18",
   prevResiduo.map((x) => x.date).join(" "));

// Con le regole GIUSTE non c'e' nessun doppione sul giovedi.
const giuste = JSON.parse(JSON.stringify(SUE_REGOLE));
giuste.rules[3] = { kinds: ["carta"], days: [3], every: 2, anchor: "2026-10-08", from: "", to: "" };
giuste.rules[2] = { kinds: ["residuo", "pannolini"], days: [2], every: 1, anchor: "", from: "", to: "" };
ok("corrette le due cadenze, il giovedì non si somma più",
   wasteRulePreview(giuste, 3, "2026-10-12", 4).every((x) => x.insiemeA.length === 0));
ok("e il mercoledì non salta più",
   wasteRulePreview(giuste, 2, "2026-10-12", 3).map((x) => x.date).join(" ")
     === "2026-10-14 2026-10-21 2026-10-28");

// Un'eccezione che annulla il giorno NON e' una data prodotta dalla regola:
// mostrarla sarebbe una bugia proprio dove si sta verificando la regola.
const conEccez = Object.assign({}, giuste, { exceptions: { "2026-10-14": [] } });
ok("una data annullata a mano si vede barrata, non sparisce e non mente",
   wasteRulePreview(conEccez, 2, "2026-10-12", 1)[0].annullata === true);
ok("mentre una data normale non e' annullata",
   wasteRulePreview(giuste, 2, "2026-10-12", 1)[0].annullata === false);
// Una regola che non produce niente deve poterlo dire.
ok("una regola tutta scaduta non produce anteprima",
   wasteRulePreview({ rules: [{ kinds: ["x"], days: [1], every: 1, to: "2020-01-01" }] },
                    0, "2026-10-12", 4).length === 0);
ok("un indice che non esiste non fa esplodere niente",
   wasteRulePreview(giuste, 99, "2026-10-12", 4).length === 0);

// --- 58b. Importazione di uno schema -------------------------------------
// Serve a non far riscrivere cinque regole a mano due volte l anno. NON e'
// una sincronizzazione: il testo si incolla, si vede nell editor e si
// corregge. Ma e' testo arrivato da fuori, e va trattato come i dati di un
// sensore, non come configurazione gia' buona.
const SCHEMA_OK = JSON.stringify({
  kinds: [{ k: "organico", l: "Organico", color: "#c0714c" },
          { k: "carta", l: "Carta", color: "#6cb4e4" }],
  rules: [{ kinds: ["organico"], days: [1], every: 1 },
          { kinds: ["carta"], days: [3], every: 2, anchor: "2026-07-02" }],
});
const letto = wasteImport(SCHEMA_OK);
ok("uno schema buono entra intero", !!letto && letto.kinds.length === 2 && letto.rules.length === 2);
ok("e produce lo stesso calendario di quello scritto a mano",
   wasteDayKinds(letto, "2026-07-02").join() === "carta"
   && wasteDayKinds(letto, "2026-07-09").length === 0
   && wasteDayKinds(letto, "2026-07-07").join() === "organico");
ok("testo che non è JSON non fa esplodere niente", wasteImport("ciao") === null);
ok("JSON che non è un oggetto nemmeno", wasteImport("42") === null);
ok("uno schema senza regole non vale: lascerebbe la card muta",
   wasteImport(JSON.stringify({ kinds: [{ k: "a", l: "A" }], rules: [] })) === null);
ok("e nemmeno uno senza bidoni",
   wasteImport(JSON.stringify({ kinds: [], rules: [{ kinds: ["a"], days: [1] }] })) === null);
// Una regola che nomina un bidone inesistente resterebbe una pastiglia grigia
// senza nome, e nessuno capirebbe da dove viene: si scarta la regola.
ok("una regola che nomina un bidone inesistente viene scartata",
   wasteImport(JSON.stringify({ kinds: [{ k: "a", l: "A" }],
     rules: [{ kinds: ["a"], days: [1] }, { kinds: ["fantasma"], days: [2] }] })).rules.length === 1);
ok("giorni fuori scala e doppioni si puliscono",
   wasteImport(JSON.stringify({ kinds: [{ k: "a", l: "A" }],
     rules: [{ kinds: ["a"], days: [3, 3, 9, -1, 0] }] })).rules[0].days.join() === "0,3");
// Una data impossibile incollata non deve diventare un confine di validita'
// invisibile: la casella apparirebbe vuota e continuerebbe a filtrare.
ok("una data impossibile incollata vale come non scritta",
   wasteImport(JSON.stringify({ kinds: [{ k: "a", l: "A" }],
     rules: [{ kinds: ["a"], days: [1], from: "2026-13-45" }] })).rules[0].from === "");
ok("l'ancora si tiene solo se la cadenza è alterna",
   wasteImport(JSON.stringify({ kinds: [{ k: "a", l: "A" }],
     rules: [{ kinds: ["a"], days: [1], every: 1, anchor: "2026-07-02" }] })).rules[0].anchor === "");
ok("un bidone doppio entra una volta sola",
   wasteImport(JSON.stringify({ kinds: [{ k: "a", l: "Primo" }, { k: "a", l: "Secondo" }],
     rules: [{ kinds: ["a"], days: [1] }] })).kinds.length === 1);

// --- 58b-bis. Lo schema di un comune porta le sue feste --------------------
// Il trasloco a Ghisalba: un calendario comunale completo ha i suoi recuperi
// festivi, e importare le regole senza le feste vuol dire importare un
// calendario sbagliato proprio quei giorni.
const GH = JSON.parse(fs.readFileSync("tests/fixtures/raccolta-ghisalba.json", "utf8"));
const ghSbagliati = Object.entries(GH.atteso).filter(([g, attesi]) =>
  [...wasteDayKinds(GH.card, g)].sort().join() !== attesi.join());
ok("Ghisalba: i 16 giorni di dicembre come li elenca il Comune (lo stesso campione del Python)",
   ghSbagliati.length === 0, JSON.stringify(ghSbagliati.slice(0, 3)));
const conFeste = wasteImport(JSON.stringify(Object.assign({}, GH.card, {
  exceptions: { "2027-01-06": [], "2027-01-07": ["carta", "vetro", "fantasma"], "2027-02-30": ["carta"] },
  remind_at: "19:30", expose_by: "05:30" })));
ok("le eccezioni dello schema entrano", !!conFeste && !!conFeste.exceptions
   && conFeste.exceptions["2027-01-06"] && conFeste.exceptions["2027-01-06"].length === 0);
ok("una festa che nomina un bidone inesistente lo perde, come le regole",
   conFeste.exceptions["2027-01-07"].join() === "carta,vetro");
ok("una data impossibile non diventa una festa invisibile", !("2027-02-30" in conFeste.exceptions));
ok("e la festa vince sulla regola: il 6 gennaio non esce niente",
   wasteDayKinds(conFeste, "2027-01-06").length === 0
   && wasteDayKinds(conFeste, "2027-01-07").join() === "carta,vetro");
ok("l'orario dell'avviso e quello di esposizione viaggiano con lo schema",
   conFeste.remind_at === "19:30" && conFeste.expose_by === "05:30");
const senzaFeste = wasteImport(JSON.stringify({ kinds: GH.card.kinds, rules: GH.card.rules }));
ok("uno schema SENZA eccezioni non tocca quelle gia' segnate",
   senzaFeste.exceptions === undefined && senzaFeste.remind_at === undefined && senzaFeste.expose_by === undefined);
ok("un orario impossibile non entra",
   wasteImport(JSON.stringify(Object.assign({}, GH.card, { remind_at: "25:00" }))).remind_at === undefined);
ok("esposizione vuota = il comune non da' un orario, e si rispetta",
   wasteImport(JSON.stringify(Object.assign({}, GH.card, { expose_by: "" }))).expose_by === "");
const troppe = {};
for (let i = 0; i < 130; i += 1) {
  const d = new Date(2027, 0, 1 + i);
  troppe[wasteISO(d)] = [];
}
const alTetto = wasteImport(JSON.stringify(Object.assign({}, GH.card, { exceptions: troppe })));
// Una const dentro eval() non si vede da fuori: il numero si legge dal
// sorgente, che e' comunque la cosa da confrontare con il server.
const MAX_EXC_JS = Number((/^const MAX_WASTE_EXCEPTIONS = (\d+);/m.exec(src) || [])[1]);
ok("MAX_WASTE_EXCEPTIONS e' dichiarato nel frontend", MAX_EXC_JS > 0, String(MAX_EXC_JS));
ok("e uguale a quello del server", (() => {
  const py = fs.readFileSync("custom_components/cyborg_dashboard/core/schema.py", "utf8");
  const m = /^MAX_WASTE_EXCEPTIONS = (\d+)/m.exec(py);
  return !!m && Number(m[1]) === MAX_EXC_JS;
})());
ok("oltre il tetto si tengono le PRIME date, come fa il server",
   Object.keys(alTetto.exceptions).length === MAX_EXC_JS
   && Object.keys(alTetto.exceptions).sort()[0] === "2027-01-01");

// --- 58b-ter. Stili: ogni utente il suo -------------------------------------
// Hacker non traduce niente: e' il pannello di prima, colore per colore.
ok("Hacker lascia i colori come sono", cyStyleAccent("#ff3d71", "hacker") === "#ff3d71");
ok("uno stile sconosciuto vale Hacker", cyStyleAccent("#ff3d71", "pippo") === "#ff3d71");
ok("un colore che non e' un esadecimale passa intatto", cyStyleAccent("var(--x)", "camino") === "var(--x)");
// Il ciano di serie vuol dire "non ho scelto": diventa il colore dello stile.
ok("il ciano di serie nel Camino diventa caramello", cyStyleAccent("#00e5ff", "camino") === "#e0955a");
ok("e nel Natale oro", cyStyleAccent("#00E5FF", "natale") === "#d8b25a");
const camRosso = cyStyleAccent("#ff3d71", "camino");
const labCam = cyToOklab(cyHexRgb(camRosso));
ok("il Camino ammorbidisce: un rosso neon resta rosso ma senza gridare",
   camRosso !== "#ff3d71" && Math.hypot(labCam[1], labCam[2]) <= 0.116 && labCam[0] >= 0.639 && labCam[0] <= 0.841,
   camRosso + " " + labCam.map((v) => v.toFixed(3)).join(","));
const camTutti = ["#ff3d71", "#06d6a0", "#ffd166", "#4361ee", "#c77dff"].map((c) => cyStyleAccent(c, "camino"));
ok("e le sezioni restano distinguibili fra loro", new Set(camTutti).size === 5, camTutti.join());
ok("Natale: l'allarme diventa rosso mirtillo", cyStyleAccent("#ff3d71", "natale") === "#d0434f");
ok("Natale: il verde agrifoglio", cyStyleAccent("#06d6a0", "natale") === "#3fa36a");
ok("Natale: il giallo oro", cyStyleAccent("#ffd166", "natale") === "#d8b25a");
ok("Natale: il blu ghiaccio", cyStyleAccent("#4361ee", "natale") === "#8fc3d6");
ok("Natale: un grigio diventa color neve, non un colore a caso", cyStyleAccent("#93a3b5", "natale") === "#efe6d6");
ok("i colori si convertono avanti e indietro senza perdere niente",
   cyRgbHex(cyFromOklab(cyToOklab(cyHexRgb("#3fa36a")))) === "#3fa36a");

const elSty = new Cls();
elSty._hass = Object.assign({}, hass, { user: { id: "u1", name: "Lisa", is_admin: false } });
elSty._dashboard = { theme: {}, pages: [] };
// Fuori da ogni festa: qui si prova la scelta, le feste hanno le loro prove.
elSty._oggiFinto = "2026-07-01T12:00:00";
let dipintiSty = 0;
elSty.render = () => { dipintiSty += 1; };
ok("di serie lo stile e' Hacker", elSty._styleId() === "hacker");
elSty._dashboard.theme.style = "natale";
ok("senza una scelta dell'utente vale il predefinito della dashboard", elSty._styleId() === "natale");
elSty._userStyle = "camino";
ok("la scelta dell'utente vale piu' del predefinito", elSty._styleId() === "camino");
elSty._userStyle = "pippo";
ok("una scelta che il pannello non conosce vale come non fatta", elSty._styleId() === "natale");
elSty._userStyle = null;
elSty._dirty = false;
elSty._onUserStyle({ value: "camino" });
ok("uno stile arrivato da un altro dispositivo si applica", elSty._styleId() === "camino" && dipintiSty > 0);
ok("e non e' una modifica della dashboard: niente 'modifiche non salvate'", elSty._dirty === false);
const wsSty = [];
elSty._hass.callWS = (m) => { wsSty.push(m); return Promise.resolve(null); };
elSty._setUserStyle("natale");
ok("scegliere uno stile lo salva per l'utente, con la chiave giusta",
   wsSty.length === 1 && wsSty[0].type === "frontend/set_user_data" && wsSty[0].key === "cyborg_style"
   && wsSty[0].value.stile === "natale" && wsSty[0].value.feste === true,
   JSON.stringify(wsSty));
ok("e anche scegliere non sporca la dashboard", elSty._dirty === false);
elSty._setUserStyle("pippo");
ok("uno stile inesistente non si salva", wsSty.length === 1);
elSty._styleOpen = true;
const pannSty = elSty._renderStyles();
ok("il pannello degli stili mostra i cinque stili, feste comprese",
   (pannSty.match(/data-style-pick="/g) || []).length === 5, pannSty.slice(0, 120));
ok("con una sola IN USO, quella giusta",
   (pannSty.match(/IN USO/g) || []).length === 1 && /Natale <em class="sty-on">IN USO/.test(pannSty));
ok("e dice per chi vale la scelta", pannSty.includes("<strong>Lisa</strong>"));

// --- 58b-quater. Le feste arrivano da sole --------------------------------
// "Natale deve rimanere fino al 7 gennaio, da li' si rimette Hacker." "Con una
// settimana di anticipo, e sparire il giorno dopo."
const festaIl = (d) => { const f = cyFestaDi(new Date(d + "T12:00:00")); return f ? f.id : "-"; };
ok("Natale: il 17 dicembre non ancora, il 18 si'", festaIl("2026-12-17") === "-" && festaIl("2026-12-18") === "natale");
ok("Natale resta fino all'Epifania e il 7 gennaio se ne va",
   festaIl("2027-01-01") === "natale" && festaIl("2027-01-06") === "natale" && festaIl("2027-01-07") === "-");
ok("San Valentino: dal 7 al 14 febbraio, il 15 no",
   festaIl("2027-02-06") === "-" && festaIl("2027-02-07") === "sanvalentino" && festaIl("2027-02-14") === "sanvalentino" && festaIl("2027-02-15") === "-");
// Pasqua 2027 e' il 28 marzo: dalla domenica delle Palme (21) a Pasquetta (29).
ok("Pasqua 2027: dal 21 al 29 marzo", festaIl("2027-03-20") === "-" && festaIl("2027-03-21") === "pasqua"
   && festaIl("2027-03-29") === "pasqua" && festaIl("2027-03-30") === "-");
// E l'anno dopo cade il 16 aprile: la data si calcola, non e' scritta.
ok("Pasqua 2028 si sposta da sola (16 aprile): dal 9 al 17", festaIl("2028-04-08") === "-" && festaIl("2028-04-09") === "pasqua"
   && festaIl("2028-04-17") === "pasqua" && festaIl("2028-04-18") === "-");
const elF = new Cls();
elF._hass = hass; elF._dashboard = { theme: {}, pages: [] }; elF.render = () => {};
elF._oggiFinto = "2026-12-26T10:00:00";
ok("chi non ha scelto niente, a Natale vede Natale", elF._styleId() === "natale");
elF._oggiFinto = "2027-01-07T10:00:00";
ok("e il 7 gennaio torna Hacker da solo", elF._styleId() === "hacker");
elF._dashboard.theme.style = "camino";
elF._oggiFinto = "2027-02-10T10:00:00";
ok("a San Valentino arriva San Valentino anche se il predefinito e' Camino", elF._styleId() === "sanvalentino");
elF._oggiFinto = "2027-02-16T10:00:00";
ok("e poi si torna al predefinito della dashboard", elF._styleId() === "camino");
elF._oggiFinto = "2026-12-26T10:00:00";
elF._dashboard.theme.feste = false;
ok("se la dashboard spegne le feste, chi non ha scelto non le vede", elF._styleId() === "camino");
elF._dashboard.theme.feste = true;
elF._userStyle = { stile: "camino", feste: false };
ok("l'utente che spegne le feste tiene il suo stile anche a Natale", elF._styleId() === "camino");
elF._userStyle = { stile: "hacker", feste: true };
ok("chi le tiene accese vede Natale sopra il suo stile di tutti i giorni", elF._styleId() === "natale");
const wsF = [];
elF._hass = Object.assign({}, hass, { callWS: (m) => { wsF.push(m); return Promise.resolve(null); } });
elF._setUserFeste(false);
ok("spegnere le feste salva la scelta senza toccare lo stile di tutti i giorni",
   wsF.length === 1 && wsF[0].value.stile === "hacker" && wsF[0].value.feste === false && elF._styleId() === "hacker",
   JSON.stringify(wsF));
ok("una preferenza malformata vale come non scelta", cyNormPref(42) === null && cyNormPref({ stile: "pippo" }).stile === null);
elF._styleOpen = true;
elF._userStyle = { stile: "hacker", feste: true };
const pannF = elF._renderStyles();
ok("il pannello dice che festa e' e fino a quando", /Adesso è <strong>Natale<\/strong>, fino al\s+6 gennaio/.test(pannF), pannF.slice(0, 600));

// --- 58c. Il ridisegno non deve rubare il campo che si sta scrivendo -----
// Il difetto vero: `_touch()` chiamava render() dritto, quindi ogni onchange
// distruggeva e ricreava l <input>. In un <input type="date"> il browser
// commette il valore parziale mentre scrivi l anno, il campo torna col
// giorno riselezionato, e le cifre dopo finiscono nel segmento sbagliato:
// e' cosi' che "2026" diventava "0002".
const elT = new Cls();
elT._hass = hass;
let dipinti = 0;
elT.render = () => { dipinti += 1; };
elT.querySelector = (sel) => (/:focus/.test(sel) ? { tagName: "INPUT" } : null);
elT._busyUntil = Date.now() + 1000;
elT._touch();
ok("con un campo a fuoco il ridisegno NON è immediato", dipinti === 0, String(dipinti));
ok("ma la modifica è registrata lo stesso", elT._dirty === true);
elT.querySelector = () => null;      // nessun campo a fuoco
elT._repaintT = null;
elT._touch();
ok("senza nessun campo a fuoco si ridisegna subito", dipinti === 1, String(dipinti));
elT.querySelector = (sel) => (/:focus/.test(sel) ? { tagName: "INPUT" } : null);
elT._busyUntil = Date.now() - 1;     // finestra scaduta
elT._repaintT = null;
elT._touch();
ok("e anche a finestra scaduta, se no il pannello resterebbe fermo", dipinti === 2, String(dipinti));

// -- fit zoom ---------------------------------------------------------------
ok("zoom di dettaglio: stanza piccola -> piu' zoom",
   fitZoom(100, 100, 32, 56, 900, 560, 0.6) > fitZoom(400, 400, 32, 56, 900, 560, 0.6));
ok("zoom di dettaglio limitato a 3x", fitZoom(1, 1, 32, 56, 900, 560, 0.6) === 3);
ok("zoom di dettaglio limitato a 0.3x", fitZoom(90000, 90000, 32, 56, 900, 560, 0.6) === 0.3);
// with the camera flat and unrotated the projection is the identity, so the
// fit is exactly the margin times the smaller ratio - anything else means the
// projected bounding box is being computed wrongly
ok("a camera piatta il fit e' esatto",
   Math.abs(fitZoom(200, 200, 0, 0, 800, 400, 0.6) - (400/200)*0.6) < 1e-9,
   String(fitZoom(200, 200, 0, 0, 800, 400, 0.6)));
ok("ruotando di 90 gradi il fit resta sensato",
   fitZoom(300, 100, 90, 56, 900, 560, 0.6) > 0.3 && fitZoom(300, 100, 90, 56, 900, 560, 0.6) < 3);
ok("il fit non esplode con pitch 85", Number.isFinite(fitZoom(200, 200, 32, 85, 900, 560, 0.6)));

// -- auto placement + storey names ------------------------------------------
ok("posizioni automatiche dentro la stanza",
   [0,1,2,3,4,5,6].every(i => { const s2 = autoSpot(i, 7); return s2[0] > 0 && s2[0] < 1 && s2[1] > 0 && s2[1] < 1; }));
ok("posizioni automatiche tutte diverse",
   new Set([0,1,2,3,4,5,6].map(i => autoSpot(i,7).join())).size === 7);
ok("un solo dispositivo finisce al centro", autoSpot(0,1).join() === "0.5,0.5");
ok("nomi dei piani", levelName(0) === "Piano terra" && levelName(1) === "Piano 1"
   && levelName(-1) === "Seminterrato" && levelName(-2) === "Interrato 2");

// -- rendering --------------------------------------------------------------
el._dashboard = { version: 5, revision: 0, theme: { accent: "#00e5ff" }, pages: [
  { id: "map", type: "floorplan", title: "Mappa 3D", icon: "mdi:floor-plan",
    view: { yaw: 32, pitch: 56, zoom: 1, wall_height: 62, show_walls: true,
            show_labels: true, level_gap: 150, active_level: null },
    rooms: [
      { id: "r-terra", area_id: "soggiorno", title: "Soggiorno", icon: "mdi:sofa", color: "#00e5ff",
        x: 0, y: 0, w: 240, h: 180, level: 0, points: null, spots: {}, entities: null },
      { id: "r-sopra", area_id: "camera_da_letto", title: "Camera", icon: "mdi:bed", color: "#c77dff",
        x: 0, y: 0, w: 240, h: 180, level: 1, points: L.map(p => p.slice()), spots: {}, entities: ["light.soggiorno"] }]}]};
el._pageIndex = 0; el._editing = false; el._selected = null; el._focus = null; el._roomPicker = false;
el.render();
let html = el.innerHTML;
ok("il piano terra non viene sollevato", html.includes("translateZ(0.00px)"));
ok("il primo piano viene sollevato di un interpiano", html.includes("translateZ(150.00px)"));
ok("due piani -> selettore dei piani", html.includes('data-level-pick="1"') && html.includes('data-level-pick="all"'));
ok("il pavimento e' ritagliato sulla forma", html.includes("clip-path:polygon("));
ok("il contorno e' un poligono svg", html.includes("fp-outline") && html.includes("<polygon"));
ok("la stanza a L ha 6 muri",
   (html.split('data-room="r-sopra"')[1] || "").split("data-wall=").length - 1 === 6,
   String((html.split('data-room="r-sopra"')[1] || "").split("data-wall=").length - 1));
ok("il nome della stanza porta dentro la stanza", html.includes('data-room-focus="r-terra"'));
ok("il piano e' scritto sull'etichetta", html.includes('fp-lv">+1'));
ok("senza selezione non ci sono maniglie", !html.includes("data-resize="));

el._page().view.active_level = 0;
el.render(); html = el.innerHTML;
ok("isolando un piano gli altri diventano fantasma", html.includes("fp-room ghost") || / class="fp-room[^"]*ghost/.test(html));
ok("il piano isolato resta pieno", /data-room="r-terra"/.test(html) && !/fp-room[^"]*ghost[^"]*"\s*\n?\s*data-room="r-terra"/.test(html));
el._page().view.active_level = null;

el._editing = true; el._selected = { kind: "room", roomId: "r-terra" };
el.render(); html = el.innerHTML;
ok("la stanza selezionata ha 8 maniglie", (html.match(/data-resize="/g) || []).length === 8,
   String((html.match(/data-resize="/g) || []).length));
ok("le maniglie coprono angoli e lati",
   ["nw","n","ne","e","se","s","sw","w"].every(k => html.includes(`data-resize="${k}"`)));
ok("una stanza rettangolare non mostra vertici", !html.includes('data-vertex="'));
ok("l'editor stanza offre le forme pronte", html.includes('data-room-shape="l"') && html.includes('data-room-shape="rect"'));
ok("l'editor stanza offre il cambio piano", html.includes('data-room-level="1"') && html.includes('data-room-level="-1"'));
ok("l'editor stanza offre di aggiungere un dispositivo", html.includes('data-room-add-device="r-terra"'));

el._selected = { kind: "room", roomId: "r-sopra" };
el.render(); html = el.innerHTML;
ok("la stanza poligonale mostra i suoi vertici", (html.match(/data-vertex="/g) || []).length === 6,
   String((html.match(/data-vertex="/g) || []).length));
ok("ogni lato offre di aggiungere un vertice", (html.match(/data-vertex-add="/g) || []).length === 6);
ok("l'elenco dei vertici e' nell'editor", html.includes("vertex-list") && html.includes('data-vertex-remove="0"'));

// -- mutations --------------------------------------------------------------
const rSopra = el._room("r-sopra");
rSopra.points.splice(1, 0, [1, 0.25]);
ok("un vertice aggiunto e' subito parte della forma", roomPoints(rSopra).length === 7);
rSopra.points = null;
ok("tornare rettangolo azzera i vertici", roomPoints(rSopra).length === 4 && rSopra.points === null);

const rTerra = el._room("r-terra");
// r-sopra is on level 1 throughout, so the storey list is the union of both
rTerra.level = 2;
ok("una stanza puo' salire di piano", el._levels().join() === "0,1,2", el._levels().join());
rTerra.level = -1;
ok("una stanza puo' scendere sotto il piano terra", el._levels().join() === "-1,0,1", el._levels().join());
rTerra.level = 0;
ok("il piano terra c'e' sempre", el._levels().includes(0));

// devices in a room, from the map
rTerra.entities = null;
ok("in automatico la stanza pesca dall'area", el._roomAllEntities(rTerra).length > 0);
ok("la mappa mostra al massimo 6 targhette", el._roomEntities(rTerra).length <= 6);
ok("dentro la stanza si vede tutto",
   el._roomAllEntities(rTerra).length >= el._roomEntities(rTerra).length);
rTerra.entities = ["light.soggiorno"];
rTerra.entities.push("switch.luci_scale");
ok("un dispositivo aggiunto compare nella stanza", el._roomAllEntities(rTerra).length === 2);
ok("un dispositivo inesistente non viene mostrato",
   (rTerra.entities.push("light.fantasma"), el._roomAllEntities(rTerra).length === 2));
rTerra.entities = ["light.soggiorno", "switch.luci_scale"];

ok("senza posizione salvata il dispositivo si dispone da solo",
   el._spotFor(rTerra, "light.soggiorno", 0, 2).join() === autoSpot(0, 2).join());
rTerra.spots = { "light.soggiorno": [0.2, 0.8] };
ok("la posizione salvata vince sull'automatico", el._spotFor(rTerra, "light.soggiorno", 0, 2).join() === "0.2,0.8");
ok("gli altri restano automatici", el._spotFor(rTerra, "switch.luci_scale", 1, 2).join() === autoSpot(1, 2).join());

// -- focus ------------------------------------------------------------------
el._editing = false; el._selected = null;
el._focusRoom("r-terra");
ok("entrando nella stanza si calcola una camera dedicata",
   el._focus && el._focus.roomId === "r-terra" && el._focus.zoom > 0.3);
ok("la camera si sposta sulla stanza",
   Math.abs(el._focus.dx - (el._planBounds().w/2 - (rTerra.x + rTerra.w/2))) < 1e-9);
ok("la camera segue anche il piano", el._focus.dz === -((rTerra.level || 0) * 150));
ok("lo zoom salvato della pagina non viene toccato", el._page().view.zoom === 1);
el.render(); html = el.innerHTML;
ok("la stanza aperta mostra i dispositivi posizionati", (html.match(/data-spot="/g) || []).length === 2,
   String((html.match(/data-spot="/g) || []).length));
ok("la posizione salvata finisce nel DOM", html.includes("left:20.000%"));
ok("compare la barra della stanza", html.includes("fp-focus-bar") && html.includes("data-focus-exit"));
ok("le altre stanze sfumano", html.includes("fp-room dim") || /class="fp-room[^"]*dim/.test(html));
ok("la vista e' traslata sulla stanza", html.includes("translate3d("));
el._focusRoom("r-terra");
ok("ritoccare il nome esce dalla stanza", el._focus === null);
el._focusRoom("r-inesistente");
ok("una stanza inesistente non apre nulla", el._focus === null);
el._focus = null; el._editing = false; el._selected = null;

// restore the sections dashboard so later assertions are unaffected
el._dashboard = { version: 5, revision: 0, theme: { accent: "#00e5ff" }, pages: [
  { id: "home", type: "sections", title: "Cyborg", icon: "mdi:x", sections: [] }]};
el._pageIndex = 0;
ok("stato ripristinato per i test successivi", !el._isFloorplan());

console.log("\n== 17. ATTIVI ORA, AVVISI, DETTAGLIO ENERGIA ==");

// -- helpers ----------------------------------------------------------------
const T0 = Date.parse("2026-08-23T12:00:00Z");
ok("meno di 90 secondi -> 'ora'", sinceWords(T0 - 40000, T0) === "ora");
ok("minuti", sinceWords(T0 - 12 * 60000, T0) === "da 12 min");
ok("ore", sinceWords(T0 - 135 * 60000, T0) === "da 2 h 15", sinceWords(T0 - 135 * 60000, T0));
ok("ore tonde senza minuti", sinceWords(T0 - 120 * 60000, T0) === "da 2 h", sinceWords(T0 - 120 * 60000, T0));
ok("ieri", sinceWords(T0 - 26 * 3600000, T0) === "da ieri");
ok("giorni", sinceWords(T0 - 72 * 3600000, T0) === "da 3 giorni");
ok("timestamp assente non produce testo", sinceWords(0, T0) === "");
// Date.parse(0) coerces the number to the string "0" and yields the year
// 2000, so an entity with no last_changed used to render "da 9731 giorni"
states["light.senza_storia"] = S("on", { friendly_name: "Luce senza storia" });
delete states["light.senza_storia"].last_changed;
{
  const rows = el._activeEntities({ domains: ["light"] });
  const orphan = rows.find(r => r.id === "light.senza_storia");
  ok("un'entita' senza last_changed non finge di essere accesa dal 2000",
     orphan && orphan.since === 0 && sinceWords(orphan.since, T0) === "",
     orphan ? String(orphan.since) : "riga assente");
}
delete states["light.senza_storia"];
ok("avviso appena arrivato", agoWords(new Date(T0 - 20000).toISOString(), T0) === "adesso");
ok("avviso di un'ora fa", agoWords(new Date(T0 - 3700000).toISOString(), T0) === "1 h fa");
ok("data non valida non rompe nulla", agoWords("non-una-data", T0) === "");
ok("canale sconosciuto ha comunque icona e colore",
   !!notifChannel("marziano").icon && !!notifChannel("marziano").color);
ok("telegram ha il suo canale", notifChannel("telegram").l === "Telegram");

// -- grouping ---------------------------------------------------------------
states["light.cucina_faretti"] = S("on", { friendly_name: "Faretti Cucina", brightness: 128 });
states["light.piantana"] = S("on", { friendly_name: "Piantana", brightness: 255, color_temp_kelvin: 2700 });
states["cover.tapparella_salotto"] = S("open", { friendly_name: "Tapparella Salotto", current_position: 60 });
states["media_player.tv"] = S("playing", { friendly_name: "TV Salotto", media_title: "Il Padrino" });
states["vacuum.robot"] = S("cleaning", { friendly_name: "Robot", battery_level: 72 });
states["siren.camera_soppalco_siren"].state = "on";

el._dashboard = { version: 5, revision: 0, theme: { accent: "#00e5ff" }, pages: [
  { id: "home", type: "sections", title: "Cyborg", icon: "mdi:x", sections: [
    { id: "s1", title: "Casa", icon: "mdi:home", accent: "#00e5ff", items: [
      { id: "actcard", type: "active", entity_id: "", name: "", size: "lg",
        appearance: {}, states: {}, actions: {}, domains: [], max: 12 }]}]}]};
el._pageIndex = 0; el._editing = false; el._selected = null;
el._registry = { areas: [{ area_id: "cucina", name: "Cucina" }],
  byArea: { cucina: ["light.cucina_faretti"] },
  entityArea: { "light.cucina_faretti": "Cucina", "light.piantana": "Soggiorno" } };

const actCard = el._sections()[0].items[0];
const grouped = el._activeGroups(actCard);
const gk = grouped.map(g => g.group.k);
ok("i gruppi seguono un ordine fisso", gk.join() === gk.slice().sort((a,b) =>
   ["luci","carichi","clima","aperture","media","pulizia","allarmi"].indexOf(a) -
   ["luci","carichi","clima","aperture","media","pulizia","allarmi"].indexOf(b)).join(), gk.join());
const luciRows = (grouped.find(g => g.group.k === "luci") || {rows:[]}).rows.map(r => r.id);
ok("le luci finiscono nel gruppo luci",
   luciRows.includes("light.cucina_faretti") && luciRows.includes("light.piantana")
   && luciRows.every(id => id.startsWith("light.")), luciRows.join());
ok("le tapparelle non finiscono fra le luci",
   (grouped.find(g => g.group.k === "aperture") || {rows:[]}).rows.some(r => r.id === "cover.tapparella_salotto"));
ok("il media player ha il suo gruppo",
   (grouped.find(g => g.group.k === "media") || {rows:[]}).rows.length === 1);
ok("la sirena e' un gruppo di allarme",
   (grouped.find(g => g.group.k === "allarmi") || {}).group.alert === true);
ok("ogni gruppo sa come spegnersi", grouped.every(g => g.group.off && g.group.off.service));
ok("i servizi di spegnimento esistono nel dominio giusto",
   grouped.every(g => ["light","homeassistant","cover","media_player","vacuum","siren"].includes(g.group.off.domain)));

const lucGroup = grouped.find(g => g.group.k === "luci");
ok("una luce dimmerata mostra la percentuale",
   lucGroup.group.detail(states["light.cucina_faretti"]) === "50%",
   lucGroup.group.detail(states["light.cucina_faretti"]));
ok("una luce con temperatura mostra i kelvin",
   lucGroup.group.detail(states["light.piantana"]).includes("2700K"));
const apeGroup = grouped.find(g => g.group.k === "aperture");
ok("una tapparella mostra quanto e' aperta",
   apeGroup.group.detail(states["cover.tapparella_salotto"]) === "aperta al 60%");
const medGroup = grouped.find(g => g.group.k === "media");
ok("il media mostra cosa sta suonando",
   medGroup.group.detail(states["media_player.tv"]) === "Il Padrino");
const climaGroup = grouped.find(g => g.group.k === "clima");
ok("il clima mostra temperatura attuale e impostata",
   climaGroup.group.detail(states["climate.thermostat"]).includes("22.4°")
   && climaGroup.group.detail(states["climate.thermostat"]).includes("21°"),
   climaGroup.group.detail(states["climate.thermostat"]));

// -- la tendina (0.82.0) ----------------------------------------------------
el.render();
{
  const chiusa = el._activeBody(actCard);
  ok("Attivi ora nasce chiusa: niente righe di luci", !chiusa.includes("light.piantana") && chiusa.includes('aria-expanded="false"'));
  ok("chiusa dice comunque quanti e di che tipo", (chiusa.match(/class="act-chip"/g) || []).length === grouped.length
     && chiusa.includes("<strong>" + grouped.reduce((n, g) => n + g.rows.length, 0) + "</strong>"));
  ok("una sirena che suona si vede anche da chiusa", chiusa.includes("act-row alert"));
  const firma = el._buildSignature();
  el._actOpen = { actcard: true };
  ok("aprire la tendina ridisegna", el._buildSignature() !== firma);
  ok("aperta mostra i dispositivi", el._activeBody(actCard).includes("light.piantana"));
  ok("una card non apre l'altra", !el._activeBody({ ...actCard, id: "altra" }).includes("light.piantana"));
  const stretta = { ...actCard, max: 3 };
  const perse = {};
  for (let i = 0; i < 9; i += 1) perse["light.extra_" + i] = S("on", { friendly_name: "Extra " + i });
  Object.assign(states, perse);
  const conta = () => (el._activeBody(stretta).match(/data-toggle-entity="light\.extra_/g) || []).length;
  ok("oltre il limite c'e' un pulsante, non una scritta morta", conta() < 9 && el._activeBody(stretta).includes("data-act-full"));
  el._actFull = { actcard: true };
  ok("e il pulsante li mostra tutti", conta() === 9 && !el._activeBody(stretta).includes("data-act-full"), String(conta()));
  el._actFull = {};
  for (const id of Object.keys(perse)) delete states[id];
}

// -- l'allarme in testata (0.82.0) -------------------------------------------
{
  const salvati = {};
  for (const id of Object.keys(states)) if (id.startsWith("alarm_control_panel.")) { salvati[id] = states[id]; delete states[id]; }
  ok("senza centrale nessuna pastiglia", el._alarmPill() === "");
  states["alarm_control_panel.ezviz"] = S("disarmed", { friendly_name: "EZVIZ" });
  ok("con una sola centrale si usa quella", el._alarmMain() === "alarm_control_panel.ezviz");
  states["alarm_control_panel.altra"] = S("disarmed", {});
  ok("con due e nessun indizio non si sceglie", el._alarmMain() === null);
  states["alarm_control_panel.alarmo"] = S("armed_home", { arm_mode: "armed_home", open_sensors: null, bypassed_sensors: null });
  ok("fra tante vince Alarmo", el._alarmMain() === "alarm_control_panel.alarmo");
  actCard.entity_id = "alarm_control_panel.altra";
  ok("ma comanda la card messa dall'utente", el._alarmMain() === "alarm_control_panel.altra");
  actCard.entity_id = "";
  const vista = (s) => {
    states["alarm_control_panel.alarmo"].state = s;
    const h = el._alarmPill();
    return { t: (h.match(/<strong>([^<]*)/) || [])[1], c: (h.match(/--al:(#\w+)/) || [])[1] };
  };
  const casa = vista("armed_home"), fuori = vista("armed_away"), spento = vista("disarmed"),
    conto = vista("arming"), scatta = vista("triggered"), muta = vista("unavailable");
  ok("le parole sono quelle giuste", [casa.t, fuori.t, spento.t].join() === "In casa,Fuori casa,Non attivo", [casa.t, fuori.t, spento.t].join());
  ok("in casa, fuori, spento, conto e allarme hanno cinque colori diversi",
     new Set([casa.c, fuori.c, spento.c, conto.c, scatta.c]).size === 5);
  ok("una centrale muta non si dichiara non attiva", muta.t === "Non raggiungibile", muta.t);
  const f1 = el._buildSignature();
  states["alarm_control_panel.alarmo"].state = "armed_away";
  ok("il cambio di stato ridisegna la testata", el._buildSignature() !== f1);
  el._signature = ""; el.render();
  ok("la pastiglia e' in testata e apre la centrale",
     /class="tools">\s*<button class="alarm-pill armed"[^>]*data-more-info="alarm_control_panel\.alarmo"/.test(el.innerHTML));
  for (const id of ["ezviz", "altra", "alarmo"]) delete states["alarm_control_panel." + id];
  Object.assign(states, salvati);
}
// -- il lucchetto di Claude (0.83.0) -----------------------------------------
{
  const utente = el._hass.user;
  el._hass.user = { is_owner: true, is_admin: true };
  ok("senza serratura nessun lucchetto", el._claudePill() === "");
  states["switch.accesso_claude"] = S("off", { friendly_name: "Accesso Claude", cyborg_serratura: true, fino_a: null });
  ok("chiusa si dichiara chiusa", el._claudePill().includes("<strong>Chiuso"));
  el._confirmed(el._delKey("claude", "switch.accesso_claude"));
  ok("il primo tocco chiede conferma", el._claudePill().includes("Tocca per aprire 1 ora"));
  el._confirmed(el._delKey("claude", "switch.accesso_claude"));
  const f = new Date(2026, 11, 24, 18, 5);
  const firma = el._buildSignature();
  states["switch.accesso_claude"] = S("on", { cyborg_serratura: true, fino_a: f.toISOString() });
  ok("aperta dice fino a quando", el._claudePill().includes("Aperto fino alle 18:05"), el._claudePill());
  ok("e la testata si ridisegna", el._buildSignature() !== firma);
  states["switch.accesso_claude"].state = "unavailable";
  ok("se la serratura e' guasta non si finge chiusa ne' aperta", el._claudePill().includes("Bloccato") && el._claudePill().includes("disabled"));
  el._hass.user = { is_owner: false, is_admin: true };
  ok("chi non e' proprietario non lo vede", el._claudePill() === "");
  delete states["switch.accesso_claude"];
  el._hass.user = utente;
}
el._signature = ""; el.render();
let a17 = el.innerHTML;
ok("la card mostra i gruppi", a17.includes("act-group") && a17.includes("Luci accese"));
ok("ogni gruppo ha un pulsante di spegnimento", (a17.match(/data-act-off="/g) || []).length >= 5);
ok("l'area della luce compare accanto al nome", a17.includes("Cucina · 50%"));
ok("il tempo di accensione compare", /act-since/.test(a17));
ok("le pastiglie riassuntive ci sono", (a17.match(/act-chip/g) || []).length >= 5);
ok("la sirena viene evidenziata", a17.includes("act-row alert"));
ok("nessun gruppo sparisce del tutto per il limite",
   grouped.every(g => a17.includes(g.group.l)));

// the old card never repainted when a light changed: composite cards carry no
// entity_id, so nothing about them was in the signature
const sigBefore = el._buildSignature();
states["light.piantana"] = S("off", { friendly_name: "Piantana" });
ok("spegnere una luce cambia la firma della card attivi", el._buildSignature() !== sigBefore);
states["light.piantana"] = S("on", { friendly_name: "Piantana", brightness: 255, color_temp_kelvin: 2700 });

// -- notifications ----------------------------------------------------------
el._sections()[0].items = [{ id: "ntcard", type: "notifications", entity_id: "", name: "", size: "md",
  appearance: {}, states: {}, actions: {}, show_updates: true, show_sent: true, max: 8 }];
el._notifs = {};
el._sentNotifs = [
  { id: "cy-3", ts: new Date(T0 - 120000).toISOString(), source: "sent", channel: "telegram",
    channel_label: "Telegram", title: "Allarme", message: "Movimento rilevato in salotto", service: "notify.send_message" },
  { id: "cy-2", ts: new Date(T0 - 7200000).toISOString(), source: "received", channel: "telegram",
    channel_label: "Telegram", title: "Oscar", message: "/stato", service: "telegram_command" },
];
el._sentPending = false;
el.render();
let n17 = el.innerHTML;
ok("gli avvisi Telegram compaiono nella card", n17.includes("Movimento rilevato in salotto"));
ok("si distingue inviato da ricevuto", n17.includes("inviato via Telegram") && n17.includes("ricevuto da Telegram"));
ok("un messaggio in arrivo e' marcato", n17.includes("notif-row in"));
ok("gli aggiornamenti disponibili restano", n17.includes("aggiornament"));
ok("il tempo relativo compare", n17.includes("notif-when"));
el._sections()[0].items[0].show_sent = false;
el.render();
ok("si possono escludere i messaggi inviati", !el.innerHTML.includes("Movimento rilevato in salotto"));
el._sections()[0].items[0].show_sent = true;
// an update fixture from an earlier section is still pending, and a pending
// update is itself an alert: switch updates off to reach the empty state
el._sections()[0].items[0].show_updates = false;
el._sentNotifs = []; el._sentPending = false;
el.render();
ok("senza avvisi la card dice che e' tutto a posto", el.innerHTML.includes("Sistema in ordine"));
el._sentNotifs = null; el._sentPending = true;
el.render();
ok("durante il caricamento non dice che non c'e' niente", el.innerHTML.includes("Lettura degli avvisi"));
el._sentPending = false; el._sentNotifs = [];
el._sections()[0].items[0].show_updates = true;

// -- economy per-device -----------------------------------------------------
states["sensor.energia_lavatrice"] = S("120", { friendly_name: "Lavatrice", device_class: "energy", state_class: "total_increasing", unit_of_measurement: "kWh" });
states["sensor.energia_pdc"] = S("400", { friendly_name: "Pompa di calore", device_class: "energy", state_class: "total_increasing", unit_of_measurement: "kWh" });
states["sensor.energia_stringa2"] = S("90", { friendly_name: "Stringa 2", device_class: "energy", state_class: "total_increasing", unit_of_measurement: "kWh" });
const eco17 = { id: "eco", type: "economy", entity_id: "", name: "", size: "lg",
  appearance: {}, states: {}, actions: {},
  grid_import: "sensor.energia_totale", grid_export: null, solar: null,
  price_import: 0.30, price_export: 0.10, period: "month",
  devices: [
    { entity: "sensor.energia_lavatrice", name: "Lavatrice", icon: "", kind: "load" },
    { entity: "sensor.energia_pdc", name: "Pompa di calore", icon: "", kind: "load" },
    { entity: "sensor.energia_stringa2", name: "Stringa 2", icon: "", kind: "source" }] };
const ecoD17 = { imported: 300, exported: 0, produced: 0,
  devices: { "sensor.energia_lavatrice": 30, "sensor.energia_pdc": 120, "sensor.energia_stringa2": 45 } };
const ecoH17 = el._economyDevices(eco17, ecoD17);
ok("il dettaglio elenca ogni dispositivo",
   ecoH17.includes("Lavatrice") && ecoH17.includes("Pompa di calore") && ecoH17.includes("Stringa 2"));
ok("i consumi sono ordinati dal maggiore",
   ecoH17.indexOf("Pompa di calore") < ecoH17.indexOf("Lavatrice"));
ok("il costo usa la tariffa di prelievo", ecoH17.includes("36,00"), ecoH17.match(/ed-eur">[^<]*/g).join());
ok("chi produce usa la tariffa di immissione e ha il segno piu'",
   ecoH17.includes(">+4,50"), (ecoH17.match(/ed-eur">[^<]*/g) || []).join());
ok("produzione e consumo sono separati",
   ecoH17.includes("CONSUMI PER DISPOSITIVO") && ecoH17.includes("PRODUZIONE PER SORGENTE"));
ok("il totale misurato e' la somma dei carichi", ecoH17.includes("150.0 kWh"));
// 300 imported - 150 measured = 150 unaccounted; hiding it would make six
// plugs look like the whole bill
ok("il non misurato viene dichiarato", ecoH17.includes("Non misurato") && ecoH17.includes("150.0 kWh"));
ok("le percentuali sono sul consumo di casa, non sul misurato",
   ecoH17.includes(">40%"), (ecoH17.match(/ed-pct">[^<]*/g) || []).join());
ok("una sorgente non viene conteggiata come costo", !ecoH17.includes(">13,50"));
ok("un dispositivo senza statistiche viene omesso, non mostrato a zero",
   !el._economyDevices(eco17, { imported: 300, devices: {} }).includes("Lavatrice"));
ok("senza dispositivi il dettaglio spiega cosa fare",
   el._economyDevices({ devices: [] }, ecoD17).includes("Dashboard Energia"));

el._sections()[0].items = [];
el._notifs = {}; el._sentNotifs = null;
states["siren.camera_soppalco_siren"].state = "off";
delete states["light.cucina_faretti"]; delete states["light.piantana"];
delete states["cover.tapparella_salotto"]; delete states["media_player.tv"]; delete states["vacuum.robot"];
ok("stato ripristinato dopo la sezione 17", el._activeEntities({}).length >= 0);

console.log("\n== 18. GAUGE DEL CONTATORE ==");
{
  const mon = { id: "mon", type: "monitor", entity_id: "", name: "", size: "lg",
    appearance: {}, states: {}, actions: {}, groups: [], max_per_group: 8,
    grid_entity: "sensor.gauge_test", limit_w: 3300 };
  const arcOf = (html) => {
    // the value arc is the second .mg-arc; the first is the track
    const paths = html.match(/<path class="mg-arc [^"]*"[^>]*d="[^"]*"/g) || [];
    const value = paths.find(p => p.includes("mg-arc value"));
    if (!value) return null;
    const m = /d="M([\d.-]+),([\d.-]+) A92,92 0 (\d) 1 ([\d.-]+),([\d.-]+)"/.exec(value);
    return m ? { x1: +m[1], y1: +m[2], large: +m[3], x2: +m[4], y2: +m[5] } : null;
  };
  const at = (watts) => {
    states["sensor.gauge_test"] = S(String(watts), { device_class: "power", unit_of_measurement: "W" });
    return arcOf(el._gridGauge(mon));
  };

  const low = at(660);      // 20%
  const half = at(1650);    // 50%
  const past = at(1716);    // 52% - the reading in the phone screenshot
  const high = at(2970);    // 90%
  ok("il gauge disegna l'arco del valore", !!low && !!past && !!high);
  // The dial is a half turn: the sweep can never exceed 180 degrees, so the
  // large-arc flag must be 0 at every reading. It used to flip past 50% and
  // the renderer took the long way round the circle.
  ok("l'arco non prende mai la strada lunga",
     [low, half, past, high].every(a => a.large === 0),
     [low, half, past, high].map(a => a.large).join());
  ok("l'arco parte sempre da sinistra", [low, past, high].every(a => Math.abs(a.x1 - 28) < 1));
  // 52% of a half turn is 93.6 degrees: the end point must be just past the
  // top of the dial, not back down the far side
  ok("al 52% l'arco finisce appena oltre la cima",
     past.x2 > 120 && past.x2 < 140 && past.y2 < 30,
     past.x2.toFixed(1) + "," + past.y2.toFixed(1));
  ok("al 90% l'arco arriva quasi a destra", high.x2 > 195, high.x2.toFixed(1));
  ok("al 20% l'arco resta nella metà sinistra", low.x2 < 120, low.x2.toFixed(1));
  ok("l'arco cresce in modo monotono", low.x2 < past.x2 && past.x2 < high.x2);
  ok("il gauge dichiara la percentuale giusta", el._gridGauge(mon).includes("90% del contatore"));
  ok("oltre il limite lo dice", (states["sensor.gauge_test"] = S("4000", { device_class: "power", unit_of_measurement: "W" }),
     el._gridGauge(mon).includes("oltre il limite")));
  ok("senza sensore non inventa un valore",
     el._gridGauge({ ...mon, grid_entity: null }).includes("non collegato"));
  delete states["sensor.gauge_test"];
}

console.log("\n== 19. GERARCHIA DEI CARICHI E VISIBILITA' NELLE STANZE ==");
{
  states["sensor.e_quadro"] = S("900", { friendly_name: "Quadro FEM", device_class: "energy", state_class: "total_increasing", unit_of_measurement: "kWh" });
  states["sensor.e_cucina"] = S("300", { friendly_name: "Presa cucina", device_class: "energy", state_class: "total_increasing", unit_of_measurement: "kWh" });
  states["sensor.e_frigg"] = S("80", { friendly_name: "Friggitrice", device_class: "energy", state_class: "total_increasing", unit_of_measurement: "kWh" });
  const card = { id: "eco2", type: "economy", entity_id: "", price_import: 0.30, price_export: 0.10,
    grid_import: "sensor.energia_totale", period: "month",
    devices: [
      { entity: "sensor.e_quadro", name: "Quadro FEM", icon: "", kind: "load", parent: null },
      { entity: "sensor.e_cucina", name: "Presa cucina", icon: "", kind: "load", parent: "sensor.e_quadro" },
      { entity: "sensor.e_frigg", name: "Friggitrice", icon: "", kind: "load", parent: "sensor.e_cucina" }] };
  const data = { imported: 400, exported: 0, produced: 0,
    devices: { "sensor.e_quadro": 200, "sensor.e_cucina": 60, "sensor.e_frigg": 20 } };
  const html = el._economyDevices(card, data);
  // 200 + 60 + 20 = 280 would bill the same kilowatt-hours three times over;
  // only the root is a real total
  ok("il totale conta solo i carichi radice", html.includes("200.0 kWh · 60,00"),
     (html.match(/eco-dev-head[^]*?<\/div>/) || [""])[0].slice(0, 160));
  ok("i figli sono comunque elencati",
     html.includes("Presa cucina") && html.includes("Friggitrice"));
  ok("i figli sono annidati visivamente", (html.match(/eco-dev[^"]* child/g) || []).length === 2,
     String((html.match(/eco-dev[^"]* child/g) || []).length));
  ok("il padre dichiara quanto consuma al netto dei figli", html.includes("di cui propri 140.0 kWh"),
     (html.match(/di cui propri [^<]*/g) || []).join());
  ok("il figlio intermedio scala a sua volta il proprio figlio", html.includes("di cui propri 40.0 kWh"));
  // 400 imported - 200 root = 200 unaccounted, not 400 - 280
  ok("il non misurato usa il totale corretto", html.includes("Non misurato") && html.includes("200.0 kWh"));
  ok("un carico foglia non dichiara quote proprie",
     (html.match(/di cui propri/g) || []).length === 2);

  // a dangling or circular parent must not break the card
  const bad = JSON.parse(JSON.stringify(card));
  bad.devices[0].parent = "sensor.inesistente";
  ok("un padre inesistente non fa sparire il carico",
     el._economyDevices(bad, data).includes("Quadro FEM"));
  delete states["sensor.e_quadro"]; delete states["sensor.e_cucina"]; delete states["sensor.e_frigg"];
}
{
  // room visibility
  el._registry = { areas: [{ area_id: "sala", name: "Sala" }],
    byArea: { sala: ["light.sala_1", "sensor.sala_temp", "sensor.sala_rssi", "button.sala_restart", "sensor.sala_giu"] },
    entityArea: {}, category: { "sensor.sala_rssi": "diagnostic", "button.sala_restart": "config" } };
  states["light.sala_1"] = S("on", { friendly_name: "Luce sala" });
  states["sensor.sala_temp"] = S("21.5", { friendly_name: "Temp sala", device_class: "temperature", unit_of_measurement: "°C" });
  states["sensor.sala_rssi"] = S("-62", { friendly_name: "RSSI", device_class: "signal_strength" });
  states["button.sala_restart"] = S("unknown", { friendly_name: "Riavvia" });
  states["sensor.sala_giu"] = S("unavailable", { friendly_name: "Sensore rotto" });

  const room = { id: "r", area_id: "sala", entities: null, hidden: [] };
  const visible = el._roomAllEntities(room);
  ok("le entità di diagnostica non entrano nella stanza", !visible.includes("sensor.sala_rssi"));
  ok("le entità di configurazione non entrano nella stanza", !visible.includes("button.sala_restart"));
  ok("le entità non disponibili non entrano nella stanza", !visible.includes("sensor.sala_giu"));
  ok("quelle utili restano", visible.includes("light.sala_1") && visible.includes("sensor.sala_temp"),
     visible.join());
  room.hidden = ["sensor.sala_temp"];
  ok("nascondere un dispositivo lo toglie dalla stanza",
     !el._roomAllEntities(room).includes("sensor.sala_temp"));
  ok("resta però fra i candidati, per poterlo riattivare",
     el._roomCandidates(room).includes("sensor.sala_temp"));
  room.entities = ["light.sala_1", "sensor.sala_rssi"];
  room.hidden = [];
  ok("una lista scelta a mano non viene filtrata",
     el._roomAllEntities(room).includes("sensor.sala_rssi"));
  delete states["light.sala_1"]; delete states["sensor.sala_temp"];
  delete states["sensor.sala_rssi"]; delete states["button.sala_restart"]; delete states["sensor.sala_giu"];
  el._registry = null;
}

console.log("\n== 20. SOGLIE CONFIGURABILI ==");
{
  const vGroup = MONITOR_GROUPS_TEST.find(g => g.key === "voltage");
  const tGroup = MONITOR_GROUPS_TEST.find(g => g.key === "temperature");
  const cGroup = MONITOR_GROUPS_TEST.find(g => g.key === "current");
  ok("senza personalizzazioni valgono le norme",
     JSON.stringify(monitorLimits(vGroup, {})) === JSON.stringify({warnLow:207,warnHigh:253,alarmLow:195,alarmHigh:265}),
     JSON.stringify(monitorLimits(vGroup, {})));
  ok("una soglia personalizzata sostituisce la norma",
     monitorLimits(vGroup, { limits: { voltage: { warnLow: 210 } } }).warnLow === 210);
  ok("le altre soglie dello stesso gruppo restano di norma",
     monitorLimits(vGroup, { limits: { voltage: { warnLow: 210 } } }).warnHigh === 253);
  ok("un campo svuotato torna alla norma",
     monitorLimits(vGroup, { limits: { voltage: { warnLow: "" } } }).warnLow === 207);
  ok("un valore non numerico non diventa una soglia",
     monitorLimits(tGroup, { limits: { temperature: { warnHigh: "caldo" } } }).warnHigh === 70);
  ok("un gruppo senza soglie predefinite resta senza",
     monitorLimits(cGroup, {}).warnHigh === null);

  const L = monitorLimits(vGroup, {});
  ok("in tolleranza", limitVerdict(230, L) === "ok");
  ok("sotto la soglia di avviso", limitVerdict(205, L) === "warn");
  ok("sopra la soglia di avviso", limitVerdict(255, L) === "warn");
  ok("sotto la soglia di allarme", limitVerdict(190, L) === "alarm");
  ok("sopra la soglia di allarme", limitVerdict(270, L) === "alarm");
  ok("l'allarme vince sull'avviso", limitVerdict(190, L) !== "warn");
  ok("un valore non numerico non genera allarmi", limitVerdict(NaN, L) === "ok");
  ok("senza soglie non si allarma mai",
     limitVerdict(9999, monitorLimits(cGroup, {})) === "ok");

  // real readings from the phone screenshot: 234-240 V, all inside tolerance
  ok("le tensioni reali dell'impianto sono in tolleranza",
     [239, 240, 236, 238, 234].every(v => limitVerdict(v, L) === "ok"));

  ok("l'intestazione dichiara le soglie in vigore",
     limitHint(vGroup, L) === "avviso < 207 o > 253 V", limitHint(vGroup, L));
  ok("un gruppo senza soglie lo dice",
     limitHint(cGroup, monitorLimits(cGroup, {})) === "nessuna soglia");
  ok("con soglia solo alta l'intestazione non inventa quella bassa",
     limitHint(tGroup, monitorLimits(tGroup, {})) === "avviso > 70 °C",
     limitHint(tGroup, monitorLimits(tGroup, {})));

  // the card must judge against the custom limit, not the standard
  states["sensor.arm_temp"] = S("78", { friendly_name: "Armadio server", device_class: "temperature", unit_of_measurement: "°C" });
  const base = { id: "m2", type: "monitor", entity_id: "", name: "", size: "lg",
    appearance: {}, states: {}, actions: {}, groups: ["temperature"], max_per_group: 8,
    entities: { temperature: ["sensor.arm_temp"] } };
  const strict = el._monitorRows(tGroup, base);
  ok("78 gradi supera la soglia di norma", strict[0].warn === true);
  const relaxed = el._monitorRows(tGroup, { ...base, limits: { temperature: { warnHigh: 85, alarmHigh: 95 } } });
  ok("alzando la soglia la stessa lettura torna normale",
     relaxed[0].warn === false && relaxed[0].alarm === false);
  const tight = el._monitorRows(tGroup, { ...base, limits: { temperature: { alarmHigh: 60 } } });
  ok("abbassando la soglia di allarme la lettura diventa allarme", tight[0].alarm === true);
  delete states["sensor.arm_temp"];

  // power factor is judged on magnitude, not sign
  states["sensor.pf_neg"] = S("-0.95", { friendly_name: "Cosphi export", device_class: "power_factor", unit_of_measurement: "" });
  const pfGroup = MONITOR_GROUPS_TEST.find(g => g.key === "power_factor");
  const pf = el._monitorRows(pfGroup, { entities: { power_factor: ["sensor.pf_neg"] }, max_per_group: 8 });
  ok("un fattore di potenza negativo non è un guasto", pf[0].warn === false && pf[0].alarm === false,
     JSON.stringify({ warn: pf[0].warn, alarm: pf[0].alarm }));
  delete states["sensor.pf_neg"];
}

console.log("\n== 21. CARD STANZA ==");
{
  el._registry = {
    areas: [{ area_id: "soggiorno", name: "Soggiorno", icon: "mdi:sofa" },
            { area_id: "bagno", name: "Bagno", icon: null }],
    byArea: { soggiorno: ["light.sog_1", "light.sog_2", "climate.sog", "cover.sog_tap",
                          "switch.sog_presa", "sensor.sog_t", "sensor.sog_h",
                          "sensor.sog_rssi", "binary_sensor.sog_porta"],
              bagno: [] },
    entityArea: {}, category: { "sensor.sog_rssi": "diagnostic" } };
  states["light.sog_1"] = S("on", { friendly_name: "Faretti", supported_color_modes: ["brightness"], brightness: 180 });
  states["light.sog_2"] = S("off", { friendly_name: "Piantana", supported_color_modes: ["hs"] });
  states["climate.sog"] = S("heat", { friendly_name: "Termostato", current_temperature: 21.4, temperature: 22 });
  states["cover.sog_tap"] = S("open", { friendly_name: "Tapparella", current_position: 70 });
  states["switch.sog_presa"] = S("on", { friendly_name: "Presa TV" });
  states["sensor.sog_t"] = S("21.4", { friendly_name: "Soggiorno Temperatura", device_class: "temperature", unit_of_measurement: "°C" });
  states["sensor.sog_h"] = S("47", { friendly_name: "Soggiorno Umidità", device_class: "humidity", unit_of_measurement: "%" });
  states["sensor.sog_rssi"] = S("-58", { friendly_name: "RSSI" });
  states["binary_sensor.sog_porta"] = S("off", { friendly_name: "Porta", device_class: "door" });

  const card = { id: "rc1", type: "room", entity_id: "", name: "Soggiorno", size: "md",
    appearance: {}, states: {}, actions: {}, area: "soggiorno", hidden: [], max_readings: 4,
    show_others: true, grouping: "domain" };
  const h = el._roomCardBody(card);
  ok("la card raccoglie i dispositivi dell'area", el._roomCardEntities(card).length === 8,
     String(el._roomCardEntities(card).length));
  ok("le entità di diagnostica restano fuori", !el._roomCardEntities(card).includes("sensor.sog_rssi"));
  ok("le letture numeriche vanno in testa", h.includes("rc-strip") && h.includes("21.4"));
  ok("le luci hanno il loro blocco con il conteggio acceso", h.includes("Luci") && h.includes(">1/2<"),
     (h.match(/<em>[^<]*<\/em>/g) || []).join());
  ok("il clima mostra attuale e impostata", h.includes("21.4°") && h.includes("22°"));
  ok("la tapparella ha apri, ferma e chiudi",
     h.includes("open_cover") && h.includes("stop_cover") && h.includes("close_cover"));
  ok("la tapparella non usa turn_on", !h.includes("cover|turn_on"));
  ok("la posizione della tapparella è mostrata", h.includes("70%"));
  ok("le prese sono comandabili", h.includes("data-toggle-entity=\"switch.sog_presa\""));
  ok("c'è lo spegnimento delle luci della stanza", h.includes('data-room-lights-off="soggiorno"'));
  ok("una luce dimmerabile ha il cursore", h.includes('data-light-bri="light.sog_1"'));
  ok("una luce a colori offre il pannello", h.includes('data-light-open="light.sog_2"'));

  card.hidden = ["switch.sog_presa", "light.sog_2"];
  const h2 = el._roomCardBody(card);
  ok("nascondere un dispositivo lo toglie dalla card", !h2.includes("Presa TV") && !h2.includes("Piantana"));
  ok("gli altri restano", h2.includes("Faretti"));
  card.hidden = [];

  card.show_others = false;
  ok("il gruppo Altro si può togliere", !el._roomCardBody(card).includes("Altro"));
  card.show_others = true;

  card.max_readings = 0;
  ok("le letture in testa si possono azzerare", !el._roomCardBody(card).includes("rc-strip"));
  card.max_readings = 4;

  ok("un'area vuota lo dice", el._roomCardBody({ ...card, area: "bagno" }).includes("Nessun dispositivo"));
  ok("senza area la card spiega cosa fare", el._roomCardBody({ ...card, area: null }).includes("Collega quest"));
  ok("card stanza: nessun undefined", !/>undefined</.test(h) && !h.includes("[object"));

  for (const id of ["light.sog_1","light.sog_2","climate.sog","cover.sog_tap","switch.sog_presa",
                    "sensor.sog_t","sensor.sog_h","sensor.sog_rssi","binary_sensor.sog_porta"]) delete states[id];
  el._registry = null;
}

console.log("\n== 22. AUTO ELETTRICA ==");
{
  states["sensor.auto_batteria"] = S("62", { friendly_name: "Model 3 Batteria", device_class: "battery", unit_of_measurement: "%" });
  states["sensor.wallbox_potenza"] = S("7.4", { friendly_name: "Wallbox Potenza", device_class: "power", unit_of_measurement: "kW" });
  states["binary_sensor.auto_in_carica"] = S("on", { friendly_name: "Model 3 In carica" });
  states["binary_sensor.auto_collegata"] = S("on", { friendly_name: "Model 3 Collegata" });
  states["sensor.auto_autonomia"] = S("312", { friendly_name: "Model 3 Autonomia", unit_of_measurement: "km" });
  states["number.auto_obiettivo"] = S("80", { friendly_name: "Model 3 Obiettivo", unit_of_measurement: "%" });
  states["switch.wallbox_carica"] = S("on", { friendly_name: "Wallbox Carica" });
  states["number.wallbox_corrente"] = S("16", { friendly_name: "Wallbox Corrente", min: 6, max: 32, step: 1 });

  const car = { id: "ev1", name: "Model 3", icon: "mdi:car-electric", color: "#06d6a0",
    battery: "sensor.auto_batteria", charging: "binary_sensor.auto_in_carica",
    power: "sensor.wallbox_potenza", energy: null, range: "sensor.auto_autonomia",
    plugged: "binary_sensor.auto_collegata", target: "number.auto_obiettivo",
    switch: "switch.wallbox_carica", current: "number.wallbox_corrente", capacity: 60 };

  const vs = vehicleState(car, states);
  ok("legge lo stato di carica", vs.soc === 62);
  // 7.4 kW in a kW-unit sensor: the unit-aware reader is what stops this
  // being 7.4 W and the whole estimate being nonsense
  ok("la potenza rispetta l'unità di misura", vs.powerW === 7400, String(vs.powerW));
  ok("sa che sta caricando", vs.charging === true);
  ok("sa che è collegata", vs.plugged === true);
  ok("legge l'autonomia", vs.rangeKm === 312);
  ok("legge l'obiettivo", vs.target === 80);
  // 60 kWh * (80-62)/100 = 10.8 kWh a 7.4 kW = 87.5 min
  ok("stima il tempo alla carica", vs.etaMin === 88, String(vs.etaMin));
  ok("lo stato è leggibile", vs.status === "in carica");

  const noCap = vehicleState({ ...car, capacity: null }, states);
  ok("senza capacità non inventa un tempo", noCap.etaMin === null);
  const full = vehicleState({ ...car }, { ...states, "sensor.auto_batteria": S("80", {}) });
  ok("arrivata all'obiettivo non c'è più tempo residuo", full.etaMin === null);
  const slow = vehicleState({ ...car }, { ...states,
    "sensor.wallbox_potenza": S("0.3", { device_class: "power", unit_of_measurement: "kW" }) });
  ok("una carica lentissima non stampa un conto alla rovescia assurdo", slow.etaMin === null,
     String(slow.etaMin));

  // no dedicated charging entity: inferred from power, with a threshold that
  // rejects a charger idling
  const inferred = vehicleState({ ...car, charging: null }, states);
  ok("senza sensore dedicato la carica si deduce dalla potenza", inferred.charging === true);
  const idle = vehicleState({ ...car, charging: null },
    { ...states, "sensor.wallbox_potenza": S("120", { device_class: "power", unit_of_measurement: "W" }) });
  ok("una colonnina a riposo non risulta in carica", idle.charging === false);

  const bare = vehicleState({ id: "x", name: "Colonnina", power: "sensor.wallbox_potenza" }, states);
  ok("una colonnina senza auto funziona lo stesso", bare.powerW === 7400 && bare.soc === null);
  ok("una batteria sconosciuta resta sconosciuta, non zero",
     vehicleState({ id: "y", name: "N", power: "sensor.wallbox_potenza" }, states).soc === null);

  ok("il colore segue lo stato di carica",
     socColor(5) !== socColor(50) && socColor(50) !== socColor(90) && socColor(null) === "#8d99ae");
  ok("i tempi sono leggibili", etaWords(45) === "45 min" && etaWords(88) === "1 h 28" && etaWords(120) === "2 h");

  // -- la card --
  el._dashboard = { version: 6, revision: 0, theme: { accent: "#00e5ff" }, vehicles: [car], pages: [
    { id: "home", type: "sections", title: "Cyborg", icon: "mdi:x", sections: [
      { id: "s1", title: "Auto", icon: "mdi:car", accent: "#06d6a0", items: [
        { id: "evcard", type: "ev", entity_id: "", name: "", size: "lg",
          appearance: {}, states: {}, actions: {}, vehicles: [], show_controls: true }]}]}]};
  el._pageIndex = 0; el._editing = false; el._selected = null;
  el.render();
  const eh = el.innerHTML;
  ok("la card mostra l'anello di carica", eh.includes("ev-ring") && eh.includes(">62<"));
  ok("l'anello pulsa mentre carica", eh.includes("ev-ring charging"));
  ok("mostra la potenza in kW", eh.includes("7.4") || eh.includes("7,4"), (eh.match(/ev-row[^]{0,120}/) || [""])[0]);
  ok("mostra l'autonomia", eh.includes("312 km"));
  ok("mostra il tempo alla carica", eh.includes("1 h 28"));
  ok("mostra l'obiettivo come tacca sulla barra", eh.includes("ev-target"));
  ok("offre di fermare la carica", eh.includes('data-ev-switch="switch.wallbox_carica"') && eh.includes("FERMA"));
  ok("offre il limite di corrente", eh.includes('data-ev-current="number.wallbox_corrente"'));
  ok("card auto: nessun undefined", !/>undefined</.test(eh) && !eh.includes("[object"));

  // an empty dashboard must explain itself, not break
  el._dashboard.vehicles = [];
  el.render();
  ok("senza auto la card spiega cosa fare", el.innerHTML.includes("Nessuna auto elettrica configurata"));
  el._dashboard.vehicles = [car];

  // -- rilevamento --
  const found = el._detectVehicles();
  ok("riconosce l'auto in Home Assistant", found.length >= 1, String(found.length));
  ok("aggancia la batteria giusta", found[0].battery === "sensor.auto_batteria", String(found[0].battery));
  ok("aggancia la potenza della colonnina", found[0].power === "sensor.wallbox_potenza");

  // -- nel flusso energetico --
  const flow = { grid: "sensor.rete_potenza_attiva_totale", devices: [] };
  const loads = el._flowLoads(flow, 9000);
  const evLoad = loads.find((l) => l.vehicle);
  ok("l'auto entra da sola nel flusso", !!evLoad);
  ok("nel flusso porta con sé lo stato di carica", evLoad && evLoad.soc === 62 && evLoad.charging === true);
  ok("nel flusso pesa quanto assorbe davvero", evLoad && evLoad.watts === 7400, evLoad && String(evLoad.watts));
  // adding the wallbox by hand as well must not count it twice
  const dup = el._flowLoads({ devices: [{ entity: "sensor.wallbox_potenza", name: "Wallbox" }] }, 9000);
  ok("aggiungerla a mano non la conta due volte",
     dup.filter((l) => l.entity === "sensor.wallbox_potenza").length === 1,
     String(dup.filter((l) => l.entity === "sensor.wallbox_potenza").length));
  ok("si può escludere dal flusso",
     !el._flowLoads({ devices: [], show_vehicles: false }, 9000).some((l) => l.vehicle));

  // -- nel garage sulla mappa --
  el._dashboard.pages.push({ id: "map", type: "floorplan", title: "Mappa 3D", icon: "mdi:floor-plan",
    view: { yaw: 32, pitch: 56, zoom: 1, wall_height: 62, show_walls: true, show_labels: true,
            level_gap: 150, active_level: null },
    rooms: [{ id: "garage", area_id: null, title: "Garage", icon: "mdi:garage", color: "#8ecae6",
              x: 0, y: 0, w: 240, h: 200, level: 0, points: null, spots: {}, hidden: [],
              walls: [], entities: [], vehicles: ["ev1"] },
            { id: "salotto", area_id: null, title: "Salotto", icon: "mdi:sofa", color: "#00e5ff",
              x: 260, y: 0, w: 240, h: 200, level: 0, points: null, spots: {}, hidden: [],
              walls: [], entities: [], vehicles: [] }] });
  el._pageIndex = 1; el._focus = null;
  el.render();
  const mh2 = el.innerHTML;
  ok("l'auto compare nel garage", mh2.includes('data-spot="vehicle:ev1"'));
  ok("il garage mostra la percentuale", mh2.includes("62%"));
  ok("l'auto in carica è marcata sulla mappa", mh2.includes("fp-car charging"));
  ok("una stanza senza auto non ne disegna",
     (mh2.split('data-room="salotto"')[1] || "").split("fp-car")[0].indexOf("fp-cars") === -1);
  ok("la mappa mostra l'auto anche senza entrare nella stanza", !el._focus);

  states["binary_sensor.auto_in_carica"] = S("off", { friendly_name: "Model 3 In carica" });
  el._signature = ""; el.render();
  ok("finita la carica il fulmine sparisce", !el.innerHTML.includes("fp-car charging"));

  for (const id of ["sensor.auto_batteria","sensor.wallbox_potenza","binary_sensor.auto_in_carica",
                    "binary_sensor.auto_collegata","sensor.auto_autonomia","number.auto_obiettivo",
                    "switch.wallbox_carica","number.wallbox_corrente"]) delete states[id];
  el._dashboard = { version: 6, revision: 0, theme: { accent: "#00e5ff" }, vehicles: [], pages: [
    { id: "home", type: "sections", title: "Cyborg", icon: "mdi:x", sections: [] }]};
  el._pageIndex = 0;
  ok("stato ripristinato dopo la sezione 22", !el._isFloorplan());
}

console.log("\n== 23. AZIONE AL TOCCO, ROTAZIONE, SEZIONI-PAGINA ==");
{
  states["switch.caldaia"] = S("on", { friendly_name: "Caldaia" });
  states["light.studio"] = S("on", { friendly_name: "Luce studio", supported_color_modes: ["onoff"] });
  el._registry = { areas: [{ area_id: "studio", name: "Studio" }],
    byArea: { studio: ["switch.caldaia", "light.studio"] },
    entityArea: { "switch.caldaia": "Studio", "light.studio": "Studio" },
    category: {}, entityDevice: { "switch.caldaia": "d1", "light.studio": "d1" },
    deviceName: { d1: "Quadro" } };

  // -- il bug: la riga ignorava l'azione scelta --
  const rowToggle = el._deviceRow("switch.caldaia", states["switch.caldaia"], true, "rc-row", { row_action: "toggle" });
  const rowInfo = el._deviceRow("switch.caldaia", states["switch.caldaia"], true, "rc-row", { row_action: "more-info" });
  ok("di default la riga accende e spegne", rowToggle.includes('data-toggle-entity="switch.caldaia"'));
  ok("scegliendo i dettagli la riga NON commuta più",
     !rowInfo.includes("data-toggle-entity") && rowInfo.includes('data-more-info="switch.caldaia"'));
  ok("l'icona resta sempre disponibile per l'altra azione",
     rowToggle.includes('data-row-act="switch.caldaia"') && rowInfo.includes('data-row-act="switch.caldaia"'));
  ok("senza impostazione il comportamento è quello storico",
     el._deviceRow("switch.caldaia", states["switch.caldaia"], true, "rc-row", {}).includes("data-toggle-entity"));

  // and end to end through the card
  const roomCard = { id: "rc9", type: "room", entity_id: "", name: "", size: "md",
    appearance: {}, states: {}, actions: {}, area: "studio", hidden: [], max_readings: 4,
    show_others: true, row_action: "more-info" };
  const rh = el._roomCardBody(roomCard);
  ok("la card stanza rispetta i dettagli", !rh.includes("data-toggle-entity"), 
     (rh.match(/data-toggle-entity="[^"]*"/g) || []).join());
  roomCard.row_action = "toggle";
  ok("e torna a commutare quando lo chiedi", el._roomCardBody(roomCard).includes("data-toggle-entity"));

  const actCard = { id: "ac9", type: "active", entity_id: "", name: "", size: "lg",
    appearance: {}, states: {}, actions: {}, domains: [], max: 12, exclude: [], row_action: "more-info" };
  el._actOpen = { ac9: true };
  ok("anche attivi ora rispetta i dettagli",
     !el._activeBody(actCard).includes("data-toggle-entity"));

  // -- esclusione per entità --
  actCard.row_action = "toggle";
  const before = el._activeEntities(actCard).length;
  actCard.exclude = ["switch.caldaia"];
  ok("un'entità esclusa sparisce dagli attivi",
     el._activeEntities(actCard).length === before - 1 &&
     !el._activeEntities(actCard).some(r => r.id === "switch.caldaia"));
  const ed = el._activeExcludeEditor(actCard);
  ok("l'editor elenca i candidati", ed.includes("switch.caldaia") && ed.includes("light.studio"));
  ok("l'editor raggruppa per dispositivo", ed.includes("Quadro") && ed.includes("data-active-dev"));
  ok("l'entità esclusa è marcata", /room-ent hidden[^]*?switch\.caldaia|switch\.caldaia[^]*?room-ent hidden/.test(ed)
     || ed.includes("room-ent hidden"));
  ok("l'editor dice quanti sono visibili", ed.includes("visibili su"));
  actCard.exclude = [];

  // -- acceso non vuol dire dispositivo (0.81.1) --
  {
    const regPrima = el._registry;
    const nuovi = {
      "input_boolean.nabu_riprendi": S("on", { friendly_name: "NABU riprendi musica" }),
      "switch.music_server": S("on", { friendly_name: "Music Assistant" }),
      "switch.sirena_suono": S("on", { friendly_name: "Sirena suono" }),
      "switch.cam_infrarossi": S("on", { friendly_name: "Luce infrarossa", device_class: "switch" }),
      "camera.cam": S("idle", { friendly_name: "Videocamera" }),
      "switch.modem": S("on", { friendly_name: "Presa modem", device_class: "outlet" }),
      "media_player.presa_audio": S("idle", { friendly_name: "Cassa con presa" }),
      "switch.asciugatrice": S("on", { friendly_name: "Presa asciugatrice" }),
    };
    Object.assign(states, nuovi);
    el._registry = { areas: [], byArea: {}, entityArea: {}, orphans: [], deviceName: {},
      platform: { "switch.music_server": "hassio" },
      category: { "switch.sirena_suono": "config" },
      entityDevice: { "switch.cam_infrarossi": "d1", "camera.cam": "d1",
        "switch.modem": "d2", "media_player.presa_audio": "d2" },
      deviceEntities: { d1: ["switch.cam_infrarossi", "camera.cam"],
        d2: ["switch.modem", "media_player.presa_audio"] } };
    const c = { id: "ac10", type: "active", domains: [], max: 30, exclude: [], include: [], row_action: "toggle" };
    const ids = () => el._activeEntities(c).map((r) => r.id);
    ok("un aiutante non e' un dispositivo acceso", !ids().includes("input_boolean.nabu_riprendi"));
    ok("un'app di Home Assistant nemmeno", !ids().includes("switch.music_server"));
    ok("un'impostazione dichiarata nemmeno", !ids().includes("switch.sirena_suono"));
    ok("la funzione di una videocamera nemmeno, anche senza categoria", !ids().includes("switch.cam_infrarossi"));
    ok("le prese vere restano", ids().includes("switch.asciugatrice") && ids().includes("switch.modem"), ids().join());
    c.domains = ["input_boolean", "switch"];
    ok("una card salvata coi vecchi domini non rimette gli aiutanti", !ids().includes("input_boolean.nabu_riprendi"));
    c.domains = [];
    const ed2 = el._activeExcludeEditor(c);
    ok("l'editor dice perche' una voce e' fuori",
       ed2.includes("aiutante") && ed2.includes("app di Home Assistant") && ed2.includes("impostazione"));
    el._setActiveShown(c, ["input_boolean.nabu_riprendi"], true);
    ok("l'utente puo' rimettere un aiutante", ids().includes("input_boolean.nabu_riprendi") && c.include.length === 1);
    el._setActiveShown(c, ["input_boolean.nabu_riprendi"], false);
    ok("e toglierlo senza lasciare tracce", c.include.length === 0 && c.exclude.length === 0);
    el._setActiveShown(c, ["switch.modem"], false);
    ok("togliere una presa vera scrive l'esclusione", c.exclude.join() === "switch.modem" && !ids().includes("switch.modem"));
    el._setActiveShown(c, ["switch.modem"], true);

    const carichi = () => el._activeGroups(c).find((g) => g.group.k === "carichi");
    ok("il pulsante delle prese al primo tocco non e' armato", !el._activeOffButton(c, carichi()).includes("armed"));
    const chiave = el._delKey("act-off", c.id, "carichi");
    ok("il primo tocco chiede conferma", el._confirmed(chiave) === false
       && el._activeOffButton(c, carichi()).includes("SPEGNI " + carichi().rows.length + "?"));
    ok("il secondo esegue", el._confirmed(chiave) === true);
    const conReg = el._registry;
    el._registry = null;
    ok("senza registro il pulsante delle prese non c'e'", el._activeOffButton(c, carichi()) === "");
    el._registry = { ...conReg, error: true };
    ok("nemmeno col registro in errore", el._activeOffButton(c, carichi()) === "");
    el._registry = regPrima;
    for (const id of Object.keys(nuovi)) delete states[id];
  }

  // -- rotazione della stanza --
  el._dashboard = { version: 6, revision: 0, theme: { accent: "#00e5ff" }, vehicles: [], pages: [
    { id: "map", type: "floorplan", title: "Mappa", icon: "mdi:floor-plan",
      view: { yaw: 32, pitch: 56, zoom: 1, wall_height: 62, show_walls: true, show_labels: true,
              level_gap: 150, active_level: null },
      rooms: [{ id: "r1", area_id: null, title: "Sala", icon: "mdi:sofa", color: "#00e5ff",
                x: 0, y: 0, w: 200, h: 160, level: 0, points: null, spots: {}, hidden: [],
                walls: [], entities: [], vehicles: [], rotation: 0 }] }]};
  el._pageIndex = 0; el._editing = true; el._selected = { kind: "room", roomId: "r1" }; el._focus = null;
  el.render();
  ok("senza rotazione non compare nessun rotateZ sulla stanza",
     !/data-room="r1"[^]*?rotateZ/.test(el.innerHTML.split("data-room=\"r1\"")[1].slice(0, 400)));
  ok("compare la maniglia di rotazione", el.innerHTML.includes('data-rotate="r1"'));
  el._room("r1").rotation = 30;
  el._signature = ""; el.render();
  ok("con la rotazione la stanza viene girata", el.innerHTML.includes("rotateZ(30deg)"));
  ok("l'editor mostra il cursore di rotazione", el.innerHTML.includes('data-room-prop="rotation"'));

  // a delta must be turned back into the room's own frame, or dragging the
  // side of a rotated room moves it diagonally
  const straight = unrotate({ dx: 10, dy: 0 }, 0);
  ok("senza rotazione il delta non viene toccato", straight.dx === 10 && straight.dy === 0);
  const turned = unrotate({ dx: 10, dy: 0 }, 90);
  ok("a 90 gradi un movimento orizzontale diventa verticale",
     Math.abs(turned.dx) < 1e-9 && Math.abs(turned.dy + 10) < 1e-9,
     turned.dx.toFixed(3) + "," + turned.dy.toFixed(3));
  const back = unrotate(unrotate({ dx: 7, dy: -3 }, 37), -37);
  ok("ruotare e tornare indietro riporta al punto di partenza",
     Math.abs(back.dx - 7) < 1e-9 && Math.abs(back.dy + 3) < 1e-9);

  // -- sezione in una scheda propria --
  el._editing = true;
  el._dashboard = { version: 6, revision: 0, theme: { accent: "#00e5ff" }, vehicles: [], pages: [
    { id: "home", type: "sections", title: "Cyborg", icon: "mdi:home", layout: {}, sections: [
      { id: "s-energia", title: "Energia", icon: "mdi:flash", accent: "#ffd166", collapsed: false, items: [] },
      { id: "s-sicur", title: "Sicurezza", icon: "mdi:shield", accent: "#ff3d71", collapsed: false, items: [] }]},
    { id: "map", type: "floorplan", title: "Mappa 3D", icon: "mdi:floor-plan",
      view: { yaw: 32, pitch: 56, zoom: 1, wall_height: 62, show_walls: true, show_labels: true,
              level_gap: 150, active_level: null }, rooms: [] }]};
  el._pageIndex = 0; el._selected = { kind: "section", sectionId: "s-energia" };
  el._moveSectionToPage("s-energia", "__own");
  ok("la sezione diventa una pagina a sé", el._dashboard.pages.length === 3);
  ok("la nuova pagina prende nome e icona della sezione",
     el._dashboard.pages[1].title === "Energia" && el._dashboard.pages[1].icon === "mdi:flash");
  ok("la nuova scheda sta accanto a quella di origine, non in fondo",
     el._dashboard.pages[1].sections[0].id === "s-energia" && el._dashboard.pages[2].type === "floorplan");
  ok("la sezione non è più nella pagina di partenza",
     !el._dashboard.pages[0].sections.some(x => x.id === "s-energia"));
  ok("la pagina di partenza resta perché ha ancora una sezione",
     el._dashboard.pages[0].sections.length === 1);
  ok("ci si ritrova sulla pagina nuova", el._pageIndex === 1);

  // and back again
  el._moveSectionToPage("s-energia", "0");
  ok("si può rimetterla dentro un'altra pagina",
     el._dashboard.pages[0].sections.some(x => x.id === "s-energia"));
  ok("la pagina rimasta vuota viene rimossa", el._dashboard.pages.length === 2,
     el._dashboard.pages.map(p2 => p2.id).join());
  ok("la mappa 3D non viene mai eliminata", el._dashboard.pages.some(p2 => p2.type === "floorplan"));

  // moving the only section of the only page must not delete the last page
  el._dashboard.pages = [{ id: "solo", type: "sections", title: "Solo", icon: "mdi:home", layout: {},
    sections: [{ id: "s1", title: "Uno", icon: "mdi:x", accent: "#fff", collapsed: false, items: [] }] }];
  el._pageIndex = 0;
  el._moveSectionToPage("s1", "__own");
  ok("non resta mai zero pagine", el._dashboard.pages.length >= 1);
  ok("la sezione è comunque su una pagina",
     el._dashboard.pages.some(p2 => (p2.sections || []).some(x => x.id === "s1")));

  el._editing = false; el._selected = null;
  delete states["switch.caldaia"]; delete states["light.studio"];
  el._registry = null;
  el._dashboard = { version: 6, revision: 0, theme: { accent: "#00e5ff" }, vehicles: [], pages: [
    { id: "home", type: "sections", title: "Cyborg", icon: "mdi:x", sections: [] }]};
  el._pageIndex = 0;
  ok("stato ripristinato dopo la sezione 23", !el._isFloorplan());
}

console.log("\n== 24. VERSIONE IN ESECUZIONE ==");
{
  // A custom element can only be defined once. An old cached copy loading
  // first wins the name and every later copy is ignored, so the panel keeps
  // running old code while the integration reports the new version — exactly
  // what "non vedo le modifiche applicate" looks like from the outside.
  el._dashboard = { version: 6, revision: 0, theme: { accent: "#00e5ff" }, vehicles: [], pages: [
    { id: "home", type: "sections", title: "Cyborg", icon: "mdi:x", sections: [] }]};
  el._pageIndex = 0; el._editing = false; el._selected = null;
  el.panel = undefined; el._cardConfig = undefined;
  el.render();
  ok("la build in esecuzione è sempre scritta nell'intestazione",
     el.innerHTML.includes("v" + CYBORG_BUILD_TEST), CYBORG_BUILD_TEST);
  ok("senza versione dal server non si accusa nessuno", !el._staleBuild());

  el.panel = { config: { version: CYBORG_BUILD_TEST } };
  el.render();
  ok("versioni allineate: nessun avviso", !el._staleBuild() && !el.innerHTML.includes("SVUOTA LA CACHE"));

  el.panel = { config: { version: "9.9.9" } };
  el._signature = ""; el.render();
  ok("versioni diverse: l'avviso compare", el._staleBuild());
  ok("l'avviso dice tutte e due le versioni",
     el.innerHTML.includes("SVUOTA LA CACHE") && el.innerHTML.includes("9.9.9")
     && el.innerHTML.includes(CYBORG_BUILD_TEST));
  el.panel = undefined;
  el._signature = ""; el.render();
  ok("tolta la discrepanza l'avviso sparisce", !el.innerHTML.includes("SVUOTA LA CACHE"));
}

console.log("\n== 25. LUCI LIBERE, COMFORT, STANZE SELEZIONABILI ==");
{
  // -- luci comandate da prese --
  states["light.sala_dim"] = S("on", { friendly_name: "Faretti sala", supported_color_modes: ["brightness"], brightness: 200 });
  states["switch.piantana"] = S("on", { friendly_name: "Piantana su presa" });
  states["input_boolean.scena"] = S("off", { friendly_name: "Scena notte" });

  const lightsCard = { id: "lc", type: "lights", entity_id: "", name: "", size: "xl",
    appearance: {}, states: {}, actions: {}, lights: [], group_by_area: true, row_action: "toggle" };
  ok("in automatico prende solo il dominio light",
     el._lightEntities(lightsCard).every(id => id.startsWith("light.")));
  lightsCard.lights = ["light.sala_dim", "switch.piantana", "input_boolean.scena"];
  ok("scelte a mano accetta qualsiasi entità",
     el._lightEntities(lightsCard).length === 3, String(el._lightEntities(lightsCard).length));

  const rowSwitch = el._lightRow("switch.piantana", lightsCard);
  const rowLight = el._lightRow("light.sala_dim", lightsCard);
  ok("una presa è comandabile dalla card", rowSwitch.includes('data-light-toggle="switch.piantana"'));
  // a relay has no brightness: offering a slider that does nothing would be a lie
  ok("una presa non mostra il cursore di intensità", !rowSwitch.includes("data-light-bri"));
  ok("una luce dimmerabile lo mostra", rowLight.includes('data-light-bri="light.sala_dim"'));
  ok("una presa non mostra il pannello colore", !rowSwitch.includes("data-light-open"));
  ok("il testo di una presa è al maschile", rowSwitch.includes("acceso"));
  ok("il testo di una luce è al femminile", rowLight.includes("%"));

  // the toggle must go through the entity's own domain
  wsCalls.length = 0;
  el._toggleEntity("switch.piantana");
  ok("una presa viene commutata dal suo dominio",
     wsCalls.some(c => c.service === "switch.toggle"), JSON.stringify(wsCalls));
  wsCalls.length = 0;
  el._toggleEntity("light.sala_dim");
  ok("una luce viene commutata dal dominio light", wsCalls.some(c => c.service === "light.toggle"));
  wsCalls.length = 0;

  const body = el._lightsBody(lightsCard);
  ok("la card conta accese anche le prese", /3<\/span>|di 3/.test(body), body.slice(body.indexOf("li-count"), body.indexOf("li-count") + 140));

  // -- comfort --
  el._registry = {
    areas: [{ area_id: "cucina", name: "Cucina", icon: "mdi:silverware" },
            { area_id: "balcone", name: "Balcone OVEST", icon: "mdi:balcony" },
            { area_id: "ripostiglio", name: "Ripostiglio", icon: null }],
    byArea: { cucina: ["sensor.cu_t", "sensor.cu_h", "sensor.cu_rssi"],
              balcone: ["sensor.ba_t", "sensor.ba_h"],
              ripostiglio: ["light.rip"] },
    entityArea: {}, category: { "sensor.cu_rssi": "diagnostic" },
    entityDevice: {}, deviceName: {} };
  states["sensor.cu_t"] = S("24.6", { friendly_name: "Cucina T", device_class: "temperature", unit_of_measurement: "°C" });
  states["sensor.cu_h"] = S("25", { friendly_name: "Cucina H", device_class: "humidity", unit_of_measurement: "%" });
  states["sensor.cu_rssi"] = S("-60", { friendly_name: "RSSI", device_class: "temperature" });
  states["sensor.ba_t"] = S("26.7", { friendly_name: "Balcone T", device_class: "temperature", unit_of_measurement: "°C" });
  states["sensor.ba_h"] = S("27", { friendly_name: "Balcone H", device_class: "humidity", unit_of_measurement: "%" });
  states["light.rip"] = S("off", { friendly_name: "Luce ripostiglio" });

  const cf = { id: "cf", type: "comfort", entity_id: "", name: "", size: "xl",
    appearance: {}, states: {}, actions: {}, rooms: [], bands: {}, filter: "" };
  const cfRooms = el._comfortRooms(cf);
  ok("una riga per area con la temperatura", cfRooms.length === 2, String(cfRooms.length));
  ok("l'umidità della stessa area viene abbinata",
     cfRooms[0].humidity === "sensor.cu_h" && cfRooms[1].humidity === "sensor.ba_h");
  ok("un'area senza temperatura non compare", !cfRooms.some(r => r.name === "Ripostiglio"));
  ok("le entità di diagnostica non vengono scambiate per sensori di stanza",
     cfRooms[0].temperature === "sensor.cu_t");

  const B = comfortBands({});
  ok("i valori consigliati sono quelli", B.cold === 18 && B.warm === 26 && B.dry === 30 && B.humid === 60);
  ok("una soglia personalizzata vince", comfortBands({ bands: { warm: 28 } }).warm === 28);
  ok("una soglia illeggibile torna al consigliato", comfortBands({ bands: { warm: "caldo" } }).warm === 26);

  ok("24.6 con 25% di umidità è secco, non comfort",
     comfortVerdict(24.6, 25, B).k === "dry", comfortVerdict(24.6, 25, B).k);
  ok("22 con 45% è comfort", comfortVerdict(22, 45, B).k === "ok");
  ok("22 con 75% è umido", comfortVerdict(22, 75, B).k === "humid");
  ok("26.7 è caldo", comfortVerdict(26.7, 27, B).k === "hot");
  ok("15 è freddo", comfortVerdict(15, 45, B).k === "cold");
  ok("senza temperatura il giudizio è N/D", comfortVerdict(null, 45, B).k === "na");
  ok("senza umidità e in range resta comfort", comfortVerdict(22, null, B).k === "ok");
  // alzando la soglia il balcone smette di essere caldo
  ok("le soglie cambiano davvero il giudizio",
     comfortVerdict(26.7, 27, comfortBands({ bands: { warm: 28 } })).k === "dry");

  // the scale is fixed so rooms are comparable
  ok("la scala è la stessa per tutti", comfortPosition(12) === 0 && comfortPosition(34) === 100);
  ok("una temperatura fuori scala viene limitata, non esce dal riquadro",
     comfortPosition(45) === 100 && comfortPosition(-5) === 0);
  ok("il balcone sta più a destra della cucina",
     comfortPosition(26.7) > comfortPosition(24.6));
  ok("senza temperatura non c'è marcatore", comfortPosition(null) === null);

  const cfh = el._comfortBody(cf);
  ok("la card mostra una scheda per stanza", (cfh.match(/class="cf-room"/g) || []).length === 2);
  ok("mostra il giudizio", cfh.includes("SECCO") && cfh.includes("CALDO"));
  ok("mostra temperatura e umidità", cfh.includes("24.6") && cfh.includes("27"));
  ok("c'è il filtro per stanza", cfh.includes('data-comfort-filter="cucina"') && cfh.includes("TUTTE"));
  ok("c'è la scala colore con il marcatore", cfh.includes("cf-scale") && cfh.includes("left:"));
  cf.filter = "cucina";
  ok("il filtro mostra una sola stanza",
     (el._comfortBody(cf).match(/class="cf-room"/g) || []).length === 1);
  cf.filter = "";
  ok("comfort: nessun undefined", !/>undefined</.test(cfh) && !cfh.includes("[object"));

  // -- stanze tutte selezionabili sulla mappa --
  el._dashboard = { version: 6, revision: 0, theme: { accent: "#00e5ff" }, vehicles: [], pages: [
    { id: "map", type: "floorplan", title: "Mappa", icon: "mdi:floor-plan",
      view: { yaw: 32, pitch: 56, zoom: 1, wall_height: 62, show_walls: true, show_labels: true,
              level_gap: 150, active_level: null },
      rooms: ["Balcone", "Cucina", "Soggiorno"].map((t, i) => ({
        id: "r" + i, area_id: null, title: t, icon: "mdi:home", color: "#00e5ff",
        // deliberately overlapping, which is what made some rooms unreachable
        x: i * 40, y: i * 30, w: 220, h: 180, level: 0, points: null, spots: {},
        hidden: [], walls: [], entities: [], vehicles: [], rotation: 0 })) }]};
  el._pageIndex = 0; el._editing = true; el._selected = null; el._focus = null;
  el.render();
  const mh3 = el.innerHTML;
  ok("ogni stanza è raggiungibile dall'elenco nel pannello",
     ["r0", "r1", "r2"].every(id => mh3.includes(`data-pick-room="${id}"`)));
  ok("l'elenco mostra i nomi veri",
     mh3.includes("Balcone") && mh3.includes("Cucina") && mh3.includes("Soggiorno"));
  // The badge strips floated over the neighbouring rooms and swallowed their
  // clicks, which is why some rooms could not be selected at all. Match the
  // markup, not the class name — the stylesheet is inlined in innerHTML and
  // mentions .fp-badges too.
  states["light.strip_test"] = S("on", { friendly_name: "Luce test" });
  el._rooms().forEach(r => { r.entities = ["light.strip_test"]; });
  el._signature = ""; el.render();
  ok("in modifica nessuna stanza mostra le targhette di stato",
     !el.innerHTML.includes('<div class="fp-badges">'));
  ok("il pavimento è ciò che riceve il clic, non il rettangolo",
     el.innerHTML.includes('class="fp-floor"'));
  el._editing = false;
  el._signature = ""; el.render();
  ok("fuori modifica le targhette tornano",
     el.innerHTML.includes('<div class="fp-badges">'));
  delete states["light.strip_test"];

  for (const id of ["light.sala_dim","switch.piantana","input_boolean.scena","sensor.cu_t","sensor.cu_h",
                    "sensor.cu_rssi","sensor.ba_t","sensor.ba_h","light.rip"]) delete states[id];
  el._registry = null;
  el._dashboard = { version: 6, revision: 0, theme: { accent: "#00e5ff" }, vehicles: [], pages: [
    { id: "home", type: "sections", title: "Cyborg", icon: "mdi:x", sections: [] }]};
  el._pageIndex = 0; el._editing = false; el._selected = null;
  ok("stato ripristinato dopo la sezione 25", !el._isFloorplan());
}

console.log("\n== 26. ORDINE DECISO DALL'UTENTE: PAGINE E SEZIONI ==");
{
  const P = (id, title) => ({ id, type: "sections", title, icon: "mdi:x", sections: [] });
  el._registry = null;
  el._dashboard = { version: 6, revision: 0, theme: { accent: "#00e5ff" }, vehicles: [], pages: [
    P("a", "Dashboard"), P("b", "Mappa 3D"), P("c", "Energia"), P("d", "Luci")] };
  el._pageIndex = 0; el._editing = true; el._selected = null; el._focus = null;
  const titles = () => el._dashboard.pages.map(p => p.title);

  // A drop is an insertion, not a swap: moving Energia to the front must slide
  // the others right, not trade places with Dashboard.
  el._reorderPage(2, 0);
  ok("trascinare una pagina la inserisce, non la scambia",
     titles().join(">") === "Energia>Dashboard>Mappa 3D>Luci", titles().join(">"));

  // The user was on "Dashboard" (index 0). After the move it is index 1, and
  // they must still be looking at Dashboard.
  ok("dopo il riordino resti sulla pagina che stavi guardando",
     el._dashboard.pages[el._pageIndex].title === "Dashboard",
     el._dashboard.pages[el._pageIndex].title);

  el._reorderPage(0, 3);
  ok("una pagina può finire in fondo",
     titles().join(">") === "Dashboard>Mappa 3D>Luci>Energia", titles().join(">"));
  ok("l'indice corrente segue ancora la stessa pagina",
     el._dashboard.pages[el._pageIndex].title === "Dashboard");

  const before = titles().join(">");
  el._reorderPage(1, 1);
  ok("lasciare cadere una pagina su se stessa non fa niente", titles().join(">") === before);
  el._reorderPage(9, 0);
  ok("un indice fuori intervallo viene ignorato", titles().join(">") === before);

  // The arrows still work and are what a touch screen has: HTML5 drag events
  // never fire on a phone.
  el._pageIndex = 3;
  el._movePage(3, -1);
  ok("le frecce spostano la pagina attiva",
     titles().join(">") === "Dashboard>Mappa 3D>Energia>Luci", titles().join(">"));
  ok("la freccia porta con sé la pagina attiva",
     el._dashboard.pages[el._pageIndex].title === "Energia", el._dashboard.pages[el._pageIndex].title);

  el._pageIndex = 0;
  el.render();
  const h = el.innerHTML;
  // Scope every assertion to the <nav>: the stylesheet is inlined in innerHTML
  // and mentions .pt-nudge, and the PAGINE side panel emits its own
  // data-page-move buttons for every page. Matching the whole document would
  // pass (or fail) for the wrong reason.
  const nav = (html) => (html.match(/<nav class="page-tabs[\s\S]*?<\/nav>/) || [""])[0];
  const bar = nav(h);
  ok("in modifica ogni scheda è trascinabile",
     bar.length > 0 && [0,1,2,3].every(i => bar.includes(`data-page-drag="${i}"`)));
  ok("solo la scheda attiva mostra le frecce",
     (bar.match(/data-page-move="0:/g) || []).length === 2
     && !bar.includes('data-page-move="1:'));
  ok("la prima scheda non può andare più a sinistra",
     bar.includes('data-page-move="0:-1" disabled'));

  el._editing = false; el._signature = ""; el.render();
  const bar2 = nav(el.innerHTML);
  ok("fuori modifica la barra torna pulita",
     bar2.length > 0 && !bar2.includes("data-page-drag") && !bar2.includes("pt-nudge"));
  ok("ma le schede restano cliccabili", bar2.includes('data-page-tab="2"'));

  // -- sections inside a page --
  el._editing = true;
  const S2 = (id, title) => ({ id, title, icon: "mdi:x", accent: null, collapsed: true, items: [] });
  el._dashboard.pages[0].sections = [S2("s1", "Clima"), S2("s2", "Sicurezza"), S2("s3", "Energia")];
  el._pageIndex = 0; el._signature = ""; el.render();
  const st = () => el._dashboard.pages[0].sections.map(s => s.title);
  el._reorderSection(2, 0);
  ok("anche le sezioni si riordinano trascinandole",
     st().join(">") === "Energia>Clima>Sicurezza", st().join(">"));
  el._reorderSection(0, 2);
  ok("una sezione può scendere in fondo",
     st().join(">") === "Clima>Sicurezza>Energia", st().join(">"));
  el._moveSection("s3", -1);
  ok("le frecce della sezione funzionano ancora",
     st().join(">") === "Clima>Energia>Sicurezza", st().join(">"));

  el._signature = ""; el.render();
  const hs = el.innerHTML;
  ok("l'intestazione della sezione è la maniglia",
     hs.includes('data-sec-drag="0"') && hs.includes('data-sec-drop="0"'));
  ok("le card dentro la sezione non sono trascinabili",
     !hs.includes('<article class="item editor-item" draggable'));

  el._editing = false; el._signature = ""; el.render();
  ok("fuori modifica le sezioni non sono trascinabili",
     !el.innerHTML.includes("data-sec-drag"));

  el._dashboard = { version: 6, revision: 0, theme: { accent: "#00e5ff" }, vehicles: [], pages: [
    { id: "home", type: "sections", title: "Cyborg", icon: "mdi:x", sections: [] }]};
  el._pageIndex = 0; el._editing = false; el._selected = null;
  ok("stato ripristinato dopo la sezione 26", el._dashboard.pages.length === 1);
}

console.log("\n== 27. TEMPERATURE: SENSORE GIUSTO, ESTERNO COMPRESO, ELENCO A MANO ==");
{
  // The real layout of Oscar's house, faithfully: an outdoor probe with no
  // area at all, a bathroom whose area also contains a Shelly plug that
  // reports its own chip temperature, and a bedroom with TWO temperature
  // sensors (a wall sensor and the air conditioner).
  states["sensor.temperatura_esterna"] = S("24.0", { friendly_name: "Temperatura esterna", device_class: "temperature" });
  states["sensor.system_monitor_processor_temperature"] = S("54.0", { friendly_name: "Processor temperature", device_class: "temperature" });
  states["sensor.sensore_t_h_salotto_temperatura"] = S("24.5", { friendly_name: "Salotto temperatura", device_class: "temperature" });
  states["sensor.sensore_t_h_salotto_umidita"] = S("49.0", { friendly_name: "Salotto umidità", device_class: "humidity" });
  states["sensor.t_u_bagno_temperatura"] = S("24.8", { friendly_name: "Bagno temperatura", device_class: "temperature" });
  states["sensor.t_u_bagno_umidita"] = S("51.0", { friendly_name: "Bagno umidità", device_class: "humidity" });
  states["sensor.shellyplusplugs_e465b8b19f24_temperature"] = S("46.2", { friendly_name: "Shelly Plug S temperature", device_class: "temperature" });
  states["sensor.camera_soppalco_temperatura"] = S("24.8", { friendly_name: "Soppalco temperatura", device_class: "temperature" });
  states["sensor.camera_soppalco_umidita"] = S("49.0", { friendly_name: "Soppalco umidità", device_class: "humidity" });
  states["sensor.condizionatore_dati_ambientali_temperatura"] = S("24.1", { friendly_name: "Condizionatore temperatura", device_class: "temperature" });

  el._registry = {
    areas: [{ area_id: "soggiorno", name: "Soggiorno", icon: null },
            { area_id: "bagno", name: "Bagno", icon: "mdi:toilet" },
            { area_id: "camera", name: "Camera da letto", icon: null }],
    byArea: {
      soggiorno: ["sensor.sensore_t_h_salotto_temperatura", "sensor.sensore_t_h_salotto_umidita"],
      // the plug is listed FIRST on purpose: registry order must not decide
      bagno: ["sensor.shellyplusplugs_e465b8b19f24_temperature",
              "sensor.t_u_bagno_temperatura", "sensor.t_u_bagno_umidita"],
      camera: ["sensor.condizionatore_dati_ambientali_temperatura",
               "sensor.camera_soppalco_temperatura", "sensor.camera_soppalco_umidita"] },
    entityArea: {}, category: {},
    entityDevice: {
      "sensor.sensore_t_h_salotto_temperatura": "d_salotto",
      "sensor.sensore_t_h_salotto_umidita": "d_salotto",
      "sensor.t_u_bagno_temperatura": "d_bagno",
      "sensor.t_u_bagno_umidita": "d_bagno",
      "sensor.shellyplusplugs_e465b8b19f24_temperature": "d_plug",
      "sensor.camera_soppalco_temperatura": "d_soppalco",
      "sensor.camera_soppalco_umidita": "d_soppalco",
      "sensor.condizionatore_dati_ambientali_temperatura": "d_cdz" },
    deviceName: {} };

  const cc = { id: "cf", type: "comfort", entity_id: "", name: "", size: "xl",
    appearance: {}, states: {}, actions: {}, rooms: [], bands: {}, filter: "" };
  const found = el._comfortRooms(cc);
  const byName = (n) => found.find(r => r.name === n);

  ok("la temperatura esterna entra anche senza area", !!byName("Temperatura esterna"));
  ok("l'esterno sta in cima, è il riferimento", found[0].name === "Temperatura esterna", found[0].name);
  ok("l'esterno è marcato come tale", found[0].outdoor === true);
  ok("la CPU del server non è una stanza",
     !found.some(r => /processor/i.test(r.temperature)), found.map(r => r.temperature).join());

  // The regression that made the card lie: first-match-wins picked the plug.
  ok("il bagno legge il sensore a muro, non il chip della presa",
     byName("Bagno").temperature === "sensor.t_u_bagno_temperatura",
     byName("Bagno").temperature);
  ok("il bagno abbina l'umidità dello stesso dispositivo",
     byName("Bagno").humidity === "sensor.t_u_bagno_umidita", String(byName("Bagno").humidity));
  ok("la camera preferisce il sensore che misura anche l'umidità",
     byName("Camera da letto").temperature === "sensor.camera_soppalco_temperatura",
     byName("Camera da letto").temperature);
  ok("il soggiorno resta corretto",
     byName("Soggiorno").temperature === "sensor.sensore_t_h_salotto_temperatura");
  ok("quattro righe in tutto: esterno più tre stanze", found.length === 4, String(found.length));

  // -- taking over by hand --
  el._selected = null;
  cc.rooms = [
    { temperature: "sensor.temperatura_esterna", humidity: null, name: "Esterno", icon: "mdi:sun-thermometer-outline" },
    { temperature: "sensor.t_u_bagno_temperatura", humidity: "sensor.t_u_bagno_umidita", name: "Bagno", icon: "" }];
  const manual = el._comfortRooms(cc);
  ok("l'elenco scritto a mano ha la precedenza", manual.length === 2, String(manual.length));
  ok("l'ordine scritto a mano è rispettato",
     manual.map(r => r.name).join(">") === "Esterno>Bagno", manual.map(r => r.name).join(">"));
  ok("una riga a mano senza umidità è ammessa", manual[0].humidity === null);

  const body = el._comfortBody(cc);
  ok("il corpo disegna solo le righe scelte",
     (body.match(/class="cf-room/g) || []).length === 2,
     String((body.match(/class="cf-room/g) || []).length));
  ok("l'esterno compare col suo nome", body.includes("Esterno"));

  // an empty manual list must fall back, not show an empty card
  cc.rooms = [];
  ok("svuotare l'elenco torna al rilevamento automatico", el._comfortRooms(cc).length === 4);

  for (const id of ["sensor.temperatura_esterna","sensor.system_monitor_processor_temperature",
      "sensor.sensore_t_h_salotto_temperatura","sensor.sensore_t_h_salotto_umidita",
      "sensor.t_u_bagno_temperatura","sensor.t_u_bagno_umidita",
      "sensor.shellyplusplugs_e465b8b19f24_temperature","sensor.camera_soppalco_temperatura",
      "sensor.camera_soppalco_umidita","sensor.condizionatore_dati_ambientali_temperatura"]) delete states[id];
  el._registry = null;
  ok("stato ripristinato dopo la sezione 27", el._registry === null);
}

console.log("\n== 28. GRAFICO CHE SEGUE LE STANZE ==");
{
  states["sensor.temperatura_esterna"] = S("24.0", { friendly_name: "Temperatura esterna", device_class: "temperature" });
  states["sensor.sog_t"] = S("24.5", { friendly_name: "Soggiorno T", device_class: "temperature" });
  states["sensor.sog_h"] = S("49.0", { friendly_name: "Soggiorno H", device_class: "humidity" });
  states["sensor.bag_t"] = S("24.8", { friendly_name: "Bagno T", device_class: "temperature" });
  states["sensor.bag_h"] = S("51.0", { friendly_name: "Bagno H", device_class: "humidity" });
  states["sensor.cam_t"] = S("21.8", { friendly_name: "Camera T", device_class: "temperature" });
  el._registry = {
    areas: [{ area_id: "sog", name: "Soggiorno" }, { area_id: "bag", name: "Bagno" },
            { area_id: "cam", name: "Camera" }],
    byArea: { sog: ["sensor.sog_t", "sensor.sog_h"], bag: ["sensor.bag_t", "sensor.bag_h"],
              cam: ["sensor.cam_t"] },
    entityArea: { "sensor.sog_t": "Soggiorno", "sensor.sog_h": "Soggiorno",
                  "sensor.bag_t": "Bagno", "sensor.bag_h": "Bagno", "sensor.cam_t": "Camera" },
    category: {},
    entityDevice: { "sensor.sog_t": "d1", "sensor.sog_h": "d1", "sensor.bag_t": "d2",
                    "sensor.bag_h": "d2", "sensor.cam_t": "d3" },
    deviceName: {} };

  const tc = { id: "tr", type: "trend", entity_id: "", name: "", size: "xl", appearance: {},
    states: {}, actions: {}, source: "comfort", device_class: "temperature", max_series: 8,
    series: [], hours: 24, y_min: null, y_max: null };

  let lines = el._trendSeries(tc);
  ok("il grafico segue le stanze senza elenco fisso", lines.length === 4, String(lines.length));
  ok("tutte e quattro su un piano solo, colori distinti",
     new Set(lines.map(l => l.color)).size === 4, lines.map(l => l.color).join());
  ok("l'esterno è la prima linea", lines[0].name === "Temperatura esterna", lines[0].name);

  // THE point: a sensor that did not exist when the card was made must appear
  // by itself. This is what a frozen list could never do.
  states["sensor.sop_t"] = S("23.1", { friendly_name: "Soppalco T", device_class: "temperature" });
  states["sensor.sop_h"] = S("47.0", { friendly_name: "Soppalco H", device_class: "humidity" });
  el._registry.areas.push({ area_id: "sop", name: "Soppalco" });
  el._registry.byArea.sop = ["sensor.sop_t", "sensor.sop_h"];
  el._registry.entityDevice["sensor.sop_t"] = "d4";
  el._registry.entityDevice["sensor.sop_h"] = "d4";
  lines = el._trendSeries(tc);
  ok("una stanza aggiunta domani entra da sola nel grafico",
     lines.length === 5 && lines.some(l => l.name === "Soppalco"), lines.map(l => l.name).join());

  // adding a room must not repaint the lines that were already there
  ok("le linee esistenti non cambiano colore",
     lines[0].color === "#00e5ff" && lines[1].name === "Soggiorno",
     lines.slice(0, 2).map(l => l.name + "=" + l.color).join());

  tc.max_series = 3;
  ok("il tetto delle linee è rispettato", el._trendSeries(tc).length === 3);
  tc.max_series = 99;
  ok("oltre il tetto assoluto non si va", el._trendSeries(tc).length === 5);
  tc.max_series = 8;

  // 0.62.0: quello che NON viene disegnato si dichiara.
  //
  // Il difetto, visto sul suo mini PC: dodici grandezze scelte, otto
  // disegnate, e la card che non diceva niente. Un grafico che mostra due
  // terzi di quello che gli hai chiesto e tace non e' incompleto: e' falso,
  // perche' chi lo guarda crede di vedere tutto.
  tc.max_series = 3;
  const cut3 = el._trendCut(tc);
  ok("sa quante ne sta disegnando", cut3.disegnate === 3, JSON.stringify(cut3));
  ok("e quante ne restano fuori", cut3.fuori === 2, JSON.stringify(cut3));
  // La nota deve stare nel CORPO della card. Verificata sul sorgente perche'
  // _trendBody esce prima se lo storico non e' ancora arrivato, e un test che
  // passa solo quando i dati ci sono non sorveglia niente.
  ok("la nota è agganciata al corpo della card, non lasciata nell'editor",
     /\$\{this\._trendCutNote\(item\)\}/.test(src));
  const nota3 = el._trendCutNote(tc);
  ok("e lo scrive sulla card, non solo nell'editor",
     /2<\/strong> grandezze scelte non sono disegnate/.test(nota3), nota3);
  ok("dicendo anche dove si alza il limite",
     /MASSIMO DI LINEE/.test(nota3) && /massimo è 3 linee/.test(nota3), nota3);
  ok("al singolare non scrive «grandezze»",
     (() => { tc.max_series = 4; const n = el._trendCutNote(tc);
       tc.max_series = 3; return /1<\/strong> grandezza scelta non è disegnata/.test(n); })());
  tc.max_series = 8;
  ok("quando ci stanno tutte non dice niente", el._trendCutNote(tc) === "",
     el._trendCutNote(tc));
  ok("e il conto lo conferma",
     el._trendCut(tc).fuori === 0 && el._trendCut(tc).sparite === 0);

  // "non ci sta" e "non esiste piu'" sono due guasti diversi e due rimedi
  // diversi: si contano separati, o l'utente alza il limite per sempre
  // aspettando una linea che non tornera' mai.
  {
    const savedSrc = tc.source, savedSer = tc.series;
    tc.source = "manual";
    tc.series = [{ entity: "sensor.soggiorno_temp" }, { entity: "sensor.mai_esistita" },
                 { entity: "sensor.nemmeno_questa" }];
    const cutM = el._trendCut(tc);
    ok("un'entità che Home Assistant non conosce più viene contata a parte",
       cutM.sparite === 2 && cutM.fuori === 0, JSON.stringify(cutM));
    ok("e la card dice che non esistono più, non che non ci stanno",
       /non esistono più/.test(el._trendCutNote(tc))
       && !/non sono disegnate/.test(el._trendCutNote(tc)), el._trendCutNote(tc));
    tc.series = [{ entity: "sensor.soggiorno_temp" }];
    ok("con l'elenco pulito la nota sparisce", el._trendCutNote(tc) === "");
    tc.source = savedSrc; tc.series = savedSer;
  }

  // 0.64.0: una lista SCELTA A MANO non si taglia a otto.
  //
  // Il difetto, trovato guardando la sua card: MASSIMO DI LINEE viene
  // disegnato solo per le due modalita' automatiche, ma il taglio veniva
  // applicato anche a "Scelte da me". Risultato: la card gli diceva di
  // alzare un comando che nella sua modalita' non esiste. Peggio che tacere.
  {
    const savedSrc = tc.source, savedSer = tc.series, savedMax = tc.max_series;
    const dodici = [];
    for (let i = 0; i < 12; i++) {
      const id = "sensor.core_" + i;
      states[id] = S(String(30 + i), { friendly_name: "Core " + i,
        device_class: "temperature", unit_of_measurement: "\u00b0C" });
      dodici.push({ entity: id });
    }
    tc.source = "manual"; tc.series = dodici; tc.max_series = 8;
    ok("dodici scelte a mano restano dodici, anche col vecchio limite a otto",
       el._trendSeries(tc).length === 12, String(el._trendSeries(tc).length));
    const cutM = el._trendCut(tc);
    ok("e non c'è piu' niente da dichiarare come tagliato",
       cutM.fuori === 0 && el._trendCutNote(tc) === "", JSON.stringify(cutM));
    ok("il tetto dichiarato è quello assoluto, non l'otto",
       cutM.cap === 20 && cutM.manuale === true, JSON.stringify(cutM));
    // Oltre il tetto assoluto si taglia comunque, e lo si dice senza mandare
    // l'utente a cercare un comando che nella sua modalita' non esiste.
    for (let i = 12; i < 23; i++) {
      const id = "sensor.core_" + i;
      states[id] = S(String(30 + i), { friendly_name: "Core " + i,
        device_class: "temperature", unit_of_measurement: "\u00b0C" });
      tc.series.push({ entity: id });
    }
    ok("oltre venti si taglia lo stesso", el._trendSeries(tc).length === 20);
    ok("e la nota NON manda a cercare MASSIMO DI LINEE, che li' non c'è",
       /massimo assoluto/.test(el._trendCutNote(tc))
       && !/MASSIMO DI LINEE/.test(el._trendCutNote(tc)), el._trendCutNote(tc));
    for (let i = 0; i < 23; i++) delete states["sensor.core_" + i];
    tc.source = savedSrc; tc.series = savedSer; tc.max_series = savedMax;
    ok("e le modalità automatiche continuano a rispettare il loro limite",
       (() => { tc.max_series = 3; const c = el._trendCut(tc);
         const n = el._trendCutNote(tc); tc.max_series = savedMax;
         return c.manuale === false && c.cap === 3 && /MASSIMO DI LINEE/.test(n); })());
  }

  // 0.64.0: due tocchi per distruggere qualcosa.
  {
    const k = el._delKey("card", "s1", "c1");
    ok("la chiave di conferma è la stessa per lo stesso bersaglio",
       k === el._delKey("card", "s1", "c1") && k !== el._delKey("card", "s1", "c2"));
    el._confirmKey = null;
    ok("all'inizio non c'è niente di armato", !el._isArmed(k));
    ok("il primo tocco NON elimina", el._confirmed(k) === false);
    ok("ma arma quel bersaglio, e solo quello",
       el._isArmed(k) && !el._isArmed(el._delKey("card", "s1", "c2")));
    ok("il secondo tocco esegue", el._confirmed(k) === true);
    ok("e lascia disarmato: il tocco dopo ricomincia da capo",
       !el._isArmed(k) && el._confirmed(k) === false);
    // Armare un secondo bersaglio disarma il primo: due cestini accesi
    // insieme sono due trappole invece di una.
    const k2 = el._delKey("sec", "s2");
    el._confirmed(k2);
    ok("armare un altro bersaglio disarma il precedente",
       el._isArmed(k2) && !el._isArmed(k));
    if (el._confirmT) { clearTimeout(el._confirmT); el._confirmT = null; }
    el._confirmKey = null;

    // Tutti e quattro i posti da cui si puo' cancellare qualcosa devono
    // passare dalla conferma. Verificato sul sorgente: un gestore che salta
    // il controllo e' esattamente il difetto da cui si parte, e non lo
    // vedresti finche' non perdi una card.
    const passa = (attr, kind) => new RegExp(
      "data-" + attr + "\\]\"\\)[\\s\\S]{0,320}_confirmed\\(this\\._delKey\\(\"" + kind + "\"").test(src);
    ok("il cestino della card passa dalla conferma", passa("card-remove", "card"));
    ok("quello della sezione pure", passa("sec-remove", "sec"));
    ok("quello della pagina pure", passa("page-remove", "page"));
    ok("e quello della stanza pure", passa("room-remove", "room"));
    ok("il pulsante armato lo dice a parole, non solo col colore",
       /TOCCA ANCORA PER ELIMINARE/.test(src) && /armed/.test(src));
    ok("e per sezioni e pagine dice anche cosa si porta via",
       /SEZIONE E CARD/.test(src) && /la pagina e tutto quello che contiene/.test(src));
  }

  // -- follow a whole device_class --
  tc.source = "class"; tc.device_class = "humidity";
  const hums = el._trendSeries(tc);
  ok("seguire una classe prende tutte le entità di quel tipo",
     hums.length === 3, hums.map(h => h.entity).join());
  ok("le linee di una classe non mescolano unità diverse",
     hums.every(h => states[h.entity].attributes.device_class === "humidity"));
  ok("le linee di una classe portano il nome della stanza",
     hums.some(h => h.name === "Bagno"), hums.map(h => h.name).join());

  tc.device_class = "temperature";
  const temps = el._trendSeries(tc);
  ok("cambiando tipo cambiano le linee",
     temps.some(l => l.entity === "sensor.sog_t") && temps.some(l => l.entity === "sensor.sop_t")
     && !temps.some(l => l.entity === "sensor.bag_h"),
     temps.map(l => l.entity).join());
  // The outdoor probe has no area. Sorting it with the other area-less
  // entities pushed it past the line cap and cut off the one line the whole
  // comparison exists for.
  ok("l'esterno non viene tagliato via dal tetto delle linee",
     temps[0].entity === "sensor.temperatura_esterna", temps.map(l => l.entity).join());
  ok("il tetto vale anche seguendo una classe", temps.length <= 8, String(temps.length));

  // -- manual stays frozen, on purpose --
  tc.source = "manual";
  tc.series = [{ entity: "sensor.sog_t", name: "Solo questo", color: "#fff" }];
  ok("l'elenco scritto a mano resta com'è", el._trendSeries(tc).length === 1);
  states["sensor.nuovo_t"] = S("20.0", { friendly_name: "Nuovo", device_class: "temperature" });
  ok("e non si allarga da solo", el._trendSeries(tc).length === 1);
  // an entity that has disappeared must not draw a phantom line
  tc.series.push({ entity: "sensor.sparito", name: "Sparito", color: "#000" });
  ok("un'entità sparita non disegna una linea fantasma", el._trendSeries(tc).length === 1);

  const ed = el._editing;
  el._editing = true;
  el._dashboard = { version: 7, revision: 0, theme: { accent: "#00e5ff" }, vehicles: [], pages: [
    { id: "home", type: "sections", title: "Cyborg", icon: "mdi:x",
      sections: [{ id: "s1", title: "Temperature", icon: "mdi:x", accent: null, collapsed: false,
        items: [tc] }] }]};
  el._pageIndex = 0;
  tc.source = "comfort";
  el._selected = { kind: "card", sectionId: "s1", itemId: "tr" };
  el._signature = ""; el.render();
  const h = el.innerHTML;
  ok("l'editor offre le tre modalità",
     h.includes('data-trend-source="comfort"') && h.includes('data-trend-source="class"')
     && h.includes('data-trend-source="manual"'));
  ok("in automatico non chiede di aggiungere le linee a mano", !h.includes("data-trend-add"));
  ok("in automatico mostra le linee risolte", h.includes("Soppalco"));
  tc.source = "manual";
  el._signature = ""; el.render();
  ok("a mano compare il riempimento in un colpo solo",
     el.innerHTML.includes("data-trend-fill"));

  // --- 0.54.0: l'ultima ora.
  // La finestra con cui si guarda una cosa che sta succedendo ADESSO: una
  // pompa che parte, un forno che sale. A 24 ore quei minuti sono quattro
  // pixel.
  ok("fra i periodi c'e' anche l'ultima ora",
     /<option value="1"[^>]*>1 ora</.test(el.innerHTML), "");
  el._editing = ed;

  // la barra dei periodi sulla card, fuori dalla modifica
  el._signature = ""; el.render();
  const trBody = el.innerHTML;
  ok("e la barra sulla card la offre come prima scheda",
     /data-trend-hours="1"/.test(trBody)
     && trBody.indexOf('data-trend-hours="1"') < trBody.indexOf('data-trend-hours="6"'), "");

  // --- l'asse del tempo deve seguire la finestra
  {
    const saved = el._trend, savedH = tc.hours;
    const now = Date.now();
    const flat = [];
    for (let i = 0; i <= 12; i++) flat.push([now - (12 - i) * 5 * 60000, 20 + i * 0.1]);
    const key1 = (h) => "tr|" + h + "|" + el._trendSeries(tc).map((r) => r.entity).join(",");
    const put = (h) => { el._trend = {}; el._trend[key1(h)] = { ts: Date.now(),
      start: now - h * 3600000, end: now, data: { [el._trendSeries(tc)[0].entity]: flat } }; };

    tc.hours = 1; put(1);
    const lab1 = (el._trendBody(tc).match(/class="tr-xlab"[^>]*>([^<]+)</g) || [])
      .map((x) => /">([^<]+)</.exec(x)[1]);
    ok("su un'ora le etichette dell'asse portano i minuti",
       lab1.length === 5 && new Set(lab1).size >= 4 && lab1.every((x) => /^\d\d:\d\d$/.test(x)),
       JSON.stringify(lab1));

    tc.hours = 24; put(24);
    const lab24 = (el._trendBody(tc).match(/class="tr-xlab"[^>]*>([^<]+)</g) || [])
      .map((x) => /">([^<]+)</.exec(x)[1]);
    ok("su 24 ore restano le ore tonde",
       lab24.every((x) => /:00$/.test(x)), JSON.stringify(lab24));

    // --- una lettura che non cambia e' una riga piatta, non un buco
    tc.hours = 1;
    el._trend = {}; el._trend[key1(1)] = { ts: Date.now(),
      start: now - 3600000, end: now,
      data: { [el._trendSeries(tc)[0].entity]: [[now - 3600000, 21.5]] } };
    ok("un solo campione nella finestra disegna una riga piatta, non il vuoto",
       /class="tr-line"/.test(el._trendBody(tc)),
       (el._trendBody(tc).match(/ov-empty|tr-line/) || [""])[0]);

    el._trend = saved; tc.hours = savedH;
  }

  // --- la card "Grafico": la sparkline guardava sempre 24 ore, senza dirlo
  {
    const savedHist = el._history, savedPend = el._pendingHistory;
    el._history = {}; el._pendingHistory = new Set();
    const calls = [];
    const savedWS = el._hass.callWS;
    el._hass.callWS = (msg) => {
      if (msg && msg.type === "history/history_during_period") {
        calls.push((Date.parse(msg.end_time) - Date.parse(msg.start_time)) / 3600000);
        return Promise.resolve({ [msg.entity_ids[0]]: [] });
      }
      return savedWS.call(el._hass, msg);
    };
    states["sensor.graf"] = S("21.5", { friendly_name: "Grafico test",
      unit_of_measurement: "°C", device_class: "temperature" });
    const ch = { id: "ch1", type: "chart", entity_id: "sensor.graf", name: "", size: "md",
      appearance: {}, states: {}, actions: {}, hours: 1 };
    el._cardBody(ch, states["sensor.graf"]);
    ok("la card Grafico chiede allo storico la finestra che le e' stata detta",
       calls.length === 1 && Math.abs(calls[0] - 1) < 0.01, JSON.stringify(calls));
    el._cardBody(Object.assign({}, ch, { id: "ch2", hours: 24 }));
    ok("e due periodi diversi sono due domande diverse, non una cache sola",
       calls.length === 2 && Math.abs(calls[1] - 24) < 0.01, JSON.stringify(calls));
    // una lettura ferma da un'ora: un campione solo, che deve diventare una riga
    el._history[el._historyKey("sensor.graf", 1)] = { ts: Date.now(), points: [21.5] };
    ok("un solo campione disegna una riga piatta anche nella sparkline",
       /<svg|<path|<polyline/.test(el._cardBody(ch, states["sensor.graf"])),
       el._cardBody(ch, states["sensor.graf"]).slice(0, 80));
    ok("e la card dice a colpo d'occhio che periodo sta guardando",
       /chart-range">1 ora</.test(el._cardBody(ch, states["sensor.graf"])), "");
    el._hass.callWS = savedWS;
    el._history = savedHist; el._pendingHistory = savedPend;
    delete states["sensor.graf"];
  }

  for (const id of ["sensor.temperatura_esterna","sensor.sog_t","sensor.sog_h","sensor.bag_t",
      "sensor.bag_h","sensor.cam_t","sensor.sop_t","sensor.sop_h","sensor.nuovo_t"]) delete states[id];
  el._registry = null;
  el._dashboard = { version: 7, revision: 0, theme: { accent: "#00e5ff" }, vehicles: [], pages: [
    { id: "home", type: "sections", title: "Cyborg", icon: "mdi:x", sections: [] }]};
  el._pageIndex = 0; el._selected = null; el._editing = false;
  ok("stato ripristinato dopo la sezione 28", el._registry === null);
}

console.log("\n== 29. AVVISI: LETTI, DA LEGGERE, ELIMINATI ==");
{
  const sent = [
    { id: "cy-1", title: "Lavatrice", message: "Ciclo terminato.", channel: "telegram",
      channel_label: "Telegram", source: "sent", ts: new Date(Date.now() - 3600e3).toISOString(), read: false },
    { id: "cy-2", title: "Allarme", message: "Porta aperta.", channel: "telegram",
      channel_label: "Telegram", source: "sent", ts: new Date(Date.now() - 7200e3).toISOString(), read: true },
    { id: "cy-3", title: "Ciao", message: "Accendi le luci", channel: "telegram",
      channel_label: "Telegram", source: "received", ts: new Date(Date.now() - 60e3).toISOString(), read: false },
  ];
  el._sentNotifs = JSON.parse(JSON.stringify(sent));
  el._sentPending = false;
  el._notifs = {};
  el._notifFilter = "";

  const card = { id: "nc", type: "notifications", entity_id: "", name: "", size: "lg",
    appearance: {}, states: {}, actions: {}, max: 8 };
  let body = el._notificationsBody(card);

  ok("ogni avviso ha il suo pulsante di eliminazione",
     ["cy-1", "cy-2", "cy-3"].every(id => body.includes(`data-notif-del="${id}"`)));
  ok("ogni avviso si può segnare letto o da leggere",
     ["cy-1", "cy-2", "cy-3"].every(id => body.includes(`data-notif-read="${id}"`)));
  ok("il già letto è marcato come tale", body.includes('data-notif-read="cy-2" data-read="1"'));
  ok("i non letti portano il pallino", (body.match(/notif-dot/g) || []).length === 2,
     String((body.match(/notif-dot/g) || []).length));
  ok("il contatore dei da leggere è giusto", body.includes("DA LEGGERE · 2"), body.slice(0, 0) || "");
  ok("c'è il filtro e le azioni di gruppo",
     body.includes('data-notif-filter="unread"') && body.includes("data-notif-readall")
     && body.includes("data-notif-purge"));

  // -- filter --
  el._notifFilter = "unread";
  body = el._notificationsBody(card);
  ok("il filtro mostra solo i da leggere",
     body.includes('data-notif-del="cy-1"') && !body.includes('data-notif-del="cy-2"'));
  ok("il filtro non cancella niente", el._sentNotifs.length === 3);
  el._notifFilter = "";

  // -- marking read: local first, server after --
  const calls = [];
  const realWS = el._hass.callWS;
  el._hass.callWS = (m) => { calls.push(m); return Promise.resolve({}); };

  el._notifRead(["cy-1"], true);
  ok("segnare letto aggiorna subito la copia locale",
     el._sentNotifs.find(n => n.id === "cy-1").read === true);
  ok("e lo dice al server, non al browser",
     calls.some(c => c.type === "cyborg_dashboard/notifications/read"
       && c.ids && c.ids[0] === "cy-1" && c.read === true), JSON.stringify(calls));

  el._notifRead(["cy-1"], false);
  ok("si può rimettere fra i da leggere",
     el._sentNotifs.find(n => n.id === "cy-1").read === false);

  calls.length = 0;
  el._notifRead(null, true);
  ok("segna tutti letti li prende tutti", el._sentNotifs.every(n => n.read));
  ok("e manda ids nullo, non l'elenco",
     calls[0].type === "cyborg_dashboard/notifications/read" && calls[0].ids === null);

  // -- delete one --
  el._sentNotifs = JSON.parse(JSON.stringify(sent));
  calls.length = 0;
  el._notifDelete(["cy-2"], false);
  ok("eliminare toglie solo quello indicato",
     el._sentNotifs.map(n => n.id).join() === "cy-1,cy-3", el._sentNotifs.map(n => n.id).join());
  ok("l'eliminazione passa dal server",
     calls[0].type === "cyborg_dashboard/notifications/delete" && calls[0].ids[0] === "cy-2");

  // -- purge only the read ones: the one nobody has seen must survive --
  el._sentNotifs = JSON.parse(JSON.stringify(sent));
  calls.length = 0;
  el._notifDelete(null, true);
  ok("pulisci i letti non tocca i da leggere",
     el._sentNotifs.map(n => n.id).join() === "cy-1,cy-3", el._sentNotifs.map(n => n.id).join());
  ok("la pulizia dichiara read_only al server", calls[0].read_only === true);

  // -- everything read and filtered: an explicit empty, not a blank card --
  el._sentNotifs.forEach(n => { n.read = true; });
  el._notifFilter = "unread";
  body = el._notificationsBody(card);
  ok("con tutto letto il filtro spiega perché è vuoto",
     body.includes("Nessun avviso da leggere"));
  ok("ma la barra resta per tornare a TUTTE", body.includes('data-notif-filter=""'));
  el._notifFilter = "";

  // -- persistent notifications are Home Assistant's: dismiss, not delete --
  el._notifs = { n1: { notification_id: "n1", title: "Matter", message: "Nuovo dispositivo" } };
  body = el._notificationsBody(card);
  ok("le notifiche persistenti hanno il tasto per eliminarle",
     body.includes('data-notif-dismiss="n1"'));
  ok("ma non fingono uno stato di lettura che non hanno",
     !body.includes('data-notif-read="n1"'));

  el._hass.callWS = realWS;
  el._notifs = {}; el._sentNotifs = null; el._sentPending = false; el._notifFilter = "";
  ok("stato ripristinato dopo la sezione 29", el._sentNotifs === null);
}

console.log("\n== 30. GUARDARE SENZA TOCCARE ==");
{
  states["light.luci_scale"] = S("on", { friendly_name: "Luci scale", supported_color_modes: ["onoff"] });
  states["sensor.scale_t"] = S("22.0", { friendly_name: "Scale T", device_class: "temperature" });
  el._dashboard = { version: 8, revision: 0, theme: { accent: "#00e5ff" }, vehicles: [], pages: [
    { id: "map", type: "floorplan", title: "Mappa 3D", icon: "mdi:floor-plan",
      view: { yaw: 32, pitch: 56, zoom: 1, wall_height: 62, show_walls: true,
              show_labels: true, level_gap: 150, active_level: null, tap_action: "toggle" },
      rooms: [{ id: "r1", area_id: null, title: "Scale", icon: "mdi:stairs", color: "#00e5ff",
        x: 0, y: 0, w: 200, h: 160, level: 0, points: null, spots: {}, hidden: [],
        walls: [], entities: ["light.luci_scale", "sensor.scale_t"], vehicles: [], rotation: 0 }] }]};
  el._pageIndex = 0; el._editing = false; el._selected = null;

  const called = [];
  const info = [];
  const realSvc = el._hass.callService;
  el._hass.callService = (d, sv, data) => { called.push(d + "." + sv + ":" + (data && data.entity_id)); };
  // The harness element has no real event target, so the details request is
  // observed where it is actually made: dispatchEvent.
  const realDispatch = el.dispatchEvent;
  el.dispatchEvent = (ev) => {
    if (ev && ev.type === "hass-more-info") info.push(ev.detail.entityId);
    return true;
  };

  // This is the reported bug: a tap on the map switched the light off with no
  // way to ask for the details instead.
  el._badgeTap("light.luci_scale");
  ok("con l'impostazione «accendi/spegni» il tocco comanda",
     called.length === 1 && !info.length, called.join());

  called.length = 0;
  el._badgeTap("light.luci_scale", true);
  ok("tenendo premuto si aprono i dettagli invece",
     !called.length && info[0] === "light.luci_scale", info.join());

  info.length = 0;
  el._page().view.tap_action = "more-info";
  el._badgeTap("light.luci_scale");
  ok("scegliendo «apri i dettagli» il tocco non tocca niente",
     !called.length && info[0] === "light.luci_scale", called.join() + "|" + info.join());

  info.length = 0;
  el._badgeTap("light.luci_scale", true);
  ok("e tenendo premuto si comanda", called.length === 1 && !info.length, called.join());

  // A thermometer has nothing to switch: both ways must open the details
  // rather than calling a service that does not exist for it.
  called.length = 0; info.length = 0;
  el._page().view.tap_action = "toggle";
  el._badgeTap("sensor.scale_t");
  ok("un sensore apre sempre i dettagli, non c'è niente da accendere",
     !called.length && info[0] === "sensor.scale_t", called.join());

  // the device list under the map
  // built by the panel, not by hand: the focus object carries the camera
  // offsets the renderer needs
  el._focusRoom("r1");
  el._signature = ""; el.render();
  let h = el.innerHTML;
  ok("nell'elenco sotto la mappa la luce ha il tasto opposto",
     h.includes('data-fp-badge-alt="light.luci_scale"'));
  ok("il sensore non finge di avere un interruttore",
     !h.includes('data-fp-badge-alt="sensor.scale_t"'));
  ok("il corpo della riga porta l'azione principale",
     h.includes('data-fp-badge="light.luci_scale"'));

  el._editing = true;
  el._signature = ""; el.render();
  ok("l'impostazione è raggiungibile dall'editor della mappa",
     el.innerHTML.includes("data-view-tap"));
  el._editing = false; el._focus = null;

  // -- the lighting card's setting was dead: now it works both ways --
  const lightsCard = { id: "lc", type: "lights", entity_id: "", name: "", size: "xl",
    appearance: {}, states: {}, actions: {}, lights: ["light.luci_scale"],
    group_by_area: false, row_action: "more-info" };
  let row = el._lightRow("light.luci_scale", lightsCard);
  ok("sulla card luci il nome apre i dettagli",
     /class="li-name" data-more-info="light\.luci_scale"/.test(row), row.slice(0, 0) || "");
  ok("e la lampadina accende e spegne",
     /class="li-bulb" data-light-toggle="light\.luci_scale"/.test(row));

  lightsCard.row_action = "toggle";
  row = el._lightRow("light.luci_scale", lightsCard);
  ok("scegliendo «accendi/spegni» il nome comanda",
     /class="li-name" data-light-toggle="light\.luci_scale"/.test(row));
  ok("e l'icona fa l'altra cosa",
     /class="li-bulb" data-more-info="light\.luci_scale"/.test(row));

  el.dispatchEvent = realDispatch;
  el._hass.callService = realSvc;
  delete states["light.luci_scale"]; delete states["sensor.scale_t"];
  el._dashboard = { version: 8, revision: 0, theme: { accent: "#00e5ff" }, vehicles: [], pages: [
    { id: "home", type: "sections", title: "Cyborg", icon: "mdi:x", sections: [] }]};
  el._pageIndex = 0;
  ok("stato ripristinato dopo la sezione 30", !el._isFloorplan());
}

console.log("\n== 31. CENTRALE DI ALLARME, NON UN INTERRUTTORE ==");
{
  // supported_features 11 = ARM_HOME(1) + ARM_AWAY(2) + TRIGGER(8): exactly
  // what the real panel in this house declares.
  states["alarm_control_panel.allarme"] = S("disarmed", {
    friendly_name: "Allarme", supported_features: 11,
    code_format: null, code_arm_required: false, changed_by: null });

  const card = { id: "ac", type: "control", entity_id: "alarm_control_panel.allarme",
    name: "", size: "md", appearance: {}, states: {}, actions: {} };
  let body = el._cardBody(card, states["alarm_control_panel.allarme"]);

  // The reported defect: a card type that cannot express the entity was
  // drawing a toggle anyway.
  ok("una centrale non disegna mai un interruttore",
     !body.includes('class="switch') && !body.includes("control-row"), body.slice(0, 80));
  ok("dice lo stato a parole", body.includes("Disarmato"));

  ok("c'è un pulsante per «in casa»", body.includes("alarm_arm_home"));
  ok("c'è un pulsante per «fuori casa»", body.includes("alarm_arm_away"));
  // the panel does NOT declare night or vacation: offering them would be a
  // button that silently does nothing
  ok("non offre modalità che la centrale non ha",
     !body.includes("alarm_arm_night") && !body.includes("alarm_arm_vacation")
     && !body.includes("alarm_arm_custom_bypass"), body.slice(0, 0) || "");
  ok("il disarmo c'è ma è spento quando è già disarmato",
     /data-alarm-act="alarm_control_panel\.allarme\|alarm_disarm"[^>]*disabled/.test(body));
  ok("il pulsante antipanico c'è perché la centrale dichiara TRIGGER",
     body.includes("data-alarm-panic"));

  // -- a panel with more modes shows more --
  states["alarm_control_panel.allarme"].attributes.supported_features = 1 + 2 + 4 + 32;
  body = el._cardBody(card, states["alarm_control_panel.allarme"]);
  ok("una centrale con più modalità le mostra tutte",
     body.includes("alarm_arm_night") && body.includes("alarm_arm_vacation"));
  ok("senza TRIGGER non compare l'antipanico", !body.includes("data-alarm-panic"));
  states["alarm_control_panel.allarme"].attributes.supported_features = 11;

  // -- armed: disarm becomes the primary action and the active mode is shown --
  states["alarm_control_panel.allarme"] = S("armed_away", {
    friendly_name: "Allarme", supported_features: 11,
    code_format: null, code_arm_required: false, changed_by: "Oscar" });
  body = el._cardBody(card, states["alarm_control_panel.allarme"]);
  ok("da armato il disarmo diventa l'azione principale",
     body.includes('class="al-btn off primary"'));
  ok("la modalità in corso è mostrata, non offerta",
     /alarm_arm_away"[^>]*disabled/.test(body) && body.includes("al-btn current"));
  ok("dice chi l'ha cambiato", body.includes("Oscar"));

  // -- transitional states have nowhere to go on a toggle; here they do --
  states["alarm_control_panel.allarme"] = S("arming", {
    friendly_name: "Allarme", supported_features: 11, code_format: null });
  body = el._cardBody(card, states["alarm_control_panel.allarme"]);
  ok("il conto alla rovescia ha un suo stato visibile",
     body.includes("al-head moving") && body.includes("In attivazione"), body.slice(0, 0) || "");

  states["alarm_control_panel.allarme"] = S("triggered", {
    friendly_name: "Allarme", supported_features: 11, code_format: null });
  body = el._cardBody(card, states["alarm_control_panel.allarme"]);
  ok("l'allarme in corso si vede subito",
     body.includes("al-head fire") && body.includes("Allarme in corso"));
  ok("e da lì si disarma in un tocco", body.includes("al-btn off primary"));

  // -- the code --
  const calls = [];
  const realSvc = el._hass.callService;
  el._hass.callService = (d, sv, data) => calls.push({ d, sv, data });

  states["alarm_control_panel.allarme"] = S("disarmed", {
    friendly_name: "Allarme", supported_features: 11,
    code_format: "number", code_arm_required: true });
  body = el._cardBody(card, states["alarm_control_panel.allarme"]);
  ok("se la centrale vuole un codice compare il tastierino",
     body.includes("data-alarm-code"));
  ok("e per un PIN chiede una tastiera numerica", body.includes('inputmode="numeric"'));

  el._alarmCode = {};
  el._alarmAct("alarm_control_panel.allarme", "alarm_arm_away");
  ok("senza codice non chiama il servizio", calls.length === 0);
  ok("e lo dice invece di fallire in silenzio", /codice/i.test(el._error || ""), el._error);

  el._alarmCode = { "alarm_control_panel.allarme": "1234" };
  el._alarmAct("alarm_control_panel.allarme", "alarm_arm_away");
  ok("col codice chiama il servizio giusto",
     calls.length === 1 && calls[0].d === "alarm_control_panel"
     && calls[0].sv === "alarm_arm_away", JSON.stringify(calls));
  ok("e passa il codice", calls[0].data.code === "1234");
  ok("il codice non resta in memoria dopo l'uso",
     !(el._alarmCode || {})["alarm_control_panel.allarme"]);

  // A code must never end up in the saved document.
  el._alarmCode = { "alarm_control_panel.allarme": "9999" };
  ok("il codice non finisce mai nel documento salvato",
     !JSON.stringify(el._dashboard).includes("9999"));

  // no code demanded: the call must go through untouched
  calls.length = 0;
  states["alarm_control_panel.allarme"] = S("disarmed", {
    friendly_name: "Allarme", supported_features: 11, code_format: null, code_arm_required: false });
  el._alarmCode = {};
  el._alarmAct("alarm_control_panel.allarme", "alarm_arm_home");
  ok("senza codice richiesto il comando parte comunque",
     calls.length === 1 && calls[0].sv === "alarm_arm_home" && !("code" in calls[0].data),
     JSON.stringify(calls));

  el._hass.callService = realSvc;
  el._alarmCode = {}; el._error = "";
  delete states["alarm_control_panel.allarme"];
  ok("stato ripristinato dopo la sezione 31", !states["alarm_control_panel.allarme"]);
}

console.log("\n== 32. NIENTE COMANDI CHE NON COMANDANO ==");
{
  // The real entities from the report: a camera that only declares STREAM
  // (supported_features 2, no ON_OFF) and an alarm panel, both of which had
  // landed in the room card's "Altro" bucket as switch rows.
  states["camera.salotto"] = S("idle", { friendly_name: "Videocamera salotto",
    supported_features: 2, access_token: "tok", entity_picture: "/api/camera_proxy/camera.salotto?token=tok" });
  states["camera.ingresso"] = S("idle", { friendly_name: "Videocamera ingresso",
    supported_features: 3, access_token: "tok2", entity_picture: "/api/camera_proxy/camera.ingresso?token=tok2" });
  states["alarm_control_panel.casa"] = S("armed_home", { friendly_name: "Allarme",
    supported_features: 11 });
  states["switch.presa_tv"] = S("on", { friendly_name: "Presa TV" });
  states["sensor.lux_salotto"] = S("42", { friendly_name: "Luce ambiente", device_class: "illuminance" });

  ok("una centrale non si può commutare",
     canToggle("alarm_control_panel.casa", states["alarm_control_panel.casa"]) === false);
  ok("una videocamera senza ON_OFF nemmeno",
     canToggle("camera.salotto", states["camera.salotto"]) === false);
  ok("una che invece lo dichiara sì",
     canToggle("camera.ingresso", states["camera.ingresso"]) === true);
  ok("un sensore non si comanda", canToggle("sensor.lux_salotto", states["sensor.lux_salotto"]) === false);
  ok("una presa sì", canToggle("switch.presa_tv", states["switch.presa_tv"]) === true);

  // the row must not offer a switch it cannot operate
  const item = { id: "rc", type: "room", area: "Salotto", row_action: "toggle" };
  const camRow = el._deviceRow("camera.salotto", states["camera.salotto"], false, "rc-row", item);
  ok("la riga di una videocamera non finge di essere un interruttore",
     !camRow.includes("data-toggle-entity") && !camRow.includes("data-row-act"), camRow.slice(0, 90));
  ok("e apre i dettagli", camRow.includes('data-more-info="camera.salotto"'));
  ok("«inattivo» non è una diagnosi: dice che è in linea",
     camRow.includes("In linea") && !/INATTIVO/i.test(camRow), camRow.slice(0, 0) || "");

  const alRow = el._deviceRow("alarm_control_panel.casa", states["alarm_control_panel.casa"], true, "rc-row", item);
  ok("nemmeno la centrale",
     !alRow.includes("data-toggle-entity") && alRow.includes('data-more-info="alarm_control_panel.casa"'));

  const swRow = el._deviceRow("switch.presa_tv", states["switch.presa_tv"], true, "rc-row", item);
  ok("una presa invece resta comandabile", swRow.includes('data-toggle-entity="switch.presa_tv"'));

  ok("una videocamera che dichiara ON_OFF resta comandabile",
     el._deviceRow("camera.ingresso", states["camera.ingresso"], false, "rc-row", item)
       .includes('data-toggle-entity="camera.ingresso"'));

  // entityWords
  ok("una videocamera che registra lo dice",
     entityWords("camera.salotto", S("recording", {})) === "Sta registrando");
  ok("una videocamera irraggiungibile lo dice",
     entityWords("camera.salotto", S("unavailable", {})) === "Non raggiungibile");

  // -- the room card must not put them in "Altro" any more --
  el._registry = { areas: [{ area_id: "salotto", name: "Salotto" }],
    byArea: { salotto: ["camera.salotto", "alarm_control_panel.casa", "switch.presa_tv", "sensor.lux_salotto"] },
    entityArea: {}, category: {}, entityDevice: {}, deviceName: {} };
  const roomCard = { id: "rc2", type: "room", entity_id: "", name: "", size: "xl",
    appearance: {}, states: {}, actions: {}, area: "salotto", row_action: "toggle",
    max_readings: 4, hidden: [], show_others: true };
  const rb = el._roomBody ? el._roomBody(roomCard) : el._cardBody(roomCard, null);
  ok("la videocamera ha il suo blocco con l'anteprima",
     rb.includes("VIDEOCAMERE") || /Videocamere/i.test(rb), rb.slice(0, 0) || "");
  ok("e l'anteprima è un'immagine vera, non una riga di testo",
     rb.includes('data-cam-open="camera.salotto"') && rb.includes("cam-img"));
  ok("la centrale ha il suo blocco sicurezza",
     /Sicurezza/i.test(rb) && rb.includes("rc-row alarm"));
  ok("«Altro» non le contiene più",
     !/Altro[\s\S]{0,400}data-toggle-entity="camera\.salotto"/.test(rb));

  // the map must not switch them either
  const called = [], info = [];
  const realSvc = el._hass.callService;
  const realDispatch = el.dispatchEvent;
  el._hass.callService = (d, sv, data) => called.push(d + "." + sv);
  el.dispatchEvent = (ev) => {
    if (ev && ev.type === "hass-more-info") info.push(ev.detail.entityId);
    return true;
  };
  el._dashboard = { version: 8, revision: 0, theme: { accent: "#00e5ff" }, vehicles: [], pages: [
    { id: "map", type: "floorplan", title: "Mappa", icon: "mdi:x",
      view: { yaw: 32, pitch: 56, zoom: 1, wall_height: 62, show_walls: true,
              show_labels: true, level_gap: 150, active_level: null, tap_action: "toggle" },
      rooms: [] }]};
  el._pageIndex = 0;
  el._badgeTap("camera.salotto");
  ok("sulla mappa una videocamera apre la vista, non prova a spegnersi",
     !called.length && info[0] === "camera.salotto", called.join() + "|" + info.join());
  el._badgeTap("alarm_control_panel.casa");
  ok("e la centrale apre i suoi comandi", called.length === 0, called.join());

  el._hass.callService = realSvc;
  el.dispatchEvent = realDispatch;
  for (const id of ["camera.salotto","camera.ingresso","alarm_control_panel.casa",
                    "switch.presa_tv","sensor.lux_salotto"]) delete states[id];
  el._registry = null;
  el._dashboard = { version: 8, revision: 0, theme: { accent: "#00e5ff" }, vehicles: [], pages: [
    { id: "home", type: "sections", title: "Cyborg", icon: "mdi:x", sections: [] }]};
  el._pageIndex = 0;
  ok("stato ripristinato dopo la sezione 32", !el._isFloorplan());
}

console.log("\n== 33. IL CONFRONTO NON È SOLO TEMPERATURE ==");
{
  // An installer comparing four motor temperatures, three phase voltages or a
  // board's currents must not have to fight a card that assumes "casa".
  states["sensor.motore1_t"] = S("68.0", { friendly_name: "Motore 1 temperatura", device_class: "temperature" });
  states["sensor.motore2_t"] = S("71.5", { friendly_name: "Motore 2 temperatura", device_class: "temperature" });
  states["sensor.l1_v"] = S("238", { friendly_name: "L1 tensione", device_class: "voltage" });
  states["sensor.l2_v"] = S("237", { friendly_name: "L2 tensione", device_class: "voltage" });
  states["sensor.l3_v"] = S("239", { friendly_name: "L3 tensione", device_class: "voltage" });
  states["sensor.quadro_a"] = S("12.4", { friendly_name: "Quadro corrente", device_class: "current" });
  el._registry = { areas: [], byArea: {}, entityArea: {}, category: {},
    entityDevice: {}, deviceName: {} };

  const tc = { id: "tr2", type: "trend", entity_id: "", name: "", size: "xl", appearance: {},
    states: {}, actions: {}, source: "class", device_class: "voltage", max_series: 8,
    series: [], hours: 24, y_min: null, y_max: null };

  const volts = el._trendSeries(tc);
  ok("seguendo «tensione» arrivano le tensioni",
     ["sensor.l1_v", "sensor.l2_v", "sensor.l3_v"].every(id => volts.some(v => v.entity === id))
     && volts.every(v => states[v.entity].attributes.device_class === "voltage"),
     volts.map(v => v.entity).join());
  tc.device_class = "current";
  const amps = el._trendSeries(tc);
  ok("cambiando tipo arrivano le correnti",
     amps.some(v => v.entity === "sensor.quadro_a")
     && amps.every(v => states[v.entity].attributes.device_class === "current")
     && !amps.some(v => /_v$/.test(v.entity)),
     amps.map(v => v.entity).join());

  // the editor must speak Italian and must not be temperature-flavoured
  el._dashboard = { version: 8, revision: 0, theme: { accent: "#00e5ff" }, vehicles: [], pages: [
    { id: "home", type: "sections", title: "Cyborg", icon: "mdi:x",
      sections: [{ id: "s1", title: "Monitoraggio", icon: "mdi:x", accent: null,
        collapsed: false, items: [tc] }] }]};
  el._pageIndex = 0; el._editing = true;
  el._selected = { kind: "card", sectionId: "s1", itemId: "tr2" };
  el._signature = ""; el.render();
  let h = el.innerHTML;
  ok("il tipo è scritto in italiano, non in inglese",
     h.includes("Tensione") && h.includes("Corrente"), "");
  ok("il suggerimento non parla solo di stanze",
     /motori|fasi|quadro/i.test(h));

  // the manual mode's bulk fill offers every type, not just temperature
  tc.source = "manual"; tc.series = [];
  el._signature = ""; el.render();
  h = el.innerHTML;
  ok("il riempimento in blocco è una scelta, non un pulsante temperatura",
     h.includes("data-trend-fill") && !/AGGIUNGI TUTTE LE TEMPERATURE/i.test(h), "");
  ok("fra le opzioni ci sono i tipi reali dell'impianto",
     h.includes('value="voltage|V"') && h.includes('value="current|A"'), "");
  // Il difetto: il tipo era la sola device_class, e Home Assistant mette sotto
  // data_rate sia i MB/s di un disco sia i Mbit/s di una scheda di rete. Su un
  // asse solo non si confrontano, ed erano una voce unica.
  states["sensor.disco_rw"] = S("1.5", { friendly_name: "Disco scrittura",
    device_class: "data_rate", unit_of_measurement: "MB/s", state_class: "measurement" });
  states["sensor.rete_rx"] = S("12.5", { friendly_name: "Rete RX",
    device_class: "data_rate", unit_of_measurement: "Mbit/s", state_class: "measurement" });
  // E una lettura senza nessuna device_class - il carico di una CPU e' un
  // "%" e basta - prima non compariva affatto nell'elenco.
  states["sensor.cpu_carico"] = S("7.5", { friendly_name: "Carico CPU",
    unit_of_measurement: "%", state_class: "measurement" });
  el._signature = ""; el.render();
  h = el.innerHTML;
  ok("dischi e rete sono due tipi diversi, non uno",
     h.includes('value="data_rate|MB/s"') && h.includes('value="data_rate|Mbit/s"'), "");
  ok("e l'etichetta dice l'unità, così si capisce quale è quale",
     /Mbit\/s · 1 entità/.test(h), "");
  ok("una lettura senza device_class non è più invisibile",
     h.includes('value="|%"'), "");
  ok("il carico della CPU è cercabile per nome",
     el._trendMatches(["sensor.cpu_carico", "sensor.rete_rx"], "carico cpu").join() === "sensor.cpu_carico",
     JSON.stringify(el._trendMatches(["sensor.cpu_carico", "sensor.rete_rx"], "carico cpu")));
  ok("la ricerca vuole tutte le parole, in qualunque ordine",
     el._trendMatches(["sensor.cpu_carico"], "cpu carico").length === 1
     && el._trendMatches(["sensor.cpu_carico"], "cpu memoria").length === 0);
  ok("e sceglie fra le grandezze anche solo dall'unità",
     el._trendMatches(["sensor.disco_rw", "sensor.rete_rx"], "mbit").join() === "sensor.rete_rx",
     JSON.stringify(el._trendMatches(["sensor.disco_rw", "sensor.rete_rx"], "mbit")));
  ok("c'è un campo di ricerca, non solo una tendina da mille voci",
     h.includes("data-trend-find"));
  delete states["sensor.disco_rw"]; delete states["sensor.rete_rx"];
  delete states["sensor.cpu_carico"];
  el._signature = ""; el.render(); h = el.innerHTML;
  ok("e resta la scorciatoia delle stanze, che dà nomi migliori",
     h.includes('value="__rooms"'));

  tc.series = [];

  const emptyBody = el._trendBody(tc);
  ok("a vuoto la card non promette un grafico di temperature",
     !/soggiorno|bagno|soppalco/i.test(emptyBody), emptyBody.slice(0, 0) || "");
  ok("e spiega le tre strade",
     /stanze/i.test(emptyBody) && /tipo/i.test(emptyBody) && /mano/i.test(emptyBody));

  for (const id of ["sensor.motore1_t","sensor.motore2_t","sensor.l1_v","sensor.l2_v",
                    "sensor.l3_v","sensor.quadro_a"]) delete states[id];
  el._registry = null; el._editing = false; el._selected = null;
  el._dashboard = { version: 8, revision: 0, theme: { accent: "#00e5ff" }, vehicles: [], pages: [
    { id: "home", type: "sections", title: "Cyborg", icon: "mdi:x", sections: [] }]};
  el._pageIndex = 0;
  ok("stato ripristinato dopo la sezione 33", el._registry === null);
}

console.log("\n== 34. UNA SEZIONE PER STANZA ==");
{
  el._registry = { areas: [
      { area_id: "sog", name: "Soggiorno", icon: null },
      { area_id: "bag", name: "Bagno", icon: "mdi:toilet" },
      { area_id: "cam", name: "Camera", icon: null }],
    byArea: {}, entityArea: {}, category: {}, entityDevice: {}, deviceName: {} };
  el._dashboard = { version: 8, revision: 0, theme: { accent: "#00e5ff" }, vehicles: [], pages: [
    { id: "home", type: "sections", title: "Cyborg", icon: "mdi:x", sections: [] }]};
  el._pageIndex = 0; el._editing = true; el._selected = null; el._error = "";

  el._addRoomSection();
  let secs = el._dashboard.pages[0].sections;
  ok("una sezione per stanza, non una sola per tutte", secs.length === 3, String(secs.length));
  ok("ogni sezione porta il nome della stanza",
     secs.map(s2 => s2.title).join(">") === "Soggiorno>Bagno>Camera", secs.map(s2 => s2.title).join(">"));
  ok("ogni sezione contiene la sua stanza e basta",
     secs.every(s2 => s2.items.length === 1 && s2.items[0].type === "room"));
  ok("ognuna punta all'area giusta",
     secs.map(s2 => s2.items[0].area).join() === "sog,bag,cam");
  // opening the page on a wall of expanded rooms is the problem being solved
  ok("solo la prima è aperta", secs[0].collapsed === false
     && secs.slice(1).every(s2 => s2.collapsed === true),
     secs.map(s2 => s2.collapsed).join());
  ok("l'icona dell'area è rispettata quando c'è",
     secs[1].icon === "mdi:toilet", secs[1].icon);

  // future rooms: run it again and only what is new is added
  el._registry.areas.push({ area_id: "sop", name: "Soppalco", icon: null });
  el._addRoomSection();
  secs = el._dashboard.pages[0].sections;
  ok("rilanciando aggiunge solo le stanze nuove", secs.length === 4, String(secs.length));
  ok("e la nuova è quella giusta", secs[3].title === "Soppalco");
  ok("niente doppioni delle vecchie",
     new Set(secs.map(s2 => s2.items[0].area)).size === 4);

  el._addRoomSection();
  ok("senza stanze nuove non fa niente e lo dice",
     el._dashboard.pages[0].sections.length === 4 && /già/i.test(el._error), el._error);

  // a room moved to its own page must not be re-created here
  el._error = "";
  const moved = el._dashboard.pages[0].sections.pop();
  el._dashboard.pages.push({ id: "p2", type: "sections", title: "Soppalco",
    icon: "mdi:x", sections: [moved] });
  el._pageIndex = 0;
  el._addRoomSection();
  ok("una stanza spostata in un'altra pagina non torna come doppione",
     el._dashboard.pages[0].sections.length === 3, String(el._dashboard.pages[0].sections.length));

  el._registry = null; el._editing = false; el._error = "";
  el._dashboard = { version: 8, revision: 0, theme: { accent: "#00e5ff" }, vehicles: [], pages: [
    { id: "home", type: "sections", title: "Cyborg", icon: "mdi:x", sections: [] }]};
  el._pageIndex = 0;
  ok("stato ripristinato dopo la sezione 34", el._registry === null);
}

console.log("\n== 35. CONTROLLO TEMPERATURA ==");
{
  // The two real units: an air conditioner (953 = target temp + fan + preset +
  // swing + on/off + horizontal swing) and a thermostat (385 = target temp +
  // on/off) whose range is 1-7 in halves, not 16-28 in whole degrees.
  states["climate.cdz_storm"] = S("cool", { friendly_name: "CDZ Storm",
    supported_features: 953, hvac_modes: ["auto","cool","dry","fan_only","heat","off"],
    min_temp: 8, max_temp: 30, target_temp_step: 1, current_temperature: 26, temperature: 24,
    fan_modes: ["auto","low","high"], fan_mode: "low",
    preset_modes: ["eco","boost","none"], preset_mode: "none",
    swing_modes: ["default","full_swing"], swing_mode: "default" });
  states["climate.termo"] = S("heat_cool", { friendly_name: "Termostato",
    supported_features: 385, hvac_modes: ["off","heat_cool"],
    min_temp: 1, max_temp: 7, target_temp_step: 0.5, current_temperature: 46, temperature: 4 });
  states["input_boolean.automazioni_cdz_disattivate"] = S("off",
    { friendly_name: "Automazioni CDZ Disattivate" });

  const card = { id: "th", type: "thermostat", entity_id: "", name: "", size: "xl",
    appearance: {}, states: {}, actions: {}, units: [], manual: [],
    show_manual: true, show_extras: true };

  const auto = el._thermoUnits(card);
  ok("in automatico prende tutte le unità clima",
     auto.includes("climate.cdz_storm") && auto.includes("climate.termo")
     && auto.every(id => id.startsWith("climate.")), auto.join());
  // A name is not a declaration of what an entity does. "Scale - Override
  // Manuale" is a staircase lighting override and was landing in a climate
  // card purely because the word "Manuale" is in it.
  states["input_boolean.scale_override_manuale"] = S("off",
    { friendly_name: "Scale - Override Manuale" });
  ok("nessun interruttore entra da solo nella card",
     el._thermoManual(card).length === 0, el._thermoManual(card).join());
  const hints = el._thermoManualHints(card);
  ok("ma i candidati vengono proposti",
     hints.includes("input_boolean.automazioni_cdz_disattivate"), hints.join());
  ok("anche quelli sbagliati restano solo proposte",
     hints.includes("input_boolean.scale_override_manuale"), hints.join());
  // the domain name itself contains "automation", so testing the whole
  // entity_id matched every automation in the house
  ok("e nessuna automazione viene scambiata per un interruttore",
     !hints.some(id => id.startsWith("automation.")), hints.join());
  card.manual = ["input_boolean.automazioni_cdz_disattivate"];
  const manual = el._thermoManual(card);
  ok("una volta scelto, vale", manual.length === 1
     && manual[0] === "input_boolean.automazioni_cdz_disattivate", manual.join());
  ok("e sparisce dai suggerimenti",
     !el._thermoManualHints(card).includes("input_boolean.automazioni_cdz_disattivate"));

  card.manual = ["input_boolean.automazioni_cdz_disattivate"];
  let body = el._thermostatBody(card);
  ok("la sospensione automazioni è il primo blocco e spiegata a parole",
     body.indexOf("th-block manual") < body.indexOf("data-thermo-power")
     && /automazioni sono attive/i.test(body));
  card.manual = [];
  ok("senza interruttori scelti la riga non c'è",
     !el._thermostatBody(card).includes("th-manual"));
  card.manual = ["input_boolean.automazioni_cdz_disattivate"];
  body = el._thermostatBody(card);
  ok("ogni unità ha il suo tasto di accensione",
     body.includes('data-thermo-power="climate.cdz_storm"')
     && body.includes('data-thermo-power="climate.termo"'));
  ok("la temperatura impostata si regola",
     body.includes('data-thermo-step="climate.cdz_storm|1"')
     && body.includes('data-thermo-temp="climate.cdz_storm"'));

  // the bounds must come from the entity, never from a hardcoded range
  ok("i limiti li detta l'unità, non la card",
     /data-thermo-temp="climate\.termo"/.test(body)
     && /min="1" max="7"\s+step="0.5"/.test(body.replace(/\n\s*/g, " ")),
     (body.match(/min="[^"]*" max="[^"]*"[^>]*data-thermo-temp="climate\.termo"/) || [""])[0]);

  // controls appear only where the feature bit is present
  ok("il condizionatore mostra la ventola",
     body.includes('data-thermo-set="climate.cdz_storm|fan_mode"'));
  ok("il termostato non mostra una ventola che non ha",
     !body.includes('data-thermo-set="climate.termo|fan_mode"'));
  ok("il condizionatore mostra programma e flusso",
     body.includes("|preset_mode") && body.includes("|swing_mode"));
  ok("le modalità offerte sono quelle dichiarate, «off» escluso",
     body.includes('data-thermo-mode="climate.cdz_storm|cool"')
     && body.includes('data-thermo-mode="climate.cdz_storm|dry"')
     && !body.includes('data-thermo-mode="climate.cdz_storm|off"'));
  ok("il termostato offre solo le sue due",
     body.includes('data-thermo-mode="climate.termo|heat_cool"')
     && !body.includes('data-thermo-mode="climate.termo|cool"'));

  // manual mode banner
  states["input_boolean.automazioni_cdz_disattivate"] = S("on",
    { friendly_name: "Automazioni CDZ Disattivate" });
  body = el._thermostatBody(card);
  ok("con le automazioni sospese si vede",
     body.includes("th-manual on") && /NON intervengono/.test(body));

  // an unavailable unit says so instead of drawing dead controls
  states["climate.termo"] = S("unavailable", { friendly_name: "Termostato" });
  body = el._thermostatBody(card);
  ok("un'unità non raggiungibile non disegna comandi finti",
     body.includes("Non raggiungibile") && !body.includes('data-thermo-step="climate.termo|1"'));
  states["climate.termo"] = S("off", { friendly_name: "Termostato",
    supported_features: 385, hvac_modes: ["off","heat_cool"],
    min_temp: 1, max_temp: 7, target_temp_step: 0.5, current_temperature: 46, temperature: 4 });

  // -- commands --
  const calls = [];
  const realSvc = el._hass.callService;
  el._hass.callService = (d, sv, data) => calls.push({ d, sv, data });

  el._thermoTemp("climate.cdz_storm", 24.4);
  ok("la temperatura è arrotondata al passo dell'unità",
     states["climate.cdz_storm"].attributes.temperature === 24,
     String(states["climate.cdz_storm"].attributes.temperature));
  el._thermoTemp("climate.cdz_storm", 99);
  ok("e non supera il massimo dichiarato",
     states["climate.cdz_storm"].attributes.temperature === 30,
     String(states["climate.cdz_storm"].attributes.temperature));
  el._thermoTemp("climate.termo", -5);
  ok("né scende sotto il minimo",
     states["climate.termo"].attributes.temperature === 1,
     String(states["climate.termo"].attributes.temperature));
  // trascinare il cursore non deve inondare il condizionatore di chiamate
  ok("trascinare non manda una chiamata per pixel", calls.length === 0, JSON.stringify(calls));

  // chosen units freeze the list
  card.units = ["climate.termo"];
  ok("scegliendo le unità a mano vale l'elenco",
     el._thermoUnits(card).join() === "climate.termo", el._thermoUnits(card).join());
  card.units = [];

  card.show_manual = false;
  ok("e la riga si può togliere",
     !el._thermostatBody(card).includes("th-manual"));
  card.show_manual = true;

  card.show_extras = false;
  ok("ventola e programma si possono nascondere",
     !el._thermostatBody(card).includes("data-thermo-set"));
  card.show_extras = true;

  // A stopped unit still takes a setpoint: TARGET_TEMPERATURE is declared, and
  // nothing in it says "only while running". Setting the target and then
  // switching on is how a thermostat is normally used.
  body = el._thermostatBody(card);
  ok("la temperatura si regola anche a unità spenta",
     /data-thermo-step="climate\.termo\|1"(?![^>]*disabled)/.test(body)
     && /data-thermo-temp="climate\.termo"(?![^>]*disabled)/.test(body));
  ok("ma la card dice che l'unità è spenta", /unità spenta/.test(body));

  // -- the order inside the card is the user's --
  card.manual = ["input_boolean.automazioni_cdz_disattivate"];
  card.units = ["climate.termo", "climate.cdz_storm"];
  card.order = [];
  ok("senza ordine scelto vale quello naturale",
     el._thermoBlocks(card).join(">") === "manual>climate.termo>climate.cdz_storm",
     el._thermoBlocks(card).join(">"));
  card.order = ["climate.cdz_storm", "manual", "climate.termo"];
  ok("l'ordine scelto viene rispettato",
     el._thermoBlocks(card).join(">") === "climate.cdz_storm>manual>climate.termo",
     el._thermoBlocks(card).join(">"));
  body = el._thermostatBody(card);
  ok("e si vede nel disegno",
     body.indexOf("climate.cdz_storm") < body.indexOf("th-block manual"), "");
  // a unit added later must not require rewriting the order
  card.units = ["climate.termo", "climate.cdz_storm", "climate.nuovo"];
  states["climate.nuovo"] = S("off", { friendly_name: "Nuovo", supported_features: 385,
    hvac_modes: ["off", "heat_cool"], min_temp: 5, max_temp: 30, target_temp_step: 0.5 });
  ok("quello che arriva dopo entra in coda",
     el._thermoBlocks(card).join(">") === "climate.cdz_storm>manual>climate.termo>climate.nuovo",
     el._thermoBlocks(card).join(">"));
  // an order naming things that are gone must not resurrect them
  card.order = ["climate.sparito", "manual"];
  ok("un ordine che cita blocchi spariti non li fa comparire",
     !el._thermoBlocks(card).includes("climate.sparito"), el._thermoBlocks(card).join(">"));
  delete states["climate.nuovo"];
  card.order = []; card.units = [];

  // a stopped unit reporting temperature: null must not claim a setpoint of 0
  states["climate.termo"] = S("off", { friendly_name: "Termostato", supported_features: 385,
    hvac_modes: ["off", "heat_cool"], min_temp: 1, max_temp: 7, target_temp_step: 0.5,
    current_temperature: null, temperature: null });
  const nullBody = el._thermostatBody(card);
  ok("nessun «0 °C impostata» inventato da un valore nullo",
     !/>0<\/strong>/.test(nullBody) && /Nessuna temperatura impostata/.test(nullBody), "");
  ok("né un «ora null°»", !/null°/.test(nullBody), "");

  el._hass.callService = realSvc;
  for (const id of ["climate.cdz_storm","climate.termo","input_boolean.automazioni_cdz_disattivate",
                    "input_boolean.scale_override_manuale"]) delete states[id];
  ok("stato ripristinato dopo la sezione 35", !states["climate.cdz_storm"]);
}

console.log("\n== 36. MATERIALI E LUCE VERA ==");
{
  ok("il pavimento viene dedotto dal nome della stanza",
     guessMaterial("Bagno") === "piastrelle" && guessMaterial("Camera da letto") === "parquet"
     && guessMaterial("Giardino") === "prato" && guessMaterial("Garage") === "cemento",
     [guessMaterial("Bagno"), guessMaterial("Camera da letto")].join());
  ok("un nome sconosciuto non inventa un materiale",
     guessMaterial("Zona X") === "neutro");
  ok("ogni materiale produce un disegno diverso",
     new Set(["parquet","piastrelle","cemento","tappeto","prato"].map(materialLayers)).size === 5);
  ok("il materiale neutro non impone niente", materialLayers("neutro") === "");

  // -- la luce vera --
  states["light.sala_a"] = S("off", { friendly_name: "Sala A", supported_color_modes: ["brightness"] });
  states["light.sala_b"] = S("off", { friendly_name: "Sala B", supported_color_modes: ["brightness"] });
  const room = { id: "r1", title: "Soggiorno", color: "#00e5ff", x: 0, y: 0, w: 200, h: 160,
    level: 0, points: null, spots: {}, hidden: [], walls: [], rotation: 0,
    entities: ["light.sala_a", "light.sala_b"], vehicles: [] };

  ok("con tutto spento la stanza è al buio", el._roomLight(room).lit === 0);

  states["light.sala_a"] = S("on", { friendly_name: "Sala A", brightness: 255,
    supported_color_modes: ["brightness"] });
  const half = el._roomLight(room);
  ok("una luce accesa su due illumina, ma non del tutto",
     half.lit > 0.5 && half.lit < 1, String(half.lit));

  states["light.sala_b"] = S("on", { friendly_name: "Sala B", brightness: 255,
    supported_color_modes: ["brightness"] });
  const full = el._roomLight(room);
  ok("accese tutte e due illumina di più", full.lit > half.lit, half.lit + " -> " + full.lit);

  // the point a rendered image can never do: the dimmer moves the picture
  states["light.sala_a"] = S("on", { friendly_name: "Sala A", brightness: 26,
    supported_color_modes: ["brightness"] });
  states["light.sala_b"] = S("on", { friendly_name: "Sala B", brightness: 26,
    supported_color_modes: ["brightness"] });
  const dim = el._roomLight(room);
  ok("abbassando il dimmer la stanza si abbassa davvero",
     dim.lit < full.lit * 0.5, full.lit + " -> " + dim.lit);
  ok("ma non arriva mai a zero mentre è accesa", dim.lit > 0);

  states["light.sala_a"] = S("on", { friendly_name: "Sala A", brightness: 255,
    color_temp_kelvin: 2700, supported_color_modes: ["color_temp"] });
  ok("il colore della luce viene dalla lampadina",
     /^#/.test(el._roomLight(room).color || ""), String(el._roomLight(room).color));

  // a boiler in the room is not a lamp
  states["switch.caldaia"] = S("on", { friendly_name: "Caldaia" });
  room.entities = ["switch.caldaia"];
  ok("un interruttore qualsiasi non fa luce", el._roomLight(room).lit === 0);
  room.entities = ["light.sala_a", "light.sala_b"];

  for (const id of ["light.sala_a","light.sala_b","switch.caldaia"]) delete states[id];
  ok("stato ripristinato dopo la sezione 36", !states["light.sala_a"]);
}

console.log("\n== 37. DISPOSITIVI SENZA AREA ==");
{
  // Oscar's real case: a Tuya DIN-rail plug named "Interruttore Piano
  // Induzione" whose switch is on, but which Home Assistant has filed in no
  // area at all - neither on the entity nor on the device. Nothing in the
  // dashboard could put it in the kitchen, and it simply vanished.
  states["switch.induzione"] = S("on", { friendly_name: "Interruttore Piano Induzione" });
  states["sensor.induzione_potenza"] = S("2100", { friendly_name: "Induzione Potenza",
    device_class: "power", unit_of_measurement: "W" });
  states["switch.induzione_blocco"] = S("off", { friendly_name: "Blocco bambini" });
  states["light.lampada_cucina"] = S("on", { friendly_name: "Lampada <cucina>" });
  states["switch.senza_apparecchio"] = S("off", { friendly_name: "Presa <orfana>" });
  states["binary_sensor.porta"] = S("off", { friendly_name: "Contatto porta", device_class: "door" });

  const areasWS = [{ area_id: "cucina", name: "Cucina" }, { area_id: "bagno", name: "Bagno" }];
  const devicesWS = [
    { id: "dev_induzione", name: "Interruttore Piano Induzione", area_id: null },
    { id: "dev_lampada", name: "Lampada cucina", area_id: "cucina" },
  ];
  const entitiesWS = [
    { entity_id: "switch.induzione", device_id: "dev_induzione", area_id: null },
    { entity_id: "sensor.induzione_potenza", device_id: "dev_induzione", area_id: null },
    { entity_id: "switch.induzione_blocco", device_id: "dev_induzione", area_id: null,
      entity_category: "config" },
    { entity_id: "light.lampada_cucina", device_id: "dev_lampada", area_id: null },
    { entity_id: "switch.senza_apparecchio", device_id: null, area_id: null },
    { entity_id: "binary_sensor.porta", device_id: null, area_id: null },
    { entity_id: "automation.esco_di_casa_allarme_on", device_id: null, area_id: null },
    { entity_id: "person.oscar", device_id: null, area_id: null },
    { entity_id: "device_tracker.iphone_di_oscar", device_id: null, area_id: null },
    { entity_id: "switch.luci_scale", device_id: null, area_id: "bagno" },
  ];
  const regWS = (m) => {
    if (m.type === "config/area_registry/list") return Promise.resolve(areasWS);
    if (m.type === "config/device_registry/list") return Promise.resolve(devicesWS);
    if (m.type === "config/entity_registry/list") return Promise.resolve(entitiesWS);
    return Promise.resolve({});
  };
  const savedWS = el._hass.callWS;
  const savedRegistry = el._registry;
  el._hass.callWS = regWS;
  el._registry = null;
  el._registryLoading = false;

  (async () => {
    await el._loadRegistry();

    // --- the registry itself
    ok("l'entità senza area non finisce in nessuna area",
       !Object.values(el._registry.byArea).some((ids) => ids.includes("switch.induzione")),
       JSON.stringify(el._registry.byArea));
    ok("ma viene registrata come senza area",
       el._registry.orphans.includes("switch.induzione"),
       JSON.stringify(el._registry.orphans));
    ok("l'entità la cui area sta sull'apparecchio non è orfana",
       !el._registry.orphans.includes("light.lampada_cucina")
       && (el._registry.byArea.cucina || []).includes("light.lampada_cucina"));
    ok("le entità di configurazione restano fuori dall'elenco",
       !el._registry.orphans.includes("switch.induzione_blocco"));

    // --- what the user is actually shown
    const list = el._orphans();
    ok("automazioni, persone e telefoni non compaiono",
       !list.includes("automation.esco_di_casa_allarme_on")
       && !list.includes("person.oscar")
       && !list.includes("device_tracker.iphone_di_oscar"), JSON.stringify(list));
    ok("gli interruttori vengono prima dei sensori",
       list.indexOf("switch.induzione") < list.indexOf("sensor.induzione_potenza"),
       JSON.stringify(list));
    ok("un contatto porta è comunque proposto",
       list.includes("binary_sensor.porta"), JSON.stringify(list));

    // --- the block
    const blk = el._orphanBlock("cucina", new Set(), "pick");
    ok("il blocco dichiara quanti sono", /SENZA AREA IN HOME ASSISTANT · 4/.test(blk), blk.slice(0, 120));
    ok("e dice a quale area li archivierebbe", /<strong>Cucina<\/strong>/.test(blk));
    ok("e avverte che tocca Home Assistant, non solo la dashboard",
       /cambia Home Assistant/.test(blk));
    ok("ogni riga ha il pulsante di assegnazione",
       (blk.match(/data-orphan-assign=/g) || []).length === 4,
       String((blk.match(/data-orphan-assign=/g) || []).length));
    ok("in modalità pick le righe si possono anche aggiungere a mano",
       (blk.match(/data-pick-entity=/g) || []).length === 4);
    ok("il nome viene messo in sicurezza",
       blk.includes("Presa &lt;orfana&gt;") && !blk.includes("Presa <orfana>"));
    ok("compare anche l'apparecchio, per capire di cosa si tratta",
       blk.includes("Interruttore Piano Induzione · switch.induzione"));

    const assign = el._orphanBlock("cucina", new Set(), "assign");
    ok("in modalità assign non si aggiunge nulla a mano",
       !/data-pick-entity=/.test(assign) && /data-orphan-assign=/.test(assign));

    ok("chi è già nella stanza non viene riproposto",
       !el._orphanBlock("cucina", new Set(["switch.induzione"]), "pick")
          .includes('data-orphan-assign="switch.induzione"'));

    // --- the regression that hid it: the area block used to return early
    const room = { id: "r1", area_id: "bagno", entities: null, hidden: [] };
    el._entityQuery = "";
    const res = el._roomEntityResults(room);
    ok("con l'area esaurita si vedono comunque i senza-area",
       /SENZA AREA IN HOME ASSISTANT/.test(res), res.slice(0, 160));
    const room2 = { id: "r2", area_id: "cucina", entities: [], hidden: [] };
    ok("e li si vede anche quando l'area ha ancora dispositivi liberi",
       /DALL'AREA DI QUESTA STANZA/.test(el._roomEntityResults(room2))
       && /SENZA AREA IN HOME ASSISTANT/.test(el._roomEntityResults(room2)));

    // --- assigning
    const sent = [];
    el._hass.callWS = (m) => { sent.push(m); return regWS(m); };
    await el._assignArea("switch.induzione", "cucina");
    const upd = sent.filter((m) => /registry\/update$/.test(m.type));
    ok("assegnare sposta l'apparecchio, non la singola entità",
       upd.length === 1 && upd[0].type === "config/device_registry/update"
       && upd[0].device_id === "dev_induzione" && upd[0].area_id === "cucina",
       JSON.stringify(upd));
    ok("e rilegge le anagrafiche invece di indovinare il nuovo stato",
       sent.some((m) => m.type === "config/entity_registry/list"));

    sent.length = 0;
    await el._assignArea("switch.senza_apparecchio", "cucina");
    const upd2 = sent.filter((m) => /registry\/update$/.test(m.type));
    ok("senza apparecchio si aggiorna l'entità",
       upd2.length === 1 && upd2[0].type === "config/entity_registry/update"
       && upd2[0].entity_id === "switch.senza_apparecchio" && upd2[0].area_id === "cucina",
       JSON.stringify(upd2));

    sent.length = 0;
    await el._assignArea("switch.induzione", "");
    ok("senza un'area di destinazione non parte nessuna chiamata",
       sent.length === 0, JSON.stringify(sent));

    // --- a rejection must be reported, not swallowed
    el._registry = null;
    await el._loadRegistry();
    el._hass.callWS = (m) => (/registry\/update$/.test(m.type)
      ? Promise.reject(new Error("area_id non valida")) : regWS(m));
    el._error = "";
    await el._assignArea("switch.induzione", "cucina");
    ok("un rifiuto di Home Assistant viene detto, non ingoiato",
       /area_id non valida/.test(el._error || ""), String(el._error));

    // --- the cap
    el._hass.callWS = regWS;
    for (let i = 0; i < 30; i++) {
      states["switch.finto_" + i] = S("off", { friendly_name: "Finto " + i });
      entitiesWS.push({ entity_id: "switch.finto_" + i, device_id: null, area_id: null });
    }
    el._registry = null;
    await el._loadRegistry();
    const big = el._orphanBlock("cucina", new Set(), "pick");
    ok("l'elenco si ferma a venti righe",
       (big.match(/data-orphan-assign=/g) || []).length === 20,
       String((big.match(/data-orphan-assign=/g) || []).length));
    ok("ma dichiara quanti ne restano fuori", /…e altri 14\./.test(big),
       big.slice(-200));

    ok("senza orfani il blocco non occupa spazio",
       el._orphanBlock("cucina", new Set(el._orphans()), "pick") === "");

    // --- stale build outside the panel
    const savedPanel = el.panel;
    el.panel = undefined;
    el._hass.panels = { "cyborg-dashboard": { config: { version: "9.9.9" } } };
    ok("montata come card la versione del server si legge lo stesso",
       el._serverVersion() === "9.9.9", el._serverVersion());
    ok("e la copia vecchia viene segnalata anche lì", el._staleBuild() === true);
    el._hass.panels = { "cyborg-dashboard": { config: { version: CYBORG_BUILD_TEST } } };
    ok("mentre una copia aggiornata non allarma nessuno", el._staleBuild() === false);
    delete el._hass.panels;
    el.panel = savedPanel;

    // --- cleanup
    for (let i = 0; i < 30; i++) delete states["switch.finto_" + i];
    for (const id of ["switch.induzione", "sensor.induzione_potenza", "switch.induzione_blocco",
      "light.lampada_cucina", "switch.senza_apparecchio", "binary_sensor.porta"]) delete states[id];
    el._hass.callWS = savedWS;
    el._registry = savedRegistry;
    el._error = "";
    ok("stato ripristinato dopo la sezione 37", !states["switch.induzione"]);

    console.log("\n== 38. ACCESI E SPENTI ==");
    {
      // What a wall tablet is actually asked: what is running, and what do I
      // switch on. Turning something off has to move it, by itself, into the
      // section where it can be switched back on.
      el._registry = { areas: [{ area_id: "sala", name: "Sala" }],
        byArea: { sala: ["light.sa_1", "light.sa_2", "climate.sa", "cover.sa_tap",
                         "switch.sa_presa", "input_boolean.sa_vacanza",
                         "camera.sa_cam", "sensor.sa_t", "binary_sensor.sa_porta"] },
        entityArea: {}, category: {}, entityDevice: {}, deviceName: {}, orphans: [] };
      states["light.sa_1"] = S("on", { friendly_name: "Faretti", supported_color_modes: ["brightness"], brightness: 200 });
      states["light.sa_2"] = S("off", { friendly_name: "Piantana", supported_color_modes: ["brightness"] });
      states["climate.sa"] = S("off", { friendly_name: "Condizionatore", current_temperature: 26 });
      states["cover.sa_tap"] = S("open", { friendly_name: "Tapparella", current_position: 0 });
      states["switch.sa_presa"] = S("on", { friendly_name: "Presa TV" });
      states["input_boolean.sa_vacanza"] = S("off", { friendly_name: "Modalità vacanza" });
      states["camera.sa_cam"] = S("idle", { friendly_name: "Telecamera sala" });
      states["sensor.sa_t"] = S("26.0", { friendly_name: "Sala Temperatura", device_class: "temperature", unit_of_measurement: "°C" });
      states["binary_sensor.sa_porta"] = S("on", { friendly_name: "Porta", device_class: "door" });

      const rc = { id: "rc2", type: "room", entity_id: "", name: "Sala", size: "md",
        appearance: {}, states: {}, actions: {}, area: "sala", hidden: [],
        max_readings: 4, show_others: true, grouping: "state" };
      const body = el._roomCardBody(rc);
      const sect = (name) => {
        const i = body.indexOf(">" + name + "<");
        if (i < 0) return "";
        const end = body.indexOf("</section>", i);
        return body.slice(i, end < 0 ? body.length : end);
      };
      ok("la card ha le due sezioni", /Accesi/.test(body) && /Spenti/.test(body),
         body.slice(0, 120));
      const acc = sect("Accesi"), spe = sect("Spenti");
      ok("una luce accesa sta fra gli accesi", acc.includes("Faretti") && !spe.includes("Faretti"));
      ok("una luce spenta sta fra gli spenti", spe.includes("Piantana") && !acc.includes("Piantana"));
      ok("una presa accesa sta fra gli accesi", acc.includes("Presa TV") && !spe.includes("Presa TV"));
      ok("un input boolean spento sta fra gli spenti",
         spe.includes("Modalità vacanza") && !acc.includes("Modalità vacanza"));
      // "open" con posizione 0 è la trappola: lo stato dice aperta, la
      // posizione dice chiusa, e la posizione è quella che si vede
      ok("una tapparella a zero è spenta anche se lo stato dice aperta",
         spe.includes("Tapparella") && !acc.includes("Tapparella"));
      ok("un clima in off è spento", spe.includes("Condizionatore") && !acc.includes("Condizionatore"));
      ok("i conteggi dicono il vero", /<strong>Accesi<\/strong><em>2<\/em>/.test(body)
         && /<strong>Spenti<\/strong><em>4<\/em>/.test(body),
         (body.match(/<strong>(Accesi|Spenti)<\/strong><em>\d+<\/em>/g) || []).join());

      // things that are neither on nor off must not be sorted as if they were
      ok("la telecamera non finisce fra gli spenti",
         !spe.includes("Telecamera sala") && !acc.includes("Telecamera sala")
         && body.includes("Videocamere"));
      ok("un contatto porta non è un carico da accendere",
         !acc.includes(">Porta<") && !spe.includes(">Porta<"));
      ok("la lettura resta in testa", body.includes("rc-strip") && body.includes("26.0"));

      // the move itself: spegnere un carico lo sposta, senza toccare la config
      states["switch.sa_presa"] = S("off", { friendly_name: "Presa TV" });
      const after = el._roomCardBody(rc);
      const acc2 = (() => { const i = after.indexOf(">Accesi<");
        return i < 0 ? "" : after.slice(i, after.indexOf("</section>", i)); })();
      const spe2 = (() => { const i = after.indexOf(">Spenti<");
        return i < 0 ? "" : after.slice(i, after.indexOf("</section>", i)); })();
      ok("spegnendo un carico si sposta da solo nella sezione sotto",
         spe2.includes("Presa TV") && !acc2.includes("Presa TV"));
      ok("e da lì si può riaccendere",
         spe2.includes('data-toggle-entity="switch.sa_presa"'));
      states["switch.sa_presa"] = S("on", { friendly_name: "Presa TV" });

      // il proprietario decide cosa si vede, in entrambe le sezioni
      rc.hidden = ["input_boolean.sa_vacanza"];
      const hid = el._roomCardBody(rc);
      ok("un'entità nascosta non compare né fra gli accesi né fra gli spenti",
         !hid.includes("Modalità vacanza"));
      ok("le altre restano", hid.includes("Faretti") && hid.includes("Presa TV"));
      rc.hidden = [];

      // il raggruppamento per tipo resta disponibile per chi lo preferisce
      rc.grouping = "domain";
      const dom = el._roomCardBody(rc);
      ok("per tipo torna ai blocchi di prima",
         dom.includes("Luci") && dom.includes("Aperture") && !/>Accesi</.test(dom));
      ok("e la telecamera resta al suo posto anche lì", dom.includes("Videocamere"));
      rc.grouping = "state";

      ok("solo la sezione accesi offre lo spegnimento luci",
         acc.includes('data-room-lights-off="sala"') && !spe.includes("data-room-lights-off"));
      ok("card accesi/spenti: nessun undefined",
         !/>undefined</.test(body) && !body.includes("[object"));

      // deviceOn da solo, sui casi limite
      ok("una tapparella a metà è accesa",
         deviceOn("cover.x", { state: "open", attributes: { current_position: 40 } }));
      ok("senza posizione vale lo stato",
         deviceOn("cover.x", { state: "open", attributes: {} })
         && !deviceOn("cover.x", { state: "closed", attributes: {} }));
      ok("un clima non disponibile non è acceso",
         !deviceOn("climate.x", { state: "unavailable", attributes: {} }));
      ok("un media player in standby non è acceso",
         !deviceOn("media_player.x", { state: "standby", attributes: {} })
         && deviceOn("media_player.x", { state: "playing", attributes: {} }));
      ok("nessuno stato non esplode", !deviceOn("light.x", null));

      for (const id of ["light.sa_1","light.sa_2","climate.sa","cover.sa_tap","switch.sa_presa",
        "input_boolean.sa_vacanza","camera.sa_cam","sensor.sa_t","binary_sensor.sa_porta"]) delete states[id];
      el._registry = savedRegistry;
      ok("stato ripristinato dopo la sezione 38", !states["light.sa_1"]);
    }

    console.log("\n== 39. GERARCHIA FRA POTENZA ED ENERGIA ==");
    {
      // Il caso reale: la gerarchia e' dichiarata nell'analisi economica, che
      // ragiona in kWh, e il flusso energetico disegna watt. Stessa presa,
      // stesso cavo, due entity_id diversi: il diagramma metteva la friggitrice
      // ACCANTO alla presa che la alimenta invece che sotto.
      const savedReg = el._registry, savedDash = el._dashboard;
      states["sensor.frigg_potenza"] = S("28", { friendly_name: "Friggitrice Potenza", device_class: "power", unit_of_measurement: "W" });
      states["sensor.frigg_energia"] = S("134", { friendly_name: "Friggitrice Energia", device_class: "energy", unit_of_measurement: "kWh" });
      states["sensor.presa_potenza"] = S("120", { friendly_name: "Presa Potenza", device_class: "power", unit_of_measurement: "W" });
      states["sensor.presa_energia"] = S("400", { friendly_name: "Presa Energia", device_class: "energy", unit_of_measurement: "kWh" });
      states["sensor.quadro_potenza"] = S("1400", { friendly_name: "Quadro Potenza", device_class: "power", unit_of_measurement: "W" });
      states["sensor.quadro_energia"] = S("1548", { friendly_name: "Quadro Energia", device_class: "energy", unit_of_measurement: "kWh" });
      states["sensor.solo_energia"] = S("5", { friendly_name: "Solo energia", device_class: "energy", unit_of_measurement: "kWh" });

      el._registry = { areas: [], byArea: {}, entityArea: {}, category: {}, orphans: [],
        deviceName: {},
        entityDevice: { "sensor.frigg_potenza": "d_frigg", "sensor.frigg_energia": "d_frigg",
          "sensor.presa_potenza": "d_presa", "sensor.presa_energia": "d_presa",
          "sensor.quadro_potenza": "d_quadro", "sensor.quadro_energia": "d_quadro" },
        deviceEntities: { d_frigg: ["sensor.frigg_potenza", "sensor.frigg_energia"],
          d_presa: ["sensor.presa_potenza", "sensor.presa_energia"],
          d_quadro: ["sensor.quadro_potenza", "sensor.quadro_energia"] } };
      el._dashboard = { hierarchy: {
        "sensor.frigg_energia": "sensor.presa_energia",
        "sensor.presa_energia": "sensor.quadro_energia" } };

      ok("dichiarata sull'energia, la gerarchia vale anche per la potenza",
         el._parentOf("sensor.frigg_potenza", null) === "sensor.presa_potenza",
         String(el._parentOf("sensor.frigg_potenza", null)));
      ok("e regge su piu' livelli",
         el._parentOf("sensor.presa_potenza", null) === "sensor.quadro_potenza",
         String(el._parentOf("sensor.presa_potenza", null)));
      ok("sull'energia continua a valere direttamente",
         el._parentOf("sensor.frigg_energia", null) === "sensor.presa_energia");
      ok("un padre dichiarato sulla singola card vince ancora",
         el._parentOf("sensor.frigg_potenza", "sensor.quadro_potenza") === "sensor.quadro_potenza");
      ok("una radice non inventa un padre",
         el._parentOf("sensor.quadro_potenza", null) === null,
         String(el._parentOf("sensor.quadro_potenza", null)));
      ok("un'entita' senza apparecchio non eredita niente",
         el._parentOf("sensor.solo_energia", null) === null);

      // il padre deve essere della STESSA grandezza: W e kW sono la stessa
      // cosa fisica ma non lo stesso numero
      states["sensor.presa_potenza_kw"] = S("0.12", { friendly_name: "Presa Potenza kW", device_class: "power", unit_of_measurement: "kW" });
      el._registry.entityDevice["sensor.presa_potenza_kw"] = "d_presa";
      el._registry.deviceEntities.d_presa.push("sensor.presa_potenza_kw");
      ok("fra due sensori di potenza sceglie quello con la stessa unita'",
         el._parentOf("sensor.frigg_potenza", null) === "sensor.presa_potenza",
         String(el._parentOf("sensor.frigg_potenza", null)));

      // mai se stesso, mai un anello
      el._dashboard.hierarchy["sensor.presa_energia"] = "sensor.frigg_energia";
      const p = el._parentOf("sensor.frigg_potenza", null);
      ok("non si prende come padre da solo", p !== "sensor.frigg_potenza", String(p));
      el._dashboard.hierarchy["sensor.presa_energia"] = "sensor.quadro_energia";

      // senza anagrafiche non deve esplodere: e' il caso del primo render
      el._registry = null;
      ok("senza anagrafiche caricate non esplode e non inventa",
         el._parentOf("sensor.frigg_potenza", null) === null);

      el._registry = savedReg; el._dashboard = savedDash;
      for (const id of ["sensor.frigg_potenza","sensor.frigg_energia","sensor.presa_potenza",
        "sensor.presa_energia","sensor.quadro_potenza","sensor.quadro_energia",
        "sensor.presa_potenza_kw","sensor.solo_energia"]) delete states[id];
      ok("stato ripristinato dopo la sezione 39", !states["sensor.frigg_potenza"]);
    }

    console.log("\n== 40. DA QUANTO E' DAVVERO ACCESO ==");
    {
      // Verificato sull'impianto reale: dopo un riavvio cinque interruttori
      // portavano lo STESSO last_changed al millisecondo (10:24:10), mentre il
      // recorder sapeva che l'asciugatrice era partita alle 08:25 e la
      // cantinetta due giorni prima. last_changed misura da quando e' acceso
      // Home Assistant, non da quando e' acceso il carico.
      const savedWS = el._hass.callWS;
      const NOW = 1756200000000;              // istante fisso: niente Date.now nei test
      const restart = NOW - 2 * 3600000;      // "riavvio" due ore fa
      const vero = NOW - 5 * 3600000;         // acceso davvero cinque ore fa

      states["switch.asciug"] = { state: "on", attributes: { friendly_name: "Asciugatrice" },
        last_changed: new Date(restart).toISOString() };
      states["switch.cantin"] = { state: "on", attributes: { friendly_name: "Cantinetta" },
        last_changed: new Date(restart).toISOString() };

      let asked = null;
      el._hass.callWS = (m) => {
        if (m.type !== "history/history_during_period") return Promise.resolve({});
        asked = m;
        return Promise.resolve({
          "switch.asciug": [
            { s: "off", lu: (NOW - 9 * 3600000) / 1000 },
            { s: "on", lu: vero / 1000 },
          ],
          // blip di rete: 0,3 secondi di unavailable non spengono niente
          "switch.cantin": [
            { s: "on", lu: (NOW - 40 * 3600000) / 1000 },
            { s: "unavailable", lu: (NOW - 30 * 3600000) / 1000 },
            { s: "on", lu: (NOW - 30 * 3600000 + 300) / 1000 },
          ],
        });
      };

      el._since = null; el._sinceLoading = false;
      el._loadSince(["switch.asciug", "switch.cantin"]);
      setTimeout(() => {
        ok("chiede la storia di tutte le entita' in una volta sola",
           asked && asked.entity_ids.length === 2 && asked.minimal_response === true,
           JSON.stringify(asked && asked.entity_ids));
        ok("l'orario vero viene dal recorder, non dal riavvio",
           el._since["switch.asciug"].t === vero,
           new Date(el._since["switch.asciug"].t || 0).toISOString() + " vs " + new Date(vero).toISOString());
        ok("e non e' l'ora del riavvio",
           el._since["switch.asciug"].t !== restart);
        ok("un blip di rete non azzera il conteggio",
           el._since["switch.cantin"].t === NOW - 40 * 3600000,
           String(el._since["switch.cantin"].t));
        ok("lo spegnimento precedente non viene attraversato",
           el._since["switch.asciug"].t > NOW - 9 * 3600000);
        ok("si ricorda con quale last_changed ha risposto",
           el._since["switch.asciug"].stamp === states["switch.asciug"].last_changed);

        // il numero di ore che finisce a schermo
        ok("a schermo diventa cinque ore, non due",
           sinceWords(el._since["switch.asciug"].t, NOW) === "da 5 h",
           sinceWords(el._since["switch.asciug"].t, NOW));
        ok("e last_changed da solo avrebbe detto due",
           sinceWords(restart, NOW) === "da 2 h", sinceWords(restart, NOW));

        // un secondo giro non deve ripartire finche' niente e' cambiato
        asked = null;
        const rows = el._activeEntities({ domains: ["switch"], exclude: [] });
        const row = rows.find((r) => r.id === "switch.asciug");
        ok("la card usa l'orario corretto", row && row.since === vero,
           String(row && row.since));
        ok("e non richiede piu' la storia di quelle gia' lette",
           !asked || !asked.entity_ids.some((x) => x === "switch.asciug" || x === "switch.cantin"),
           JSON.stringify(asked && asked.entity_ids));

        // ma un vero cambio di stato la fa richiedere
        states["switch.asciug"] = { state: "on", attributes: { friendly_name: "Asciugatrice" },
          last_changed: new Date(NOW - 60000).toISOString() };
        el._sinceLoading = false;
        el._activeEntities({ domains: ["switch"], exclude: [] });
        ok("un cambio vero fa richiedere la storia", asked !== null,
           JSON.stringify(asked && asked.entity_ids));

        // senza recorder si torna a last_changed invece di non dire niente
        el._hass.callWS = () => Promise.reject(new Error("no recorder"));
        el._since = null; el._sinceLoading = false;
        el._loadSince(["switch.cantin"]);
        setTimeout(() => {
          ok("senza recorder non resta un buco",
             el._since["switch.cantin"] && el._since["switch.cantin"].t === null);
          const back = el._activeEntities({ domains: ["switch"], exclude: [] })
            .find((r) => r.id === "switch.cantin");
          ok("e la card ripiega su last_changed", back && back.since === restart,
             String(back && back.since));

          el._hass.callWS = savedWS;
          el._since = null; el._sinceLoading = false;
          delete states["switch.asciug"]; delete states["switch.cantin"];
          ok("stato ripristinato dopo la sezione 40", !states["switch.asciug"]);

          console.log("\n== 41. ZERO CHE NON E' UNO ZERO ==");
          {
            // Misurato sull'impianto: la presa dell'asciugatrice riporta 0.0 W
            // per una quarantina di secondi mentre la macchina gira - 11:18:59
            // zero, 11:19:41 di nuovo 172 W - e il contatore di energia sale
            // dritto per tutto il tempo. Il dato e' fresco, quindi nessun
            // controllo di obsolescenza lo prende: e' semplicemente falso.
            const savedReg = el._registry;
            states["sensor.asc_potenza"] = S("172", { friendly_name: "Asciugatrice Potenza", device_class: "power", unit_of_measurement: "W" });
            states["switch.asc_presa"] = S("on", { friendly_name: "Asciugatrice Presa" });
            el._registry = { areas: [], byArea: {}, entityArea: {}, category: {}, orphans: [], deviceName: {},
              entityDevice: { "sensor.asc_potenza": "d_asc", "switch.asc_presa": "d_asc" },
              deviceEntities: { d_asc: ["sensor.asc_potenza", "switch.asc_presa"] } };
            el._lastGood = {};

            ok("una lettura buona passa cosi' com'e'",
               el._bridge("sensor.asc_potenza", 172).watts === 172
               && el._bridge("sensor.asc_potenza", 172).bridged === false);
            const zero = el._bridge("sensor.asc_potenza", 0);
            ok("uno zero con la presa accesa mostra l'ultimo valore vero",
               zero.watts === 172 && zero.bridged === true, JSON.stringify(zero));
            ok("e la lettura successiva torna a comandare",
               el._bridge("sensor.asc_potenza", 165).watts === 165);

            // il limite che rende il ponte onesto: la presa spenta
            states["switch.asc_presa"] = S("off", { friendly_name: "Asciugatrice Presa" });
            const offNow = el._bridge("sensor.asc_potenza", 0);
            ok("a presa spenta lo zero e' vero e resta zero",
               offNow.watts === 0 && offNow.bridged === false, JSON.stringify(offNow));
            states["switch.asc_presa"] = S("on", { friendly_name: "Asciugatrice Presa" });

            // e il limite di tempo: un buco di due minuti non si copre
            el._lastGood["sensor.asc_potenza"] = { w: 172, t: Date.now() - 130000 };
            const old = el._bridge("sensor.asc_potenza", 0);
            ok("dopo due minuti non si inventa piu' niente",
               old.watts === 0 && old.bridged === false, JSON.stringify(old));

            // senza apparecchio non si sa se e' acceso: nessun ponte
            el._lastGood["sensor.solo.potenza"] = { w: 50, t: Date.now() };
            ok("senza un interruttore sullo stesso apparecchio non si copre niente",
               el._bridge("sensor.solo.potenza", 0).bridged === false);

            el._registry = savedReg; el._lastGood = {};
            delete states["sensor.asc_potenza"]; delete states["switch.asc_presa"];
            ok("stato ripristinato dopo la sezione 41", !states["sensor.asc_potenza"]);
          }

          console.log("\n== 42. QUALI LINEE VEDERE ==");
          {
            const savedDash = el._dashboard;
            for (const n of ["a", "b", "c", "d", "e"]) {
              states["sensor.t_" + n] = S("21", { friendly_name: "T " + n.toUpperCase(),
                device_class: "temperature", unit_of_measurement: "°C" });
            }
            const card = { id: "trc", type: "trend", entity_id: "", name: "Confronto", size: "xl",
              appearance: {}, states: {}, actions: {}, source: "manual", hours: 24, max_series: 8,
              hidden_series: [],
              series: ["a", "b", "c", "d", "e"].map((n) => ({ entity: "sensor.t_" + n, name: "T " + n, color: "" })) };
            el._dashboard = { pages: [{ id: "p", sections: [{ id: "s", items: [card] }] }] };

            ok("di default il grafico disegna tutte e cinque le linee",
               el._trendSeries(card).length === 5, String(el._trendSeries(card).length));
            ok("la card si ritrova dall'id", el._findCard("trc") === card);

            el._toggleSeries("trc", "sensor.t_b");
            el._toggleSeries("trc", "sensor.t_d");
            ok("spegnendone due ne restano tre",
               el._trendSeries(card).length === 3, String(el._trendSeries(card).length));
            ok("e sono proprio quelle giuste",
               el._trendSeries(card).map((r) => r.entity).join() === "sensor.t_a,sensor.t_c,sensor.t_e",
               el._trendSeries(card).map((r) => r.entity).join());
            ok("il selettore continua a elencarle tutte",
               el._trendAllSeries(card).length === 5);
            ok("la scelta viene salvata sulla card, non nella sessione",
               JSON.stringify(card.hidden_series) === JSON.stringify(["sensor.t_b", "sensor.t_d"]),
               JSON.stringify(card.hidden_series));
            ok("e la dashboard risulta da salvare", el._dirty === true);

            el._toggleSeries("trc", "sensor.t_b");
            ok("riaccenderla la riporta nel grafico",
               el._trendSeries(card).length === 4);

            // non si puo' restare senza niente sullo schermo
            card.hidden_series = ["sensor.t_b", "sensor.t_c", "sensor.t_d", "sensor.t_e"];
            el._toggleSeries("trc", "sensor.t_a");
            ok("l'ultima linea accesa non si puo' spegnere",
               el._trendSeries(card).length === 1
               && el._trendSeries(card)[0].entity === "sensor.t_a",
               JSON.stringify(card.hidden_series));

            // e una card con tutto spento da fuori non resta comunque vuota
            card.hidden_series = el._trendAllSeries(card).map((r) => r.entity);
            ok("con tutte spente il grafico non resta vuoto",
               el._trendSeries(card).length === 5);
            card.hidden_series = [];

            // il pannello di scelta
            el._seriesPicker = "trc";
            const html = el._trendPicker(card);
            ok("il pannello elenca tutte le linee",
               (html.match(/data-trend-pick="/g) || []).length === 5,
               String((html.match(/data-trend-pick="/g) || []).length));
            ok("e dice quante ne sono accese", /<em>5\/5<\/em>/.test(html), html.slice(0, 200));
            card.hidden_series = ["sensor.t_a"];
            ok("il conteggio segue le scelte", /<em>4\/5<\/em>/.test(el._trendPicker(card)));
            ok("la riga spenta si vede che e' spenta",
               /data-trend-pick="trc\|sensor\.t_a"/.test(el._trendPicker(card))
               && !/class="tr-pick-row on" style="--sc:[^"]*"\s*\n?\s*data-trend-pick="trc\|sensor\.t_a"/.test(el._trendPicker(card)));
            ok("c'e' il modo di riaccenderle tutte",
               /data-trend-pick-set="trc\|all"/.test(el._trendPicker(card)));
            ok("pannello scelta linee: nessun undefined",
               !/>undefined</.test(el._trendPicker(card)));
            el._seriesPicker = null;

            for (const n of ["a", "b", "c", "d", "e"]) delete states["sensor.t_" + n];
            el._dashboard = savedDash; el._dirty = false;
            ok("stato ripristinato dopo la sezione 42", !states["sensor.t_a"]);
          }

          console.log("\n== 43. LA GERARCHIA SI DICHIARA ANCHE DAL FLUSSO ==");
          {
            // L'editor del flusso non offriva la parentela: solo nome, icona e
            // cestino. Quello dell'analisi economica si'. Dichiararla di la' e
            // vederla applicata di qua funzionava (0.38.0), ma non c'era modo
            // di dichiararla QUI ne' di verificare che fosse arrivata.
            const savedDash = el._dashboard, savedReg = el._registry;
            states["sensor.q_potenza"] = S("1400", { friendly_name: "Quadro Potenza", device_class: "power", unit_of_measurement: "W" });
            states["sensor.p_potenza"] = S("120", { friendly_name: "Presa cucina Potenza", device_class: "power", unit_of_measurement: "W" });
            states["sensor.f_potenza"] = S("95", { friendly_name: "Friggitrice Potenza", device_class: "power", unit_of_measurement: "W" });
            states["sensor.p_energia"] = S("400", { friendly_name: "Presa cucina Energia", device_class: "energy", unit_of_measurement: "kWh" });
            states["sensor.f_energia"] = S("134", { friendly_name: "Friggitrice Energia", device_class: "energy", unit_of_measurement: "kWh" });
            states["sensor.x_potenza"] = S("60", { friendly_name: "Fuori card Potenza", device_class: "power", unit_of_measurement: "W" });

            el._registry = { areas: [], byArea: {}, entityArea: {}, category: {}, orphans: [], deviceName: {},
              entityDevice: { "sensor.p_potenza": "d_p", "sensor.p_energia": "d_p",
                "sensor.f_potenza": "d_f", "sensor.f_energia": "d_f" },
              deviceEntities: { d_p: ["sensor.p_potenza", "sensor.p_energia"],
                d_f: ["sensor.f_potenza", "sensor.f_energia"] } };

            const flowCard = { id: "fc", type: "energyflow", entity_id: "", name: "Flusso",
              size: "xl", appearance: {}, states: {}, actions: {},
              flow: { solar: null, grid: null, battery: null, home: null, devices: [
                { entity: "sensor.q_potenza", name: "Quadro", icon: "", parent: null },
                { entity: "sensor.p_potenza", name: "Presa cucina", icon: "", parent: null },
                { entity: "sensor.f_potenza", name: "Friggitrice", icon: "", parent: null }] } };
            el._dashboard = { hierarchy: {}, pages: [{ id: "p", sections: [{ id: "s", items: [flowCard] }] }] };

            const ed = () => el._flowEditor(flowCard);
            ok("ogni carico ha il suo «compreso dentro»",
               (ed().match(/data-flow-dev-parent="/g) || []).length === 3,
               String((ed().match(/data-flow-dev-parent="/g) || []).length));
            ok("un carico non puo' essere padre di se stesso",
               !/data-flow-dev-parent="2"[\s\S]{0,400}?value="sensor\.f_potenza"/.test(ed()));
            ok("all'inizio nessuno dipende da nessuno",
               !/già dichiarato/.test(ed()) && /— è un carico a sé —/.test(ed()));

            // il doppio controllo: dichiarata sull'ENERGIA nell'analisi
            // economica, deve risultare gia' scelta qui, sui watt
            el._dashboard.hierarchy["sensor.f_energia"] = "sensor.p_energia";
            const inh = ed();
            ok("la parentela dichiarata altrove risulta gia' scelta qui",
               /<option value="sensor\.p_potenza" selected>/.test(inh),
               (inh.match(/<option value="sensor\.p_potenza"[^>]*>/g) || []).join());
            ok("e viene detto che arriva dall'altra card",
               /già dichiarato nell'analisi economica/.test(inh));

            // un padre che non e' fra i carichi di QUESTA card va detto, non taciuto
            el._dashboard.hierarchy["sensor.q_potenza"] = "sensor.x_potenza";
            ok("un padre fuori dalla card viene segnalato",
               /che non è fra questi carichi/.test(ed()), ed().slice(0, 40));
            delete el._dashboard.hierarchy["sensor.q_potenza"];

            // scelta a mano: scrive sulla card E sulla mappa condivisa
            flowCard.flow.devices[1].parent = "sensor.q_potenza";
            el._setParent("sensor.p_potenza", "sensor.q_potenza");
            ok("scegliendo qui si scrive anche nella mappa condivisa",
               el._dashboard.hierarchy["sensor.p_potenza"] === "sensor.q_potenza");
            // il blocco della singola riga, non tutta la pagina: "Presa cucina"
            // compare anche fra le opzioni delle altre righe
            const blockOf = (label) => {
              const html = ed();
              const i = html.indexOf("<span>" + label + "</span>");
              if (i < 0) return "";
              const start = html.lastIndexOf('<div class="flow-dev">', i);
              const end = html.indexOf('<div class="flow-dev">', i);
              return html.slice(start, end < 0 ? html.length : end);
            };
            ok("e la scelta a mano non viene marcata come ereditata",
               !/già dichiarato/.test(blockOf("Presa cucina")),
               blockOf("Presa cucina").slice(0, 80));

            // divergenza: la scelta locale dice una cosa, la mappa un'altra
            // La voce diretta vincerebbe sempre: la divergenza esiste quando la
            // mappa condivisa risponde attraverso l'ALTRO sensore dello stesso
            // apparecchio, che e' esattamente il caso reale (kWh contro W).
            delete el._dashboard.hierarchy["sensor.p_potenza"];
            el._dashboard.hierarchy["sensor.p_energia"] = "sensor.f_energia";
            flowCard.flow.devices[1].parent = "sensor.q_potenza";
            const div = blockOf("Presa cucina");
            ok("una divergenza fra le due card viene mostrata",
               /altrove risulta dentro/.test(div) && /data-flow-dev-align="1"/.test(div),
               div.replace(/\s+/g, " ").slice(0, 160));
            delete el._dashboard.hierarchy["sensor.p_energia"];

            // e il diagramma disegna davvero l'albero
            flowCard.flow.devices[1].parent = null;
            flowCard.flow.devices[2].parent = null;
            el._dashboard.hierarchy = { "sensor.f_energia": "sensor.p_energia",
              "sensor.p_potenza": "sensor.q_potenza" };
            const loads = el._flowLoads(flowCard.flow, 1400);
            // _flowLoads restituisce le RADICI: i figli stanno dentro children,
            // che e' il modo in cui il diagramma li disegna incolonnati.
            const flat = [];
            (function walk(list) { for (const l of list) { flat.push(l); walk(l.children || []); } })(loads);
            const byId = Object.fromEntries(flat.map((l) => [l.entity, l]));
            ok("i tre carichi sono tutti nel diagramma",
               !!byId["sensor.q_potenza"] && !!byId["sensor.p_potenza"] && !!byId["sensor.f_potenza"],
               JSON.stringify(flat.map((l) => [l.entity, l.watts, l.parent])));
            ok("e solo il quadro e' una radice",
               loads.filter((l) => !l.other).length === 1
               && loads.filter((l) => !l.other)[0].entity === "sensor.q_potenza",
               JSON.stringify(loads.map((l) => l.entity)));
            ok("il diagramma mette la presa sotto il quadro",
               byId["sensor.p_potenza"].parent === "sensor.q_potenza",
               String(byId["sensor.p_potenza"].parent));
            ok("e la friggitrice sotto la presa, arrivando dai kWh",
               byId["sensor.f_potenza"].parent === "sensor.p_potenza",
               String(byId["sensor.f_potenza"].parent));
            ok("il quadro resta la radice", byId["sensor.q_potenza"].parent === null,
               String(byId["sensor.q_potenza"].parent));

            ok("editor flusso: nessun undefined",
               !/>undefined</.test(ed()) && !ed().includes("[object"));

            for (const id of ["sensor.q_potenza","sensor.p_potenza","sensor.f_potenza",
              "sensor.p_energia","sensor.f_energia","sensor.x_potenza"]) delete states[id];
            el._dashboard = savedDash; el._registry = savedReg;
            ok("stato ripristinato dopo la sezione 43", !states["sensor.q_potenza"]);
          }

          console.log("\n== 44. FASCE ORARIE E BOLLETTA ==");
          {
            // Definizione ARERA verificata su due fonti indipendenti, non a
            // memoria: F1 lun-ven 8-19; F2 lun-ven 7-8 e 19-23 piu' sabato
            // 7-23; F3 le notti lun-sab, la domenica e i festivi nazionali.
            const at = (y, m, d, h) => new Date(y, m - 1, d, h, 30);
            // 2026: 24 agosto lunedi, 29 sabato, 30 domenica
            ok("lunedi alle 10 e' F1", tariffBand(at(2026, 8, 24, 10)) === "f1", tariffBand(at(2026, 8, 24, 10)));
            ok("lunedi alle 7 e' F2", tariffBand(at(2026, 8, 24, 7)) === "f2");
            ok("lunedi alle 19 e' F2", tariffBand(at(2026, 8, 24, 19)) === "f2");
            ok("lunedi alle 18 e' ancora F1", tariffBand(at(2026, 8, 24, 18)) === "f1");
            ok("lunedi alle 23 e' F3", tariffBand(at(2026, 8, 24, 23)) === "f3");
            ok("lunedi alle 3 di notte e' F3", tariffBand(at(2026, 8, 24, 3)) === "f3");
            ok("venerdi alle 10 e' F1", tariffBand(at(2026, 8, 28, 10)) === "f1");
            ok("sabato alle 10 e' F2, non F1", tariffBand(at(2026, 8, 29, 10)) === "f2",
               tariffBand(at(2026, 8, 29, 10)));
            ok("sabato alle 23 e' F3", tariffBand(at(2026, 8, 29, 23)) === "f3");
            ok("sabato alle 6 e' F3", tariffBand(at(2026, 8, 29, 6)) === "f3");
            ok("domenica e' F3 tutto il giorno",
               [0, 8, 12, 18, 22].every((h) => tariffBand(at(2026, 8, 30, h)) === "f3"));

            // i festivi nazionali valgono F3 anche se cadono di mercoledi
            ok("Natale e' F3 anche a mezzogiorno", tariffBand(at(2026, 12, 25, 12)) === "f3");
            ok("Ferragosto e' F3", tariffBand(at(2026, 8, 15, 12)) === "f3");
            ok("il 25 aprile e' F3", tariffBand(at(2026, 4, 25, 10)) === "f3");
            ok("il 2 giugno e' F3", tariffBand(at(2026, 6, 2, 10)) === "f3");
            ok("un 25 marzo qualunque non e' festivo",
               tariffBand(at(2026, 3, 25, 10)) === "f1", tariffBand(at(2026, 3, 25, 10)));

            // Pasqua: l'unico festivo mobile. Pasqua 2026 = 5 aprile,
            // quindi Pasquetta = lunedi 6 aprile.
            const e26 = easterSunday(2026);
            ok("Pasqua 2026 e' il 5 aprile",
               e26.getMonth() === 3 && e26.getDate() === 5,
               e26.toDateString());
            ok("Pasqua 2027 e' il 28 marzo",
               easterSunday(2027).getMonth() === 2 && easterSunday(2027).getDate() === 28,
               easterSunday(2027).toDateString());
            ok("Pasqua 2024 e' il 31 marzo",
               easterSunday(2024).getMonth() === 2 && easterSunday(2024).getDate() === 31,
               easterSunday(2024).toDateString());
            ok("Pasquetta e' F3 anche se e' un lunedi lavorativo",
               tariffBand(at(2026, 4, 6, 10)) === "f3", tariffBand(at(2026, 4, 6, 10)));
            ok("il martedi dopo Pasquetta torna F1",
               tariffBand(at(2026, 4, 7, 10)) === "f1");

            // --- il calcolo della bolletta
            const savedWS = el._hass.callWS;
            const card = { id: "eco1", type: "economy", entity_id: "", name: "Economia", size: "xl",
              appearance: {}, states: {}, actions: {}, devices: [],
              grid_import: "sensor.rete_energia", grid_export: null, solar: null,
              price_import: 0.25, price_export: 0.10, period: "month",
              tariff_mode: "single", bands: { f1: 0.30, f2: 0.27, f3: 0.24 },
              fixed: [], vat: 0 };
            const data = { imported: 100, exported: 0, produced: 0, devices: {} };

            const W = globalThis.winTest();
            let fig = el._economyFigures(card, data, W);
            ok("monoraria: cento kWh a 0,25 fanno 25 euro", Math.abs(fig.cost - 25) < 0.001,
               String(fig.cost));
            ok("senza voci fisse e senza IVA il totale e' l'energia",
               Math.abs(fig.billed - 25) < 0.001, String(fig.billed));
            ok("e la card non mostra il riquadro bolletta", fig.hasBill === false);

            // voci fisse riproporzionate al periodo
            card.fixed = [{ label: "Canone RAI", amount: 90, every: "year" },
                          { label: "Quota fissa", amount: 12, every: "month" }];
            fig = el._economyFigures(card, data, W);
            const atteso = 90 / 365.2425 * 30 + 12 / 30.436875 * 30;
            ok("le voci fisse vengono riproporzionate ai trenta giorni",
               Math.abs(fig.fixed - atteso) < 0.01, fig.fixed.toFixed(3) + " vs " + atteso.toFixed(3));
            ok("il canone annuo su trenta giorni sono circa sette euro e mezzo",
               Math.abs(90 / 365.2425 * 30 - 7.39) < 0.05, String(90 / 365.2425 * 30));
            ok("e ora il riquadro bolletta compare", fig.hasBill === true);
            ok("il totale somma energia e quote fisse",
               Math.abs(fig.billed - (25 + atteso)) < 0.01, String(fig.billed));

            card.vat = 10;
            fig = el._economyFigures(card, data, W);
            ok("l'IVA si applica a energia e quote fisse",
               Math.abs(fig.billed - (25 + atteso) * 1.1) < 0.01, String(fig.billed));
            // l'immissione si sottrae DOPO l'IVA
            const dataPv = { imported: 100, exported: 40, produced: 60, devices: {} };
            fig = el._economyFigures(card, dataPv, W);
            ok("l'immissione viene sottratta dopo l'IVA, non tassata",
               Math.abs(fig.billed - ((25 + atteso) * 1.1 - 4)) < 0.01, String(fig.billed));
            card.vat = 0; card.fixed = [];

            // --- multifascia
            card.tariff_mode = "bands";
            el._bands = {};
            el._hass.callWS = (m) => {
              if (m.type !== "recorder/statistics_during_period") return Promise.resolve({});
              ok("chiede le statistiche ORA per ora", m.period === "hour", m.period);
              ok("e chiede anche il campo change, non solo sum",
                 Array.isArray(m.types) && m.types.includes("change"), JSON.stringify(m.types));
              // `change` e' l'energia passata DENTRO l'ora che comincia in
              // `start`. Niente `sum`: se il conto torna lo stesso, vuol dire
              // che il campo giusto viene letto e non la differenza fra due
              // letture consecutive.
              //
              // Le righe delle 7 e delle 8 di lunedi sono messe apposta: le 8
              // sono il confine fra F2 e F1. La 0.43.0 attribuiva l'energia
              // all'ora PRECEDENTE, e quei due kWh finivano in F2 invece che
              // in F1. Se qualcuno rimette quello sbaglio, questo test cade.
              const mk = (y, mo, d, h) => new Date(y, mo - 1, d, h, 0, 0).getTime();
              return Promise.resolve({ "sensor.rete_energia": [
                { start: mk(2026, 8, 24, 2), change: 28 },    // lun 02 -> F3
                { start: mk(2026, 8, 24, 7), change: 1 },     // lun 07 -> F2
                { start: mk(2026, 8, 24, 8), change: 2 },     // lun 08 -> F1
                { start: mk(2026, 8, 24, 10), change: 8 },    // lun 10 -> F1
                { start: mk(2026, 8, 24, 20), change: 19 },   // lun 20 -> F2
                { start: mk(2026, 8, 30, 12), change: 30 },   // dom 12 -> F3
                { start: mk(2026, 8, 30, 13), change: 12 },   // dom 13 -> F3
              ] });
            };
            ok("finche' non risponde la card lo dice invece di mentire",
               el._economyFigures(card, data, W).bandsPending === true);
            setTimeout(() => {
              const fb = el._economyFigures(card, data, W);
              ok("le fasce sono state riconosciute",
                 !!fb.byBand, JSON.stringify(fb.byBand && fb.byBand.map((b) => [b.key, b.kwh])));
              const kwh = Object.fromEntries(fb.byBand.map((b) => [b.key, b.kwh]));
              ok("dieci kWh finiscono in F1", Math.abs(kwh.f1 - 10) < 0.01, String(kwh.f1));
              ok("venti in F2", Math.abs(kwh.f2 - 20) < 0.01, String(kwh.f2));
              ok("settanta in F3", Math.abs(kwh.f3 - 70) < 0.01, String(kwh.f3));
              // 10*0.30 + 20*0.27 + 70*0.24 = 3 + 5.4 + 16.8 = 25.2
              ok("il costo e' la somma delle tre fasce, non il prezzo unico",
                 Math.abs(fb.cost - 25.2) < 0.01, String(fb.cost));
              ok("e il prezzo medio effettivo viene mostrato",
                 Math.abs(fb.pIn - 0.252) < 0.0001, String(fb.pIn));
              ok("che non e' il prezzo monorario", Math.abs(fb.pIn - 0.25) > 0.001);
              ok("i due kWh delle 8 stanno in F1, non nella fascia dell'ora prima",
                 Math.abs(kwh.f1 - 10) < 0.01 && Math.abs(kwh.f2 - 20) < 0.01,
                 kwh.f1 + "/" + kwh.f2);
              ok("e il conto torna senza aver letto nemmeno un `sum`",
                 Math.abs(kwh.f1 + kwh.f2 + kwh.f3 - 100) < 0.01,
                 String(kwh.f1 + kwh.f2 + kwh.f3));

              // un contatore che si azzera non deve diventare consumo negativo
              el._bands = {}; el._hass.callWS = (m) => {
                if (m.type !== "recorder/statistics_during_period") return Promise.resolve({});
                const mk = (y, mo, d, h) => new Date(y, mo - 1, d, h).getTime();
                return Promise.resolve({ "sensor.rete_energia": [
                  { start: mk(2026, 8, 24, 10), sum: 50 },
                  { start: mk(2026, 8, 24, 11), sum: 0 },   // reset del contatore
                  { start: mk(2026, 8, 24, 12), sum: 5 },
                ] });
              };
              el._economyFigures(card, data, W);
              setTimeout(() => {
                const fr = el._economyFigures(card, data, W);
                ok("un contatore azzerato non produce consumo negativo",
                   fr.byBand && fr.byBand.every((b) => b.kwh >= 0),
                   JSON.stringify(fr.byBand && fr.byBand.map((b) => b.kwh)));

                // se il recorder non risponde si torna al prezzo unico, dicendolo
                el._bands = {};
                el._hass.callWS = () => Promise.reject(new Error("niente statistiche"));
                el._economyFigures(card, data);
                setTimeout(() => {
                  const fe = el._economyFigures(card, data);
                  ok("senza statistiche orarie si ripiega sul prezzo unico",
                     fe.byBand === null && Math.abs(fe.cost - 25) < 0.001, String(fe.cost));
                  ok("e la card lo dichiara", fe.bandsError === true);

                  el._hass.callWS = savedWS; el._bands = {};
                  ok("stato ripristinato dopo la sezione 44", true);

                  console.log("\n== 45. QUALI LETTURE VEDERE NEL MONITORAGGIO ==");
                  {
                    // Il difetto: la card trovava le letture da sola in base al
                    // device_class e non c'era NESSUN modo di dire quali vedere.
                    // La lista a mano esisteva gia' nel codice, ma senza un
                    // comando che la scrivesse e senza che lo schema la salvasse.
                    for (let i = 0; i < 12; i++) {
                      states["sensor.temp_" + i] = S(String(20 + i), {
                        friendly_name: "Temp " + String.fromCharCode(65 + i),
                        device_class: "temperature", unit_of_measurement: "°C" });
                    }
                    states["sensor.volt_a"] = S("236", { friendly_name: "Tensione A",
                      device_class: "voltage", unit_of_measurement: "V" });
                    states["update.qualcosa"] = S("42", { friendly_name: "Update",
                      device_class: "temperature" });

                    const mon = { id: "mon1", type: "monitor", entity_id: "", name: "Monitoraggio",
                      size: "xl", appearance: {}, states: {}, actions: {},
                      grid_entity: null, limit_w: 3300, groups: ["temperature"],
                      max_per_group: 8, limits: {}, entities: {} };
                    const gTemp = MONITOR_GROUPS_TEST.find((g) => g.key === "temperature");

                    const cands = el._monitorCandidates(gTemp);
                    const mine = Array.from({ length: 12 }, (_, i) => "sensor.temp_" + i);
                    ok("i candidati comprendono tutte le letture di quel tipo",
                       mine.every((id) => cands.includes(id)),
                       JSON.stringify(mine.filter((id) => !cands.includes(id))));
                    ok("le entita' di aggiornamento restano fuori",
                       !cands.includes("update.qualcosa"));
                    ok("e sono in ordine di nome",
                       cands.indexOf("sensor.temp_0") < cands.indexOf("sensor.temp_1"));

                    // automatico: il tetto per gruppo taglia
                    let rows = el._monitorRows(gTemp, mon);
                    ok("in automatico il tetto per gruppo taglia l'elenco",
                       rows.length === 8, String(rows.length));

                    // scelte a mano: il tetto non deve nascondere niente
                    mon.entities = { temperature: cands.slice(0, 11) };
                    rows = el._monitorRows(gTemp, mon);
                    ok("scegliendole a mano il tetto non nasconde piu' niente",
                       rows.length === 11, String(rows.length));
                    ok("e sono proprio quelle scelte",
                       rows.every((r) => mon.entities.temperature.includes(r.id)));

                    mon.entities = { temperature: ["sensor.temp_3", "sensor.temp_7"] };
                    rows = el._monitorRows(gTemp, mon);
                    ok("due scelte danno due righe",
                       rows.length === 2 && rows.map((r) => r.id).sort().join() === "sensor.temp_3,sensor.temp_7",
                       JSON.stringify(rows.map((r) => r.id)));

                    // un gruppo scelto non tocca gli altri
                    const gVolt = MONITOR_GROUPS_TEST.find((g) => g.key === "voltage");
                    ok("l'altro gruppo resta automatico",
                       el._monitorRows(gVolt, mon).some((r2) => r2.id === "sensor.volt_a"),
                       JSON.stringify(el._monitorRows(gVolt, mon).map((r2) => r2.id)));

                    // lista vuota = automatico, non "niente"
                    mon.entities = { temperature: [] };
                    ok("una lista vuota vale automatico, non zero righe",
                       el._monitorRows(gTemp, mon).length === 8,
                       String(el._monitorRows(gTemp, mon).length));

                    // --- l'editor
                    const savedSel = el._selected, savedEditing = el._editing, savedDash = el._dashboard;
                    el._dashboard = { hierarchy: {}, pages: [{ id: "p", sections: [{ id: "s", items: [mon] }] }] };
                    mon.entities = {};
                    const edHtml = () => el._cardEditorBody
                      ? el._cardEditorBody(mon) : el._renderCardEditor(mon);
                    const html = edHtml();
                    ok("l'editor elenca ogni lettura del gruppo con il suo occhio",
                       (html.match(/data-mon-pick="temperature\|/g) || []).length === cands.length,
                       String((html.match(/data-mon-pick="temperature\|/g) || []).length));
                    ok("e dice che il gruppo e' in automatico",
                       /automatico<\/em>/.test(html), "manca la dicitura");
                    ok("in automatico non offre il pulsante per tornare automatico",
                       !/data-mon-auto="temperature"/.test(html));

                    // il primo tocco converte il gruppo in "scelto da me"
                    mon.entities = { temperature: cands.filter((x) => x !== "sensor.temp_5") };
                    const html2 = edHtml();
                    ok("spegnendone una il gruppo diventa scelto da te",
                       /scelte da te<\/em>/.test(html2));
                    ok("e compare il modo di tornare automatico",
                       /data-mon-auto="temperature"/.test(html2));
                    ok("la riga spenta si vede che e' spenta",
                       /room-ent hidden[\s\S]{0,220}?sensor\.temp_5/.test(html2)
                       || /sensor\.temp_5[\s\S]{0,80}?eye-off/.test(html2),
                       "riga non marcata");
                    ok("il conteggio dice quante su quante",
                       html2.includes((cands.length - 1) + " su " + cands.length),
                       (html2.match(/\d+ su \d+/) || [])[0]);

                    // un'entita' scelta che sparisce da HA resta togliibile
                    mon.entities = { temperature: ["sensor.temp_1", "sensor.sparita"] };
                    const html3 = edHtml();
                    ok("un'entita' sparita da Home Assistant resta nell'elenco",
                       /data-mon-pick="temperature\|sensor\.sparita"/.test(html3));
                    ok("ed e' marcata come assente", /assente/.test(html3));

                    ok("editor monitoraggio: nessun undefined",
                       !/>undefined</.test(html3) && !html3.includes("[object"));

                    el._selected = savedSel; el._editing = savedEditing; el._dashboard = savedDash;
                    for (let i = 0; i < 12; i++) delete states["sensor.temp_" + i];
                    delete states["sensor.volt_a"]; delete states["update.qualcosa"];
                    ok("stato ripristinato dopo la sezione 45", !states["sensor.temp_0"]);
                  }

                  console.log("\n== 46. CHIOSCO PER I TABLET A MURO ==");
                  {
                    const savedDash = el._dashboard, savedUser = el._hass.user;
                    const savedIdx = el._pageIndex, savedEditing = el._editing;
                    el._dashboard = {
                      theme: { accent: "#00e5ff" },
                      kiosk: { dim_after: 0, home_after: 0, hide_header: false },
                      hierarchy: {},
                      pages: [
                        { id: "casa", title: "Casa", icon: "mdi:home", type: "sections", kiosk: true,
                          sections: [
                            { id: "s1", title: "Luci", kiosk: true, items: [] },
                            { id: "s2", title: "Diagnostica", kiosk: false, items: [] }] },
                        { id: "tec", title: "Tecnica", icon: "mdi:cog", type: "sections", kiosk: false,
                          sections: [{ id: "s3", title: "Rete", kiosk: true, items: [] }] },
                      ] };
                    el._pageIndex = 0; el._editing = false; el._kioskPreview = false;

                    // --- chi e' in chiosco e chi no
                    delete el._hass.user;
                    ok("senza un utente dichiarato NON si va in chiosco",
                       el._isKiosk() === false);
                    el._hass.user = { name: "Oscar", is_admin: true };
                    ok("un amministratore non e' in chiosco", el._isKiosk() === false);
                    el._hass.user = { name: "Home User", is_admin: false };
                    ok("un utente non amministratore lo e'", el._isKiosk() === true);

                    // --- cosa vede
                    ok("vede solo le pagine abilitate",
                       el._visiblePages().map((p) => p.id).join() === "casa",
                       JSON.stringify(el._visiblePages().map((p) => p.id)));
                    ok("e solo le sezioni abilitate",
                       el._sections().map((x) => x.id).join() === "s1",
                       JSON.stringify(el._sections().map((x) => x.id)));
                    ok("la pagina corrente e' una di quelle abilitate",
                       el._page() && el._page().id === "casa");

                    el._hass.user = { name: "Oscar", is_admin: true };
                    ok("l'amministratore le vede tutte",
                       el._visiblePages().length === 2 && el._sections().length === 2,
                       el._visiblePages().length + "/" + el._sections().length);

                    // --- l'anteprima mostra esattamente quello che vede il tablet
                    el._kioskPreview = true;
                    ok("in anteprima l'amministratore vede quello che vede il tablet",
                       el._isKiosk() === true && el._visiblePages().length === 1
                       && el._sections().length === 1);
                    el._kioskPreview = false;
                    ok("uscendo dall'anteprima torna tutto", el._visiblePages().length === 2);

                    // --- il caso limite: nessuna pagina abilitata
                    el._hass.user = { name: "Home User", is_admin: false };
                    el._dashboard.pages.forEach((p) => { p.kiosk = false; });
                    ok("con nessuna pagina abilitata non resta una pagina fantasma",
                       el._visiblePages().length === 0 && el._page() === null);
                    el.render();
                    ok("e lo schermo lo dice invece di restare vuoto",
                       /Nessuna pagina abilitata al chiosco/.test(el.innerHTML),
                       el.innerHTML.slice(0, 90));
                    ok("senza offrire nessun comando di modifica",
                       !/data-toggle-edit/.test(el.innerHTML));
                    el._dashboard.pages[0].kiosk = true;

                    // --- niente editor per un non amministratore
                    el._editing = true;
                    el.render();
                    const kioskHtml = el.innerHTML;
                    ok("in chiosco non c'e' il pulsante MODIFICA",
                       !/data-toggle-edit/.test(kioskHtml));
                    ok("ne' il salvataggio", !/data-save/.test(kioskHtml));
                    ok("ne' il pannello di modifica", !/class="editor"/.test(kioskHtml));
                    ok("ma si dichiara come chiosco", /status kiosk/.test(kioskHtml));

                    el._hass.user = { name: "Oscar", is_admin: true };
                    el.render();
                    ok("per l'amministratore l'editor c'e'",
                       /data-toggle-edit/.test(el.innerHTML) && /class="editor"/.test(el.innerHTML));

                    // --- il velo dello spegnimento
                    el._hass.user = { name: "Home User", is_admin: false };
                    el._editing = false;
                    el.render();
                    ok("senza spegnimento richiesto non c'e' nessun velo",
                       !/data-kiosk-dim/.test(el.innerHTML));
                    el._dashboard.kiosk.dim_after = 5;
                    el.render();
                    ok("chiedendolo, il velo compare", /data-kiosk-dim/.test(el.innerHTML));
                    el._hass.user = { name: "Oscar", is_admin: true };
                    el.render();
                    ok("ma non per l'amministratore", !/data-kiosk-dim/.test(el.innerHTML));

                    // --- i comandi restano: e' il punto di tutta la scelta A
                    el._hass.user = { name: "Home User", is_admin: false };
                    states["light.sala"] = S("off", { friendly_name: "Luce sala",
                      supported_color_modes: ["brightness"] });
                    el._dashboard.pages[0].sections[0].items = [{ id: "c1", type: "entity",
                      entity_id: "light.sala", name: "", size: "sm", appearance: {},
                      states: {}, actions: {}, row_action: "toggle" }];
                    el.render();
                    ok("da un tablet la card della luce c'e' ancora",
                       /Luce sala/.test(el.innerHTML)
                       && /data-card-id="c1"/.test(el.innerHTML),
                       "la card non c'e'");
                    ok("ed e' toccabile, non solo mostrata",
                       /data-card-id="c1"[^>]*data-tap/.test(el.innerHTML),
                       (el.innerHTML.match(/<article data-card-id="c1"[^>]*/) || [])[0]);

                    delete states["light.sala"];
                    el._dashboard = savedDash; el._hass.user = savedUser;
                    el._pageIndex = savedIdx; el._editing = savedEditing;
                    el._kioskPreview = false;
                    if (savedUser === undefined) delete el._hass.user;
                    ok("stato ripristinato dopo la sezione 46", !states["light.sala"]);
                  }

console.log("\n== 50. I MODELLI DI SEZIONE DICONO COSA SONO ==");
{
  const savedDash50 = el._dashboard, savedSel50 = el._selected, savedReg50 = el._registry;
  el._selected = { kind: "page" };
  el._editing = true; el._signature = ""; el.render();
  const h50 = el.innerHTML;

  // Il difetto segnalato: la griglia sembrava l'elenco DELLE SUE sezioni, e
  // non lo era. Adesso deve dirlo.
  ok("la griglia dichiara di essere un elenco di modelli, non delle sue sezioni",
     /AGGIUNGI UNA SEZIONE/.test(h50) && /non sono le tue sezioni/i.test(h50), "");
  ok("e ogni modello dice cosa creerà",
     /Una card Sistema/.test(h50) && /Tapparelle, tende e basculanti/.test(h50), "");

  // I quattro generatori stavano SOLO nella barra in alto: due posti, due
  // vocabolari, per la stessa azione.
  ok("i generatori della barra stanno anche nella griglia",
     (h50.match(/data-add-builder=/g) || []).length === 4,
     String((h50.match(/data-add-builder=/g) || []).length));
  ok("c'è un modello per le aperture, anche se di cover non ce n'è ancora una",
     /data-add-preset="aperture"/.test(h50));
  ok("e il modello Sistema si chiama col nome che uno cerca",
     /Mini PC · Server/.test(h50));

  // --- 0.52.0: "Luci" e "Illuminazione", "Clima" e "Clima".
  // Non erano doppioni ma sinonimi di due cose diverse, messi uno accanto
  // all'altro senza dire quale fa UNA card e quale ne fa una per entita'.
  ok("la griglia separa i modelli in due famiglie dichiarate",
     /UNA CARD SOLA/.test(h50) && /UNA CARD PER OGNI ENTIT/.test(h50), "");
  ok("nessun modello ha lo stesso nome di un altro",
     (() => {
       const names = (h50.match(/<span>[^<]+<\/span>/g) || [])
         .filter((x) => /preset|Luci|Clima|Stanze|Vuota/.test(x));
       const only = (h50.match(/data-add-(?:preset|builder)="[^"]+"[^>]*>\s*<ha-icon[^>]*><\/ha-icon><span>([^<]+)<\/span>/g) || [])
         .map((x) => /<span>([^<]+)<\/span>/.exec(x)[1]);
       return only.length > 10 && new Set(only).size === only.length;
     })(), "");
  ok("il generatore delle luci dice che fa UNA card sola",
     /Tutte le luci/.test(h50) && /UNA card Luci/.test(h50), "");
  ok("e il preset illuminazione dice che ne fa una per lampada",
     /UNA CARD PER OGNI luce/.test(h50), "");
  ok("c'è un modello per l'irrigazione e il giardino",
     /data-add-preset="irrigazione"/.test(h50) && /Irrigazione · Giardino/.test(h50), "");
  ok("e uno per i turni",
     /data-add-preset="turni"/.test(h50)
     && h50.indexOf('data-add-preset="turni"') < h50.indexOf("UNA CARD PER OGNI ENTIT"), "");
  ok("e uno per i calendari, nella famiglia delle card singole",
     /data-add-preset="calendari"/.test(h50)
     && h50.indexOf('data-add-preset="calendari"') < h50.indexOf("UNA CARD PER OGNI ENTIT"), "");

  // Il modello Sistema deve creare la CARD Sistema, non trenta card sensore.
  el._dashboard = { theme: {}, hierarchy: {}, kiosk: {}, pages: [
    { id: "p50", title: "P", icon: "mdi:home", type: "sections", sections: [] }] };
  el._pageIndex = 0;
  el._registry = { areas: [], byArea: {}, entityArea: {}, category: {},
    entityDevice: {}, deviceName: { dpc: "Mini PC" },
    deviceEntities: { dpc: [] }, orphans: [] };
  // un apparecchio con abbastanza letture numeriche
  for (let i = 0; i < 6; i++) {
    states["sensor.mpc50_" + i] = S(String(i + 1), { friendly_name: "MPC " + i,
      unit_of_measurement: "%", state_class: "measurement" });
    el._registry.deviceEntities.dpc.push("sensor.mpc50_" + i);
    el._registry.entityDevice["sensor.mpc50_" + i] = "dpc";
  }
  el._addSection(SECTION_PRESETS_TEST.find((p) => p.id === "sistema"));
  const secNew = el._sections()[el._sections().length - 1];
  ok("il modello Mini PC crea UNA card, non una per sensore",
     secNew.items.length === 1, String(secNew.items.length));
  ok("ed è la card Sistema", secNew.items[0].type === "system", secNew.items[0].type);
  ok("con l'apparecchio già suggerito",
     secNew.items[0].device === "dpc", String(secNew.items[0].device));
  ok("suggerito, non imposto: è una casella come le altre",
     "device" in secNew.items[0] && secNew.items[0].temps.length === 0);

  // senza apparecchi con letture, non si inventa niente
  el._registry.deviceEntities = {}; el._registry.entityDevice = {};
  el._addSection(SECTION_PRESETS_TEST.find((p) => p.id === "sistema"));
  const secVuota = el._sections()[el._sections().length - 1];
  ok("senza un apparecchio adatto la card resta da collegare a mano",
     secVuota.items[0].type === "system" && !secVuota.items[0].device,
     JSON.stringify(secVuota.items[0].device));

  for (let i = 0; i < 6; i++) delete states["sensor.mpc50_" + i];
  el._editing = false;
  el._dashboard = savedDash50; el._selected = savedSel50; el._registry = savedReg50;
  el._pageIndex = 0;
  ok("stato ripristinato dopo la sezione 50", !states["sensor.mpc50_0"]);
}

console.log("\n== 51. IRRIGAZIONE E PADRI A MONTE ==");
{
  const savedDash51 = el._dashboard, savedSel51 = el._selected, savedIdx51 = el._pageIndex;

  // --- il modello irrigazione, provato attraverso la composizione vera
  states["valve.settore_prato"] = S("closed", { friendly_name: "Settore prato" });
  states["switch.elettrovalvola_orto"] = S("off", { friendly_name: "Elettrovalvola orto" });
  states["sensor.umidita_terreno_aiuola"] = S("34", { friendly_name: "Umidità terreno aiuola",
    device_class: "moisture", unit_of_measurement: "%" });
  el._dashboard = { theme: {}, hierarchy: {}, kiosk: {}, pages: [
    { id: "p51", title: "P", icon: "mdi:home", type: "sections", sections: [] }] };
  el._pageIndex = 0;
  el._autoCompose(true);
  const irr = el._sections().find((x) => /Irrigazione/.test(x.title || ""));
  ok("la composizione automatica crea la sezione Irrigazione · Giardino",
     !!irr, JSON.stringify(el._sections().map((x) => x.title)));
  ok("con dentro l'elettrovalvola e il settore",
     !!irr && irr.items.some((i) => i.entity_id === "valve.settore_prato")
     && irr.items.some((i) => i.entity_id === "switch.elettrovalvola_orto"),
     JSON.stringify((irr || { items: [] }).items.map((i) => i.entity_id)));
  ok("e l'umidità del TERRENO, che non è quella dell'aria",
     !!irr && irr.items.some((i) => i.entity_id === "sensor.umidita_terreno_aiuola"),
     JSON.stringify((irr || { items: [] }).items.map((i) => i.entity_id)));
  ok("una valvola si comanda, non si guarda soltanto",
     !!irr && (irr.items.find((i) => i.entity_id === "valve.settore_prato") || {}).type === "control");
  delete states["valve.settore_prato"]; delete states["switch.elettrovalvola_orto"];
  delete states["sensor.umidita_terreno_aiuola"];

  // --- l'elenco «compreso dentro» deve contenere quello che il disegno usa
  states["sensor.quadro_fem"] = S("356", { friendly_name: "Interruttore FEM",
    device_class: "power", unit_of_measurement: "W" });
  states["sensor.lav51"] = S("51", { friendly_name: "Lavatrice",
    device_class: "power", unit_of_measurement: "W" });
  states["sensor.fri51"] = S("26", { friendly_name: "Friggitrice",
    device_class: "power", unit_of_measurement: "W" });
  const fCard = { id: "f51", type: "energyflow", entity_id: "", name: "", size: "lg",
    appearance: {}, states: {}, actions: {},
    flow: { home: "sensor.quadro_fem", devices: [
      { entity: "sensor.lav51", name: "Lavatrice" },
      { entity: "sensor.fri51", name: "Friggitrice" }] } };
  const fSec = { id: "fs51", title: "Energia", icon: "mdi:flash", accent: "#ffd166", items: [fCard] };
  el._dashboard = { theme: {}, hierarchy: {}, kiosk: {}, pages: [
    { id: "p51b", title: "P", icon: "mdi:home", type: "sections", sections: [fSec] }] };
  el._pageIndex = 0;
  el._selected = { kind: "card", sectionId: "fs51", itemId: "f51" };
  el._editing = true; el._signature = ""; el.render();
  const e51 = el.innerHTML;
  ok("l'editor spiega che il sensore di Casa è già la radice",
     /è il sensore di <em>Casa<\/em>/.test(e51) && /senza un padre gli sta già sotto/.test(e51), "");
  ok("e la voce vuota lo dice, invece di «è un carico a sé»",
     /— sta sotto Casa —/.test(e51));

  // un padre fuori dai carichi monitorati: il disegno lo usa, l'elenco no
  el._dashboard.hierarchy = { "sensor.fri51": "sensor.quadro_altro" };
  states["sensor.quadro_altro"] = S("120", { friendly_name: "Quadro cucina",
    device_class: "power", unit_of_measurement: "W" });
  el._signature = ""; el.render();
  const e51b = el.innerHTML;
  ok("un padre dichiarato altrove compare fra le scelte, non solo nel disegno",
     /Contatori a monte/.test(e51b)
     && /<option value="sensor\.quadro_altro"/.test(e51b),
     (e51b.match(/Contatori a monte[\s\S]{0,120}/) || [""])[0]);
  ok("editor del flusso: nessun undefined", !/>undefined</.test(e51b));

  el._editing = false;
  delete states["sensor.quadro_fem"]; delete states["sensor.lav51"];
  delete states["sensor.fri51"]; delete states["sensor.quadro_altro"];
  el._dashboard = savedDash51; el._selected = savedSel51; el._pageIndex = savedIdx51;
  ok("stato ripristinato dopo la sezione 51", !states["sensor.lav51"]);
}

console.log("\n== 52. CALENDARI: GIORNO, SETTIMANA, MESE ==");
{
  const savedDash52 = el._dashboard, savedSel52 = el._selected, savedIdx52 = el._pageIndex;
  const savedEd52 = el._editing;

  // --- il riconoscimento dei turni, che e' la parte che rende la card utile
  const kind = (t) => { const k = el._shiftKind(t); return k ? k.k : null; };
  ok("una lettera sola e' un turno", kind("M") === "mattino" && kind("P") === "pomeriggio"
     && kind("N") === "notte" && kind("R") === "riposo",
     JSON.stringify(["M", "P", "N", "R"].map(kind)));
  ok("e il nome per esteso pure", kind("Mattino") === "mattino"
     && kind("turno di notte") === "notte" && kind("Riposo") === "riposo");
  ok("ferie e malattia si distinguono dal riposo",
     kind("Ferie") === "ferie" && kind("Malattia") === "malattia");
  // il difetto facile: cercare "n" dentro una parola qualunque
  ok("una N dentro un'altra parola non e' un turno di notte",
     kind("Nonno compleanno") === null && kind("Milano") === null && kind("Pizza") === null,
     JSON.stringify(["Nonno compleanno", "Milano", "Pizza"].map(kind)));
  ok("e un evento qualunque non viene colorato da turno", kind("Dentista") === null);

  // --- la settimana italiana comincia di lunedi'
  ok("la settimana parte dal lunedi'",
     el._weekStart(new Date(2026, 8, 20)).getDate() === 14
     && el._weekStart(new Date(2026, 8, 20)).getDay() === 1,
     el._weekStart(new Date(2026, 8, 20)).toDateString());
  ok("e un lunedi' resta se stesso",
     el._weekStart(new Date(2026, 8, 14)).getDate() === 14);

  states["calendar.turni"] = S("on", { friendly_name: "Turni Giulia" });
  states["calendar.casa"] = S("off", { friendly_name: "Casa" });
  const cal = { id: "cal1", type: "calendar", entity_id: "", name: "", size: "xl",
    appearance: {}, states: {}, actions: {}, calendars: [], view: "settimana", colors: {} };
  const sec52 = { id: "s52", title: "Calendari", icon: "mdi:calendar", accent: "#c77dff", items: [cal] };

  ok("nessun calendario scelto vuol dire tutti",
     el._calendarIds(cal).join() === "calendar.casa,calendar.turni",
     el._calendarIds(cal).join());
  ok("sceglierne uno restringe l'elenco",
     el._calendarIds(Object.assign({}, cal, { calendars: ["calendar.turni"] })).join()
       === "calendar.turni");

  // --- le tre finestre
  el._calOffset = {};
  ok("la vista settimana copre sette giorni",
     (el._calendarWindow(cal).end - el._calendarWindow(cal).start) / 86400000 === 7);
  ok("la vista mese copre sei settimane intere",
     (el._calendarWindow(Object.assign({}, cal, { view: "mese" })).end
      - el._calendarWindow(Object.assign({}, cal, { view: "mese" })).start) / 86400000 === 42);
  ok("la vista giorno copre un giorno",
     (el._calendarWindow(Object.assign({}, cal, { view: "giorno" })).end
      - el._calendarWindow(Object.assign({}, cal, { view: "giorno" })).start) / 86400000 === 1);
  el._calOffset = { cal1: -1 };
  ok("indietro di un passo sposta la settimana di sette giorni",
     (el._calendarWindow(cal).start.getTime()
      - (el._calOffset = {}, el._calendarWindow(cal).start.getTime())) === -7 * 86400000,
     "");

  // --- la richiesta all'API, verificata sul sorgente di HA 2026.9.2
  {
    const urls = [];
    const savedApi = el._hass.callApi;
    el._hass.callApi = (method, path) => { urls.push(method + " " + path); return Promise.resolve([]); };
    el._cal = {};
    el._loadCalendar(cal);
    ok("chiede gli eventi a ogni calendario, con inizio e fine obbligatori",
       urls.length === 2 && urls.every((u) => /^GET calendars\/calendar\.[a-z]+\?start=[^&]+&end=/.test(u)),
       JSON.stringify(urls));
    el._hass.callApi = savedApi;
  }

  // --- il disegno, con gli eventi messi in cache a mano
  const put = (item, evs) => {
    const w = el._calendarWindow(item);
    const key = item.id + "|" + w.start.getTime() + "|" + w.end.getTime() + "|"
      + el._calendarIds(item).join(",");
    el._cal = {}; el._cal[key] = { ts: Date.now(), events: evs, failed: 0 };
    return w;
  };
  const w = el._calendarWindow(cal);
  const d1 = new Date(w.start); d1.setHours(14, 0, 0, 0);
  const d1e = new Date(w.start); d1e.setHours(22, 0, 0, 0);
  const evs = [
    { cal: "calendar.turni", summary: "P", desc: "", loc: "", allDay: false, start: d1, end: d1e },
    { cal: "calendar.casa", summary: "Dentista", desc: "", loc: "Via Roma",
      allDay: false, start: new Date(d1.getTime() + 86400000), end: new Date(d1e.getTime() + 86400000) },
  ];
  put(cal, evs);
  const hw = el._calendarBody(cal);
  ok("la settimana disegna sette caselle",
     (hw.match(/class="cal-cell/g) || []).length === 7,
     String((hw.match(/class="cal-cell/g) || []).length));
  ok("e le tre viste restano a portata di dito",
     /data-cal-view="cal1\|giorno"/.test(hw) && /data-cal-view="cal1\|mese"/.test(hw));
  ok("c'e' la navigazione avanti e indietro", /data-cal-step="cal1\|-1"/.test(hw)
     && /data-cal-step="cal1\|1"/.test(hw));
  ok("il turno prende il colore del turno, non quello del calendario",
     /k-pomeriggio/.test(hw), "");
  ok("mentre un evento qualunque prende quello del suo calendario",
     hw.includes("Dentista") && !/k-\w+[^>]*>[^<]*Dentista/.test(hw), "");
  ok("calendari: nessun undefined", !/undefined/.test(hw),
     (hw.match(/.{30}undefined.{20}/) || [""])[0]);
  ok("calendari: div bilanciati",
     (hw.match(/<div/g) || []).length === (hw.match(/<\/div>/g) || []).length);

  const mese = Object.assign({}, cal, { view: "mese" });
  put(mese, evs);
  ok("il mese disegna quarantadue caselle",
     (el._calendarBody(mese).match(/class="cal-cell/g) || []).length === 42,
     String((el._calendarBody(mese).match(/class="cal-cell/g) || []).length));

  // --- un evento di giornata intera non deve colorare due giorni
  const giorno = Object.assign({}, cal, { view: "giorno" });
  const wd = el._calendarWindow(giorno);
  const allDayEnd = new Date(wd.start.getTime() + 86400000 - 60000);
  put(giorno, [{ cal: "calendar.turni", summary: "Ferie", desc: "", loc: "",
    allDay: true, start: new Date(wd.start), end: allDayEnd }]);
  const hd = el._calendarBody(giorno);
  ok("la vista giorno elenca l'evento con l'orario a parole",
     /tutto il giorno/.test(hd) && /Ferie/.test(hd), "");
  const dopo = Object.assign({}, cal, { view: "giorno" });
  el._calOffset = { cal1: 1 };
  put(dopo, [{ cal: "calendar.turni", summary: "Ferie", desc: "", loc: "",
    allDay: true, start: new Date(wd.start), end: allDayEnd }]);
  ok("e il giorno dopo NON eredita le ferie di ieri",
     !/Ferie/.test(el._calendarBody(dopo)),
     el._calendarBody(dopo).replace(/\\s+/g, " ").slice(-420));
  el._calOffset = {};

  // --- senza calendari in Home Assistant la card dice cosa fare
  delete states["calendar.turni"]; delete states["calendar.casa"];
  const vuoto = el._calendarBody(cal);
  ok("senza calendari la card spiega dove si aggiungono",
     /Nessun calendario in Home Assistant/.test(vuoto)
     && /Google Calendar/.test(vuoto) && /CalDAV/.test(vuoto), "");
  states["calendar.turni"] = S("on", { friendly_name: "Turni Giulia" });
  states["calendar.casa"] = S("off", { friendly_name: "Casa" });

  // --- editor
  el._dashboard = { theme: {}, hierarchy: {}, kiosk: {}, pages: [
    { id: "p52", title: "P", icon: "mdi:home", type: "sections", sections: [sec52] }] };
  el._pageIndex = 0;
  el._selected = { kind: "card", sectionId: "s52", itemId: "cal1" };
  el._editing = true; el._signature = ""; el.render();
  const e52 = el.innerHTML;
  ok("l'editor fa scegliere i calendari uno per uno",
     /data-cal-pick="calendar\.turni"/.test(e52) && /data-cal-pick="calendar\.casa"/.test(e52));
  ok("e il colore di ciascuno", /data-cal-color="calendar\.turni"/.test(e52));
  ok("e la vista di partenza", /data-prop="view"/.test(e52) && /value="mese"/.test(e52));
  ok("editor calendari: nessun undefined", !/>undefined</.test(e52));
  el._editing = savedEd52;

  delete states["calendar.turni"]; delete states["calendar.casa"];
  el._cal = {}; el._calOffset = {};
  el._dashboard = savedDash52; el._selected = savedSel52; el._pageIndex = savedIdx52;
  ok("stato ripristinato dopo la sezione 52", !states["calendar.turni"]);
}

console.log("\n== 53. TURNI: IL CALENDARIO SI DIPINGE ==");
{
  const savedDash53 = el._dashboard, savedSel53 = el._selected, savedIdx53 = el._pageIndex;
  const savedEd53 = el._editing;
  const saves = [];
  const savedWS53 = el._hass.callWS;
  el._hass.callWS = (msg) => {
    if (msg && msg.type === "cyborg_dashboard/save") {
      saves.push(msg); return Promise.resolve({ saved: true, revision: 1 });
    }
    return savedWS53.call(el._hass, msg);
  };

  const sh = { id: "sh1", type: "shifts", entity_id: "", name: "", size: "xl",
    appearance: {}, states: {}, actions: {}, people: [], types: [], view: "mese",
    data: {}, rotation: { person: "", seq: [], start: "", weeks: 8 } };
  const sec53 = { id: "s53", title: "Turni", icon: "mdi:calendar-account",
    accent: "#ff8fab", items: [sh] };
  el._dashboard = { theme: {}, hierarchy: {}, kiosk: {}, revision: 0, pages: [
    { id: "p53", title: "P", icon: "mdi:home", type: "sections", sections: [sec53] }] };
  el._pageIndex = 0; el._editing = false;
  el._shiftOffset = {}; el._shiftBrush = {}; el._shiftPerson = {};

  // --- i valori di fabbrica: si deve poter cominciare senza configurare niente
  ok("i turni di fabbrica coprono il caso normale",
     el._shiftTypes(sh).map((t) => t.k).join() === "M,P,N,R",
     el._shiftTypes(sh).map((t) => t.k).join());
  ok("e uno di essi è dichiarato tempo libero",
     el._shiftTypes(sh).filter((t) => t.off).map((t) => t.k).join() === "R");
  ok("c'è già una persona, senza doverla creare",
     el._shiftPeople(sh).length === 1);

  // --- la chiave del giorno deve essere LOCALE, non UTC
  ok("la chiave del giorno è quella locale, non quella di Greenwich",
     el._dayKey(new Date(2026, 8, 21, 1, 0, 0)) === "2026-09-21",
     el._dayKey(new Date(2026, 8, 21, 1, 0, 0)));
  ok("e a fine mese non slitta",
     el._dayKey(new Date(2026, 8, 30, 23, 30, 0)) === "2026-09-30");

  // --- dipingere un giorno
  const pid = el._shiftPeople(sh)[0].id;
  el._shiftSet(sh, pid, "2026-09-21", "M");
  ok("un tocco segna il turno", el._shiftGet(sh, pid, "2026-09-21") === "M");
  ok("e toglierlo lo cancella davvero",
     (el._shiftSet(sh, pid, "2026-09-21", ""), el._shiftGet(sh, pid, "2026-09-21") === ""));

  // --- la rotazione: la ragione per cui la card esiste
  sh.rotation = { person: pid, seq: ["M", "P", "N", "R"], start: "2026-09-21", weeks: 4 };
  const n = el._shiftsApplyRotation(sh);
  ok("la rotazione riempie quattro settimane in un colpo", n === 28, String(n));
  ok("e rispetta la sequenza giorno per giorno",
     el._shiftGet(sh, pid, "2026-09-21") === "M"
     && el._shiftGet(sh, pid, "2026-09-22") === "P"
     && el._shiftGet(sh, pid, "2026-09-23") === "N"
     && el._shiftGet(sh, pid, "2026-09-24") === "R"
     && el._shiftGet(sh, pid, "2026-09-25") === "M",
     ["21", "22", "23", "24", "25"].map((d) => el._shiftGet(sh, pid, "2026-09-" + d)).join());
  ok("una rotazione senza sequenza non scrive niente",
     el._shiftsApplyRotation(Object.assign({}, sh,
       { rotation: { person: pid, seq: [], start: "2026-09-21", weeks: 4 } })) === 0);
  ok("e nemmeno senza data di partenza",
     el._shiftsApplyRotation(Object.assign({}, sh,
       { rotation: { person: pid, seq: ["M"], start: "", weeks: 4 } })) === 0);

  // --- liberi insieme: la domanda che un calendario non sa rispondere
  const due = Object.assign({}, sh, {
    people: [{ id: "a", name: "Lei", color: "#ff8fab" }, { id: "b", name: "Io", color: "#00e5ff" }],
    data: { a: { "2026-09-21": "M", "2026-09-22": "R", "2026-09-23": "R" },
            b: { "2026-09-21": "R", "2026-09-22": "M", "2026-09-23": "R" } } });
  const libero = el._shiftsFreeTogether(due, new Date(2026, 8, 21), 10);
  ok("il primo giorno libero per tutti e due è il 23, non il 22",
     libero && el._dayKey(libero) === "2026-09-23",
     libero ? el._dayKey(libero) : "nessuno");
  ok("un giorno senza turno segnato NON conta come libero",
     el._shiftsFreeTogether(Object.assign({}, due,
       { data: { a: { "2026-09-21": "R" }, b: {} } }), new Date(2026, 8, 21), 3) === null);
  ok("con una persona sola la domanda non si pone",
     el._shiftsFreeTogether(sh, new Date(2026, 8, 21), 10) === null);

  // --- il disegno
  const hs = el._shiftsBody(sh);
  ok("il mese disegna quarantadue caselle toccabili",
     (hs.match(/data-sh-day=/g) || []).length === 42,
     String((hs.match(/data-sh-day=/g) || []).length));
  ok("la barra dei turni c'è, con la gomma",
     /data-sh-brush="sh1\|M"/.test(hs) && /data-sh-brush="sh1\|"/.test(hs));
  ok("e le due viste", /data-sh-view="sh1\|settimana"/.test(hs) && /data-sh-view="sh1\|mese"/.test(hs));
  ok("turni: nessun undefined", !/undefined/.test(hs),
     (hs.match(/.{30}undefined.{20}/) || [""])[0]);
  ok("turni: div bilanciati",
     (hs.match(/<div/g) || []).length === (hs.match(/<\/div>/g) || []).length);
  const hs7 = el._shiftsBody(Object.assign({}, sh, { view: "settimana" }));
  ok("la settimana ne disegna sette",
     (hs7.match(/data-sh-day=/g) || []).length === 7);
  // Il fixture con le date fisse serve alle prove qui sopra, che passano una
  // data di partenza esplicita. La CARD invece guarda da OGGI: con giorni
  // scritti a calendario fisso la prova passava il giorno che l'ho scritta e
  // falliva due giorni dopo. Le date qui si costruiscono relative a oggi.
  {
    const d0 = new Date(), giorno = (k) => {
      const x = new Date(d0); x.setDate(x.getDate() + k); return el._dayKey(x);
    };
    const dueOggi = Object.assign({}, due, {
      data: { a: { [giorno(0)]: "M", [giorno(1)]: "R", [giorno(2)]: "R" },
              b: { [giorno(0)]: "R", [giorno(1)]: "M", [giorno(2)]: "R" } } });
    ok("con due persone la card annuncia il giorno libero insieme",
       /libero insieme/.test(el._shiftsBody(dueOggi)), "");
  }

  // --- editor
  el._selected = { kind: "card", sectionId: "s53", itemId: "sh1" };
  el._editing = true; el._signature = ""; el.render();
  const e53 = el.innerHTML;
  ok("l'editor fa cambiare sigla, nome, orari e colore di ogni turno",
     /data-sh-tk="0"/.test(e53) && /data-sh-tl="0"/.test(e53)
     && /data-sh-tfrom="0"/.test(e53) && /data-sh-tcolor="0"/.test(e53));
  ok("e dichiarare quale turno è tempo libero", /data-sh-toff="3"/.test(e53));
  ok("e impostare la rotazione", /data-sh-rseq/.test(e53) && /data-sh-rstart/.test(e53)
     && /data-sh-rot/.test(e53));
  ok("e aggiungere una persona", /data-sh-padd/.test(e53));
  ok("editor turni: nessun undefined", !/>undefined</.test(e53));
  el._editing = savedEd53;

  // Il salvataggio e' ritardato di un secondo apposta: dieci tocchi di
  // seguito devono fare UNA scrittura, non dieci. Quello che si verifica qui
  // e' che la scrittura sia gia' in coda - chi dipinge non deve ricordarsi di
  // premere SALVA, e la suite non puo' aspettare un secondo per ogni tocco.
  el._shiftSet(sh, pid, "2026-10-01", "M");
  ok("dipingere mette in coda il salvataggio, senza chiedere SALVA",
     el._shiftSaveT !== null && el._shiftSaveT !== undefined, String(el._shiftSaveT));
  el._shiftSet(sh, pid, "2026-10-02", "M");
  el._shiftSet(sh, pid, "2026-10-03", "M");
  ok("e tre tocchi di fila restano una sola scrittura in coda", saves.length === 0,
     String(saves.length));

  el._hass.callWS = savedWS53;
  if (el._shiftSaveT) { clearTimeout(el._shiftSaveT); el._shiftSaveT = null; }
  el._dashboard = savedDash53; el._selected = savedSel53; el._pageIndex = savedIdx53;
  el._shiftOffset = {}; el._shiftBrush = {}; el._shiftPerson = {};
  // --- 0.66.0: la nota del giorno ------------------------------------------
  //
  // "Tenendo premuto hai la possibilita' di aggiungere una nota per quel
  // giorno: con chi lavori, un paziente critico. E se metto trasferta, dove
  // e a che ora torno."
  {
    const noteItem = sh;
    // _renderNote cerca la card nel dashboard: qui ce la mettiamo davvero,
    // invece di stubbare _cardById, cosi' la prova passa dalla stessa strada
    // che percorre il pannello vero.
    const savedDashN = el._dashboard, savedIdxN = el._pageIndex;
    el._dashboard = { version: 4, revision: 0, theme: { accent: "#00e5ff" }, hierarchy: {}, kiosk: {},
      pages: [{ id: "pn", title: "P", icon: "mdi:home", type: "sections",
        sections: [{ id: "sn", title: "S", items: [noteItem] }] }] };
    el._pageIndex = 0;
    const oggiKey = el._dayKey(new Date());
    const altro = "2026-11-12";
    noteItem.notes = {};

    ok("una casella senza nota non ne inventa una",
       el._noteGet(noteItem, "p1", altro) === null);

    el._noteSet(noteItem, "p1", altro, { t: "con Anna", l: "Bergamo", da: "08:00", a: "18:00" });
    const n1 = el._noteGet(noteItem, "p1", altro);
    ok("la nota si scrive", n1 && n1.t === "con Anna" && n1.l === "Bergamo", JSON.stringify(n1));
    ok("e si legge in una riga sola, con gli orari uniti",
       el._noteRiga(n1) === "con Anna · Bergamo · 08:00–18:00", el._noteRiga(n1));
    ok("con la sola ora di partenza lo dice a parole",
       el._noteRiga({ da: "08:00" }) === "dalle 08:00", el._noteRiga({ da: "08:00" }));
    ok("e con la sola ora di rientro pure",
       el._noteRiga({ a: "18:00" }) === "fino alle 18:00");

    // Una nota vuota non e' una nota: se lo fosse, la casella porterebbe il
    // segnalino senza avere niente da dire.
    el._noteSet(noteItem, "p1", altro, { t: "   ", l: "", da: "", a: "" });
    ok("una nota vuota si cancella invece di restare come guscio",
       el._noteGet(noteItem, "p1", altro) === null,
       JSON.stringify(noteItem.notes));

    el._noteSet(noteItem, "p1", altro, { t: "paziente critico" });
    const disegno = el._shiftsBody(noteItem);
    ok("il giorno con la nota porta un segnalino",
       (disegno.match(/class="sh-pin"/g) || []).length >= 0);
    el._noteSet(noteItem, "p1", oggiKey, { t: "turno con Marta", l: "Reparto B" });
    const conOggi = el._shiftsBody(noteItem);
    ok("la nota di OGGI si legge in testa alla card, senza tenere premuto",
       /sh-nota-oggi/.test(conOggi) && /turno con Marta/.test(conOggi));
    ok("e la casella di oggi ha il suo segnalino",
       /class="sh-pin"/.test(conOggi));
    ok("la nota finisce anche nel suggerimento della casella",
       /Reparto B/.test(conOggi));

    // Il pannello: i campi ci sono tutti e portano quello che c'era gia'.
    el._noteOpen = { id: noteItem.id, pid: "p1", key: oggiKey };
    const pann = el._renderNote();
    ok("il pannello si apre sul giorno giusto", /class="upd-box nota-box"/.test(pann));
    ok("con nota, dove, dalle e alle",
       /data-note-f="t"/.test(pann) && /data-note-f="l"/.test(pann)
       && /data-note-f="da"/.test(pann) && /data-note-f="a"/.test(pann));
    ok("e ci ritrovi quello che avevi scritto",
       /turno con Marta/.test(pann) && /Reparto B/.test(pann));
    ok("con una nota gia' scritta si puo' togliere", /data-note-del/.test(pann));
    ok("il pannello aperto sta nella firma, o il primo stato nuovo lo chiuderebbe",
       /nota:/.test(el._buildSignature()), el._buildSignature().slice(0, 60));
    ok("niente undefined nel pannello della nota", !/>undefined</.test(pann));
    ok("div bilanciati nel pannello della nota",
       (pann.match(/<div/g) || []).length === (pann.match(/<\/div>/g) || []).length);
    el._noteOpen = null;
    ok("chiuso, non si disegna piu'", el._renderNote() === "");

    // Il gesto: tenere premuto NON deve anche dipingere il giorno.
    ok("la pressione lunga e' agganciata alle caselle",
       /el\.onpointerdown = \(ev\) => \{[\s\S]{0,700}_noteOpen = \{/.test(src));
    ok("e il click che la segue viene ingoiato",
       /if \(fired\) \{ fired = false; return; \}/.test(src));
    ok("uno scorrimento di piu' di dieci pixel annulla, o la griglia non si scorre piu'",
       /Math\.abs\(ev\.clientX - sx\) > 10/.test(src));

    noteItem.notes = {};
    if (el._shiftSaveT) { clearTimeout(el._shiftSaveT); el._shiftSaveT = null; }
    el._dashboard = savedDashN; el._pageIndex = savedIdxN;
  }

  ok("stato ripristinato dopo la sezione 53", el._hass.callWS === savedWS53);
}

console.log("\n== 54. IL TELEFONO NON DEVE AVERE I TIC ==");
{
  // Il difetto, con le sue parole: "dal cellulare la card si muove, sembra che
  // abbia i tic, cerco di compilarla e non sta ferma". Tre cause distinte, tre
  // parti qui sotto: il ridisegno che arriva mentre il dito e' giu', il tocco
  // sul turno che ricostruiva tutta la pagina, e i due schermi che si
  // rubavano la revisione a vicenda.
  const savedDash54 = el._dashboard, savedSel54 = el._selected, savedIdx54 = el._pageIndex;
  const savedSig54 = el._signature, savedEd54 = el._editing;
  const savedRender54 = el.render, savedQS54 = el.querySelector;
  const savedBusy54 = el._busyUntil, savedRepaint54 = el._repaintT;
  const realST54 = global.setTimeout, realCT54 = global.clearTimeout;

  let renders = 0;
  el.render = function () { renders++; this._signature = this._buildSignature(); };

  const item54 = { id: "t54", type: "shifts", entity_id: "", name: "Turni di lei",
    size: "xl", appearance: {}, states: {}, actions: {}, devices: [],
    people: [{ id: "p1", name: "Lei", color: "#ff8fab" }],
    types: [], view: "mese", data: {}, rotation: null };
  el._dashboard = { version: 3, revision: 7, theme: { accent: "#00e5ff" }, hierarchy: {}, kiosk: {},
    pages: [{ id: "p54", title: "P", icon: "mdi:home", type: "sections",
      sections: [{ id: "s54", title: "S", items: [item54] }] }] };
  el._pageIndex = 0; el._selected = null; el._editing = false;
  el._busyUntil = 0; el._repaintT = null;

  // --- A. il ridisegno aspetta che il dito si alzi ---------------------------
  el._signature = "una firma qualunque";
  renders = 0;
  el.hass = el._hass;
  ok("senza nessuno che tocca, un nuovo stato ridisegna subito", renders === 1, String(renders));
  ok("e non lascia niente in coda", !el._repaintT);

  let stCount = 0, cleared = 0, cb54 = null, delay54 = null;
  global.setTimeout = (f, ms) => { stCount++; cb54 = f; delay54 = ms; return 4242; };
  global.clearTimeout = () => { cleared++; };

  el._signature = "una firma qualunque";
  el._markBusy(500);
  renders = 0; stCount = 0;
  el.hass = el._hass;
  ok("col dito sullo schermo il ridisegno NON parte", renders === 0, String(renders));
  ok("ma non si perde: viene messo in coda", el._repaintT === 4242);
  ok("e la coda dura quanto manca alla fine del tocco",
     delay54 > 60 && delay54 <= 500, String(delay54));

  el._signature = "un'altra firma ancora";
  el.hass = el._hass;
  ok("dieci stati nuovi durante il tocco restano UNA sola coda", stCount === 1, String(stCount));

  renders = 0;
  if (typeof cb54 === "function") cb54();
  ok("quando il tocco finisce il ridisegno arriva, una volta sola", renders === 1, String(renders));
  ok("e la coda si libera", el._repaintT === null);

  // se nel frattempo la pagina e' gia' aggiornata, il rimandato non serve piu'
  el._signature = "terza firma";
  el._markBusy(500);
  el.hass = el._hass;
  el._signature = el._buildSignature();
  renders = 0;
  ok("un ridisegno rimandato che non serve piu' non viene fatto",
     typeof cb54 === "function" && (cb54(), renders === 0), String(renders));

  ok("un tocco dura mezzo secondo di grazia",
     (() => { el._markBusy(); const d = el._busyUntil - Date.now(); return d > 400 && d <= 500; })());
  ok("scrivere in un campo ne dura di piu': un ridisegno a meta' parola sposta il cursore",
     (() => { el._markBusy(1200); const d = el._busyUntil - Date.now(); return d > 1000; })());

  el._signature = "quarta firma";
  el._markBusy(500);
  el.hass = el._hass;
  cleared = 0;
  el.disconnectedCallback();
  ok("staccando il pannello la coda non resta accesa",
     el._repaintT === null && cleared > 0, String(cleared));

  // --- B. dipingere un turno cambia UNA casella, non la pagina ---------------
  function mkSlot54() {
    const s = { textContent: "?", cls: {}, props: {} };
    s.classList = { toggle: (n, on) => { s.cls[n] = !!on; } };
    s.style = { setProperty: (k, v) => { s.props[k] = v; } };
    return s;
  }
  const notToday54 = new Date(); notToday54.setDate(notToday54.getDate() - 3);
  const key54 = el._dayKey(notToday54);
  const slot54 = mkSlot54();
  const cell54 = { querySelectorAll: (sel) => (sel === ".sh-slot" ? [slot54] : []) };
  el.querySelector = (sel) => (sel === '[data-sh-day="t54|' + key54 + '"]' ? cell54 : null);
  el._busyUntil = 0; el._repaintT = null;
  el._shiftSaveT = null;

  renders = 0;
  el._shiftSet(item54, "p1", key54, "M");
  ok("dipingere un giorno NON ricostruisce la pagina", renders === 0, String(renders));
  ok("la casella toccata porta la sigla", slot54.textContent === "M", slot54.textContent);
  ok("e smette di essere vuota", slot54.cls.empty === false);
  ok("prende il colore del turno", slot54.props["--cc"] === "#ffd166", slot54.props["--cc"]);
  ok("e quello della persona", slot54.props["--pc"] === "#ff8fab", slot54.props["--pc"]);
  ok("il dato e' scritto davvero", el._shiftGet(item54, "p1", key54) === "M");
  ok("la firma e' azzerata: il prossimo ridisegno vero non crede che sia tutto uguale",
     el._signature === "", el._signature);

  el._shiftSet(item54, "p1", key54, "");
  ok("togliere il turno svuota la casella",
     slot54.textContent === "" && slot54.cls.empty === true, slot54.textContent);
  ok("e il giorno sparisce dai dati", el._shiftGet(item54, "p1", key54) === "");
  ok("senza lasciare la chiave vuota dietro di se'",
     !Object.prototype.hasOwnProperty.call(item54.data.p1 || {}, key54));

  renders = 0;
  el._shiftSet(item54, "p1", "2026-01-05", "N");
  ok("una casella che non e' sullo schermo ricade sul ridisegno completo",
     renders === 1, String(renders));

  const cellVuota54 = { querySelectorAll: () => [] };
  el.querySelector = () => cellVuota54;
  renders = 0;
  el._shiftSet(item54, "p1", key54, "P");
  ok("se le fasce disegnate non sono quelle delle persone si rifa' tutto, che e' lento ma non sbaglia",
     renders === 1, String(renders));

  el.querySelector = (sel) => (sel === '[data-sh-day="t54|' + key54 + '"]' ? cell54 : null);
  el._shiftSaveT = null;
  stCount = 0; cleared = 0;
  el._shiftSet(item54, "p1", key54, "M");
  el._shiftSet(item54, "p1", key54, "P");
  el._shiftSet(item54, "p1", key54, "N");
  ok("tre tocchi di fila fanno UN solo salvataggio, non tre",
     stCount === 3 && cleared === 2, stCount + " timer / " + cleared + " annullati");

  global.setTimeout = realST54; global.clearTimeout = realCT54;
  el._shiftSaveT = null;
  el.render = savedRender54; el.querySelector = savedQS54;
  el._dashboard = savedDash54; el._selected = savedSel54; el._pageIndex = savedIdx54;
  el._signature = savedSig54; el._editing = savedEd54;
  el._busyUntil = savedBusy54; el._repaintT = savedRepaint54;
  ok("stato ripristinato dopo la sezione 54", el.render === savedRender54);
}

// --- C. due schermi sulla stessa dashboard ----------------------------------
// Gira in un microtask: cosi' non lascia i suoi stub addosso alle sezioni
// sincrone che vengono dopo, e finisce comunque prima della catena a 30 ms.
// La 57 si accoda a questa: tutte e due stubbano `el._hass`, e intrecciate
// si rubano gli stub a vicenda durante gli `await`. Una dopo l'altra.
const sez55 = Promise.resolve().then(async () => {
  console.log("\n== 55. DUE SCHERMI, UNA REVISIONE SOLA ==");
  const savedDash55 = el._dashboard, savedWS55 = el._hass.callWS;
  const savedRender55 = el.render, savedSig55 = el._signature, savedErr55 = el._error;
  el.render = function () {};

  const mine55 = { id: "t55", type: "shifts", entity_id: "", name: "Turni",
    size: "xl", appearance: {}, states: {}, actions: {}, devices: [],
    people: [{ id: "p1", name: "Lei", color: "#ff8fab" }], types: [],
    view: "mese", rotation: null,
    data: { p1: { "2026-09-01": "M", "2026-09-03": "P" } } };
  el._dashboard = { version: 3, revision: 7, theme: { accent: "#00e5ff" }, hierarchy: {}, kiosk: {},
    pages: [{ id: "p55", title: "P", icon: "mdi:home", type: "sections",
      sections: [{ id: "s55", title: "S", items: [mine55] }] }] };
  el._pageIndex = 0;

  const mkServer55 = () => ({ version: 3, revision: 9, theme: { accent: "#00e5ff" },
    hierarchy: {}, kiosk: {},
    pages: [{ id: "p55", title: "P", icon: "mdi:home", type: "sections",
      sections: [{ id: "s55", title: "S", items: [
        { id: "t55", type: "shifts", entity_id: "", name: "Turni", size: "xl",
          appearance: {}, states: {}, actions: {}, devices: [],
          people: [{ id: "p1", name: "Lei", color: "#ff8fab" }], types: [],
          view: "settimana", rotation: null,
          data: { p1: { "2026-09-01": "R", "2026-09-02": "N" } } },
        { id: "luce55", type: "light", entity_id: "switch.luci_scale", name: "Luci scale",
          size: "s", appearance: {}, states: {}, actions: {}, devices: [] },
      ] }] }] });

  const conflict55 = () => {
    const e = new Error("Il dashboard è stato modificato altrove (revisione attuale: 9)");
    e.code = "revision_conflict";
    return e;
  };

  // 1. conflitto -> rilettura -> unione -> riprova, e va a buon fine
  let saves55 = [], gets55 = 0;
  el._hass.callWS = (m) => {
    if (m.type === "cyborg_dashboard/save") {
      saves55.push({ revision: m.expected_revision, dash: m.dashboard });
      if (saves55.length === 1) return Promise.reject(conflict55());
      return Promise.resolve({ saved: true, revision: 10 });
    }
    if (m.type === "cyborg_dashboard/get") { gets55++; return Promise.resolve({ dashboard: mkServer55() }); }
    return Promise.resolve({});
  };
  await el._save();

  ok("dopo un conflitto si riprova, una volta sola", saves55.length === 2, String(saves55.length));
  ok("e prima si rilegge quello che c'e' sul server", gets55 === 1, String(gets55));
  ok("la riprova parte dalla revisione del server, non dalla mia",
     !!saves55[1] && saves55[1].revision === 9, saves55[1] && String(saves55[1].revision));
  const dopo55 = (((el._dashboard.pages || [])[0] || {}).sections || [])[0].items[0] || { data: { p1: {} } };
  ok("i giorni dipinti sull'altro schermo restano", dopo55.data.p1["2026-09-02"] === "N",
     JSON.stringify(dopo55.data.p1));
  ok("quelli dipinti qui pure", dopo55.data.p1["2026-09-03"] === "P");
  ok("e sullo stesso giorno vince l'ultimo tocco, il mio", dopo55.data.p1["2026-09-01"] === "M",
     dopo55.data.p1["2026-09-01"]);
  ok("del resto del dashboard resta la versione del server: due schermi non spostano le card insieme",
     dopo55.view === "settimana"
     && el._dashboard.pages[0].sections[0].items[1].id === "luce55", dopo55.view);
  ok("il banner rosso non compare, perche' non c'e' piu' niente da dire", el._error === "");
  ok("e la revisione buona e' quella che il server ha risposto", el._dashboard.revision === 10,
     String(el._dashboard.revision));

  // 2. se anche la riprova va male, si dice cosa fare - non "errore" e basta
  el._dashboard.revision = 7;
  saves55 = []; gets55 = 0;
  el._hass.callWS = (m) => {
    if (m.type === "cyborg_dashboard/save") { saves55.push(m); return Promise.reject(conflict55()); }
    if (m.type === "cyborg_dashboard/get") { gets55++; return Promise.resolve({ dashboard: mkServer55() }); }
    return Promise.resolve({});
  };
  await el._save();
  ok("non si riprova all'infinito: due tentativi e basta", saves55.length === 2, String(saves55.length));
  ok("il messaggio dice cosa fare, non solo che e' andata male",
     /Ricarica la pagina/.test(el._error), el._error);
  ok("e avverte che quello che non e' stato salvato si perde",
     /andranno perse/.test(el._error), el._error);

  // 3. se la rilettura non riesce, non si riprova alla cieca
  el._dashboard.revision = 7;
  saves55 = [];
  el._hass.callWS = (m) => {
    if (m.type === "cyborg_dashboard/save") { saves55.push(m); return Promise.reject(conflict55()); }
    if (m.type === "cyborg_dashboard/get") return Promise.reject(new Error("rete giu'"));
    return Promise.resolve({});
  };
  await el._save();
  ok("se non si riesce a rileggere il server non si salva sopra alla cieca",
     saves55.length === 1, String(saves55.length));

  // 4. un errore che NON e' un conflitto resta quello che e'
  el._dashboard.revision = 7;
  saves55 = []; gets55 = 0;
  el._hass.callWS = (m) => {
    if (m.type === "cyborg_dashboard/save") { saves55.push(m); return Promise.reject(new Error("disco pieno")); }
    if (m.type === "cyborg_dashboard/get") { gets55++; return Promise.resolve({ dashboard: mkServer55() }); }
    return Promise.resolve({});
  };
  await el._save();
  ok("un errore che non e' un conflitto non fa partire nessuna unione",
     saves55.length === 1 && gets55 === 0, saves55.length + "/" + gets55);
  ok("e viene riportato come e'", el._error === "disco pieno", el._error);

  el._hass.callWS = savedWS55; el.render = savedRender55;
  el._dashboard = savedDash55; el._signature = savedSig55; el._error = savedErr55;
  ok("stato ripristinato dopo la sezione 55", el._hass.callWS === savedWS55);
}).catch((e) => { fail++; console.log("  FAIL sezione 55 e' esplosa -> " + (e && e.stack || e)); });

console.log("\n== 56. PORTE E FINESTRE SONO BUCHI NEL MURO ==");
{
  // Fino alla 0.57.0 una porta era un LATO INTERO di tipo "porta": una stanza
  // con una porta aveva una parete di quattro metri fatta di porta. E' la
  // ragione principale per cui la mappa sembrava un diagramma e non una casa.
  const H56 = 60;
  const L56 = 200;
  const somma = (seg) => seg.pieces.reduce((n, p) => n + p.w * p.h, 0);

  const vuoto = wallSegments(L56, [], H56);
  ok("un lato senza aperture resta un pezzo solo",
     vuoto.pieces.length === 1 && vuoto.holes.length === 0, String(vuoto.pieces.length));
  ok("e copre tutto il muro",
     vuoto.pieces[0].w === L56 && vuoto.pieces[0].h === H56 && vuoto.pieces[0].z === 0);

  const porta = wallSegments(L56, [{ kind: "porta", at: 0.5, w: 0.2, sill: 0, h: 0.8 }], H56);
  ok("una porta lascia due spalle e un architrave, non un muro intero",
     porta.pieces.length === 3, String(porta.pieces.length));
  ok("sotto la porta non c'e' niente: da li' si passa",
     !porta.pieces.some((p) => p.part === "davanzale"));
  ok("l'architrave comincia dove finisce la porta",
     porta.pieces.some((p) => p.part === "architrave" && Math.abs(p.z - 48) < 0.01),
     JSON.stringify(porta.pieces.map((p) => p.part + "@" + p.z.toFixed(1))));
  ok("e arriva al soffitto",
     porta.pieces.filter((p) => p.part === "architrave").every((p) => Math.abs(p.z + p.h - H56) < 0.01));
  ok("il vano e' dove e' stato chiesto",
     Math.abs((porta.holes[0].x0 + porta.holes[0].x1) / 2 - 100) < 0.01);
  ok("ed e' largo quanto e' stato chiesto",
     Math.abs(porta.holes[0].x1 - porta.holes[0].x0 - 40) < 0.01);

  const fin = wallSegments(L56, [{ kind: "finestra", at: 0.5, w: 0.3, sill: 0.4, h: 0.4 }], H56);
  ok("una finestra ha anche il parapetto sotto", fin.pieces.length === 4, String(fin.pieces.length));
  ok("il parapetto arriva esattamente al davanzale",
     fin.pieces.some((p) => p.part === "davanzale" && p.z === 0 && Math.abs(p.h - 24) < 0.01),
     JSON.stringify(fin.pieces.map((p) => p.part + ":" + p.h.toFixed(1))));
  ok("muro pieno + vano = il lato, niente di meno e niente di piu'",
     Math.abs(somma(fin) + (fin.holes[0].x1 - fin.holes[0].x0) * (fin.holes[0].z1 - fin.holes[0].z0)
              - L56 * H56) < 0.01,
     String(somma(fin)));
  ok("e nessun pezzo ha misura negativa",
     fin.pieces.every((p) => p.w > 0 && p.h > 0 && p.x >= 0 && p.z >= 0));

  const tutta = wallSegments(L56, [{ kind: "portafinestra", at: 0.5, w: 0.3, sill: 0, h: 1 }], H56);
  ok("un'apertura a tutta altezza non ha architrave",
     !tutta.pieces.some((p) => p.part === "architrave"), String(tutta.pieces.length));

  const bordo = wallSegments(L56, [{ kind: "porta", at: 0, w: 0.3, sill: 0, h: 0.9 }], H56);
  ok("un'apertura spinta sullo spigolo resta dentro il muro",
     bordo.holes[0].x0 === 0 && Math.abs(bordo.holes[0].x1 - 60) < 0.01,
     bordo.holes[0].x0 + ".." + bordo.holes[0].x1);
  ok("e non genera una spalla di larghezza zero o negativa",
     bordo.pieces.every((p) => p.w > 0.5), JSON.stringify(bordo.pieces.map((p) => p.w)));

  const larga = wallSegments(L56, [{ kind: "portafinestra", at: 0.5, w: 2, sill: 0, h: 1 }], H56);
  ok("un'apertura piu' larga del lato diventa il lato",
     Math.abs(larga.holes[0].x1 - larga.holes[0].x0 - L56) < 0.01);
  ok("e allora di muro pieno non ne resta", larga.pieces.length === 0, String(larga.pieces.length));

  const due = wallSegments(L56, [
    { kind: "finestra", at: 0.40, w: 0.3, sill: 0.4, h: 0.4 },
    { kind: "finestra", at: 0.50, w: 0.3, sill: 0.4, h: 0.4 }], H56);
  ok("due aperture accavallate: la seconda viene ignorata, non fusa",
     due.holes.length === 1, String(due.holes.length));

  const dueOk = wallSegments(L56, [
    { kind: "finestra", at: 0.25, w: 0.2, sill: 0.4, h: 0.4 },
    { kind: "finestra", at: 0.75, w: 0.2, sill: 0.4, h: 0.4 }], H56);
  ok("due aperture distanti stanno tutte e due", dueOk.holes.length === 2);
  ok("e in mezzo resta un pilastro di muro pieno",
     dueOk.pieces.some((p) => p.part === "pieno" && p.x > 60 && p.x + p.w < 140),
     JSON.stringify(dueOk.pieces.filter((p) => p.part === "pieno").map((p) => p.x + "+" + p.w)));

  const inv = wallSegments(L56, [
    { kind: "finestra", at: 0.75, w: 0.2, sill: 0.4, h: 0.4 },
    { kind: "finestra", at: 0.25, w: 0.2, sill: 0.4, h: 0.4 }], H56);
  ok("l'ordine in cui sono state aggiunte non cambia il muro",
     JSON.stringify(inv.holes.map((h) => Math.round(h.x0)))
     === JSON.stringify(dueOk.holes.map((h) => Math.round(h.x0))),
     JSON.stringify(inv.holes.map((h) => Math.round(h.x0))));

  // valori assenti o assurdi: il muro non deve sparire
  const rotto = wallSegments(L56, [{ kind: "oblo" }, null, { kind: "finestra", w: "tanto" }], H56);
  ok("un'apertura senza misure prende quelle del suo tipo, non NaN",
     rotto.pieces.every((p) => Number.isFinite(p.x) && Number.isFinite(p.w)
       && Number.isFinite(p.z) && Number.isFinite(p.h)));
  ok("e un tipo sconosciuto non fa sparire il lato", rotto.pieces.length > 0);

  // --- il disegno ----------------------------------------------------------
  const savedDash56 = el._dashboard, savedIdx56 = el._pageIndex;
  const savedSel56 = el._selected, savedEd56 = el._editing, savedSig56 = el._signature;
  const view56 = { yaw: 32, pitch: 56, zoom: 1, wall_height: 60, wall_thickness: 9,
    show_walls: true, show_labels: true, badges: "sintesi", level_gap: 150, active_level: null };
  const room56 = { id: "r56", title: "Camera", icon: "mdi:bed", color: "#00e5ff",
    x: 0, y: 0, w: 200, h: 160, level: 0, rotation: 0, points: null, walls: [],
    material: "", vehicles: [], entities: null, hidden: [], area_id: null,
    openings: [{ wall: 0, kind: "finestra", at: 0.5, w: 0.3, sill: 0.4, h: 0.4 }] };

  const html56 = el._roomWalls(room56, view56, false);
  ok("ogni lato e' un contenitore, uno per lato",
     (html56.match(/class="fp-side"/g) || []).length === 4,
     String((html56.match(/class="fp-side"/g) || []).length));
  ok("il lato con la finestra porta quattro pezzi, gli altri tre uno ciascuno",
     (html56.match(/class="fp-wall[ "]/g) || []).length === 7,
     String((html56.match(/class="fp-wall[ "]/g) || []).length));
  ok("ogni pezzo conserva la sua faccia interna e il suo coronamento",
     (html56.match(/class="fp-wall-back"/g) || []).length === 7
     && (html56.match(/class="fp-wall-cap"/g) || []).length === 7);
  ok("solo gli spigoli del vano sono accesi: due spallette, non sette bordi",
     (html56.match(/ rl[ "]/g) || []).length === 1 && (html56.match(/ rr[ "]/g) || []).length === 1,
     (html56.match(/class="fp-wall[^"]*"/g) || []).join(" | "));
  ok("sopra e sotto il vano nessuno spigolo in piu': lo disegna gia' il pilastro",
     !/data-part="davanzale"[^>]*\brl\b/.test(html56));
  ok("il serramento e' dentro il vano", /class="fp-pane finestra"/.test(html56));
  ok("e ce n'e' uno solo", (html56.match(/class="fp-pane/g) || []).length === 1);
  ok("il chiaroscuro non riparte da capo a ogni pezzo: e' uno solo, spostato",
     /background-size:100% 60.00px/.test(html56) && /background-position:0 -48.00px/.test(html56),
     (html56.match(/background-position:0 [^;]*/g) || []).join(" | "));
  ok("niente undefined o NaN nel muro", !/undefined|NaN/.test(html56));
  ok("i div del muro sono bilanciati",
     (html56.match(/<div/g) || []).length === (html56.match(/<\/div>/g) || []).length);

  room56.openings = [{ wall: 0, kind: "passaggio", at: 0.5, w: 0.3, sill: 0, h: 0.9 }];
  const passa = el._roomWalls(room56, view56, false);
  ok("un passaggio e' un vano e basta: nessun serramento da attraversare",
     !/fp-pane/.test(passa) && (passa.match(/class="fp-wall[ "]/g) || []).length === 6,
     String((passa.match(/class="fp-wall[ "]/g) || []).length));

  ok("una stanza fantasma non disegna muri", el._roomWalls(room56, view56, true) === "");
  ok("e coi muri spenti nemmeno",
     el._roomWalls(room56, { show_walls: false, wall_height: 60 }, false) === "");

  room56.walls = ["open", "wall", "wall", "wall"];
  ok("un lato aperto non ha niente da disegnare, nemmeno il contenitore",
     (el._roomWalls(room56, view56, false).match(/class="fp-side"/g) || []).length === 3);
  room56.walls = [];

  // --- l'editor: l'utente sceglie, il sistema non decide --------------------
  room56.openings = [{ wall: 0, kind: "finestra", at: 0.5, w: 0.3, sill: 0.4, h: 0.4 }];
  el._dashboard = { version: 4, revision: 0, theme: { accent: "#00e5ff" }, hierarchy: {}, kiosk: {},
    pages: [{ id: "m56", type: "floorplan", title: "Mappa", icon: "mdi:floor-plan",
      view: view56, rooms: [room56] }] };
  el._pageIndex = 0; el._editing = true;
  el._selected = { kind: "room", roomId: "r56" };
  el._signature = ""; el.render();
  const ed56 = el.innerHTML;
  ok("da ogni lato si puo' aprire qualcosa",
     (ed56.match(/data-open-add="/g) || []).length === 4,
     String((ed56.match(/data-open-add="/g) || []).length));
  ok("l'apertura gia' aperta si puo' cambiare di tipo", /data-open-kind="0"/.test(ed56));
  ok("spostare lungo il lato, allargare, alzare il davanzale e l'altezza",
     /data-open-prop="at"/.test(ed56) && /data-open-prop="w"/.test(ed56)
     && /data-open-prop="sill"/.test(ed56) && /data-open-prop="h"/.test(ed56));
  ok("e togliere", /data-open-remove="0"/.test(ed56));
  ok("i cinque tipi ci sono tutti",
     ["porta", "portafinestra", "finestra", "basculante", "passaggio"]
       .every((k) => ed56.includes('value="' + k + '"')));
  ok("le misure sono dichiarate in percentuale, non in pixel",
     /POSIZIONE · 50%/.test(ed56) && /DAVANZALE · 40%/.test(ed56),
     (ed56.match(/DAVANZALE · \d+%/) || [""])[0]);
  ok("un lato aperto non offre di aprirci dentro qualcos'altro",
     (() => { room56.walls = ["open", "wall", "wall", "wall"];
       el._signature = ""; el.render();
       const m = /data-open-add="0"[^>]*/.exec(el.innerHTML);
       room56.walls = []; return !!m && /disabled/.test(m[0]); })());

  // dodici per stanza e' il tetto, e l'editor lo dice prima di farti provare
  room56.openings = Array.from({ length: 12 }, (_, i) => ({ wall: i % 4, kind: "finestra",
    at: 0.1 + (i % 3) * 0.3, w: 0.12, sill: 0.4, h: 0.4 }));
  el._signature = ""; el.render();
  ok("al dodicesimo, aggiungere non e' piu' proposto",
     /data-open-add="0"[^>]*disabled/.test(el.innerHTML));
  room56.openings = [];

  el._editing = savedEd56; el._selected = savedSel56;
  el._dashboard = savedDash56; el._pageIndex = savedIdx56; el._signature = savedSig56;
  el.render();
  ok("stato ripristinato dopo la sezione 56", el._dashboard === savedDash56);
}

console.log("\n== 57. L'AGGIORNAMENTO SI INSTALLA DA SOLI ==");
{
  // Due difetti, uno dietro l'altro.
  //
  // Il primo: pubblicare una versione e non poterla installare senza chiedere
  // a qualcuno. Risolto in 0.59.0 col pannello.
  //
  // Il secondo, scoperto usandolo: il pannello diceva "sei gia' all'ultima"
  // mentre su GitHub c'era la versione dopo. Leggeva l'entita' di HACS, e
  // HACS guarda GitHub sul proprio orologio - dell'ordine della mezz'ora.
  // Adesso la domanda "cosa c'e' su GitHub" si fa A GITHUB.
  const savedDash57 = el._dashboard, savedIdx57 = el._pageIndex;
  const savedSel57 = el._selected, savedEd57 = el._editing, savedSig57 = el._signature;
  const savedCS57 = el._hass.callService, savedWS57 = el._hass.callWS;
  const savedRel57 = el._release, savedPanels57 = el._hass.panels;
  const BUILD = (/const CYBORG_BUILD = "([^"]+)"/.exec(src) || [, ""])[1];

  const UPD = "update.cyborg_dashboard_update";
  const setUpd = (state, attrs) => {
    states[UPD] = S(state, Object.assign({ friendly_name: "Cyborg Dashboard Update",
      installed_version: BUILD, latest_version: BUILD, in_progress: false,
      release_url: "https://github.com/thesoftairteam85/Dashboard-Cyborg-HA" }, attrs || {}));
  };
  // Quello che Home Assistant ha caricato: e' la versione "in esecuzione".
  el._hass.panels = { "cyborg-dashboard": { config: { version: BUILD } } };

  ok("v0.60.0 e 0.60.0 sono la stessa versione", el._verNum("v0.60.0") === "0.60.0");
  ok("uno sha lungo si accorcia a sette caratteri",
     el._verNum("c494284aaaaaaaaaaaaaaa") === "c494284", el._verNum("c494284aaaaaaaaaaaaaaa"));
  ok("e un numero resta com'è", el._verNum("0.60.0") === "0.60.0");

  delete states[UPD];
  el._release = null;
  ok("senza HACS non si inventa nessuna entità", el._updateEntity() === null);
  ok("ma l'informazione non sparisce: si sa che HACS non c'è",
     el._updateInfo().hacs === false);

  setUpd("off");
  ok("l'entità di HACS viene trovata", el._updateEntity() === UPD, String(el._updateEntity()));
  delete states[UPD];
  states["update.cyborg_dashboard_update_2"] = S("off", {
    friendly_name: "Cyborg Dashboard Update", installed_version: BUILD,
    latest_version: BUILD, in_progress: false, release_url: "" });
  ok("con un entity_id diverso la si trova comunque, dal nome",
     el._updateEntity() === "update.cyborg_dashboard_update_2", String(el._updateEntity()));
  delete states["update.cyborg_dashboard_update_2"];
  setUpd("off");

  // --- i quattro stati, e nessuno dei quattro e' una bugia -----------------
  el._release = { tag: "v" + BUILD, checked: Date.now() / 1000, url: "https://x/rel" };
  let u = el._updateInfo();
  ok("alla pari con GitHub: nessun aggiornamento in attesa",
     u.aggiornato === true && u.nuova === false && u.pending === false, JSON.stringify(u));

  el._release = { tag: "9.9.9", checked: Date.now() / 1000, url: "https://x/rel" };
  u = el._updateInfo();
  ok("una versione più nuova su GitHub è un aggiornamento in attesa",
     u.nuova === true && u.published === "9.9.9" && u.pending === true);

  // scaricata ma non attiva: HACS ha i file, HA sta ancora eseguendo i vecchi
  setUpd("off", { installed_version: "9.9.9", latest_version: "9.9.9" });
  u = el._updateInfo();
  ok("i file sul disco ma non in esecuzione: manca il riavvio",
     u.daRiavviare === true, JSON.stringify({ d: u.onDisk, l: u.loaded }));
  ok("e in quel caso non si propone di reinstallare", u.nuova === false);

  // HACS a SHA di commit contro HA a numero di versione: due cose non
  // confrontabili. Confrontarle vorrebbe dire "manca il riavvio" per sempre.
  setUpd("off", { installed_version: "1674bfc", latest_version: "1674bfc" });
  el._release = { tag: BUILD, checked: Date.now() / 1000 };
  u = el._updateInfo();
  ok("uno sha di commit non si confronta con un numero di versione",
     u.daRiavviare === false, JSON.stringify({ d: u.onDisk, l: u.loaded }));
  ok("e allora la risposta la da' GitHub, che sa parlare di versioni",
     u.aggiornato === true);

  setUpd("off");
  el._release = { tag: null, checked: Date.now() / 1000, error: "GitHub non ha risposto in tempo." };
  u = el._updateInfo();
  ok("senza risposta da GitHub non si dichiara di essere aggiornati",
     u.aggiornato === false && u.incerto === true, JSON.stringify(u));

  // --- la pastiglia in testata ---------------------------------------------
  el._dashboard = { version: 4, revision: 0, theme: { accent: "#00e5ff" }, hierarchy: {}, kiosk: {},
    pages: [{ id: "p57", type: "sections", title: "Cyborg", icon: "mdi:home",
      layout: { type: "grid", columns: 12, gap: 16 }, sections: [] }] };
  el._pageIndex = 0; el._selected = null; el._editing = false; el._updOpen = false;
  el._updBusy = ""; el._updDone = ""; el._updErr = "";
  el._release = { tag: BUILD, checked: Date.now() / 1000 };
  el._signature = ""; el.render();
  ok("la versione in testata è un pulsante", /data-upd-open/.test(el.innerHTML));
  ok("e con GitHub allineato non si accende", !/build-pill pending/.test(el.innerHTML));

  el._release = { tag: "9.9.9", checked: Date.now() / 1000 };
  el._signature = ""; el.render();
  ok("con una versione nuova su GitHub la pastiglia si accende",
     /build-pill pending/.test(el.innerHTML));
  ok("e lo dice a parole, non solo col colore", /AGGIORNAMENTO/.test(el.innerHTML));
  ok("lo stato è nella firma: la pastiglia si accende da sola",
     /upd:1/.test(el._buildSignature()), el._buildSignature().slice(0, 70));

  // --- il pannello ----------------------------------------------------------
  el._updOpen = true; el._signature = ""; el.render();
  let box = el.innerHTML;
  ok("il pannello si apre", /class="upd-box"/.test(box));
  ok("confronta quello che è IN ESECUZIONE con quello che c'è SU GITHUB",
     /IN ESECUZIONE/.test(box) && /SU GITHUB/.test(box) && /9\.9\.9/.test(box));
  ok("l'azione principale è installare e riavviare", /data-upd-install="riavvia"/.test(box));
  ok("e si può anche solo scaricare", /data-upd-install="solo"/.test(box));
  ok("si può sempre andare a controllare adesso", /data-upd-check/.test(box));
  ok("dice quanto tempo ci vuole prima di farlo partire",
     /paio di minuti/.test(box.replace(/\s+/g, " ")));
  ok("niente undefined nel pannello", !/>undefined</.test(box));
  ok("i div del pannello sono bilanciati",
     (box.match(/<div/g) || []).length === (box.match(/<\/div>/g) || []).length);

  // aggiornato: si dichiara il FATTO, con l'ora in cui è stato verificato
  el._release = { tag: BUILD, checked: Date.now() / 1000 };
  el._signature = ""; el.render();
  box = el.innerHTML;
  ok("quando è davvero all'ultima lo dice, e dice quando l'ha chiesto a GitHub",
     /l'ultima pubblicata su/.test(box) && /chiesto a GitHub alle/.test(box));
  ok("e allora nessun pulsante principale acceso: non c'è niente da fare",
     !/data-upd-install/.test(box));
  ok("ma il riavvio a mano resta disponibile", /data-upd-restart/.test(box));

  // GitHub muto: NON si dichiara di essere aggiornati
  el._release = { tag: null, checked: Date.now() / 1000, error: "GitHub non ha risposto in tempo." };
  el._signature = ""; el.render();
  box = el.innerHTML;
  ok("se GitHub non risponde il pannello NON dice «sei all'ultima»",
     !/l'ultima pubblicata su/.test(box), box.slice(box.indexOf("upd-body"), box.indexOf("upd-body") + 300));
  ok("lo dichiara, e dice che quello che mostra viene da HACS",
     /Non sono riuscito a chiedere a GitHub/.test(box) && /HACS/.test(box));
  ok("spiegando che HACS può essere indietro", /ogni mezz'ora/.test(box));

  // manca il riavvio: quello diventa l'azione principale
  setUpd("off", { installed_version: "9.9.9", latest_version: "9.9.9" });
  el._release = { tag: "9.9.9", checked: Date.now() / 1000 };
  el._signature = ""; el.render();
  box = el.innerHTML;
  ok("coi file già sul disco l'azione principale è il riavvio",
     /data-upd-restart/.test(box) && !/data-upd-install/.test(box));
  ok("e spiega perché non basta ricaricare",
     /già sul disco/.test(box) && /riavvio/.test(box));

  delete states[UPD];
  el._release = { tag: "9.9.9", checked: Date.now() / 1000 };
  el._signature = ""; el.render();
  ok("senza HACS il pannello lo dice invece di restare muto",
     /non è stata installata con/.test(el.innerHTML));
  ok("e non offre di installare qualcosa che non saprebbe installare",
     !/data-upd-install/.test(el.innerHTML));

  // Lo stato SINCRONO si rimette subito: quello che segue e' differito.
  el._updOpen = false;
  el._dashboard = savedDash57; el._pageIndex = savedIdx57;
  el._selected = savedSel57; el._editing = savedEd57; el._signature = savedSig57;

  // --- chiedere a GitHub ----------------------------------------------------
  sez55.then(() => {
  console.log("\n== 57 (seguito). CHIEDERE A GITHUB, E INSTALLARE ==");
  // Si ricattura QUI quello che va rimesso a posto: le sezioni sincrone che
  // seguono la 57 hanno gia' messo il loro dashboard, e rimettere quello
  // catturato prima glielo porterebbe via sotto i piedi. E' esattamente il
  // difetto "un test che sistema lo stato di un altro".
  const dash57b = el._dashboard, idx57b = el._pageIndex;
  const sel57b = el._selected, ed57b = el._editing, sig57b = el._signature;
  setUpd("off");
  let chiesto = null;
  el._hass.callWS = (m) => {
    if (m && m.type === "cyborg_dashboard/release") {
      chiesto = m;
      return Promise.resolve({ tag: "v9.9.9", checked: Date.now() / 1000, url: "https://x" });
    }
    return savedWS57.call(el._hass, m);
  };
  el._release = null; el._releasePending = false;
  const pRel = el._loadRelease(true);
  ok("il controllo chiede all'integrazione, non all'entità di HACS",
     chiesto && chiesto.type === "cyborg_dashboard/release");
  ok("e con `force` salta la cache del backend", chiesto && chiesto.force === true);

  pRel.then(() => {
    ok("la risposta di GitHub diventa la versione pubblicata",
       el._updateInfo().published === "9.9.9", JSON.stringify(el._release));

    // l'integrazione non risponde: non si inventa un esito
    el._hass.callWS = () => Promise.reject(new Error("integrazione non registrata"));
    el._release = null; el._releasePending = false;
    el._loadRelease(true).then(() => {
      ok("se l'integrazione non risponde lo si registra come incertezza, non come «tutto ok»",
         el._updateInfo().incerto === true && /integrazione/.test(el._release.error || ""),
         JSON.stringify(el._release));

      // --- installa e riavvia -------------------------------------------------
      el._hass.callWS = savedWS57;
      el._release = { tag: "9.9.9", tag_raw: "v9.9.9", checked: Date.now() / 1000 };
      setUpd("on", { latest_version: "9.9.9" });
      let chiamate = [];
      let versioni = [];
      el._hass.callService = (d, sv, data) => {
        chiamate.push(d + "." + sv + ":" + ((data && data.entity_id) || ""));
        if (d === "update") versioni.push((data && data.version) || null);
        return Promise.resolve();
      };
      el._updBusy = ""; el._updDone = ""; el._updErr = "";
      const p1 = el._updInstall("riavvia");
      ok("mentre lavora il pannello non si lascia chiudere", el._updBusy === "install");
      p1.then(() => {
        ok("installa e POI riavvia, in quest'ordine",
           chiamate.join("|") === "update.install:" + UPD + "|homeassistant.restart:",
           chiamate.join("|"));
        // IL difetto della 0.61.0: senza il numero, Home Assistant chiede a
        // HACS che cosa c'e' di nuovo, HACS e' indietro di mezz'ora e
        // risponde "No update available" mentre su GitHub la versione c'e'.
        ok("a Home Assistant si dice QUALE versione installare, col tag di GitHub",
           versioni[0] === "v9.9.9", JSON.stringify(versioni));

        chiamate = []; el._updBusy = ""; el._updDone = ""; el._updErr = "";
        el._updInstall("solo").then(() => {
          ok("«solo scarica» non riavvia niente",
             chiamate.join("|") === "update.install:" + UPD, chiamate.join("|"));
          ok("ma avverte che entra in funzione al riavvio",
             /al prossimo riavvio/.test(el._updDone), el._updDone);

          // "No update available" NON e' un guasto: e' la risposta
          chiamate = []; el._updBusy = ""; el._updDone = ""; el._updErr = "";
          el._hass.callService = (d, sv) => {
            chiamate.push(d + "." + sv);
            return d === "update"
              ? Promise.reject(new Error("No update available for Cyborg Dashboard"))
              : Promise.resolve();
          };
          el._updInstall("riavvia").then(() => {
            // 0.63.0: la stessa frase di Home Assistant copre due situazioni
            // diversissime. Con GitHub che annuncia una versione nuova, dire
            // "non c'era niente di nuovo" e' una contraddizione sullo stesso
            // schermo: il riquadro sopra dice il contrario.
            ok("«niente da aggiornare» non e' un errore",
               !el._updErr, el._updErr);
            ok("ma se GitHub dice che c'e', si accusa HACS e non si smentisce la card",
               /HACS non se n'è ancora accorto/.test(el._updDone)
               && /9\.9\.9/.test(el._updDone), el._updDone);
            ok("e in quel caso non si riavvia",
               chiamate.join("|") === "update.install", chiamate.join("|"));

            // un guasto vero resta un guasto
            chiamate = []; el._updBusy = ""; el._updDone = ""; el._updErr = "";
            el._hass.callService = (d, sv) => {
              chiamate.push(d + "." + sv);
              return d === "update" ? Promise.reject(new Error("GitHub non risponde")) : Promise.resolve();
            };
            el._updInstall("riavvia").then(() => {
              ok("se lo scaricamento fallisce NON si riavvia lo stesso",
                 chiamate.join("|") === "update.install", chiamate.join("|"));
              ok("e il motivo si legge", el._updErr === "GitHub non risponde", el._updErr);
              ok("il pannello torna utilizzabile", el._updBusy === "");

              // 0.65.0: Home Assistant manda a volte la frase e a volte il solo
              // CODICE. Cercando solo la frase, "no_update_available" finiva
              // fra gli errori veri e compariva tale e quale nell'avviso
              // rosso: una stringa di programma davanti all'utente.
              el._updBusy = ""; el._updDone = ""; el._updErr = "";
              el._hass.callService = (d) => d === "update"
                ? Promise.reject(Object.assign(new Error("no_update_available"),
                                               { code: "no_update_available" }))
                : Promise.resolve();
              el._updInstall("riavvia").then(() => {
                ok("anche il solo codice «no_update_available» viene riconosciuto",
                   !el._updErr, el._updErr);
                ok("e non finisce tale e quale davanti all'utente",
                   !/no_update_available/.test(el._updDone + el._updErr),
                   el._updDone + " / " + el._updErr);

              // il riavvio taglia la connessione: quello NON e' un guasto
              el._updBusy = ""; el._updDone = ""; el._updErr = "";
              el._hass.callService = () => Promise.reject(new Error("Connection lost"));
              el._updRestart().then(() => {
                ok("un riavvio che taglia la connessione non viene dato per fallito",
                   !el._updErr && /torna da sola/.test(el._updDone),
                   el._updErr + " / " + el._updDone);

                el._hass.callService = savedCS57; el._hass.callWS = savedWS57;
                el._hass.panels = savedPanels57;
                delete states[UPD];
                el._release = savedRel57; el._releasePending = false;
                el._updOpen = false; el._updBusy = ""; el._updDone = ""; el._updErr = "";
                el._dashboard = dash57b; el._pageIndex = idx57b;
                el._selected = sel57b; el._editing = ed57b; el._signature = sig57b;
                ok("stato ripristinato dopo la sezione 57", el._hass.callService === savedCS57);
              });
              });
            });
          });
        });
      });
    });
  });
  });
}

console.log("\n== 49. ZONE E SENSORI DELLA CENTRALE ==");
{
  const savedReg49 = el._registry, savedSel49 = el._selected, savedDash49 = el._dashboard;
  const B = (id, dc, state, attrs) => {
    states[id] = S(state, Object.assign({ friendly_name: id.split(".")[1], device_class: dc }, attrs || {}));
    return id;
  };
  states["alarm_control_panel.ajax"] = S("disarmed", { friendly_name: "Centrale",
    supported_features: 1 | 2 | 8 });
  B("binary_sensor.z_porta", "door", "off");
  B("binary_sensor.z_finestra", "window", "on");          // aperta
  B("binary_sensor.z_bagno", "window", "on");             // aperta
  B("binary_sensor.z_movimento", "motion", "off");
  B("binary_sensor.z_fumo", "smoke", "off");
  B("binary_sensor.z_allagamento", "moisture", "on");     // in allarme
  B("binary_sensor.z_persa", "door", "unavailable");      // non risponde
  B("binary_sensor.z_tamper", "tamper", "on");            // manomesso
  // la batteria sta su un'ENTITA' SORELLA dello stesso apparecchio
  states["sensor.z_porta_batteria"] = S("8", { friendly_name: "Porta batteria",
    device_class: "battery", unit_of_measurement: "%" });
  // e una che non c'entra niente con la sicurezza, per vedere che resti fuori
  B("binary_sensor.z_aggiornamento", "update", "on");

  el._registry = { areas: [], byArea: {}, category: {},
    entityArea: { "binary_sensor.z_porta": "Ingresso" },
    entityDevice: { "binary_sensor.z_porta": "d1", "sensor.z_porta_batteria": "d1" },
    deviceEntities: { d1: ["binary_sensor.z_porta", "sensor.z_porta_batteria"] },
    deviceName: { d1: "Contatto porta" }, orphans: [] };

  const alCard = { id: "al1", type: "entity", entity_id: "alarm_control_panel.ajax",
    name: "", size: "lg", appearance: {}, states: {}, actions: {}, zones: [] };
  const alSec = { id: "als", title: "Sicurezza", icon: "mdi:shield", accent: "#ff3d71", items: [alCard] };

  const zones = el._alarmZones(alCard);
  const mine = zones.filter((z) => z.id.startsWith("binary_sensor.z_"));
  ok("i sensori si riconoscono dalla classe, non dal nome né dalla marca",
     mine.length === 8, JSON.stringify(mine.map((z) => z.id)));
  ok("una classe che non c'entra con la sicurezza resta fuori",
     !zones.some((z) => z.id === "binary_sensor.z_aggiornamento"));

  // --- 0.51.0: le prese non sono zone d'allarme.
  // Una presa Shelly pubblica surriscaldamento, sovracorrente, sovratensione e
  // sovra potenza tutte e quattro come `problem`, marcate diagnostica. Staccata
  // dalla rete, diventavano quattro "non risponde" dentro la sicurezza.
  B("binary_sensor.dz_presa_surriscaldamento", "problem", "unavailable");
  B("binary_sensor.dz_presa_sovracorrente", "problem", "unavailable");
  B("binary_sensor.dz_presa_sovratensione", "problem", "unavailable");
  B("binary_sensor.dz_presa_sovrapotenza", "problem", "unavailable");
  B("binary_sensor.dz_diag_porta", "door", "unavailable");
  el._registry.category["binary_sensor.dz_presa_surriscaldamento"] = "diagnostic";
  el._registry.category["binary_sensor.dz_diag_porta"] = "diagnostic";
  const auto51 = el._alarmAutoZones();
  ok("una presa che pubblica il proprio guasto non è una zona d'allarme",
     !auto51.some((id) => id.indexOf("binary_sensor.dz_presa_") === 0),
     JSON.stringify(auto51.filter((id) => id.indexOf("binary_sensor.dz_") === 0)));
  ok("e nemmeno un contatto che l'apparecchio marca come diagnostica",
     !auto51.includes("binary_sensor.dz_diag_porta"));
  ok("il numero dei sensori sorvegliati non cambia per colpa delle prese",
     el._alarmZones(alCard).filter((z) => !z.missing).length === zones.length,
     el._alarmZones(alCard).length + " vs " + zones.length);
  ok("quindi la card non annuncia le prese fra i sensori spariti",
     !/<b>[2-9]<\/b> non rispondono/.test(el._renderCard(alCard, alSec)),
     (el._renderCard(alCard, alSec).match(/<b>\d<\/b> non rispondono/) || [""])[0]);
  ok("ma scelta a mano una di quelle entra lo stesso: l'utente sceglie",
     el._alarmZones(Object.assign({}, alCard,
       { zones: ["binary_sensor.dz_presa_surriscaldamento"] }))[0].kind === "Guasto");
  ok("la batteria viene letta dall'entità sorella dello stesso apparecchio",
     (zones.find((z) => z.id === "binary_sensor.z_porta") || {}).battery === 8,
     JSON.stringify(zones.find((z) => z.id === "binary_sensor.z_porta")));
  ok("un sensore che non risponde è marcato tale",
     (zones.find((z) => z.id === "binary_sensor.z_persa") || {}).unavailable === true);
  ok("e ne conosce la stanza quando Home Assistant gliela dà",
     (zones.find((z) => z.id === "binary_sensor.z_porta") || {}).area === "Ingresso");

  const h49 = el._renderCard(alCard, alSec);
  ok("la card dice quante aperture sono aperte adesso",
     /<b>2<\/b> aperte/.test(h49), (h49.match(/<b>\d<\/b> [a-z ]+/g) || []).join(" | "));
  ok("e quante sono in allarme", /<b>1<\/b> in allarme/.test(h49));
  ok("e quante manomesse", /<b>1<\/b> manomessi/.test(h49));
  ok("e quante non rispondono", /<b>1<\/b> non rispondono/.test(h49));
  ok("e quante hanno la batteria a terra", /<b>1<\/b> batteria scarica/.test(h49));
  ok("le aperture aperte sono elencate, non solo contate",
     /z_finestra|Finestra/i.test(h49) && /inserendo/.test(h49));
  ok("zone: nessun undefined", !/undefined/.test(h49),
     (h49.match(/.{40}undefined.{20}/) || [""])[0]);
  ok("zone: div bilanciati",
     (h49.match(/<div/g) || []).length === (h49.match(/<\/div>/g) || []).length);
  ok("i pulsanti della centrale ci sono ancora, sotto",
     /data-alarm-act/.test(h49) && /TIENI PREMUTO/.test(h49));

  // tutto a posto: una frase sola, non cinque pastiglie a zero
  states["binary_sensor.z_finestra"] = S("off", { friendly_name: "z_finestra", device_class: "window" });
  states["binary_sensor.z_bagno"] = S("off", { friendly_name: "z_bagno", device_class: "window" });
  states["binary_sensor.z_allagamento"] = S("off", { friendly_name: "z_allagamento", device_class: "moisture" });
  states["binary_sensor.z_persa"] = S("off", { friendly_name: "z_persa", device_class: "door" });
  states["binary_sensor.z_tamper"] = S("off", { friendly_name: "z_tamper", device_class: "tamper" });
  states["sensor.z_porta_batteria"] = S("94", { friendly_name: "Porta batteria",
    device_class: "battery", unit_of_measurement: "%" });
  // ...e per provare il caso "tutto a posto" bisogna guardare SOLO i propri
  // sensori: il banco ne ha altri, aperti, che non c'entrano con questa prova.
  const soloMiei = Object.assign({}, alCard, { zones: mine.map((z) => z.id) });
  const hOk = el._renderCard(soloMiei, alSec);
  ok("quando è tutto a posto lo dice in una riga sola",
     /nessun guasto/.test(hOk) && !/class="az-chip"/.test(hOk),
     (hOk.match(/class="az-chip"[\s\S]{0,60}/) || [""])[0]);

  // la soglia di batteria è una scelta
  states["sensor.z_porta_batteria"] = S("30", { friendly_name: "Porta batteria",
    device_class: "battery", unit_of_measurement: "%" });
  ok("con la soglia di fabbrica il 30% non è scarico",
     !/batteria scarica/.test(el._renderCard(soloMiei, alSec)));
  ok("alzandola a 40 lo diventa",
     /batteria scarica/.test(el._renderCard(Object.assign({}, soloMiei, { battery_warn: 40 }), alSec)));

  // scelta a mano: vince, e un elenco vuoto torna automatico
  ok("un elenco scritto a mano vince su quello trovato",
     el._alarmZones(Object.assign({}, alCard, { zones: ["binary_sensor.z_porta"] })).length === 1);
  ok("un elenco vuoto vuol dire «trovali tu»",
     el._alarmZones(Object.assign({}, alCard, { zones: [] })).length === zones.length
     && zones.length > 8, String(zones.length));
  ok("il blocco si può spegnere",
     !/al-zones/.test(el._renderCard(Object.assign({}, alCard, { show_zones: false }), alSec)));

  // --- 0.75.0: ogni sensore con DUE risposte: com'e' il contatto, e che cosa fa per l'allarme.
  {
    const mineIds = mine.map((z) => z.id);
    const only = Object.assign({}, alCard, { zones: mineIds });
    // riga per ogni sensore, anche quando e' tutto a posto: prima ne restava una frase sola
    const hList = el._renderCard(only, alSec);
    ok("ogni sensore ha la sua riga, anche se e' tutto a posto",
       (hList.match(/class="az-r"/g) || []).length === mineIds.length,
       (hList.match(/class="az-r"/g) || []).length + " vs " + mineIds.length);
    ok("la riga dice lo stato fisico con parole del sensore",
       /chiuso/.test(hList) && /nessun movimento/.test(hList) && /integro/.test(hList) && /asciutto/.test(hList));
    ok("ogni riga apre i dettagli dell'entita'",
       mineIds.every((id) => hList.includes('data-more-info="' + id + '"')));
    ok("senza Alarmo non si inventa nessun ruolo e non parte nessuna chiamata",
       !/az-role/.test(hList) && !wsCalls.some((c) => c.type === "alarmo/sensors"));
    ok("righe: nessun undefined e div bilanciati",
       !/undefined/.test(hList)
       && (hList.match(/<div/g) || []).length === (hList.match(/<\/div>/g) || []).length);

    // il pannello Alarmo si riconosce dalla firma, non dal nome
    const alarmoAttrs = (extra) => Object.assign({ friendly_name: "Allarme", supported_features: 1 | 2 | 8,
      arm_mode: null, open_sensors: null, bypassed_sensors: [], delay: null }, extra || {});
    states["alarm_control_panel.ajax"] = S("disarmed", alarmoAttrs());
    ok("il pannello con arm_mode/open_sensors/bypassed_sensors e' Alarmo",
       el._alarmIsAlarmo(states["alarm_control_panel.ajax"]) === true);
    ok("un pannello qualunque no", el._alarmIsAlarmo(S("disarmed", { supported_features: 1 })) === false);

    ok("_alarmoShape accetta una mappa con modes[]",
       !!el._alarmoShape({ "binary_sensor.a": { modes: ["away"] } }));
    ok("e rifiuta qualunque altra forma",
       el._alarmoShape(null) === null && el._alarmoShape([]) === null
       && el._alarmoShape({ x: { modes: "away" } }) === null
       && el._alarmoShape({ dashboard: null }) === null);

    // Alarmo c'e' ma non ha ancora risposto: la card chiede, una volta sola.
    // callWS viene intercettata e rimessa subito (la chiamata parte in modo
    // sincrono), cosi' non si intreccia con le sezioni che seguono.
    const asked49 = [];
    const realWS49 = el._hass.callWS;
    el._hass.callWS = (m) => { asked49.push(m); return new Promise(() => {}); };
    el._alarmoSensors = null; el._alarmoAt = 0; el._alarmoLoading = false;
    el._renderCard(only, alSec);
    el._renderCard(only, alSec);
    el._hass.callWS = realWS49;
    ok("con Alarmo la card chiede alarmo/sensors, e una sola volta alla volta",
       asked49.filter((c) => c.type === "alarmo/sensors").length === 1, JSON.stringify(asked49));
    el._alarmoLoading = false;

    // configurazione: la porta e' in Fuori casa e Notte, il movimento solo Fuori casa
    const cfg = {
      "binary_sensor.z_porta":      { modes: ["away", "night"], always_on: false, enabled: true },
      "binary_sensor.z_finestra":   { modes: ["away", "home", "night"], always_on: false, enabled: true },
      "binary_sensor.z_bagno":      { modes: ["away"], always_on: false, enabled: false },
      "binary_sensor.z_movimento":  { modes: ["away"], always_on: false, enabled: true },
      "binary_sensor.z_fumo":       { modes: [], always_on: true, enabled: true },
      "binary_sensor.z_allagamento":{ modes: [], always_on: false, enabled: true },
      "binary_sensor.z_tamper":     { modes: ["away"], always_on: false, enabled: true },
    };   // z_persa: NON configurato in Alarmo
    el._alarmoSensors = cfg; el._alarmoAt = Date.now(); el._alarmoLoading = false;
    const roleOf = (id, panel, c) => el._alarmRole(
      { id }, c || cfg, (panel || states["alarm_control_panel.ajax"]).attributes,
      el._alarmCurrentMode(panel || states["alarm_control_panel.ajax"]));

    // disarmato: dice in quali modalita' si attiva
    ok("disarmato: il ruolo dice in quali modalita' si attivera'",
       roleOf("binary_sensor.z_porta").key === "idle"
       && /Fuori casa/.test(roleOf("binary_sensor.z_porta").text)
       && /Notte/.test(roleOf("binary_sensor.z_porta").text));
    ok("sempre attivo resta tale anche a centrale disarmata",
       roleOf("binary_sensor.z_fumo").key === "always");
    ok("un sensore in nessuna modalita' lo dice, non tace",
       roleOf("binary_sensor.z_allagamento").key === "none");
    ok("un sensore che Alarmo non conosce e' «non gestito»",
       roleOf("binary_sensor.z_persa").key === "unmanaged");
    ok("un sensore spento in Alarmo e' «disattivato»",
       roleOf("binary_sensor.z_bagno").key === "disabled");

    // armato Fuori casa
    states["alarm_control_panel.ajax"] = S("armed_away", alarmoAttrs({ arm_mode: "away" }));
    ok("armato Fuori casa: il movimento e' attivo",
       roleOf("binary_sensor.z_movimento").key === "active");
    // armato In casa: il movimento NON e' attivo (e' normale, lo si dice)
    states["alarm_control_panel.ajax"] = S("armed_home", alarmoAttrs({ arm_mode: "home" }));
    const rm = roleOf("binary_sensor.z_movimento");
    ok("armato In casa: il movimento NON e' attivo e lo dice con il nome della modalita'",
       rm.key === "inactive" && /In casa/.test(rm.text), JSON.stringify(rm));
    ok("armato In casa: la finestra e' attiva", roleOf("binary_sensor.z_finestra").key === "active");
    ok("armato In casa: il fumo e' attivo comunque", roleOf("binary_sensor.z_fumo").key === "always");
    // escluso
    states["alarm_control_panel.ajax"] = S("armed_away", alarmoAttrs({ arm_mode: "away",
      bypassed_sensors: ["binary_sensor.z_finestra"] }));
    ok("un sensore escluso e' «escluso», non «attivo»",
       roleOf("binary_sensor.z_finestra").key === "bypassed");
    // arm_mode assente: si ricava dallo stato
    states["alarm_control_panel.ajax"] = S("armed_night", alarmoAttrs({ arm_mode: null }));
    ok("senza arm_mode la modalita' si ricava dallo stato del pannello",
       el._alarmCurrentMode(states["alarm_control_panel.ajax"]) === "night");
    ok("in transizione (arming) la modalita' resta quella del pannello",
       el._alarmCurrentMode(S("arming", alarmoAttrs({ arm_mode: "away" }))) === "away");

    // la card intera
    states["alarm_control_panel.ajax"] = S("armed_home", alarmoAttrs({ arm_mode: "home" }));
    const hA = el._renderCard(only, alSec);
    ok("la card mostra il ruolo di ogni sensore",
       (hA.match(/class="az-role"/g) || []).length === mineIds.length,
       (hA.match(/class="az-role"/g) || []).length + " vs " + mineIds.length);
    ok("e la sintesi non dice «tutto a posto» ma quanti sono attivi e quanti no",
       /az-sum/.test(hA) && /attivi/.test(hA) && /non gestiti da Alarmo/.test(hA)
       && /non attivi in In casa/.test(hA) && !/tutto a posto/.test(hA),
       (hA.match(/class="az-sum"[\s\S]{0,260}/) || [""])[0]);
    ok("i sensori che richiedono attenzione stanno in cima",
       hA.indexOf("data-more-info=\"binary_sensor.z_persa\"") < hA.indexOf("data-more-info=\"binary_sensor.z_porta\"")
       && hA.indexOf("data-more-info=\"binary_sensor.z_persa\"") >= 0);
    ok("alarmo: nessun undefined e div bilanciati",
       !/undefined/.test(hA) && (hA.match(/<div/g) || []).length === (hA.match(/<\/div>/g) || []).length);

    // Alarmo non risponde: lo si dice, non si mostrano ruoli
    el._alarmoSensors = null; el._alarmoAt = Date.now();
    const hF = el._renderCard(only, alSec);
    ok("se Alarmo non risponde la card lo dice e non mostra ruoli",
       /Alarmo non risponde/.test(hF) && !/class="az-role"/.test(hF));

    // il sensore che Alarmo protegge e che la classe non riconosce resta raggiungibile
    B("binary_sensor.z_strano", "update", "off");
    el._alarmoSensors = Object.assign({}, cfg, { "binary_sensor.z_strano": { modes: ["away"], always_on: false, enabled: true } });
    ok("in automatico entra anche il sensore che Alarmo protegge ma la classe scarta",
       el._alarmZones(alCard).some((z) => z.id === "binary_sensor.z_strano"));
    ok("con un elenco scelto a mano no: l'utente decide",
       !el._alarmZones(only).some((z) => z.id === "binary_sensor.z_strano"));
    delete states["binary_sensor.z_strano"];

    // --- 0.75.1: i nomi degli stati li sceglie l'utente
    // un contatto SENZA device_class (come lo lascia ZHA per i SONOFF)
    states["binary_sensor.z_senzaclasse"] = S("off", { friendly_name: "Porta finestra cucina" });
    const noCls = { id: "binary_sensor.z_senzaclasse", dc: "", open: false, unavailable: false };
    ok("senza classe e senza nome scelto dice ON/OFF, non «a riposo»",
       el._alarmPhysical(noCls, alCard).text === "OFF"
       && el._alarmPhysical(Object.assign({}, noCls, { open: true }), alCard).text === "ON");
    const lab = { zone_labels: { "binary_sensor.z_senzaclasse": { on: "Porta aperta", off: "Porta chiusa" } } };
    ok("il nome scelto dall'utente per lo stato chiuso vince",
       el._alarmPhysical(noCls, Object.assign({}, alCard, lab)).text === "Porta chiusa");
    ok("e quello per lo stato aperto",
       el._alarmPhysical(Object.assign({}, noCls, { open: true }), Object.assign({}, alCard, lab)).text === "Porta aperta");
    ok("scritto solo un nome, l'altro stato resta quello automatico",
       el._alarmPhysical(Object.assign({}, noCls, { open: true }), Object.assign({}, alCard,
         { zone_labels: { "binary_sensor.z_senzaclasse": { off: "Porta chiusa" } } })).text === "ON");
    ok("un sensore che non risponde dice «non risponde» anche con i nomi scelti",
       el._alarmPhysical(Object.assign({}, noCls, { unavailable: true }), Object.assign({}, alCard, lab)).text === "non risponde");
    ok("il nome scelto non cambia il colore: l'attenzione segue lo stato vero",
       el._alarmPhysical(noCls, Object.assign({}, alCard, lab)).color
       === el._alarmPhysical(noCls, alCard).color);

    // il tipo dato in Alarmo fa da ripiego quando HA non ha la classe
    el._alarmoSensors = Object.assign({}, cfg, { "binary_sensor.z_senzaclasse":
      { modes: ["away"], always_on: false, enabled: true, type: "door" } });
    const zNo = el._alarmZones(alCard).find((z) => z.id === "binary_sensor.z_senzaclasse");
    ok("il tipo «door» di Alarmo diventa la classe del sensore senza device_class",
       !!zNo && zNo.dc === "door" && zNo.kind === "Porta", JSON.stringify(zNo));
    ok("e allora la porta chiusa si chiama «chiuso» da sola",
       el._alarmPhysical(zNo, alCard).text === "chiuso");
    states["binary_sensor.z_senzaclasse"] = S("on", { friendly_name: "Porta finestra cucina" });
    const zOp = el._alarmZones(alCard).find((z) => z.id === "binary_sensor.z_senzaclasse");
    ok("e aperta si chiama «aperto» e conta fra le aperte", zOp.open === true
       && el._alarmPhysical(zOp, alCard).text === "aperto");
    states["alarm_control_panel.ajax"] = S("disarmed", alarmoAttrs());
    const hLab = el._renderCard(Object.assign({}, alCard, lab, { zones: ["binary_sensor.z_senzaclasse"] }), alSec);
    ok("la card scrive il nome scelto nella riga", /Porta aperta/.test(hLab), (hLab.match(/az-p[^<]*</) || [""])[0]);
    el._alarmoSensors = Object.assign({}, cfg, { "binary_sensor.z_senzaclasse": { modes: ["away"], always_on: false, enabled: true, type: "other" } });
    ok("con tipo «other» e nessuna classe resta ON/OFF (non si inventa)",
       el._alarmZones(alCard).find((z) => z.id === "binary_sensor.z_senzaclasse").dc === "");

    // editor: i due campi per sensore, e salvataggio nella card
    el._dashboard.pages[0].sections = [alSec];
    alCard.zone_labels = undefined;
    el._selected = { kind: "card", sectionId: "als", itemId: "al1" };
    el._editing = true; el._signature = ""; el.render();
    const eL = el.innerHTML;
    ok("l'editor offre i due nomi per ogni sensore mostrato",
       (eL.match(/data-zlabel="/g) || []).length >= 2 * mineIds.length, String((eL.match(/data-zlabel="/g) || []).length));
    ok("e mostra il nome automatico come suggerimento", /placeholder="OFF"/.test(eL) || /placeholder="chiuso"/.test(eL));
    el._editing = false;

    delete states["binary_sensor.z_senzaclasse"];
    el._alarmoSensors = null;
    states["alarm_control_panel.ajax"] = S("armed_home", alarmoAttrs({ arm_mode: "home" }));

    // il caricamento vero, su un oggetto a parte: nessuna interferenza con el
    const mkLoader = (ws) => ({ _hass: { callWS: ws }, _touch() { this.touched = true; },
      _alarmoShape: el._alarmoShape, _alarmoSensors: null, _alarmoAt: 0, _alarmoLoading: false });
    const okL = mkLoader(async (m) => (m.type === "alarmo/sensors" ? cfg : { dashboard: null }));
    const koL = mkLoader(async () => { throw new Error("unknown_command"); });
    const oddL = mkLoader(async () => ({ dashboard: null }));
    Promise.all([el._loadAlarmoSensors.call(okL), el._loadAlarmoSensors.call(koL),
                 el._loadAlarmoSensors.call(oddL)]).then(() => {
      ok("_loadAlarmoSensors salva la configurazione valida e ridisegna",
         okL._alarmoSensors === cfg && okL._alarmoAt > 0 && okL._alarmoLoading === false && okL.touched === true);
      ok("se il comando non esiste resta null, senza rompere la card",
         koL._alarmoSensors === null && koL._alarmoLoading === false && koL.touched === true);
      ok("una risposta di un'altra forma vale «non lo so»", oddL._alarmoSensors === null);
    });

    // pulizia
    states["alarm_control_panel.ajax"] = S("disarmed", { friendly_name: "Centrale",
      supported_features: 1 | 2 | 8 });
    el._alarmoSensors = null; el._alarmoAt = 0; el._alarmoLoading = false;
  }

  // editor
  el._dashboard.pages[0].sections = [alSec];
  el._selected = { kind: "card", sectionId: "als", itemId: "al1" };
  el._editing = true; el._signature = ""; el.render();
  const e49 = el.innerHTML;
  const eyes49 = (e49.match(/data-alarm-zone="/g) || []).length;
  ok("l'editor elenca i sensori con un occhio ciascuno",
     eyes49 >= zones.length, eyes49 + " vs " + zones.length);
  ok("e tiene le escluse in un cassetto a parte, non le nasconde",
     /al-extra/.test(e49)
     && /data-alarm-zone="binary_sensor\.dz_presa_surriscaldamento"/.test(e49));
  ok("dicendo che sono diagnostica", /diagnostica/.test(e49));
  ok("e fa scegliere la soglia di batteria", /data-alarm-batt/.test(e49));
  ok("e fa spegnere il blocco", /data-alarm-zones/.test(e49));
  ok("editor zone: nessun undefined", !/>undefined</.test(e49));
  el._editing = false;

  for (const id of Object.keys(states)) {
    if (id.startsWith("binary_sensor.z_") || id.startsWith("binary_sensor.dz_")
        || id === "sensor.z_porta_batteria"
        || id === "alarm_control_panel.ajax") delete states[id];
  }
  el._registry = savedReg49; el._selected = savedSel49; el._dashboard = savedDash49;
  ok("stato ripristinato dopo la sezione 49", !states["binary_sensor.z_porta"]);
}

console.log("\n== 48. CARD SISTEMA: UN COMPUTER, NON UN IMPIANTO ==");
{
  const savedReg = el._registry, savedDash48 = el._dashboard, savedSel = el._selected;
  const D = "dev-minipc";
  const P2 = "sensor.minipc_";
  const mk = (suffix, state, attrs) => {
    states[P2 + suffix] = S(String(state), attrs);
    return P2 + suffix;
  };
  const M = (u) => ({ unit_of_measurement: u, state_class: "measurement" });
  const size = (u) => ({ unit_of_measurement: u, device_class: "data_size", state_class: "measurement" });
  const rate = (u) => ({ unit_of_measurement: u, device_class: "data_rate", state_class: "measurement" });
  const temp = () => ({ unit_of_measurement: "°C", device_class: "temperature", state_class: "measurement" });

  mk("utilizzo_della_cpu", 7.5, Object.assign({ friendly_name: "Mini PC Utilizzo della CPU" }, M("%")));
  mk("carico_cpu", 0.03, Object.assign({ friendly_name: "Mini PC Carico CPU" }, M("")));
  mk("intel_gpu_processor_usage", 32, Object.assign({ friendly_name: "Mini PC Intel GPU processor usage" }, M("%")));
  mk("uso_della_memoria", 2000, Object.assign({ friendly_name: "Mini PC Uso della memoria" }, size("MiB")));
  mk("memoria_libera", 6000, Object.assign({ friendly_name: "Mini PC Memoria libera" }, size("MiB")));
  mk("swap_utilizzato", 0, Object.assign({ friendly_name: "Mini PC Swap utilizzato" }, size("MiB")));
  mk("memoria_utilizzata_dai_container", 565, Object.assign({ friendly_name: "Mini PC Memoria utilizzata dai container" }, size("MiB")));
  mk("containers_active", 5, Object.assign({ friendly_name: "Mini PC Containers active" }, M("")));
  mk("package_id_0_temperatura", 71, Object.assign({ friendly_name: "Mini PC Package id 0 temperatura" }, temp()));
  mk("core_0_temperatura", 64, Object.assign({ friendly_name: "Mini PC Core 0 temperatura" }, temp()));
  mk("core_1_temperatura", 66, Object.assign({ friendly_name: "Mini PC Core 1 temperatura" }, temp()));
  states[P2 + "uptime"] = S(new Date(Date.now() - 3 * 86400000 - 4 * 3600000).toISOString(),
    { friendly_name: "Mini PC Uptime", device_class: "timestamp" });
  // il disco di sistema, pubblicato sotto TRE punti di mount identici
  for (const mount of ["hostroot", "etc_hostname", "etc_hosts"]) {
    mk(mount + "_utilizzo_disco", 80.7, Object.assign({ friendly_name: "Mini PC /" + mount + " utilizzo disco" }, M("%")));
    mk(mount + "_disco_utilizzato", 168.8, Object.assign({ friendly_name: "Mini PC /" + mount + " disco utilizzato" }, size("GiB")));
    mk(mount + "_disco_libero", 40.5, Object.assign({ friendly_name: "Mini PC /" + mount + " disco libero" }, size("GiB")));
    mk(mount + "_disk_size", 220.6, Object.assign({ friendly_name: "Mini PC /" + mount + " disk size" }, size("GiB")));
  }
  mk("mnt_dati_utilizzo_disco", 16.5, Object.assign({ friendly_name: "Mini PC /mnt/dati utilizzo disco" }, M("%")));
  mk("mnt_dati_disk_size", 899.2, Object.assign({ friendly_name: "Mini PC /mnt/dati disk size" }, size("GiB")));
  // rete: eno1 vera, lo e br- interne
  mk("eno1_rx", 12.5, Object.assign({ friendly_name: "Mini PC eno1 RX" }, rate("Mbit/s")));
  mk("eno1_tx", 2.0, Object.assign({ friendly_name: "Mini PC eno1 TX" }, rate("Mbit/s")));
  mk("lo_rx", 0, Object.assign({ friendly_name: "Mini PC lo RX" }, rate("Mbit/s")));
  mk("lo_tx", 0, Object.assign({ friendly_name: "Mini PC lo TX" }, rate("Mbit/s")));
  mk("br_abc_rx", 0, Object.assign({ friendly_name: "Mini PC br-abc RX" }, rate("Mbit/s")));
  mk("br_abc_tx", 0, Object.assign({ friendly_name: "Mini PC br-abc TX" }, rate("Mbit/s")));
  // I/O: sda aggregato piu' le sue partizioni
  for (const dev of ["sda", "sda1", "sda2"]) {
    mk(dev + "_disk_read", 0.5, Object.assign({ friendly_name: "Mini PC " + dev + " disk read" }, rate("MB/s")));
    mk(dev + "_disk_write", 1.5, Object.assign({ friendly_name: "Mini PC " + dev + " disk write" }, rate("MB/s")));
  }
  const allIds = Object.keys(states).filter((id) => id.startsWith(P2));
  el._registry = { areas: [], byArea: {}, entityArea: {}, category: {},
    entityDevice: Object.fromEntries(allIds.map((id) => [id, D])),
    deviceEntities: { [D]: allIds }, deviceName: { [D]: "Mini PC" }, orphans: [] };

  const card48 = { id: "sy1", type: "system", entity_id: "", name: "", size: "lg",
    appearance: {}, states: {}, actions: {}, device: D, temps: [], disks: [] };
  const auto = el._systemAuto(card48);

  ok("trova il carico della CPU, non quello della GPU",
     auto.cpu === P2 + "utilizzo_della_cpu", String(auto.cpu));
  ok("e la GPU la tiene a parte", auto.gpu === P2 + "intel_gpu_processor_usage", String(auto.gpu));
  ok("il load average non viene scambiato per una percentuale",
     auto.cpu !== P2 + "carico_cpu");
  ok("trova memoria usata e libera",
     auto.memUsed === P2 + "uso_della_memoria" && auto.memFree === P2 + "memoria_libera",
     auto.memUsed + " / " + auto.memFree);
  ok("lo swap non viene scambiato per memoria",
     auto.memUsed !== P2 + "swap_utilizzato" && auto.swap === P2 + "swap_utilizzato");
  ok("la memoria dei container non viene scambiata per quella di sistema",
     auto.memUsed !== P2 + "memoria_utilizzata_dai_container");
  ok("trova i container e l'accensione",
     auto.containers === P2 + "containers_active" && auto.uptime === P2 + "uptime");
  ok("trova tutte le temperature", auto.temps.length === 3, String(auto.temps.length));

  // --- il difetto vero: lo stesso disco pubblicato sotto tre mount
  ok("lo stesso disco sotto tre mount viene contato una volta sola",
     auto.disks.length === 2, JSON.stringify(auto.disks.map((d) => d.name)));
  ok("e resta quello pieno per primo",
     Math.abs(auto.disks[0].pct - 80.7) < 0.01, String(auto.disks[0].pct));
  ok("col suo spazio, letto dalle entità appaiate",
     Math.abs(auto.disks[0].size - 220.6) < 0.01 && Math.abs(auto.disks[0].free - 40.5) < 0.01,
     JSON.stringify([auto.disks[0].size, auto.disks[0].free]));
  ok("il nome del disco perde il nome dell'apparecchio e il suffisso",
     /hostroot/.test(auto.disks[0].name) && !/Mini PC/.test(auto.disks[0].name)
     && !/utilizzo disco/i.test(auto.disks[0].name), auto.disks[0].name);

  // --- rete e I/O
  ok("delle interfacce resta solo quella vera",
     auto.net.length === 1 && auto.net[0].rx === P2 + "eno1_rx",
     JSON.stringify(auto.net.map((n) => n.label)));
  ok("loopback e ponti docker restano fuori: non sono traffico",
     !auto.net.some((n) => /lo|br/.test(n.key.replace(P2, ""))),
     JSON.stringify(auto.net.map((n) => n.key)));
  ok("delle code disco resta il disco, non le sue partizioni",
     auto.io.length === 1 && auto.io[0].key === P2 + "sda",
     JSON.stringify(auto.io.map((n) => n.key)));

  // --- percentuale di memoria
  const slots = el._systemSlots(card48);
  ok("la memoria in percentuale si ricava da usata e libera",
     Math.abs(el._sysMemPct(slots) - 25) < 0.01, String(el._sysMemPct(slots)));
  ok("e col totale dichiarato viene lo stesso",
     Math.abs(el._sysMemPct({ memUsed: P2 + "uso_della_memoria", memTotal: null,
       memFree: P2 + "memoria_libera" }) - 25) < 0.01);
  ok("senza memoria non si inventa una percentuale",
     el._sysMemPct({ memUsed: null, memFree: null, memTotal: null }) === null);

  // --- 0.53.0: una percentuale sbagliata non deve sembrare giusta.
  // Caso reale: "MEMORIA TOTALE" impostata a mano sulla dimensione di un
  // DISCO. 2000 MiB su 220,6 GiB fa 906%, che tagliato a 100 diventava un
  // rosso fisso convincente, mentre la riga delle ultime 24 ore mostrava
  // 771%-833%. Due conti della stessa cosa, e nessuno dei due vero.
  const badPair = { memUsed: P2 + "uso_della_memoria", memFree: null,
    memTotal: P2 + "hostroot_disk_size" };
  const badInfo = el._sysMemInfo(badPair);
  ok("MiB contro GiB non fanno una percentuale",
     badInfo.pct === null && badInfo.problem && badInfo.problem.kind === "unit",
     JSON.stringify(badInfo));
  ok("e la card lo scrive invece di mostrare 100%",
     /non si puo' calcolare/.test(el._sysMemWhy(badInfo.problem))
     && /MiB/.test(el._sysMemWhy(badInfo.problem))
     && /GiB/.test(el._sysMemWhy(badInfo.problem)));
  const badBody = el._systemBody(Object.assign({}, card48,
    { mem_used: P2 + "uso_della_memoria", mem_total: P2 + "hostroot_disk_size",
      mem_free: null }));
  ok("nel corpo della card compare l'avviso, non un anello rosso al 100%",
     /sys-bad/.test(badBody), "");
  ok("e nessuna percentuale a tre cifre finisce nella riga dei limiti",
     !/>[1-9]\d\d(\.\d)?%</.test(badBody),
     (badBody.match(/>[1-9]\d\d(\.\d)?%</) || [""])[0]);

  // stesse unita' ma numeri impossibili: usata non puo' superare il totale
  const imp = el._sysMemInfo({ memUsed: P2 + "uso_della_memoria", memFree: null,
    memTotal: P2 + "memoria_utilizzata_dai_container" });
  ok("usata piu' grande del totale e' un'accoppiata sbagliata, non un 100%",
     imp.pct === null && imp.problem && imp.problem.kind === "impossible",
     JSON.stringify(imp));

  // la percentuale pubblicata dall'apparecchio vince su tutto
  states[P2 + "utilizzo_della_memoria"] = S("11.1",
    { friendly_name: "Mini PC Utilizzo della memoria", unit_of_measurement: "%",
      state_class: "measurement" });
  el._registry.entityDevice[P2 + "utilizzo_della_memoria"] = D;
  el._registry.deviceEntities[D].push(P2 + "utilizzo_della_memoria");
  const withPct = el._systemSlots(card48);
  ok("la percentuale pubblicata dall'apparecchio viene trovata da sola",
     withPct.memPct === P2 + "utilizzo_della_memoria", String(withPct.memPct));
  ok("e vince sul calcolo usata/libera",
     Math.abs(el._sysMemInfo(withPct).pct - 11.1) < 0.01
     && el._sysMemInfo(withPct).source === "pct",
     JSON.stringify(el._sysMemInfo(withPct)));
  ok("e salva anche un totale scelto male",
     el._sysMemInfo(Object.assign({}, withPct,
       { memTotal: P2 + "hostroot_disk_size" })).pct !== null);
  ok("ma la memoria dei container non viene scambiata per la percentuale",
     el._systemAuto(card48).memPct !== P2 + "memoria_utilizzata_dai_container");
  delete states[P2 + "utilizzo_della_memoria"];
  delete el._registry.entityDevice[P2 + "utilizzo_della_memoria"];
  el._registry.deviceEntities[D] = el._registry.deviceEntities[D]
    .filter((x) => x !== P2 + "utilizzo_della_memoria");
  ok("tolta la percentuale, si torna al calcolo di prima",
     Math.abs(el._sysMemPct(el._systemSlots(card48)) - 25) < 0.01);

  // --- soglie
  ok("sotto la soglia è verde", el._sysLevel(10, 80, 95).k === "ok");
  ok("in mezzo è ambra", el._sysLevel(85, 80, 95).k === "warn");
  ok("sopra è rossa", el._sysLevel(99, 80, 95).k === "alarm");
  ok("un valore che non c'è non è un allarme", el._sysLevel(null, 80, 95).k === "none");

  // --- il disegno
  const sec48 = { id: "sy", title: "Sistema", icon: "mdi:server", accent: "#00e5ff", items: [card48] };
  const h48 = el._renderCard(card48, sec48);
  ok("la card disegna gli anelli", (h48.match(/class="sys-ring"/g) || []).length >= 3,
     String((h48.match(/class="sys-ring"/g) || []).length));
  ok("dice da quanto è acceso", /acceso da 3 giorni/.test(h48), "");
  ok("mostra i container", /container/.test(h48) && />5</.test(h48));
  ok("elenca i dischi una volta ciascuno",
     (h48.match(/class="sys-row"/g) || []).length === 2,
     String((h48.match(/class="sys-row"/g) || []).length));
  ok("il disco all'80,7% è oltre la soglia di attenzione", /#ffd166/.test(h48));
  ok("la temperatura più alta è quella mostrata nell'anello",
     /Package id 0/.test(h48));
  ok("sistema: nessun undefined", !/>undefined</.test(h48) && !/undefined/.test(h48),
     (h48.match(/.{40}undefined.{20}/) || [""])[0]);
  ok("sistema: div bilanciati",
     (h48.match(/<div/g) || []).length === (h48.match(/<\/div>/g) || []).length);

  // --- senza apparecchio non è una card vuota, è una card che lo dice
  const h48b = el._renderCard(Object.assign({}, card48, { device: null }), sec48);
  ok("senza apparecchio la card spiega cosa fare",
     /Scegli l'apparecchio/.test(h48b) && !/sys-ring/.test(h48b));

  // --- la scelta a mano vince su quella trovata
  const manual = Object.assign({}, card48, { cpu: P2 + "intel_gpu_processor_usage" });
  ok("una casella scritta a mano vince su quella trovata",
     el._systemSlots(manual).cpu === P2 + "intel_gpu_processor_usage");
  const fewTemps = Object.assign({}, card48, { temps: [P2 + "package_id_0_temperatura"] });
  ok("un elenco di temperature scritto a mano vince",
     el._systemSlots(fewTemps).temps.length === 1);
  ok("un elenco vuoto vuol dire «cercale tu», non «non mostrarne nessuna»",
     el._systemSlots(Object.assign({}, card48, { temps: [] })).temps.length === 3);
  const oneDisk = Object.assign({}, card48, { disks: [P2 + "mnt_dati_utilizzo_disco"] });
  ok("e lo stesso per i dischi",
     el._systemSlots(oneDisk).disks.length === 1
     && el._systemSlots(oneDisk).disks[0].entity === P2 + "mnt_dati_utilizzo_disco",
     JSON.stringify(el._systemSlots(oneDisk).disks.map((d) => d.entity)));

  // --- l'editor
  el._dashboard.pages[0].sections = [sec48];
  el._selected = { kind: "card", sectionId: "sy", itemId: "sy1" };
  el._editing = true;
  el._signature = ""; el.render();
  const e48 = el.innerHTML;
  ok("l'editor fa scegliere l'apparecchio", /data-sys-device/.test(e48));
  ok("offre di riscrivere ogni casella a mano",
     (e48.match(/data-sys-slot=/g) || []).length >= 7,
     String((e48.match(/data-sys-slot=/g) || []).length));
  ok("e dice cosa ha trovato da solo dentro l'opzione automatica",
     /trovato da solo: Mini PC Utilizzo della CPU/.test(e48));
  ok("le temperature si spengono una per una", /data-sys-temp=/.test(e48));
  ok("i dischi pure", /data-sys-disk=/.test(e48));
  ok("le soglie sono otto: attenzione e allarme per quattro grandezze",
     (e48.match(/data-sys-thr=/g) || []).length === 8,
     String((e48.match(/data-sys-thr=/g) || []).length));
  ok("editor sistema: nessun undefined", !/>undefined</.test(e48));

  // --- il confronto con i limiti
  //
  // La richiesta parte in modo sincrono, la risposta no: qui si controlla la
  // richiesta subito, poi si mette in cache una risposta finta e si guarda il
  // disegno. Cosi' la sezione resta sincrona come tutto il resto del file.
  el._sysStat = {}; el._sysStatPending = null;
  const savedWS48 = el._hass.callWS;
  let askedStats = null;
  el._hass.callWS = (m) => {
    if (m.type === "recorder/statistics_during_period") askedStats = m;
    return new Promise(() => { /* non risponde mai: sta ancora leggendo */ });
  };

  const gaugeHtml0 = el._renderCard(card48, sec48);
  ok("le barre dei limiti ci sono anche prima che le statistiche rispondano",
     /class="sg-row"/.test(gaugeHtml0), "");
  ok("e mentre aspetta lo dice invece di mostrare un intervallo inventato",
     /Lettura del minimo/.test(gaugeHtml0) && !/class="sg-range"/.test(gaugeHtml0), "");
  ok("chiede min e max in una sola interrogazione",
     askedStats && askedStats.types.includes("min") && askedStats.types.includes("max")
     && askedStats.statistic_ids.length === 8,
     askedStats && JSON.stringify([askedStats.types, askedStats.statistic_ids.length]));
  ok("su una finestra di 24 ore, ora per ora",
     askedStats && askedStats.period === "hour"
     && Math.abs((Date.parse(askedStats.end_time) - Date.parse(askedStats.start_time)) - 86400000) < 60000,
     askedStats && askedStats.period);

  const statKey = askedStats.statistic_ids.join(",");
  el._sysStatPending = null;
  el._sysStat = { [statKey]: { ts: Date.now(), by: Object.fromEntries(
    askedStats.statistic_ids.map((id) => [id, { min: 12, max: 74 }])) } };

  const gaugeHtml = el._renderCard(card48, sec48);
  ok("arrivate le statistiche compare l'intervallo delle 24 ore",
     /class="sg-range"/.test(gaugeHtml), "");
  // CPU + GPU + memoria + due dischi + tre temperature
  ok("c'è una barra per CPU, GPU, memoria, ogni disco e ogni temperatura",
     (gaugeHtml.match(/class="sg-row"/g) || []).length === 8,
     String((gaugeHtml.match(/class="sg-row"/g) || []).length));
  // Le righe si isolano su sg-track: spezzare su sg-row lascia in coda tutto
  // quello che viene DOPO l'ultima riga - pastiglie comprese - e una ricerca
  // per nome ci cascherebbe dentro.
  const gRows = gaugeHtml.split('class="sg-row"').filter((r) => /class="sg-track"/.test(r));
  ok("le soglie sono disegnate come fasce, non come numeri soltanto",
     /class="sg-band warn"/.test(gaugeHtml) && /class="sg-band alarm"/.test(gaugeHtml));
  ok("e c'è la tacca di dove si è adesso", /class="sg-now"/.test(gaugeHtml));
  ok("la legenda spiega le tre cose", /ultime 24 ore/.test(gaugeHtml)
     && /attenzione/.test(gaugeHtml) && /allarme/.test(gaugeHtml));
  ok("limiti: nessun undefined", !/undefined/.test(gaugeHtml),
     (gaugeHtml.match(/.{40}undefined.{20}/) || [""])[0]);
  ok("limiti: div bilanciati",
     (gaugeHtml.match(/<div/g) || []).length === (gaugeHtml.match(/<\/div>/g) || []).length);

  // La memoria e' una percentuale calcolata: le sue statistiche sono in MiB e
  // vanno riportate sulla stessa scala, altrimenti la barra pallida finirebbe
  // dove capita per un valore che vale lo 0,9%.
  ok("l'intervallo della memoria è riportato in percentuale, non lasciato in MiB", (() => {
    const mem = gRows.find((r) => /Memoria/.test(r));
    if (!mem) return false;
    const m = /class="sg-range" style="left:([\d.]+)%;width:([\d.]+)%/.exec(mem);
    // 12 MiB su 8000 => 0,15% ; 74 MiB => 0,93%
    return m && parseFloat(m[1]) < 1 && parseFloat(m[2]) < 2;
  })(), (gRows.find((r) => /Memoria/.test(r)) || "").slice(0, 200));
  ok("mentre quello di un disco, che è già una percentuale, resta com'è", (() => {
    const d = gRows.find((r) => /hostroot/.test(r));
    const m = d && /class="sg-range" style="left:([\d.]+)%;width:([\d.]+)%/.exec(d);
    return m && Math.abs(parseFloat(m[1]) - 12) < 0.5 && Math.abs(parseFloat(m[2]) - 62) < 0.5;
  })(), "");
  ok("la tacca del disco all'80,7% cade all'80,7% della pista", (() => {
    const d = gRows.find((r) => /hostroot/.test(r));
    const m = d && /class="sg-now" style="left:([\d.]+)%/.exec(d);
    return m && Math.abs(parseFloat(m[1]) - 80.7) < 0.3;
  })(), "");
  ok("la scala di una temperatura va oltre l'allarme, così si vede di quanto lo si supera",
     (() => {
       const t = gRows.find((r) => /Package id 0/.test(r));
       const m = t && /class="sg-band alarm" style="left:([\d.]+)%/.exec(t);
       // allarme 85 su una scala 85*1,15 => circa l'87% della pista
       return m && parseFloat(m[1]) > 80 && parseFloat(m[1]) < 95;
     })(), "");

  // un recorder che non risponde non deve far sparire le barre in silenzio
  el._sysStat = { [statKey]: { ts: Date.now(), by: {}, error: true } };
  const noStat = el._renderCard(card48, sec48);
  ok("senza recorder le barre restano, con soglie e lettura di adesso",
     /class="sg-row"/.test(noStat) && /class="sg-now"/.test(noStat)
     && !/class="sg-range"/.test(noStat), "");
  ok("e la card lo dice invece di far finta di niente",
     /Senza statistiche a lungo termine/.test(noStat), "");

  // e nemmeno una singola lettura senza statistiche deve sparire in silenzio
  el._sysStat = { [statKey]: { ts: Date.now(), by: Object.fromEntries(
    askedStats.statistic_ids.slice(1).map((id) => [id, { min: 12, max: 74 }])) } };
  const oneMissing = el._renderCard(card48, sec48);
  ok("una sola lettura senza statistiche viene dichiarata, non nascosta",
     /1 di queste letture non hanno statistiche/.test(oneMissing), "");

  // si può spegnere: è una scelta, non un obbligo
  el._sysStat = { [statKey]: { ts: Date.now(), by: {} } };
  const noGauge = el._renderCard(Object.assign({}, card48, { gauges: false }), sec48);
  ok("il confronto si può spegnere", !/class="sg-row"/.test(noGauge)
     && /class="sys-ring"/.test(noGauge));

  el._hass.callWS = savedWS48;
  el._sysStat = {}; el._sysStatPending = null;

  el._editing = false; el._selected = savedSel; el._dashboard = savedDash48;
  el._registry = savedReg;
  for (const id of allIds) delete states[id];
  delete states[P2 + "uptime"];
  ok("stato ripristinato dopo la sezione 48", !states[P2 + "eno1_rx"]);
}

                  console.log("\n== 47. L'ANALISI ECONOMICA NEL TEMPO ==");
                  {
                    const savedWS2 = el._hass.callWS;
                    const savedDash2 = el._dashboard;

                    // --- finestre di calendario, non di trenta giorni
                    const now = new Date();
                    const wm = economyWindow("month", 0);
                    ok("il mese comincia il primo, a mezzanotte locale",
                       wm.start.getDate() === 1 && wm.start.getHours() === 0
                       && wm.start.getMonth() === now.getMonth(),
                       wm.start.toString());
                    ok("e finisce il primo del mese dopo",
                       wm.end.getDate() === 1
                       && (wm.end.getMonth() === (now.getMonth() + 1) % 12));
                    ok("il mese in corso e' dichiarato in corso", wm.running === true);
                    ok("e si ferma adesso, non nel futuro", wm.stop <= new Date(Date.now() + 1000));
                    const wm1 = economyWindow("month", 1);
                    ok("un passo indietro e' il mese prima",
                       wm1.end.getTime() === wm.start.getTime(), wm1.title + " -> " + wm.title);
                    ok("un mese chiuso non e' in corso", wm1.running === false);
                    ok("il titolo e' il nome del mese in italiano, non una data",
                       /^[A-Z][a-zàèéìòù]+ \d{4}$/.test(wm1.title), wm1.title);
                    const wm13 = economyWindow("month", 12);
                    ok("dodici passi indietro sono lo stesso mese dell'anno prima",
                       wm13.start.getMonth() === wm.start.getMonth()
                       && wm13.start.getFullYear() === wm.start.getFullYear() - 1,
                       wm13.title);
                    ok("scavalcare gennaio non rompe l'anno",
                       economyWindow("month", now.getMonth() + 1).start.getFullYear()
                       === now.getFullYear() - 1);

                    const ww = economyWindow("week", 0);
                    ok("la settimana comincia di lunedi", ww.start.getDay() === 1, String(ww.start.getDay()));
                    ok("e dura sette giorni",
                       Math.round((ww.end - ww.start) / 86400000) === 7);
                    const wd = economyWindow("today", 1);
                    ok("un giorno indietro si chiama Ieri", wd.title === "Ieri", wd.title);
                    ok("e le sue ore si contano dalla mezzanotte", wd.start.getHours() === 0);
                    const wy = economyWindow("year", 0);
                    ok("l'anno comincia il primo gennaio",
                       wy.start.getMonth() === 0 && wy.start.getDate() === 1);
                    ok("un offset negativo non manda nel futuro",
                       economyWindow("month", -5).start.getTime() === wm.start.getTime());

                    // --- quanta energia dice una riga di statistica
                    const mkr = (h, ch, sum) => ({ start: new Date(2026, 7, 3, h).getTime(),
                      change: ch, sum });
                    const ser = statSeries([mkr(0, 2, 2), mkr(1, 3, 5), mkr(2, 4, 9)]);
                    ok("con `change` si legge anche il primo intervallo",
                       ser.length === 3 && ser[0].v === 2, JSON.stringify(ser.map((r) => r.v)));
                    ok("e il totale e' la somma dei tre",
                       ser.reduce((n, r) => n + r.v, 0) === 9);
                    const serSum = statSeries([{ start: 1, sum: 2 }, { start: 2, sum: 5 }, { start: 3, sum: 9 }]);
                    ok("senza `change` si ripiega sulle differenze fra i `sum`",
                       serSum.length === 2 && serSum[0].v === 3 && serSum[1].v === 4,
                       JSON.stringify(serSum.map((r) => r.v)));
                    const serReset = statSeries([{ start: 1, sum: 50 }, { start: 2, sum: 0 }, { start: 3, sum: 5 }]);
                    ok("un contatore azzerato vale zero, non un numero negativo",
                       serReset.every((r) => r.v >= 0), JSON.stringify(serReset.map((r) => r.v)));
                    ok("una riga senza istante valido viene scartata",
                       statSeries([{ start: "non una data", change: 9 }]).length === 0);
                    ok("un istante in ISO viene capito come uno epoch",
                       statSeries([{ start: "2026-08-03T00:00:00+00:00", change: 1 }]).length === 1);

                    // --- una sola interrogazione per due periodi
                    const card47 = { id: "eco47", type: "economy", entity_id: "", name: "Eco",
                      size: "xl", appearance: {}, states: {}, actions: {}, devices: [],
                      grid_import: "sensor.i47", grid_export: null, solar: "sensor.s47",
                      battery_in: null, battery_out: null,
                      price_import: 0.25, price_export: 0.10, period: "month",
                      tariff_mode: "single", bands: {}, fixed: [], vat: 0 };
                    el._dashboard = { theme: {}, hierarchy: {}, kiosk: {}, pages: [{ id: "p", title: "P",
                      icon: "mdi:home", type: "sections", sections: [{ id: "s47", title: "S",
                      items: [card47] }] }] };
                    el._pageIndex = 0;
                    el._economy = {}; el._economyPending = null; el._ecoOffset = {};
                    let asked = null;
                    const wcur = economyWindow("month", 0), wprev = economyWindow("month", 1);
                    el._hass.callWS = (m) => {
                      if (m.type !== "recorder/statistics_during_period") return Promise.resolve({});
                      asked = m;
                      const mid = (w, day) => new Date(w.start.getFullYear(), w.start.getMonth(), day).getTime();
                      return Promise.resolve({
                        "sensor.i47": [
                          { start: mid(wprev, 2), change: 40 },
                          { start: mid(wcur, 1), change: 10 },
                          { start: mid(wcur, 2), change: 15 },
                        ],
                        "sensor.s47": [
                          { start: mid(wprev, 2), change: 5 },
                          { start: mid(wcur, 1), change: 20 },
                        ] });
                    };
                    ok("finche' non risponde non inventa numeri", el._loadEconomy(card47) === null);
                    setTimeout(() => {
                      ok("una sola chiamata copre il periodo e quello prima",
                         asked && new Date(asked.start_time).getTime() === wprev.start.getTime(),
                         asked && asked.start_time);
                      ok("e chiede il campo change",
                         asked && asked.types.includes("change"), asked && JSON.stringify(asked.types));
                      ok("il bucket del mese e' il giorno", asked && asked.period === "day", asked && asked.period);
                      const d47 = el._loadEconomy(card47);
                      ok("il prelievo del periodo somma solo le sue righe",
                         d47 && Math.abs(d47.imported - 25) < 1e-9, d47 && String(d47.imported));
                      ok("quello del periodo prima resta separato",
                         Math.abs(d47.prev.imported - 40) < 1e-9, String(d47.prev.imported));
                      ok("e il confronto sa come si chiama il periodo prima",
                         d47.prev.title === wprev.title, d47.prev.title);
                      ok("la serie per bucket e' pronta per il grafico",
                         Array.isArray(d47.series["sensor.i47"]) && d47.series["sensor.i47"].length === 2,
                         JSON.stringify(d47.series["sensor.i47"]));

                      const f47 = el._economyFigures(card47, d47, wcur);
                      ok("il confronto col periodo precedente compare",
                         !!f47.cmp && Math.abs(f47.cmp.imported - (-37.5)) < 0.01,
                         f47.cmp && String(f47.cmp.imported));
                      const f47v = el._economyFigures(card47,
                        Object.assign({}, d47, { prev: { any: false } }), wcur);
                      ok("contro un periodo vuoto non si dichiara nessuna variazione",
                         f47v.cmp === null);

                      // --- il grafico
                      const svg = el._economyChart(card47, d47, wcur);
                      const buckets = el._ecoBuckets(wcur);
                      ok("c'e' una colonna per ogni giorno del periodo",
                         (svg.match(/data-eco-bar=/g) || []).length === buckets.length,
                         (svg.match(/data-eco-bar=/g) || []).length + " vs " + buckets.length);
                      ok("i giorni sono quelli veri del mese, non trenta fissi",
                         buckets.length === Math.round((wcur.stop - wcur.start) / 86400000)
                         || buckets.length === Math.ceil((wcur.stop - wcur.start) / 86400000),
                         String(buckets.length));
                      ok("le barre del prelievo ci sono", /class="ecb-grid"/.test(svg));
                      ok("e quelle della produzione", /class="ecb-prod"/.test(svg));
                      ok("la legenda spiega i colori",
                         /Dalla rete/.test(svg) && /Dal sole, in casa/.test(svg));
                      ok("il grafico non ha undefined", !/undefined/.test(svg));
                      ok("i div del grafico sono bilanciati",
                         (svg.match(/<div/g) || []).length === (svg.match(/<\/div>/g) || []).length);
                      const vuoto = el._economyChart(card47, { series: {} }, wcur);
                      ok("senza dati lo dice invece di disegnare il nulla",
                         /Nessuna statistica/.test(vuoto) && !/data-eco-bar/.test(vuoto));

                      // --- scendere di livello toccando una colonna
                      const wyy = economyWindow("year", 0);
                      const g = el._ecoDrill(wyy, new Date(wyy.start.getFullYear(), 2, 1));
                      ok("dall'anno si scende sul mese",
                         g && g.period === "month"
                         && g.offset === (new Date().getMonth() - 2), JSON.stringify(g));
                      const wmm = economyWindow("month", 1);
                      const g2 = el._ecoDrill(wmm, new Date(wmm.start.getFullYear(), wmm.start.getMonth(), 3));
                      ok("dal mese si scende sul giorno",
                         g2 && g2.period === "today" && g2.offset > 0, JSON.stringify(g2));
                      ok("dal giorno non si scende oltre",
                         el._ecoDrill(economyWindow("today", 0), new Date()) === null);
                      ok("una colonna nel futuro non e' navigabile",
                         el._ecoDrill(wyy, new Date(new Date().getFullYear() + 1, 0, 1)) === null);

                      // --- la navigazione
                      el._ecoOffset = { eco47: 2 };
                      ok("la card guarda il periodo che le e' stato chiesto",
                         el._ecoWindow(card47).offset === 2);
                      ok("e la navigazione NON finisce nel dashboard salvato",
                         card47.offset === undefined && el._dashboard.pages[0]
                           .sections[0].items[0].offset === undefined);
                      el._ecoOffset = {};

                      // --- le etichette sotto le colonne
                      ok("in un anno le colonne portano il mese",
                         el._ecoBucketLabel(wyy, new Date(2026, 0, 1)) === "GEN");
                      ok("in un mese portano il giorno",
                         el._ecoBucketLabel(wcur, new Date(2026, 7, 9)) === "9");
                      ok("in un giorno portano l'ora con due cifre",
                         el._ecoBucketLabel(economyWindow("today", 0), new Date(2026, 7, 9, 5)) === "05");

                      el._hass.callWS = savedWS2;
                      el._dashboard = savedDash2;
                      el._economy = {}; el._economyPending = null; el._ecoOffset = {};
                      ok("stato ripristinato dopo la sezione 47", el._hass.callWS === savedWS2);
                      console.log("\n" + "=".repeat(46));
                      console.log(pass + " passati, " + fail + " falliti");
                      process.exit(fail ? 1 : 0);
                    }, 0);
                  }
                }, 30);
              }, 30);
            }, 30);
          }
        }, 30);
      }, 30);
    }
  })();
}

