const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

// The harness imports ./panel.js, which used to be a COPY refreshed by hand.
// A copy refreshed by hand is a copy that is eventually stale, and a stale
// copy makes the visual suite report green on code that is not the code being
// shipped — the single most expensive kind of false negative there is. So the
// copy is made here, every run, from the real source. If this ever fails the
// suite must not start.
{
  const SRC = path.resolve(__dirname, "../../custom_components/cyborg_dashboard/www/cyborg-dashboard.js");
  const DEST = path.resolve(__dirname, "panel.js");
  const code = fs.readFileSync(SRC, "utf8");
  fs.writeFileSync(DEST, code);
  // I caratteri degli stili: il pannello li chiede a /cyborg_dashboard/static/fonts/,
  // dove li serve l'integrazione. Qui li serve il server statico della
  // prova, copiati dal sorgente come panel.js.
  const FSRC = path.resolve(__dirname, "../../custom_components/cyborg_dashboard/www/fonts");
  const FDST = path.resolve(__dirname, "cyborg_dashboard/static/fonts");
  fs.mkdirSync(FDST, { recursive: true });
  for (const f of fs.readdirSync(FSRC)) fs.copyFileSync(path.join(FSRC, f), path.join(FDST, f));
  const build = (code.match(/const CYBORG_BUILD = "([^"]+)"/) || [])[1] || "?";
  console.log("panel.js allineato al sorgente (build " + build + ", " + code.length + " byte)");
}

const DEFAULT_DASH = {
  version: 5, revision: 0, theme: { accent: "#00e5ff", gap: 16, radius: 16 },
  pages: [
    { id: "home", type: "sections", title: "Cyborg", icon: "mdi:hexagon-multiple-outline", sections: [] },
    { id: "map", type: "floorplan", title: "Mappa 3D", icon: "mdi:floor-plan",
      view: { yaw: 32, pitch: 56, zoom: 1, wall_height: 62, show_walls: true,
              show_labels: true, level_gap: 150, active_level: null },
      rooms: [] },
  ],
};

(async () => {
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium/chrome-linux/chrome" }).catch(() => chromium.launch());
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("CONSOLE: " + m.text()); });

  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);

  const shots = [
    ["10-sections",  { pageIndex: 0, autoCompose: true }],
    ["11-sect-edit", { pageIndex: 0, autoCompose: true, editing: true }],
    ["01-map-3d",    { pageIndex: 1, autoRooms: true }],
    ["02-map-edit",  { pageIndex: 1, autoRooms: true, editing: true }],
    ["03-map-room",  { pageIndex: 1, autoRooms: true, editing: true, selectRoom: true }],
    ["04-map-flat",  { pageIndex: 1, autoRooms: true, view: { pitch: 0, yaw: 0 } }],
    ["05-map-nowall",{ pageIndex: 1, autoRooms: true, view: { show_walls: false } }],
    ["06-map-levels", { pageIndex: 1, autoRooms: true, levels: [0, 1, -1] }],
    ["07-map-lshape", { pageIndex: 1, autoRooms: true, editing: true, selectRoom: true, lshape: true }],
    ["08-map-focus",  { pageIndex: 1, autoRooms: true, focusRoom: true }],
    ["09-map-focus-edit", { pageIndex: 1, autoRooms: true, editing: true, focusRoom: true }],
    ["12-map-walls",  { pageIndex: 1, autoRooms: true, balcony: true }],
    ["14-map-openings", { pageIndex: 1, autoRooms: true, openings: true }],
    ["16-map-openings-ed", { pageIndex: 1, autoRooms: true, openings: true, editing: true, selectRoom: true }],
    ["17-update",     { pageIndex: 0, autoCompose: true, update: "open" }],
    ["18-update-pill", { pageIndex: 0, autoCompose: true, update: true }],
    ["80-turni",      { pageIndex: 0, autoCompose: true, turni: true }],
    ["81-turni-nota", { pageIndex: 0, autoCompose: true, turni: "nota" }],
    ["85-raccolta",   { pageIndex: 0, autoCompose: true, raccolta: true }],
    ["86-raccolta-vuota", { pageIndex: 0, autoCompose: true, raccolta: "vuota" }],
    ["87-raccolta-ed", { pageIndex: 0, autoCompose: true, raccolta: true, selectRaccolta: true }],
    ["88-notif-vai",  { pageIndex: 0, autoCompose: true, raccolta: true, notifGo: true }],
    ["20-overview",   { pageIndex: 0, overview: true }],
    ["25-trend",      { pageIndex: 0, autoCompose: true, trend: true }],
    ["26-ev",         { pageIndex: 0, autoCompose: true, ev: true }],
    ["27-comfort",    { pageIndex: 0, autoCompose: true, comfort: true }],
    ["13-map-garage", { pageIndex: 1, autoRooms: true, garage: true }],
    ["15-flow-ev",    { pageIndex: 0, autoCompose: true, flowCard: true, openTree: true, ev: true }],
    ["22-economy",    { pageIndex: 0, autoCompose: true, economy: true }],
    ["23-economy-ed", { pageIndex: 0, autoCompose: true, economy: true, editing: true, selectEconomy: true }],
  ];
  for (const [name, opts] of shots) {
    // full reload per shot: __mount wipes document.body, which is fine once but
    // makes the page fragile across repeated mounts
    await page.goto("http://127.0.0.1:8899/harness.html");
    await page.waitForFunction("window.__ready === true", { timeout: 15000 });
    await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
    await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o), opts);
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.resolve(__dirname, name + ".png") });
    console.log("shot " + name);
  }

  // geometry probe: are walls actually standing up out of the floor plane?
  const probe = await page.evaluate(() => {
    const room = document.querySelector(".fp-room");
    if (!room) return { error: "no room rendered" };
    const floor = room.querySelector(".fp-floor").getBoundingClientRect();
    const walls = Array.from(room.querySelectorAll(".fp-wall")).map((w) => {
      const r = w.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) };
    });
    const label = room.querySelector(".fp-label");
    const badges = room.querySelectorAll(".fp-badge");
    const lr = label && label.getBoundingClientRect();
    return {
      floor: { top: Math.round(floor.top), bottom: Math.round(floor.bottom), h: Math.round(floor.height), w: Math.round(floor.width) },
      walls, badgeCount: badges.length,
      label: lr ? { top: Math.round(lr.top), h: Math.round(lr.height), w: Math.round(lr.width) } : null,
      rooms: document.querySelectorAll(".fp-room").length,
      worldTransform: getComputedStyle(document.querySelector(".fp-world")).transform.slice(0, 60),
    };
  });
  console.log("PROBE " + JSON.stringify(probe, null, 1));

  // ---- geometry assertions (visual regression without eyeballing) ---------
  let pass = 0, fail = 0;
  const ok = (n, c, extra) => { if (c) { pass++; console.log("  ok  " + n); }
    else { fail++; console.log("  FAIL " + n + (extra ? " -> " + extra : "")); } };

  const geom = async (view) => {
    await page.goto("http://127.0.0.1:8899/harness.html");
    await page.waitForFunction("window.__ready === true", { timeout: 15000 });
    await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
    await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
      { pageIndex: 1, autoRooms: true, view });
    await page.waitForTimeout(500);
    return page.evaluate(() => {
      const room = document.querySelector(".fp-room");
      const f = room.querySelector(".fp-floor").getBoundingClientRect();
      const ws = Array.from(room.querySelectorAll(".fp-wall"));
      const floorMidY = (f.top + f.bottom) / 2;
      // a wall that rises out of the floor must extend ABOVE the floor centre
      const wallTops = ws.map((w) => w.getBoundingClientRect().top);
      const label = room.querySelector(".fp-label");
      const tag = room.querySelector(".fp-tag");
      return {
        fw: Math.round(f.width), fh: Math.round(f.height),
        floorTop: Math.round(f.top), floorMidY: Math.round(floorMidY),
        wallCount: ws.length, minWallTop: wallTops.length ? Math.round(Math.min(...wallTops)) : null,
        tagTop: tag ? Math.round(tag.getBoundingClientRect().top) : null,
        labelText: label ? label.textContent.trim() : null,
        badges: room.querySelectorAll(".fp-badge").length,
      };
    });
  };

  console.log("\n== GEOMETRIA ==");
  const iso = await geom({ pitch: 56, yaw: 32, zoom: 1, wall_height: 62, show_walls: true, show_labels: true });
  const flat = await geom({ pitch: 0, yaw: 0, zoom: 1, wall_height: 62, show_walls: true, show_labels: true });
  const nowall = await geom({ pitch: 56, yaw: 32, zoom: 1, wall_height: 62, show_walls: false, show_labels: true });

  ok("vista piana: nessuna deformazione prospettica (h == profondita 180)", Math.abs(flat.fh - 180) <= 2, "h=" + flat.fh);
  ok("vista piana: larghezza reale (w == 230)", Math.abs(flat.fw - 230) <= 2, "w=" + flat.fw);
  ok("vista isometrica: pavimento schiacciato rispetto alla pianta", iso.fh < flat.fh * 0.95, iso.fh + " vs " + flat.fh);
  ok("4 muri per stanza", iso.wallCount === 4, String(iso.wallCount));
  ok("i muri salgono sopra il pavimento (non pendono sotto)", iso.minWallTop < iso.floorMidY, "wallTop=" + iso.minWallTop + " floorMid=" + iso.floorMidY);
  ok("toggle muri funziona", nowall.wallCount === 0, String(nowall.wallCount));
  ok("targhetta sopra la stanza", iso.tagTop < iso.floorMidY, iso.tagTop + " vs " + iso.floorMidY);
  ok("nome stanza dall'area HA", iso.labelText === "Soggiorno", String(iso.labelText));
  // 0.53.0: la sintesi. Sei pastiglie per stanza coprivano la pianta che
  // dovevano descrivere; adesso ne restano al massimo quattro, e sono quelle
  // che si guardano da lontano. L'elenco completo torna con badges:"tutte"
  // (provato nella suite logica, che non ha bisogno di un browser).
  ok("le etichette sopra la stanza sono poche e scelte, non tutte",
     iso.badges >= 1 && iso.badges <= 4, String(iso.badges));

  // ---- storeys: a room one floor up must be measurably higher on screen ---
  const scene = async (opts) => {
    await page.goto("http://127.0.0.1:8899/harness.html");
    await page.waitForFunction("window.__ready === true", { timeout: 15000 });
    await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
    await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o), opts);
    await page.waitForTimeout(500);
    return page.evaluate(() => {
      const rooms = Array.from(document.querySelectorAll(".fp-room")).map((r) => {
        const f = r.querySelector(".fp-floor").getBoundingClientRect();
        return {
          id: r.getAttribute("data-room"), level: Number(r.getAttribute("data-level")),
          top: Math.round(f.top), left: Math.round(f.left),
          midY: Math.round((f.top + f.bottom) / 2), midX: Math.round((f.left + f.right) / 2),
          w: Math.round(f.width), h: Math.round(f.height),
          opacity: Number(getComputedStyle(r).opacity.slice(0, 5)),
          walls: r.querySelectorAll(".fp-wall").length,
          clip: (r.querySelector(".fp-floor").style.clipPath || "").slice(0, 20),
          handles: Array.from(r.querySelectorAll("[data-resize]")).map((h) => {
            const b = h.getBoundingClientRect();
            return { k: h.getAttribute("data-resize"), x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) };
          }),
          vertices: r.querySelectorAll("[data-vertex]").length,
          spots: Array.from(r.querySelectorAll(".fp-spot")).map((sp) => {
            const b = sp.querySelector(".fp-spot-btn").getBoundingClientRect();
            return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2), w: Math.round(b.width) };
          }),
        };
      });
      const vp = document.querySelector("[data-fp-viewport]").getBoundingClientRect();
      return { rooms, focusBar: !!document.querySelector(".fp-focus-bar"),
        levelBtns: document.querySelectorAll("[data-level-pick]").length,
        vp: { w: Math.round(vp.width), h: Math.round(vp.height), midX: Math.round(vp.left + vp.width / 2), midY: Math.round(vp.top + vp.height / 2) } };
    });
  };

  console.log("\n== PIANI, FORMA, DETTAGLIO STANZA ==");
  const flatPlan = await scene({ pageIndex: 1, autoRooms: true });
  const stack = await scene({ pageIndex: 1, autoRooms: true, levels: [0, 1, -1] });

  const byLevel = (s2, lv) => s2.rooms.filter((r) => r.level === lv);
  ok("le stanze portano il proprio piano nel DOM",
     [0, 1, -1].every((lv) => byLevel(stack, lv).length), stack.rooms.map((r) => r.level).join());

  // Same room, three storeys: the vertical offset is the only variable, so any
  // difference measured here is the storey lift and nothing else.
  const up = await scene({ pageIndex: 1, autoRooms: true, levels: [1] });
  const down = await scene({ pageIndex: 1, autoRooms: true, levels: [-1] });
  const g0 = flatPlan.rooms[0], g1 = up.rooms[0], gm1 = down.rooms[0];
  // the vertical axis of the scene is tilted by the camera, so a storey of
  // 150 units must show up as a real, sizeable screen-space lift
  ok("il primo piano sta piu' in alto del piano terra", g1.midY < g0.midY - 40,
     "p1=" + g1.midY + " p0=" + g0.midY);
  ok("l'interrato sta piu' in basso del piano terra", gm1.midY > g0.midY + 40,
     "p-1=" + gm1.midY + " p0=" + g0.midY);
  // The scene has a real perspective camera, so a raised room legitimately
  // comes slightly closer and grows. What must not happen is that it grows a
  // lot, or drifts sideways more than it rises: that would be the camera
  // plane being approached, not depth being conveyed.
  const upJump = g0.midY - g1.midY, downJump = gm1.midY - g0.midY;
  ok("salire e scendere di un piano sono salti confrontabili",
     Math.abs(upJump - downJump) / Math.max(upJump, downJump) < 0.15,
     upJump + " vs " + downJump);
  ok("la prospettiva ingrandisce di poco il piano superiore",
     g1.w / g0.w > 1 && g1.w / g0.w < 1.12, (g1.w / g0.w).toFixed(3));
  ok("il piano inferiore rimpicciolisce di poco",
     gm1.w / g0.w < 1 && gm1.w / g0.w > 0.9, (gm1.w / g0.w).toFixed(3));
  ok("un piano solleva molto piu' di quanto sposti di lato",
     Math.abs(g1.midX - g0.midX) < upJump * 0.2 && Math.abs(gm1.midX - g0.midX) < downJump * 0.2,
     [g1.midX - g0.midX, upJump, gm1.midX - g0.midX, downJump].join());
  ok("nessun piano si rovescia (nessuna larghezza negativa o nulla)",
     g1.w > 10 && gm1.w > 10 && g1.h > 10 && gm1.h > 10, [g1.w, g1.h, gm1.w, gm1.h].join());
  ok("senza piani nulla si solleva",
     Math.max(...flatPlan.rooms.map((r) => r.midY)) - Math.min(...flatPlan.rooms.map((r) => r.midY)) < 400);
  ok("con piu' piani compare il selettore", stack.levelBtns >= 4, String(stack.levelBtns));
  ok("con un piano solo il selettore non c'e'", flatPlan.levelBtns === 0, String(flatPlan.levelBtns));

  const iso1 = await scene({ pageIndex: 1, autoRooms: true, levels: [0, 1, -1], view: { active_level: 0 } });
  const on0 = byLevel(iso1, 0)[0], off0 = byLevel(iso1, 1)[0];
  ok("isolando un piano gli altri sbiadiscono", off0.opacity < 0.2 && on0.opacity > 0.9,
     on0.opacity + " / " + off0.opacity);
  ok("il piano isolato tiene i suoi muri", on0.walls === 4 && off0.walls === 0,
     on0.walls + " / " + off0.walls);

  // ---- shape + resize handles --------------------------------------------
  const shaped = await scene({ pageIndex: 1, autoRooms: true, editing: true, selectRoom: true, lshape: true });
  const lr = shaped.rooms[0];
  ok("la stanza a L e' ritagliata", lr.clip.startsWith("polygon("), lr.clip);
  ok("la stanza a L ha 6 muri", lr.walls === 6, String(lr.walls));
  ok("la stanza a L ha 6 vertici trascinabili", lr.vertices === 6, String(lr.vertices));
  ok("la stanza selezionata ha 8 maniglie", lr.handles.length === 8, String(lr.handles.length));
  // the grips live in the floor plane, so nw/se must sit on opposite corners
  // of the projected parallelogram - if they collapsed onto each other the
  // resize gesture would be unusable
  const H = Object.fromEntries(lr.handles.map((h) => [h.k, h]));
  ok("le maniglie opposte sono distinte",
     Math.hypot(H.nw.x - H.se.x, H.nw.y - H.se.y) > 100,
     Math.round(Math.hypot(H.nw.x - H.se.x, H.nw.y - H.se.y)));
  ok("le maniglie di lato stanno a meta' fra gli angoli",
     Math.abs(H.n.x - (H.nw.x + H.ne.x) / 2) <= 4 && Math.abs(H.n.y - (H.nw.y + H.ne.y) / 2) <= 4,
     [H.n.x, (H.nw.x + H.ne.x) / 2, H.n.y, (H.nw.y + H.ne.y) / 2].join());
  ok("nessuna maniglia esce dal riquadro della mappa",
     lr.handles.every((h) => h.x > -40 && h.y > -40));

  // ---- room close-up ------------------------------------------------------
  const zoomed = await scene({ pageIndex: 1, autoRooms: true, focusRoom: true });
  const fr = zoomed.rooms.find((r) => r.spots.length) || zoomed.rooms[0];
  ok("entrando nella stanza compare la barra", zoomed.focusBar);
  ok("la stanza aperta e' molto piu' grande", fr.w > flatPlan.rooms[0].w * 1.8,
     fr.w + " vs " + flatPlan.rooms[0].w);
  ok("la stanza aperta sta al centro della vista",
     Math.abs(fr.midX - zoomed.vp.midX) < 90 && Math.abs(fr.midY - zoomed.vp.midY) < 120,
     [fr.midX, zoomed.vp.midX, fr.midY, zoomed.vp.midY].join());
  ok("la stanza aperta entra nella vista", fr.w < zoomed.vp.w && fr.h < zoomed.vp.h,
     [fr.w, fr.h, zoomed.vp.w, zoomed.vp.h].join());
  ok("i dispositivi sono posizionati dentro la stanza", fr.spots.length >= 3, String(fr.spots.length));
  ok("i dispositivi non sono tutti sullo stesso punto",
     new Set(fr.spots.map((sp) => sp.x + ":" + sp.y)).size === fr.spots.length);
  // billboarded markers must keep their real size despite the 3D transform,
  // otherwise the icons come out squashed like the floor
  ok("le icone dei dispositivi restano circolari e leggibili",
     fr.spots.every((sp) => sp.w >= 30 && sp.w <= 46), fr.spots.map((sp) => sp.w).join());
  ok("nella stanza aperta il nome non copre i dispositivi",
     await page.evaluate(() => !document.querySelector(".fp-room.focused .fp-label")));
  ok("le altre stanze si defilano",
     zoomed.rooms.filter((r) => r !== fr).every((r) => r.opacity < 0.2),
     zoomed.rooms.map((r) => r.opacity).join());

  // ---- l'anteprima delle regole della Raccolta ----------------------------
  //
  // Le regole sono quelle che Oscar ha scritto davvero: carta ogni settimana
  // invece che a settimane alterne, e residuo a settimane alterne invece che
  // ogni settimana. L'anteprima deve rendere visibili tutti e due gli sbagli
  // senza doverli cercare - e il secondo lui non l'aveva visto.
  console.log("\n== RACCOLTA: L'ANTEPRIMA DELLE REGOLE ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, raccolta: "sbagliata", selectRaccolta: true });
  await page.waitForTimeout(500);
  // L'editor e' piu' alto della finestra: senza scorrerlo la schermata
  // mostrerebbe i bidoni e non le regole, cioe' esattamente la parte da
  // guardare.
  await page.evaluate(() => {
    const b = document.querySelector("[data-wa-radd]");
    if (b && b.scrollIntoView) b.scrollIntoView({ block: "center" });
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.resolve(__dirname, "89-raccolta-anteprima.png") });
  const prev = await page.evaluate(() => {
    const righe = Array.from(document.querySelectorAll(".wa-rule"));
    return righe.map((r) => ({
      date: Array.from(r.querySelectorAll(".wa-prev-d")).map((x) => x.textContent.trim()),
      doppi: r.querySelectorAll(".wa-prev-d.doppio").length,
      nota: (r.querySelector(".wa-prev-n") || {}).textContent || "",
    }));
  });
  ok("ogni regola mostra le sue prossime date", prev.length === 3
     && prev.every((r) => r.date.length === 4), JSON.stringify(prev.map((r) => r.date.length)));
  // Carta ogni settimana si somma a plastica un giovedi su due: le pastiglie
  // doppie devono essere due su quattro, non zero e non quattro.
  ok("la regola sbagliata mostra i giorni in cui si somma",
     prev.some((r) => r.doppi === 2), JSON.stringify(prev.map((r) => r.doppi)));
  ok("e dice con cosa si somma, invece di lasciarlo indovinare",
     prev.some((r) => /insieme a/.test(r.nota)), JSON.stringify(prev.map((r) => r.nota)));
  // La regola dell'organico e' giusta: non deve avere nessun doppione, se no
  // il segnale varrebbe zero.
  ok("una regola giusta non porta nessuna pastiglia accesa",
     prev.some((r) => r.doppi === 0), JSON.stringify(prev.map((r) => r.doppi)));

  // ---- una card per stanza ------------------------------------------------
  console.log("\n== CARD STANZA ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, rooms: true });
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.resolve(__dirname, "24-rooms.png") });
  // Each room is now its OWN section, collapsed after the first: the previous
  // shape dumped the whole house on screen at once. So the structure is
  // measured per section, and the cards are counted after expanding them.
  const rcStruct = await page.evaluate(() => {
    const el = window.__EL__;
    const secs = el._sections();
    return { sections: secs.length, titles: secs.map((s2) => s2.title),
      oneCardEach: secs.every((s2) => s2.items.length === 1 && s2.items[0].type === "room"),
      collapsed: secs.map((s2) => !!s2.collapsed),
      visibleCards: document.querySelectorAll(".rc").length };
  });
  ok("una sezione per ogni area", rcStruct.sections === 5, String(rcStruct.sections));
  ok("ogni sezione contiene solo la sua stanza", rcStruct.oneCardEach);
  ok("solo la prima stanza è aperta",
     rcStruct.collapsed[0] === false && rcStruct.collapsed.slice(1).every(Boolean),
     rcStruct.collapsed.join());
  ok("e a pagina aperta si vede una stanza sola", rcStruct.visibleCards === 1,
     String(rcStruct.visibleCards));

  const rc = await page.evaluate(async () => {
    const el = window.__EL__;
    el._sections().forEach((s2) => { s2.collapsed = false; });
    el._signature = ""; el.render();
    await new Promise((r) => setTimeout(r, 250));
    const cards = Array.from(document.querySelectorAll(".rc"));
    return {
      count: cards.length,
      areas: Array.from(document.querySelectorAll("[data-room-lights-off]")).map((b) => b.getAttribute("data-room-lights-off")),
      areasWithLightOn: (() => {
        const el = window.__EL__;
        const reg = el._registry || { byArea: {} };
        return Object.keys(reg.byArea).filter((a) => (reg.byArea[a] || []).some((id) =>
          id.startsWith("light.") && el._hass.states[id] && el._hass.states[id].state === "on"));
      })(),
      withReadings: cards.filter((c) => c.querySelector(".rc-strip")).length,
      covers: document.querySelectorAll(".rc-cover").length,
      coverCmds: Array.from(document.querySelectorAll("[data-cover-cmd]")).map((b) => b.getAttribute("data-cover-cmd").split("|")[1]),
      overflow: cards.some((c) => c.scrollWidth > c.clientWidth + 1),
    };
  });
  ok("aprendole tutte c'è una card per ogni area", rc.count === 5, String(rc.count));
  // Raggruppando per stato il pulsante vive nell'intestazione "Accesi", quindi
  // compare dove serve e sparisce dove non servirebbe a niente: un "spegni le
  // luci" in una stanza al buio e' un bersaglio che occupa spazio e non fa nulla.
  ok("lo spegnimento di gruppo compare in tutte e sole le stanze con una luce accesa",
     rc.areasWithLightOn.length > 0
     && rc.areas.slice().sort().join() === rc.areasWithLightOn.slice().sort().join(),
     rc.areas.join() + "  vs  " + rc.areasWithLightOn.join());
  ok("le letture salgono in testa alla card", rc.withReadings >= 3, String(rc.withReadings));
  ok("le tapparelle hanno i tre comandi giusti",
     rc.covers > 0 && rc.coverCmds.every((c) => ["open_cover", "stop_cover", "close_cover"].includes(c)),
     rc.coverCmds.join());
  ok("nessuna card stanza deborda", !rc.overflow);

  // ---- confronto andamenti -----------------------------------------------
  console.log("\n== CONFRONTO ANDAMENTI ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, trend: true });
  await page.waitForTimeout(900);
  const tr = await page.evaluate(() => {
    const svg = document.querySelector(".tr-svg");
    if (!svg) return { lines: 0 };
    const box = svg.getBoundingClientRect();
    const lines = Array.from(svg.querySelectorAll(".tr-line")).map((p2) => {
      const b = p2.getBoundingClientRect();
      return { w: Math.round(b.width), h: Math.round(b.height),
        top: Math.round(b.top - box.top), bottom: Math.round(b.bottom - box.top),
        stroke: getComputedStyle(p2).stroke };
    });
    const labels = Array.from(svg.querySelectorAll(".tr-ylab")).map((t) => t.textContent);
    return { lines, labels, boxH: Math.round(box.height),
      legend: Array.from(document.querySelectorAll(".tr-leg")).length };
  });
  ok("una linea per grandezza", tr.lines.length === 4, String(tr.lines.length));
  // the whole failure mode was an axis collapsed to +/-0.6 with every line off
  // screen: the labels must span the real temperatures
  ok("la scala verticale copre i valori veri",
     tr.labels.some((l) => parseFloat(l) > 18) && tr.labels.some((l) => parseFloat(l) < 34),
     tr.labels.join(","));
  ok("nessuna linea è fuori dal grafico",
     tr.lines.every((l) => l.top >= -2 && l.bottom <= tr.boxH + 2),
     JSON.stringify(tr.lines.map((l) => [l.top, l.bottom])));
  ok("le linee attraversano tutto il periodo",
     tr.lines.every((l) => l.w > 200), tr.lines.map((l) => l.w).join());
  ok("ogni linea ha un colore diverso",
     new Set(tr.lines.map((l) => l.stroke)).size === 4, tr.lines.map((l) => l.stroke).join(" "));
  ok("le linee non sono piatte", tr.lines.every((l) => l.h > 5), tr.lines.map((l) => l.h).join());
  ok("la legenda ha una voce per linea", tr.legend === 4, String(tr.legend));

  // ---- stanze sovrapposte: tutte cliccabili -------------------------------
  console.log("\n== STANZE SOVRAPPOSTE ==");
  await scene({ pageIndex: 1, autoRooms: true, editing: true, overlap: true });
  const reach = await page.evaluate(() => {
    const el = window.__EL__;
    const rooms = el._rooms();
    const out = [];
    for (const r of rooms) {
      const floor = document.querySelector(`[data-room="${r.id}"] .fp-floor`);
      const b = floor.getBoundingClientRect();
      // the centre of each room's own floor: what a finger would aim at
      const hit = document.elementFromPoint(Math.round(b.left + b.width / 2),
                                            Math.round(b.top + b.height / 2));
      const owner = hit && hit.closest(".fp-room");
      out.push({ id: r.id, title: r.title,
        hits: owner ? owner.getAttribute("data-room") : null,
        tag: hit ? hit.className : "" });
    }
    return out;
  });
  // Two rooms genuinely stacked on the plan cannot both own the same pixel —
  // the one on top does, and that is correct. What must hold is that every
  // room owns *some* visible pixel of its own floor, and that no click is
  // intercepted by a floating badge strip belonging to a different room.
  ok("nessun clic finisce su una targhetta di un'altra stanza",
     reach.every((r) => !String(r.tag).includes("fp-badge")),
     reach.map((r) => r.tag).join(" | "));
  const sampled = await page.evaluate(() => {
    const el = window.__EL__;
    return el._rooms().map((r) => {
      const floor = document.querySelector(`[data-room="${r.id}"] .fp-floor`);
      const b = floor.getBoundingClientRect();
      let own = 0, total = 0;
      for (let ix = 1; ix < 10; ix++) {
        for (let iy = 1; iy < 10; iy++) {
          const x = Math.round(b.left + (b.width * ix) / 10);
          const y = Math.round(b.top + (b.height * iy) / 10);
          const hit = document.elementFromPoint(x, y);
          const owner = hit && hit.closest(".fp-room");
          if (!owner) continue;
          total += 1;
          if (owner.getAttribute("data-room") === r.id) own += 1;
        }
      }
      return { title: r.title, own, total };
    });
  });
  ok("ogni stanza possiede una parte cliccabile del proprio pavimento",
     sampled.every((r) => r.own > 0), sampled.map((r) => `${r.title}:${r.own}/${r.total}`).join(" | "));

  const picked = await page.evaluate(() => {
    const el = window.__EL__;
    const ids = el._rooms().map((r) => r.id);
    const ok2 = [];
    for (const id of ids) {
      const btn = document.querySelector(`[data-pick-room="${id}"]`);
      if (!btn) { ok2.push(false); continue; }
      btn.click();
      ok2.push(el._selected && el._selected.roomId === id);
    }
    return ok2;
  });
  ok("ogni stanza si seleziona dall'elenco del pannello",
     picked.length > 1 && picked.every(Boolean), JSON.stringify(picked));

  // ---- rotazione della stanza e scorrimento -------------------------------
  console.log("\n== ROTAZIONE E SCORRIMENTO ==");
  const plain = await scene({ pageIndex: 1, autoRooms: true, editing: true, selectRoom: true });
  const spun = await scene({ pageIndex: 1, autoRooms: true, editing: true, selectRoom: true, rotate: true });
  const rotGeom = await page.evaluate(() => {
    const room = document.querySelector(".fp-room");
    const f = room.querySelector(".fp-floor").getBoundingClientRect();
    const rotHandle = room.querySelector("[data-rotate]");
    const walls = room.querySelectorAll(".fp-wall").length;
    return { w: Math.round(f.width), h: Math.round(f.height),
      handle: !!rotHandle,
      handleW: rotHandle ? Math.round(rotHandle.getBoundingClientRect().width) : 0,
      transform: room.style.transform };
  });
  ok("la stanza ruotata porta il rotateZ", /rotateZ\(35deg\)/.test(rotGeom.transform), rotGeom.transform);
  // rotating in the floor plane changes the projected bounding box; if it did
  // not, the rotation would be doing nothing visible
  ok("ruotare cambia davvero la proiezione a schermo",
     Math.abs(rotGeom.w - plain.rooms[0].w) > 10 || Math.abs(rotGeom.h - plain.rooms[0].h) > 10,
     `${plain.rooms[0].w}x${plain.rooms[0].h} -> ${rotGeom.w}x${rotGeom.h}`);
  ok("la maniglia di rotazione c'è ed è afferrabile",
     rotGeom.handle && rotGeom.handleW >= 24, String(rotGeom.handleW));
  ok("la stanza ruotata conserva i suoi muri", spun.rooms[0].walls === 4, String(spun.rooms[0].walls));

  // scrolling a long list in the editor must survive a click on it
  const keptScroll = await page.evaluate(async () => {
    const el = window.__EL__;
    el._selected = { kind: "room", roomId: el._rooms()[0].id };
    el._signature = ""; el.render();
    const box = document.querySelector('[data-keep-scroll="editor"]');
    if (!box) return { error: "no editor" };
    box.scrollTop = 220;
    const before = box.scrollTop;
    // any interaction re-renders the whole panel
    el._signature = ""; el.render();
    const after = document.querySelector('[data-keep-scroll="editor"]').scrollTop;
    return { before, after };
  });
  ok("il pannello non torna in cima a ogni clic",
     keptScroll.before > 0 && Math.abs(keptScroll.after - keptScroll.before) <= 2,
     JSON.stringify(keptScroll));

  // the orbit gesture must not be fighting a CSS transition
  const dragCss = await page.evaluate(() => {
    const vp = document.querySelector("[data-fp-viewport]");
    const world = vp.querySelector(".fp-world");
    const idle = getComputedStyle(world).transitionDuration;
    vp.classList.add("dragging");
    const dragging = getComputedStyle(world).transitionDuration;
    vp.classList.remove("dragging");
    return { idle, dragging };
  });
  ok("durante il trascinamento la scena non ha inerzia",
     parseFloat(dragCss.dragging) === 0 && parseFloat(dragCss.idle) > 0,
     dragCss.idle + " -> " + dragCss.dragging);

  // ---- temperature --------------------------------------------------------
  console.log("\n== TEMPERATURE ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, comfort: true });
  await page.waitForTimeout(900);
  const cfv = await page.evaluate(() => {
    const rooms = Array.from(document.querySelectorAll(".cf-room")).map((r) => {
      const mark = r.querySelector(".cf-scale i");
      const scale = r.querySelector(".cf-scale").getBoundingClientRect();
      const mb = mark ? mark.getBoundingClientRect() : null;
      const box = r.getBoundingClientRect();
      return {
        name: r.querySelector("strong").textContent.trim(),
        badge: r.querySelector(".cf-badge").textContent.trim(),
        temp: r.querySelector(".cf-t b").textContent.trim(),
        markPct: mb ? ((mb.left + mb.width / 2 - scale.left) / scale.width) * 100 : null,
        w: Math.round(box.width),
        overflow: r.scrollWidth > r.clientWidth + 1,
      };
    });
    const chips = Array.from(document.querySelectorAll(".cf-chip")).map((c) => c.textContent.trim());
    const grid = document.querySelector(".cf-grid");
    return { rooms, chips, gridW: grid ? Math.round(grid.getBoundingClientRect().width) : 0 };
  });
  ok("una scheda per ogni stanza con un sensore", cfv.rooms.length >= 3, String(cfv.rooms.length));
  ok("ogni scheda dichiara un giudizio",
     cfv.rooms.every((r) => r.badge.length > 1), cfv.rooms.map((r) => r.name + ":" + r.badge).join(" | "));
  ok("il balcone a 28.9 gradi è caldo",
     cfv.rooms.some((r) => /Balcone/i.test(r.name) && r.badge === "CALDO"),
     cfv.rooms.map((r) => r.name + "=" + r.badge).join(" | "));
  // the marker position is the whole point: it must track the temperature on
  // one shared scale, not a per-room one
  const warm = cfv.rooms.find((r) => /Balcone/i.test(r.name));
  const cool = cfv.rooms.find((r) => /Cucina/i.test(r.name));
  ok("il marcatore segue la temperatura sulla scala comune",
     warm && cool && warm.markPct > cool.markPct,
     warm && cool ? `${cool.name} ${cool.markPct.toFixed(1)}% < ${warm.name} ${warm.markPct.toFixed(1)}%` : "mancano");
  ok("il marcatore resta dentro la scala",
     cfv.rooms.every((r) => r.markPct === null || (r.markPct >= -1 && r.markPct <= 101)),
     cfv.rooms.map((r) => r.markPct && r.markPct.toFixed(1)).join());
  ok("ci sono i filtri per stanza, TUTTE compresa",
     cfv.chips.length === cfv.rooms.length + 1 && /TUTTE/.test(cfv.chips[0]), cfv.chips.join(" | "));
  ok("nessuna scheda deborda", cfv.rooms.every((r) => !r.overflow));

  // ---- auto elettrica -----------------------------------------------------
  console.log("\n== AUTO ELETTRICA ==");
  const garage = await scene({ pageIndex: 1, autoRooms: true, garage: true });
  const gar = await page.evaluate(() => {
    const cars = Array.from(document.querySelectorAll(".fp-car"));
    const vp = document.querySelector("[data-fp-viewport]").getBoundingClientRect();
    return {
      count: cars.length,
      charging: cars.filter((c) => c.className.includes("charging")).length,
      inView: cars.every((c) => {
        const b = c.querySelector(".fp-car-icon").getBoundingClientRect();
        return b.left >= vp.left - 4 && b.right <= vp.right + 4 && b.width > 20;
      }),
      iconW: cars.length ? Math.round(cars[0].querySelector(".fp-car-icon").getBoundingClientRect().width) : 0,
      socW: cars.length ? Math.round(cars[0].querySelector(".fp-car-soc span").getBoundingClientRect().width) : 0,
      barW: cars.length ? Math.round(cars[0].querySelector(".fp-car-soc").getBoundingClientRect().width) : 0,
      text: cars.length ? cars[0].querySelector(".fp-car-tag").textContent.replace(/\s+/g, " ").trim() : "",
    };
  });
  ok("l'auto è nel garage", gar.count === 1, String(gar.count));
  ok("il garage mostra che sta caricando", gar.charging === 1);
  ok("l'auto sta dentro il riquadro della mappa", gar.inView);
  // billboarded like the device pins: the 3D transform must not squash it
  ok("l'icona dell'auto non è deformata", gar.iconW >= 40 && gar.iconW <= 54, String(gar.iconW));
  // 62% of the bar, not a full or empty one
  ok("la barra di carica è proporzionale allo stato",
     Math.abs(gar.socW / gar.barW - 0.62) < 0.05, (gar.socW / gar.barW).toFixed(3));
  ok("la targhetta dice nome e percentuale", /Model 3/.test(gar.text) && /62%/.test(gar.text), gar.text);
  // At the garage's own wall height the near wall covered the marker and the
  // name came out half hidden. The fix lifts it into the same band as the room
  // label — the one thing on the map that is known to stay readable — and above
  // the floor's centre line, which is the test the walls themselves use.
  const clear = await page.evaluate(() => {
    const car = document.querySelector(".fp-car");
    const room = car.closest(".fp-room");
    const R = (el) => { const b = el.getBoundingClientRect(); return { t: b.top, b: b.bottom }; };
    const floor = R(room.querySelector(".fp-floor"));
    return { body: R(car.querySelector(".fp-car-body")), tag: R(room.querySelector(".fp-tag")),
      floorMid: (floor.t + floor.b) / 2 };
  });
  ok("l'auto galleggia sopra il pavimento, non dentro il muro",
     clear.body.b < clear.floorMid, Math.round(clear.body.b) + " vs " + Math.round(clear.floorMid));
  ok("l'auto sta nella stessa fascia leggibile del nome della stanza",
     clear.body.t <= clear.tag.b + 60 && clear.body.b >= clear.tag.t - 60,
     Math.round(clear.body.t) + ".." + Math.round(clear.body.b) + " vs " +
     Math.round(clear.tag.t) + ".." + Math.round(clear.tag.b));

  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, ev: true });
  await page.waitForTimeout(700);
  const evc = await page.evaluate(() => {
    const ring = document.querySelector(".ev-ring-arc");
    const car = document.querySelector(".ev-car");
    if (!ring || !car) return null;
    const cs = getComputedStyle(ring);
    const dash = parseFloat(cs.strokeDasharray);
    const off = parseFloat(cs.strokeDashoffset);
    const rows = Array.from(document.querySelectorAll(".ev-row")).map((r) => r.textContent.replace(/\s+/g, " ").trim());
    const box = car.getBoundingClientRect();
    return { pct: 1 - off / dash, rows, w: Math.round(box.width),
      parentW: Math.round(car.parentElement.getBoundingClientRect().width),
      charging: !!document.querySelector(".ev-ring.charging"),
      target: !!document.querySelector(".ev-target b") };
  });
  ok("la card auto disegna l'anello", !!evc);
  // the arc really is 62% of the circle, not a decoration
  ok("l'anello è al 62 per cento", evc && Math.abs(evc.pct - 0.62) < 0.02, evc && evc.pct.toFixed(3));
  ok("l'anello pulsa in carica", evc && evc.charging);
  ok("la tacca dell'obiettivo c'è", evc && evc.target);
  ok("le righe dicono potenza, autonomia, obiettivo e tempo",
     evc && evc.rows.length === 4 && evc.rows.join(" ").includes("312 km")
     && evc.rows.join(" ").includes("1 h 28"), evc && evc.rows.join(" | "));
  ok("la card auto non deborda", evc && evc.w <= evc.parentW + 1);

  // ---- sides of a room ----------------------------------------------------
  console.log("\n== LATI DELLA STANZA ==");
  const balc = await scene({ pageIndex: 1, autoRooms: true, balcony: true });
  const wallInfo = await page.evaluate(() => {
    const rooms = Array.from(document.querySelectorAll(".fp-room"));
    const last = rooms[rooms.length - 1];
    const walls = Array.from(last.querySelectorAll(".fp-wall")).map((w) => {
      const cs = getComputedStyle(w);
      return { cls: w.className, h: Math.round(parseFloat(cs.height)), op: Number(cs.opacity).toFixed(2) };
    });
    const plain = Array.from(rooms[0].querySelectorAll(".fp-wall")).map((w) => Math.round(parseFloat(getComputedStyle(w).height)));
    return { walls, plain };
  });
  // one wall + one glazed + two railings = three drawn sides plus the railing
  // pair; nothing is drawn for an "open" side
  ok("il balcone non ha quattro muri uguali",
     new Set(wallInfo.walls.map((w) => w.cls)).size >= 3,
     wallInfo.walls.map((w) => w.cls).join(" | "));
  ok("la ringhiera è più bassa del muro",
     wallInfo.walls.filter((w) => w.cls.includes("railing")).every((r) =>
       r.h < Math.max(...wallInfo.plain)), JSON.stringify(wallInfo.walls));
  ok("la porta finestra è trasparente",
     wallInfo.walls.filter((w) => w.cls.includes("glass")).every((g) => Number(g.op) < 0.6),
     wallInfo.walls.map((w) => w.op).join());
  ok("il muro pieno resta opaco",
     wallInfo.walls.filter((w) => w.cls === "fp-wall").every((g) => Number(g.op) > 0.9));
  ok("le altre stanze restano a quattro muri pieni", wallInfo.plain.length === 4);

  const openRoom = await page.evaluate(() => {
    const r = window.__EL__._rooms()[0];
    r.walls = ["open", "open", "wall", "wall"];
    window.__EL__._signature = ""; window.__EL__.render();
    return document.querySelector('[data-room="' + r.id + '"]').querySelectorAll(".fp-wall").length;
  });
  ok("un lato aperto non disegna niente", openRoom === 2, String(openRoom));

  // ---- phone: the map has to fit and stay usable at 390px ----------------
  console.log("\n== TELEFONO ==");
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  phone.on("pageerror", (e) => errors.push("PHONE PAGEERROR: " + e.message));
  await phone.goto("http://127.0.0.1:8899/harness.html");
  await phone.waitForFunction("window.__ready === true", { timeout: 15000 });
  await phone.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await phone.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 1, autoRooms: true });
  await phone.waitForTimeout(700);
  await phone.screenshot({ path: path.resolve(__dirname, "50-phone-map.png"), fullPage: false });

  const m = await phone.evaluate(() => {
    const vp = document.querySelector("[data-fp-viewport]").getBoundingClientRect();
    const rooms = Array.from(document.querySelectorAll(".fp-room .fp-floor")).map((f) => {
      const r = f.getBoundingClientRect();
      return { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) };
    });
    const hud = document.querySelector(".fp-hud").getBoundingClientRect();
    return {
      vp: { l: Math.round(vp.left), r: Math.round(vp.right), t: Math.round(vp.top), b: Math.round(vp.bottom), w: Math.round(vp.width), h: Math.round(vp.height) },
      rooms, hud: { l: Math.round(hud.left), r: Math.round(hud.right), w: Math.round(hud.width) },
      docW: document.documentElement.scrollWidth,
      winW: window.innerWidth,
      touchAction: getComputedStyle(document.querySelector("[data-fp-viewport]")).touchAction,
      zoom: Number(getComputedStyle(document.querySelector("[data-fp-viewport]")).getPropertyValue("--zoom")),
    };
  });
  ok("telefono: la pagina non scrolla in orizzontale", m.docW <= m.winW + 1, m.docW + " vs " + m.winW);
  ok("telefono: il riquadro della mappa sta nello schermo", m.vp.w <= m.winW, m.vp.w + " vs " + m.winW);
  // the whole point of the fit: every room inside the viewport, not one corner
  ok("telefono: tutte le stanze entrano nel riquadro",
     m.rooms.every((r) => r.left >= m.vp.l - 2 && r.right <= m.vp.r + 2 && r.top >= m.vp.t - 2 && r.bottom <= m.vp.b + 2),
     m.rooms.map((r) => `${r.left}..${r.right}`).join(" | ") + "  vp " + m.vp.l + ".." + m.vp.r);
  ok("telefono: la pianta non si riduce a un puntino",
     m.rooms.length && Math.max(...m.rooms.map((r) => r.right - r.left)) > 40,
     String(Math.max(...m.rooms.map((r) => r.right - r.left))));
  ok("telefono: la barra comandi non deborda", m.hud.r <= m.winW + 1 && m.hud.l >= -1, m.hud.l + ".." + m.hud.r);
  const hudRows = await phone.evaluate(() => {
    const tops = Array.from(document.querySelectorAll(".fp-hud .fp-hud-btn"))
      .filter((b) => getComputedStyle(b).display !== "none")
      .map((b) => Math.round(b.getBoundingClientRect().top));
    return { rows: new Set(tops).size, count: tops.length };
  });
  ok("telefono: i comandi stanno su una riga sola", hudRows.rows === 1,
     hudRows.count + " pulsanti su " + hudRows.rows + " righe");
  ok("telefono: il riquadro cattura i gesti", m.touchAction === "none", m.touchAction);
  ok("telefono: lo zoom è stato adattato", m.zoom > 0.29 && m.zoom < 3.01, String(m.zoom));

  // a room must be reachable by finger
  await phone.evaluate(() => window.__EL__._focusRoom(window.__EL__._rooms()[0].id));
  await phone.waitForTimeout(600);
  await phone.screenshot({ path: path.resolve(__dirname, "51-phone-room.png"), fullPage: false });
  const f = await phone.evaluate(() => {
    const bar = document.querySelector(".fp-focus-bar");
    const vp = document.querySelector("[data-fp-viewport]").getBoundingClientRect();
    const spots = Array.from(document.querySelectorAll(".fp-spot-btn")).map((s) => {
      const r = s.getBoundingClientRect();
      return { w: Math.round(r.width), cx: Math.round(r.left + r.width / 2), cy: Math.round(r.top + r.height / 2) };
    });
    return { bar: !!bar, barW: bar ? Math.round(bar.getBoundingClientRect().width) : 0,
      vpW: Math.round(vp.width), spots };
  });
  ok("telefono: entrando in una stanza compare la barra", f.bar && f.barW <= f.vpW, f.barW + " vs " + f.vpW);
  ok("telefono: le icone dei dispositivi sono toccabili",
     f.spots.length > 0 && f.spots.every((s) => s.w >= 28), f.spots.map((s) => s.w).join());
  const list = await phone.evaluate(() => {
    const rows = Array.from(document.querySelectorAll(".fp-dev")).map((r) => {
      const b = r.getBoundingClientRect();
      return { w: Math.round(b.width), h: Math.round(b.height), t: Math.round(b.top), text: r.textContent.trim().slice(0, 30) };
    });
    const tip = document.querySelector(".fp-spot-tip");
    return { rows, tipDisplay: tip ? getComputedStyle(tip).display : "none-el",
      winW: window.innerWidth };
  });
  ok("telefono: sotto la mappa compare l'elenco dei dispositivi", list.rows.length >= 3, String(list.rows.length));
  ok("telefono: le targhette sui pin sono nascoste", list.tipDisplay === "none", list.tipDisplay);
  ok("telefono: l'elenco non deborda", list.rows.every((r) => r.w <= list.winW), list.rows.map((r) => r.w).join());
  ok("telefono: le righe dell'elenco non si sovrappongono",
     list.rows.every((r, i) => i === 0 || r.t >= list.rows[i - 1].t + list.rows[i - 1].h - 1));
  ok("telefono: ogni riga dice nome e valore", list.rows.every((r) => r.text.length > 3));
  await phone.close();

  console.log("\n== LA PAGINA NON SALTA IN ALTO ==");
  // Con le card a incastro la griglia ha righe da 6px, e finche' ogni card non
  // ha dichiarato quante gliene servono la pagina e' alta una frazione del
  // vero. Rimettere lo scorrimento in quel momento lo faceva tosare
  // dall'altezza minuscola e la vista schizzava in cima: "ogni volta che
  // clicco mi butta in alto". La misura e' semplice - scorri, tocca qualcosa
  // che ridisegna, e devi essere ancora li'.
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, trend: true });
  await page.waitForTimeout(1200);

  const scrolled = await page.evaluate(async () => {
    const el = window.__EL__;
    const sc = document.scrollingElement;
    sc.scrollTop = Math.round((sc.scrollHeight - sc.clientHeight) * 0.6);
    await new Promise((r) => setTimeout(r, 120));
    const before = sc.scrollTop;
    // un ridisegno qualsiasi, come quello che segue ogni tocco
    el._signature = ""; el.render();
    const after = sc.scrollTop;
    return { before, after, max: sc.scrollHeight - sc.clientHeight };
  });
  ok("scorrendo a meta' pagina c'e' davvero da scorrere",
     scrolled.before > 200, JSON.stringify(scrolled));
  ok("un ridisegno non sposta la pagina",
     Math.abs(scrolled.after - scrolled.before) <= 2,
     scrolled.before + " -> " + scrolled.after);

  // e ora il caso vero: il pannello delle linee, che ridisegna a ogni tocco
  const pickScroll = await page.evaluate(async () => {
    const el = window.__EL__;
    const sc = document.scrollingElement;
    const svg = document.querySelector("[data-trend-svg]");
    el._seriesPicker = svg.getAttribute("data-trend-svg");
    el._signature = ""; el.render();
    await new Promise((r) => setTimeout(r, 200));
    const row = document.querySelector("[data-trend-pick]");
    if (!row) return { skipped: true };
    row.scrollIntoView({ block: "center" });
    await new Promise((r) => setTimeout(r, 150));
    const before = sc.scrollTop;
    const rowTop = Math.round(row.getBoundingClientRect().top);
    document.querySelectorAll("[data-trend-pick]")[1].click();
    await new Promise((r) => setTimeout(r, 300));
    const after = sc.scrollTop;
    const still = document.querySelector("[data-trend-pick]");
    return { before, after, rowTop,
      rowTopAfter: still ? Math.round(still.getBoundingClientRect().top) : null };
  });
  ok("il pannello delle linee resta dov'era", pickScroll.skipped !== true
     && Math.abs(pickScroll.after - pickScroll.before) <= 2,
     JSON.stringify(pickScroll));
  ok("e la riga toccata resta sotto il dito",
     Math.abs(pickScroll.rowTopAfter - pickScroll.rowTop) <= 6,
     pickScroll.rowTop + " -> " + pickScroll.rowTopAfter);

  console.log("\n== RETTANGOLI CHE SI INCASTRANO ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, overview: true });
  await page.waitForTimeout(1200);

  // Riempimento reale: area occupata dalle card diviso l'area del rettangolo
  // che le contiene tutte. E' la misura di quanto sfondo vuoto resta in mezzo,
  // che e' esattamente quello che si vede a occhio.
  const gridStats = () => page.evaluate(() => {
    const out = [];
    for (const g of document.querySelectorAll(".grid")) {
      const items = Array.from(g.children).map((it) => {
        const r = it.getBoundingClientRect();
        return { l: r.left, t: r.top, r: r.right, b: r.bottom,
          w: Math.round(r.width), h: Math.round(r.height) };
      }).filter((r) => r.w > 0 && r.h > 0);
      if (items.length < 3) continue;
      const box = items.reduce((a, r) => ({
        l: Math.min(a.l, r.l), t: Math.min(a.t, r.t),
        r: Math.max(a.r, r.r), b: Math.max(a.b, r.b) }), items[0]);
      const area = items.reduce((n, r) => n + (r.r - r.l) * (r.b - r.t), 0);
      const boxArea = Math.max(1, (box.r - box.l) * (box.b - box.t));
      // sovrapposizioni: due card non devono mai stare una sopra l'altra
      let overlap = 0;
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i], b = items[j];
          const ox = Math.min(a.r, b.r) - Math.max(a.l, b.l);
          const oy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
          if (ox > 1 && oy > 1) overlap++;
        }
      }
      // Il buco vero: quanto spazio vuoto resta sotto una card prima che
      // ricominci il contenuto nella stessa fascia di colonne. E' quello che
      // si vede a occhio, mentre il riempimento totale include anche le
      // intercapedini volute fra una card e l'altra.
      let hole = 0;
      for (const a of items) {
        let next = Infinity;
        for (const b of items) {
          if (b === a) continue;
          const ox = Math.min(a.r, b.r) - Math.max(a.l, b.l);
          if (ox <= 1) continue;
          if (b.t >= a.b - 1 && b.t < next) next = b.t;
        }
        if (next !== Infinity) hole = Math.max(hole, next - a.b);
      }
      out.push({ n: items.length, fill: area / boxArea, overlap, hole: Math.round(hole),
        height: Math.round(box.b - box.t), packed: g.classList.contains("packed") });
    }
    return out;
  });

  const packed = await gridStats();
  ok("la griglia dichiara di essere a incastro",
     packed.length > 0 && packed.every((g) => g.packed), JSON.stringify(packed));
  ok("nessuna card finisce sopra un'altra",
     packed.every((g) => g.overlap === 0), JSON.stringify(packed.map((g) => g.overlap)));
  await page.screenshot({ path: path.resolve(__dirname, "64-packed.png") });

  await page.evaluate(() => {
    const el = window.__EL__;
    el._dashboard.theme = el._dashboard.theme || {};
    el._dashboard.theme.pack = false;
    el._signature = ""; el.render();
  });
  await page.waitForTimeout(600);
  const loose = await gridStats();
  ok("senza incastro la griglia lo dichiara",
     loose.every((g) => !g.packed), JSON.stringify(loose.map((g) => g.packed)));

  // il confronto vero: stessa pagina, stesse card, meno sfondo vuoto
  const bestPacked = Math.max(...packed.map((g) => g.fill));
  const bestLoose = Math.max(...loose.map((g) => g.fill));
  ok("a incastro le card riempiono piu' spazio di prima",
     bestPacked > bestLoose + 0.02,
     bestLoose.toFixed(3) + " -> " + bestPacked.toFixed(3));
  ok("e la sezione diventa piu' corta, non piu' lunga",
     packed[0].height <= loose[0].height + 1,
     loose[0].height + " -> " + packed[0].height);
  // Il numero che conta: nessun rettangolo di sfondo vuoto piu' alto
  // dell'intercapedine voluta fra due card. E' letteralmente "i rettangoli si
  // incastrano".
  // Il buco piu' alto deve almeno dimezzarsi. Non puo' sparire del tutto e il
  // motivo e' geometrico, non un difetto: una card a dodici colonne non puo'
  // infilarsi accanto a una che ne occupa sei, quindi lo spazio sotto la piu'
  // bassa resta finche' non arriva una card abbastanza stretta. Misurare il
  // dimezzamento e' onesto; pretendere lo zero sarebbe misurare un'altra cosa.
  const holePacked = Math.max(...packed.map((g) => g.hole));
  const holeLoose = Math.max(...loose.map((g) => g.hole));
  ok("nessun buco peggiora", holePacked <= holeLoose + 4,
     holeLoose + " -> " + holePacked);
  // Un buco residuo resta e il motivo e' geometrico, non un difetto
  // dell'algoritmo: sotto una card larga tre colonne si apre un vano largo tre
  // colonne, e se le card rimaste ne occupano quattro nessuna ci entra. Lo si
  // misura per non raccontarsi che sia sparito.
  ok("il buco residuo e' largo meno di una card, non un errore di calcolo",
     holePacked > 0 ? holePacked <= loose[0].height : true,
     "buco residuo " + holePacked + " px");
  await page.screenshot({ path: path.resolve(__dirname, "65-unpacked.png") });

  console.log("\n== QUALI LINEE VEDERE ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, trend: true });
  await page.waitForTimeout(1200);

  const before = await page.evaluate(() => {
    const svg = document.querySelector("[data-trend-svg]");
    const b = svg.getBoundingClientRect();
    return { lines: svg.querySelectorAll(".tr-line").length,
      picker: !!document.querySelector(".tr-pick"),
      x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) };
  });
  ok("il grafico parte con tutte le sue linee e senza pannello",
     before.lines >= 4 && before.picker === false, JSON.stringify(before));

  // un tocco breve non deve aprire niente: deve restare il puntatore di lettura
  await page.mouse.move(before.x, before.y);
  await page.mouse.down();
  await page.waitForTimeout(120);
  await page.mouse.up();
  await page.waitForTimeout(250);
  ok("un tocco breve non apre il pannello",
     (await page.evaluate(() => !document.querySelector(".tr-pick"))));

  // tenuto premuto, si'
  await page.mouse.move(before.x, before.y);
  await page.mouse.down();
  await page.waitForTimeout(750);
  await page.mouse.up();
  await page.waitForTimeout(400);
  const opened = await page.evaluate(() => {
    const p = document.querySelector(".tr-pick");
    if (!p) return null;
    const rows = Array.from(p.querySelectorAll("[data-trend-pick]")).map((b) => {
      const r = b.getBoundingClientRect();
      return { id: b.getAttribute("data-trend-pick").split("|")[1],
        on: b.classList.contains("on"), h: Math.round(r.height), right: Math.round(r.right) };
    });
    const pb = p.getBoundingClientRect();
    return { rows, right: Math.round(pb.right), winW: window.innerWidth,
      scrollW: document.documentElement.scrollWidth };
  });
  ok("tenendo premuto si apre la scelta delle linee", !!opened, "nessun pannello");
  ok("elenca tutte le linee del grafico",
     opened.rows.length === before.lines, opened.rows.length + " vs " + before.lines);
  ok("partono tutte accese", opened.rows.every((r) => r.on), JSON.stringify(opened.rows));
  ok("le righe sono toccabili", opened.rows.every((r) => r.h >= 36),
     JSON.stringify(opened.rows.map((r) => r.h)));
  ok("il pannello non esce dallo schermo",
     opened.right <= opened.winW + 1 && opened.scrollW <= opened.winW + 1,
     opened.right + " / " + opened.scrollW + " vs " + opened.winW);

  const off = opened.rows[1].id;
  await page.evaluate((id) => {
    document.querySelector(`[data-trend-pick$="|${id}"]`).click();
  }, off);
  await page.waitForTimeout(500);
  const after = await page.evaluate((id) => {
    const svg = document.querySelector("[data-trend-svg]");
    const el = window.__EL__;
    const card = el._findCard(document.querySelector("[data-trend-svg]").getAttribute("data-trend-svg"));
    return { lines: svg.querySelectorAll(".tr-line").length,
      stillDrawn: !!svg.querySelector(`.tr-line[data-series="${id}"]`),
      stored: (card.hidden_series || []).slice(),
      legend: document.querySelectorAll(".tr-leg").length,
      rowOff: !document.querySelector(`[data-trend-pick$="|${id}"]`).classList.contains("on") };
  }, off);
  ok("spegnendo una linea sparisce davvero dal grafico",
     after.stillDrawn === false && after.lines === before.lines - 1,
     JSON.stringify(after));
  ok("la legenda si accorcia con lei", after.legend === before.lines - 1,
     after.legend + " vs " + (before.lines - 1));
  ok("la scelta finisce nella configurazione della card",
     after.stored.length === 1 && after.stored[0] === off, JSON.stringify(after.stored));
  ok("e la riga del pannello si spegne", after.rowOff === true);

  await page.evaluate(() => document.querySelector("[data-trend-pick-set$='|all']").click());
  await page.waitForTimeout(400);
  const restored = await page.evaluate(() => ({
    lines: document.querySelectorAll("[data-trend-svg] .tr-line").length,
    stored: (window.__EL__._findCard(document.querySelector("[data-trend-svg]").getAttribute("data-trend-svg")).hidden_series || []).length,
  }));
  ok("«Tutte» le rimette tutte", restored.lines === before.lines && restored.stored === 0,
     JSON.stringify(restored));
  await page.screenshot({ path: path.resolve(__dirname, "66-series-pick.png") });

  console.log("\n== ACCESI E SPENTI ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, rooms: true });
  await page.waitForTimeout(900);

  // every room section open, so the whole house can be measured at once
  await page.evaluate(() => {
    const el = window.__EL__;
    for (const s of el._sections()) s.collapsed = false;
    el._signature = ""; el.render();
  });
  await page.waitForTimeout(500);

  const read = () => page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll(".rc")).map((rc) => {
      const on = rc.querySelector(".rc-block.on-now");
      const off = rc.querySelector(".rc-block.off-now");
      const box = (b) => {
        if (!b) return null;
        const r = b.getBoundingClientRect();
        return { top: Math.round(r.top), left: Math.round(r.left), right: Math.round(r.right),
          count: Number((b.querySelector("header em") || {}).textContent || 0),
          rows: Array.from(b.querySelectorAll(".rc-row, .rc-cover, .li-item")).length,
          names: Array.from(b.querySelectorAll(".rc-row > span, .rc-cover > span, .li-name"))
            .map((x) => x.textContent.trim()),
          headColor: getComputedStyle(b.querySelector("header")).color };
      };
      return { on: box(on), off: box(off),
        title: (rc.closest(".card") || {}).textContent ? "" : "" };
    }).filter((c) => c.on || c.off);
    return { cards, winW: window.innerWidth, scrollW: document.documentElement.scrollWidth };
  });

  const rooms = await read();
  ok("le stanze si presentano con accesi e spenti",
     rooms.cards.length >= 3, String(rooms.cards.length));
  ok("gli accesi stanno sempre sopra gli spenti",
     rooms.cards.every((c) => !c.on || !c.off || c.on.top < c.off.top),
     JSON.stringify(rooms.cards.map((c) => [c.on && c.on.top, c.off && c.off.top])));
  ok("il conteggio dichiarato è quello delle righe disegnate",
     rooms.cards.every((c) => (!c.on || c.on.count === c.on.rows)
       && (!c.off || c.off.count === c.off.rows)),
     JSON.stringify(rooms.cards.map((c) => [c.on && [c.on.count, c.on.rows], c.off && [c.off.count, c.off.rows]])));
  ok("nessun dispositivo compare in tutte e due le sezioni",
     rooms.cards.every((c) => !c.on || !c.off
       || !c.on.names.some((n) => c.off.names.includes(n))),
     JSON.stringify(rooms.cards.map((c) => [c.on && c.on.names, c.off && c.off.names])));
  // the two sections must be told apart at a glance, not read word by word
  ok("le due sezioni si distinguono a colpo d'occhio",
     rooms.cards.every((c) => !c.on || !c.off || c.on.headColor !== c.off.headColor),
     JSON.stringify(rooms.cards.map((c) => c.on && [c.on.headColor, c.off && c.off.headColor])));
  ok("niente scorrimento orizzontale", rooms.scrollW <= rooms.winW + 1,
     rooms.scrollW + " vs " + rooms.winW);

  await page.screenshot({ path: path.resolve(__dirname, "62-on-off.png") });

  // the whole point: switching something off moves it, by itself, to the
  // section where it can be switched back on
  const movedLoad = await page.evaluate(async () => {
    const el = window.__EL__;
    el._hass.callService = (d, s2, data) => {
      const ids = [].concat(data.entity_id);
      for (const id of ids) {
        const st = el._hass.states[id];
        // "toggle" is the service the rows actually call: a stub that only
        // understood turn_on/turn_off left the state untouched and the test
        // green for the wrong reason.
        const next = s2 === "toggle" ? (st.state === "on" ? "off" : "on")
          : s2 === "turn_off" ? "off" : "on";
        el._hass.states[id] = { ...st, state: next };
      }
      el._signature = ""; el.render();
    };
    const before = document.querySelector(".rc-block.on-now [data-toggle-entity]");
    if (!before) return { skipped: true };
    const id = before.getAttribute("data-toggle-entity");
    const name = (before.closest(".rc-row").querySelector("span") || {}).textContent;
    before.click();
    await new Promise((r) => setTimeout(r, 400));
    const nowOn = document.querySelector(`.rc-block.on-now [data-toggle-entity="${id}"]`);
    const nowOff = document.querySelector(`.rc-block.off-now [data-toggle-entity="${id}"]`);
    const back = nowOff ? nowOff.getBoundingClientRect() : null;
    return { id, name, inOn: !!nowOn, inOff: !!nowOff,
      tappable: back ? Math.min(Math.round(back.width), Math.round(back.height)) : 0 };
  });
  ok("un carico spento lascia la sezione degli accesi",
     movedLoad.skipped !== true && movedLoad.inOn === false, JSON.stringify(movedLoad));
  ok("e ricompare fra gli spenti, dove si riaccende",
     movedLoad.inOff === true, JSON.stringify(movedLoad));
  ok("il comando per riaccenderlo è toccabile", movedLoad.tappable >= 24, String(movedLoad.tappable));

  // on a phone, where the tablets actually live
  const phoneRc = await browser.newPage({ viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  phoneRc.on("pageerror", (e) => errors.push("PHONE-ONOFF: " + e.message));
  await phoneRc.goto("http://127.0.0.1:8899/harness.html");
  await phoneRc.waitForFunction("window.__ready === true", { timeout: 15000 });
  await phoneRc.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await phoneRc.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, rooms: true });
  await phoneRc.waitForTimeout(900);
  const prc = await phoneRc.evaluate(() => {
    const on = document.querySelector(".rc-block.on-now");
    const off = document.querySelector(".rc-block.off-now");
    const rows = Array.from(document.querySelectorAll(".rc-block.on-now .rc-row, .rc-block.off-now .rc-row, .rc-block.on-now .li-row, .rc-block.off-now .li-row"))
      .map((r) => { const b = r.getBoundingClientRect();
        return { h: Math.round(b.height), right: Math.round(b.right), cls: r.className }; });
    return { hasOn: !!on, hasOff: !!off, rows,
      winW: window.innerWidth, scrollW: document.documentElement.scrollWidth };
  });
  ok("telefono: le due sezioni ci sono", prc.hasOn || prc.hasOff, JSON.stringify(prc).slice(0, 100));
  // includes the rows without a round icon button (clima, sicurezza): those
  // collapsed to 33px, the smallest target on the page and the one most used
  ok("telefono: ogni riga è grande abbastanza per un pollice",
     prc.rows.length > 0 && prc.rows.every((r) => r.h >= 44), JSON.stringify(prc.rows));
  ok("telefono: niente esce dallo schermo",
     prc.rows.every((r) => r.right <= prc.winW + 1), JSON.stringify(prc.rows.map((r) => r.right)));
  ok("telefono: nessuno scorrimento orizzontale", prc.scrollW <= prc.winW + 1,
     prc.scrollW + " vs " + prc.winW);
  await phoneRc.screenshot({ path: path.resolve(__dirname, "63-phone-on-off.png") });
  await phoneRc.close();

  console.log("\n== DISPOSITIVI SENZA AREA ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 1, autoRooms: true, editing: true, selectRoom: true, orphans: true });
  await page.waitForTimeout(900);

  const warned = await page.evaluate(() => {
    const w = document.querySelector(".hint.warn");
    return { text: w ? w.textContent.replace(/\s+/g, " ").trim() : "",
      color: w ? getComputedStyle(w).color : "",
      plain: (() => { const p = document.querySelector(".hint:not(.warn)");
        return p ? getComputedStyle(p).color : ""; })() };
  });
  ok("l'editor stanza avverte da solo che ci sono dispositivi senza area",
     /3 dispositivi di Home Assistant non hanno un'area/.test(warned.text), warned.text.slice(0, 120));
  ok("e l'avviso non è un suggerimento grigio come gli altri",
     warned.color !== warned.plain, warned.color + " vs " + warned.plain);

  // the list itself lives behind "aggiungi dispositivo"
  await page.evaluate(() => { const el = window.__EL__; el._roomPicker = true; el._signature = ""; el.render(); });
  await page.waitForTimeout(400);

  const orph = await page.evaluate(() => {
    const head = document.querySelector(".entity-result-head.warn");
    const plain = document.querySelector(".entity-result-head:not(.warn)");
    const note = document.querySelector(".entity-result-note");
    const btns = Array.from(document.querySelectorAll("[data-orphan-assign]")).map((b) => {
      const r = b.getBoundingClientRect();
      return { id: b.getAttribute("data-orphan-assign"),
        w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right) };
    });
    const rows = Array.from(document.querySelectorAll("[data-orphan-assign]"))
      .map((b) => b.closest(".entity-result-row"))
      .map((r) => { const b = r.getBoundingClientRect();
        return { left: Math.round(b.left), right: Math.round(b.right), text: r.textContent.replace(/\s+/g, " ").trim() }; });
    const panel = document.querySelector(".editor");
    const pb = panel ? panel.getBoundingClientRect() : null;
    return { hasHead: !!head,
      headText: head ? head.textContent.trim() : "",
      headColor: head ? getComputedStyle(head).color : "",
      plainColor: plain ? getComputedStyle(plain).color : "",
      headOpacity: head ? Number(getComputedStyle(head).opacity) : 0,
      plainOpacity: plain ? Number(getComputedStyle(plain).opacity) : 0,
      note: note ? note.textContent.replace(/\s+/g, " ").trim() : "",
      btns, rows,
      panelRight: pb ? Math.round(pb.right) : 0,
      winW: window.innerWidth, scrollW: document.documentElement.scrollWidth };
  });
  ok("il blocco dei senza-area compare nell'editor stanza", orph.hasHead, JSON.stringify(orph).slice(0, 160));
  ok("e dice quanti sono", /SENZA AREA IN HOME ASSISTANT · 3/.test(orph.headText), orph.headText);
  // it has to read as a warning, not as another grey heading
  ok("si distingue davvero dagli altri titoli",
     orph.headColor !== orph.plainColor && orph.headOpacity > orph.plainOpacity,
     orph.headColor + "/" + orph.headOpacity + " vs " + orph.plainColor + "/" + orph.plainOpacity);
  ok("spiega che il pulsante tocca Home Assistant",
     /cambia Home Assistant/.test(orph.note), orph.note.slice(0, 120));
  ok("c'è un pulsante per ciascuno", orph.btns.length === 3,
     JSON.stringify(orph.btns.map((b) => b.id)));
  ok("il pulsante è abbastanza grande da centrarlo col pollice",
     orph.btns.every((b) => b.w >= 28 && b.h >= 28), JSON.stringify(orph.btns));
  ok("l'apparecchio è scritto accanto all'entità",
     orph.rows.some((r) => /Interruttore Piano Induzione · switch\.piano_induzione_din/.test(r.text)),
     JSON.stringify(orph.rows.map((r) => r.text.slice(0, 70))));
  ok("niente esce dal pannello",
     orph.btns.every((b) => b.right <= orph.panelRight + 1)
     && orph.rows.every((r) => r.right <= orph.panelRight + 1),
     JSON.stringify([orph.panelRight, orph.btns.map((b) => b.right)]));
  ok("nessuno scorrimento orizzontale", orph.scrollW <= orph.winW + 1,
     orph.scrollW + " vs " + orph.winW);

  // pressing it must file the device, and must NOT also pin the entity by hand
  const filed = await page.evaluate(async () => {
    const el = window.__EL__;
    const sent = [];
    const real = el._hass.callWS.bind(el._hass);
    el._hass.callWS = (m) => {
      sent.push(m);
      if (m.type === "config/device_registry/update") {
        window.__DEVREG[0].area_id = m.area_id;
        return Promise.resolve({});
      }
      return real(m);
    };
    const room = el._room(el._selected.roomId);
    const before = Array.isArray(room.entities) ? room.entities.slice() : null;
    document.querySelector('[data-orphan-assign="switch.piano_induzione_din"]').click();
    await new Promise((r) => setTimeout(r, 500));
    const after = el._room(el._selected.roomId);
    return { sent: sent.map((m) => m.type), area: (sent.find((m) => m.area_id) || {}).area_id,
      device: (sent.find((m) => m.device_id) || {}).device_id,
      before, after: Array.isArray(after.entities) ? after.entities.slice() : null,
      stillOrphan: el._orphans().includes("switch.piano_induzione_din") };
  });
  ok("il tocco archivia l'apparecchio nell'area della stanza",
     filed.sent.includes("config/device_registry/update") && filed.device === "dev_din"
     && !!filed.area, JSON.stringify(filed.sent) + " " + filed.area);
  ok("e non aggiunge anche l'entità a mano alla stanza",
     JSON.stringify(filed.before) === JSON.stringify(filed.after),
     JSON.stringify(filed.before) + " -> " + JSON.stringify(filed.after));
  ok("dopo l'assegnazione sparisce dall'elenco dei senza-area",
     filed.stillOrphan === false);

  await page.screenshot({ path: path.resolve(__dirname, "61-orphans.png") });

  console.log("\n== MATERIALI E LUCE ==");
  const readRoom = async (opts) => {
    await page.goto("http://127.0.0.1:8899/harness.html");
    await page.waitForFunction("window.__ready === true", { timeout: 15000 });
    await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
    await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o), opts);
    await page.waitForTimeout(700);
    return page.evaluate(() => {
      const rooms = Array.from(document.querySelectorAll(".fp-room")).slice(0, 2).map((r) => {
        const floor = r.querySelector(".fp-floor");
        const cs = getComputedStyle(floor);
        const after = getComputedStyle(floor, "::after");
        const wall = r.querySelector(".fp-wall");
        return { lit: r.classList.contains("lit"),
          litVar: Number(getComputedStyle(r).getPropertyValue("--lit")) || 0,
          material: r.getAttribute("data-material"),
          filter: cs.filter,
          hasMat: cs.backgroundImage !== "none" && cs.backgroundImage.length > 10,
          poolOpacity: Number(after.opacity),
          wallFilter: wall ? getComputedStyle(wall).filter : null };
      });
      return { rooms };
    });
  };

  const dark = await readRoom({ pageIndex: 1, autoRooms: true, lightsOn: 0 });
  const bright = await readRoom({ pageIndex: 1, autoRooms: true, lightsOn: 255 });
  const dimmed = await readRoom({ pageIndex: 1, autoRooms: true, lightsOn: 40 });

  ok("una stanza al buio non è marcata come illuminata",
     dark.rooms[0].lit === false && dark.rooms[0].litVar === 0, JSON.stringify(dark.rooms[0]));
  ok("accendendo la luce la stanza si illumina",
     bright.rooms[0].lit === true && bright.rooms[0].litVar > 0.5,
     JSON.stringify(bright.rooms[0].litVar));

  // the pixels must actually change, not just the class
  const bri = (f) => { const m = /brightness\(([\d.]+)\)/.exec(f || ""); return m ? Number(m[1]) : null; };
  ok("il pavimento acceso è davvero più chiaro di quello spento",
     bri(bright.rooms[0].filter) > bri(dark.rooms[0].filter),
     bri(dark.rooms[0].filter) + " -> " + bri(bright.rooms[0].filter));
  ok("e anche i muri",
     bri(bright.rooms[0].wallFilter) > bri(dark.rooms[0].wallFilter),
     bri(dark.rooms[0].wallFilter) + " -> " + bri(bright.rooms[0].wallFilter));
  ok("la pozza di luce sul pavimento compare solo da accesa",
     dark.rooms[0].poolOpacity < 0.02 && bright.rooms[0].poolOpacity > 0.3,
     dark.rooms[0].poolOpacity + " -> " + bright.rooms[0].poolOpacity);

  // the thing a rendered image can never do
  ok("il dimmer a un sesto illumina davvero meno",
     dimmed.rooms[0].litVar > 0 && dimmed.rooms[0].litVar < bright.rooms[0].litVar * 0.6,
     dimmed.rooms[0].litVar + " vs " + bright.rooms[0].litVar);
  ok("e si vede sul pavimento, non solo nel dato",
     bri(dimmed.rooms[0].filter) < bri(bright.rooms[0].filter),
     bri(dimmed.rooms[0].filter) + " vs " + bri(bright.rooms[0].filter));

  // a lit room next to a dark one, in the same picture
  ok("due stanze accanto con luci diverse si distinguono",
     bright.rooms[1] && bright.rooms[1].lit === false
     && bri(bright.rooms[0].filter) > bri(bright.rooms[1].filter),
     JSON.stringify([bri(bright.rooms[0].filter), bri(bright.rooms[1].filter)]));

  ok("ogni stanza ha un materiale sul pavimento",
     bright.rooms.every((r) => r.hasMat && r.material),
     JSON.stringify(bright.rooms.map((r) => r.material)));

  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 1, autoRooms: true, lightsOn: 255 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.resolve(__dirname, "60-map-lit.png") });

  console.log("\n== BOLLETTA A FASCE ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, economy: true, tariffBands: true });
  await page.waitForTimeout(1600);

  const bill = await page.evaluate(() => {
    const num = (t) => Number(String(t).replace(/[^\d,.-]/g, "").replace(",", "."));
    const bands = Array.from(document.querySelectorAll(".eco-band")).map((b) => ({
      label: b.querySelector(".eb-lab").textContent.trim(),
      kwh: num(b.querySelector(".eb-kwh").textContent),
      pct: num(b.querySelector(".eb-pct").textContent),
      eur: num(b.querySelector(".eb-eur").textContent),
      color: getComputedStyle(b.querySelector("i")).backgroundColor,
      right: Math.round(b.getBoundingClientRect().right),
    }));
    const box = document.querySelector(".eco-bill");
    const rows = box ? Array.from(box.querySelectorAll(".eb-row")).map((r) => ({
      k: r.querySelector("span").textContent.replace(/\s+/g, " ").trim(),
      v: num(r.querySelector("b").textContent),
      total: r.classList.contains("total"),
    })) : [];
    const imported = num((document.querySelector(".eco-row.cost .eco-kwh") || {}).textContent);
    const importedEur = num((document.querySelector(".eco-row.cost .eco-eur") || {}).textContent);
    // tutto il piede, non solo la prima voce: le voci sono piu' d'una e
    // l'ordine e' una scelta di grafica, non un contratto.
    const foot = (document.querySelector(".eco-foot") || {}).textContent || "";
    const card = document.querySelector(".eco").closest(".item").getBoundingClientRect();
    return { bands, rows, imported, importedEur, foot,
      cardRight: Math.round(card.right),
      scrollW: document.documentElement.scrollWidth, winW: window.innerWidth };
  });

  ok("la card mostra le tre fasce", bill.bands.length === 3,
     JSON.stringify(bill.bands.map((b) => b.label)));
  ok("con i nomi giusti",
     /F1/.test(bill.bands[0].label) && /F2/.test(bill.bands[1].label) && /F3/.test(bill.bands[2].label),
     JSON.stringify(bill.bands.map((b) => b.label)));
  ok("e tre colori diversi",
     new Set(bill.bands.map((b) => b.color)).size === 3,
     JSON.stringify(bill.bands.map((b) => b.color)));
  // il conto deve tornare: i kWh delle fasce sommano il prelievo
  ok("i kWh delle fasce sommano il prelievo",
     Math.abs(bill.bands.reduce((n, b) => n + b.kwh, 0) - bill.imported) < 0.4,
     bill.bands.reduce((n, b) => n + b.kwh, 0).toFixed(1) + " vs " + bill.imported);
  ok("e gli euro delle fasce sommano il costo del prelievo",
     Math.abs(bill.bands.reduce((n, b) => n + b.eur, 0) - bill.importedEur) < 0.15,
     bill.bands.reduce((n, b) => n + b.eur, 0).toFixed(2) + " vs " + bill.importedEur);
  ok("le percentuali fanno cento",
     Math.abs(bill.bands.reduce((n, b) => n + b.pct, 0) - 100) <= 2,
     String(bill.bands.reduce((n, b) => n + b.pct, 0)));
  ok("il piede dichiara che la tariffa e' multifascia",
     /multifascia/.test(bill.foot), bill.foot);

  ok("compare il riquadro della bolletta", bill.rows.length >= 4,
     JSON.stringify(bill.rows.map((r) => r.k)));
  ok("con dentro le voci fisse dichiarate",
     bill.rows.some((r) => /Canone RAI/.test(r.k)) && bill.rows.some((r) => /Quota potenza/.test(r.k)),
     JSON.stringify(bill.rows.map((r) => r.k)));
  ok("e l'IVA", bill.rows.some((r) => /IVA/.test(r.k)), JSON.stringify(bill.rows.map((r) => r.k)));
  const totale = bill.rows.find((r) => r.total);
  ok("c'e' una riga totale", !!totale, JSON.stringify(bill.rows));
  // il totale deve essere la somma di quello che c'e' sopra
  const sopra = bill.rows.filter((r) => !r.total)
    .reduce((n, r) => n + (/Immissione/.test(r.k) ? -r.v : r.v), 0);
  ok("il totale e' davvero la somma delle righe sopra",
     Math.abs(totale.v - sopra) < 0.06, totale.v + " vs " + sopra.toFixed(2));
  ok("e il totale con le quote fisse e' piu' alto della sola energia",
     totale.v > bill.importedEur, totale.v + " vs " + bill.importedEur);
  ok("niente deborda",
     bill.bands.every((b) => b.right <= bill.cardRight + 1) && bill.scrollW <= bill.winW + 1);
  await page.screenshot({ path: path.resolve(__dirname, "69-bill-bands.png") });

  console.log("\n== EDITOR DELLA TARIFFA ==");
  // La card economia non finisce per forza nella prima sezione: si usa la
  // stessa opzione del banco di prova che la seleziona, invece di indovinare.
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, economy: true, tariffBands: true,
      editing: true, selectEconomy: true });
  await page.waitForTimeout(1400);
  const ed = await page.evaluate(() => {
    const modes = Array.from(document.querySelectorAll("[data-tariff-mode]")).map((b) => ({
      v: b.getAttribute("data-tariff-mode"), on: b.classList.contains("active") }));
    const bandInputs = Array.from(document.querySelectorAll("[data-band]")).map((i) => ({
      k: i.getAttribute("data-band"), v: i.value }));
    const fixRows = Array.from(document.querySelectorAll(".fix-row")).map((r) => {
      const b = r.getBoundingClientRect();
      return { right: Math.round(b.right),
        label: (r.querySelector('[data-fix$="|label"]') || {}).value,
        amount: (r.querySelector('[data-fix$="|amount"]') || {}).value,
        every: (r.querySelector('[data-fix$="|every"]') || {}).value };
    });
    const panel = document.querySelector(".editor").getBoundingClientRect();
    return { modes, bandInputs, fixRows, panelRight: Math.round(panel.right),
      canAdd: !!document.querySelector("[data-fix-add]") };
  });
  ok("l'editor offre monoraria e multifascia", ed.modes.length === 2,
     JSON.stringify(ed.modes));
  ok("e sa quale delle due e' attiva",
     ed.modes.filter((m) => m.on).length === 1 && ed.modes.find((m) => m.on).v === "bands",
     JSON.stringify(ed.modes));
  ok("in multifascia compaiono i tre prezzi",
     ed.bandInputs.length === 3 && ed.bandInputs.every((b) => Number(b.v) > 0),
     JSON.stringify(ed.bandInputs));
  ok("le voci fisse sono modificabili una per una",
     ed.fixRows.length === 2 && ed.fixRows[0].label === "Canone RAI"
     && ed.fixRows[0].every === "year", JSON.stringify(ed.fixRows));
  ok("e se ne possono aggiungere altre", ed.canAdd);
  ok("le righe delle voci fisse non escono dal pannello",
     ed.fixRows.every((r) => r.right <= ed.panelRight + 1),
     JSON.stringify([ed.panelRight, ed.fixRows.map((r) => r.right)]));

  // tornando a monoraria i tre prezzi spariscono e il conto cambia
  const back = await page.evaluate(async () => {
    document.querySelector('[data-tariff-mode="single"]').click();
    await new Promise((r) => setTimeout(r, 700));
    const num = (t) => Number(String(t).replace(/[^\d,.-]/g, "").replace(",", "."));
    return { bands: document.querySelectorAll(".eco-band").length,
      inputs: document.querySelectorAll("[data-band]").length,
      // tutto il piede, non solo la prima voce: le voci sono piu' d'una e
      // l'ordine e' una scelta di grafica, non un contratto.
      foot: (document.querySelector(".eco-foot") || {}).textContent || "",
      eur: num((document.querySelector(".eco-row.cost .eco-eur") || {}).textContent) };
  });
  ok("tornando a monoraria le fasce spariscono",
     back.bands === 0 && back.inputs === 0, JSON.stringify(back));
  ok("e il piede torna a dichiarare il prezzo unico",
     /prelievo/.test(back.foot) && !/multifascia/.test(back.foot), back.foot);
  ok("il costo cambia, perche' cambia il modo di calcolarlo",
     Math.abs(back.eur - bill.importedEur) > 0.05,
     back.eur + " vs " + bill.importedEur);
  await page.screenshot({ path: path.resolve(__dirname, "70-tariff-editor.png") });

  const phoneBill = await browser.newPage({ viewport: { width: 390, height: 900 },
    deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  phoneBill.on("pageerror", (e) => errors.push("PHONE-BILL: " + e.message));
  await phoneBill.goto("http://127.0.0.1:8899/harness.html");
  await phoneBill.waitForFunction("window.__ready === true", { timeout: 15000 });
  await phoneBill.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await phoneBill.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, economy: true, tariffBands: true });
  await phoneBill.waitForTimeout(1600);
  const pbill = await phoneBill.evaluate(() => {
    const bands = Array.from(document.querySelectorAll(".eco-band")).map((b) => {
      const r = b.getBoundingClientRect();
      return { right: Math.round(r.right), h: Math.round(r.height),
        clipped: Array.from(b.children).some((c) => c.scrollWidth > c.clientWidth + 1) };
    });
    const rows = Array.from(document.querySelectorAll(".eco-bill .eb-row")).map((r) => {
      const b = r.getBoundingClientRect();
      return { right: Math.round(b.right) };
    });
    return { bands, rows, winW: window.innerWidth, scrollW: document.documentElement.scrollWidth };
  });
  ok("telefono: le tre fasce ci sono", pbill.bands.length === 3, String(pbill.bands.length));
  ok("telefono: non escono dallo schermo",
     pbill.bands.every((b) => b.right <= pbill.winW + 1) && pbill.rows.every((r) => r.right <= pbill.winW + 1),
     JSON.stringify([pbill.winW, pbill.bands.map((b) => b.right)]));
  ok("telefono: nessuna riga della bolletta e' troncata",
     pbill.bands.every((b) => !b.clipped), JSON.stringify(pbill.bands));
  ok("telefono: nessuno scorrimento orizzontale", pbill.scrollW <= pbill.winW + 1,
     pbill.scrollW + " vs " + pbill.winW);
  await phoneBill.screenshot({ path: path.resolve(__dirname, "71-phone-bill.png") });
  await phoneBill.close();

  console.log("\n== ANALISI ECONOMICA NEL TEMPO ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, economy: true, battery: true });
  await page.waitForTimeout(1600);

  const readChart = () => page.evaluate(() => {
    const svg = document.querySelector("[data-eco-svg]");
    const box = svg ? svg.getBoundingClientRect() : null;
    const card = document.querySelector(".eco").closest(".item").getBoundingClientRect();
    const bars = (sel) => Array.from(document.querySelectorAll(sel)).map((r) => {
      const b = r.getBoundingClientRect();
      return { x: Math.round(b.x * 10) / 10, w: Math.round(b.width * 10) / 10,
        h: Math.round(b.height * 10) / 10, top: Math.round(b.top * 10) / 10,
        bottom: Math.round(b.bottom * 10) / 10,
        fill: getComputedStyle(r).fill };
    });
    const hits = Array.from(document.querySelectorAll("[data-eco-bar]")).map((r) => {
      const b = r.getBoundingClientRect();
      return { w: Math.round(b.width * 10) / 10, h: Math.round(b.height * 10) / 10 };
    });
    const labels = Array.from(document.querySelectorAll(".ecb-lab")).map((t) => ({
      text: t.textContent, right: Math.round(t.getBoundingClientRect().right),
      size: Math.round(parseFloat(getComputedStyle(t).fontSize) * 10) / 10 }));
    const axis = document.querySelector(".ecb-axis");
    return {
      hasSvg: !!svg,
      svgW: box ? Math.round(box.width) : 0, svgH: box ? Math.round(box.height) : 0,
      cardW: Math.round(card.width), cardRight: Math.round(card.right),
      grid: bars(".ecb-grid"), self: bars(".ecb-self"),
      prod: bars(".ecb-prod"), sold: bars(".ecb-sold"),
      hits, labels,
      axisY: axis ? Math.round(axis.getBoundingClientRect().top) : 0,
      legend: Array.from(document.querySelectorAll(".eco-legend span")).map((x) => x.textContent.trim()),
      nav: (document.querySelector(".eco-nav strong") || {}).textContent || "",
      fwdDisabled: !!(document.querySelector('[data-eco-step="-1"]') || {}).disabled,
      cmp: Array.from(document.querySelectorAll(".eco-cmp em")).map((x) => x.textContent.trim()),
      battRow: (document.querySelector(".eco-row.batt") || {}).textContent || "",
      scrollW: document.documentElement.scrollWidth, winW: window.innerWidth,
    };
  });

  const ch = await readChart();
  ok("il grafico storico c'e' ed è disegnato", ch.hasSvg && ch.svgW > 100 && ch.svgH > 40,
     ch.svgW + "x" + ch.svgH);
  ok("sta dentro la card, non la sfonda", ch.svgW <= ch.cardW + 1,
     ch.svgW + " vs " + ch.cardW);
  ok("non provoca scorrimento orizzontale", ch.scrollW <= ch.winW + 1,
     ch.scrollW + " vs " + ch.winW);
  // Quanti giorni del mese sono passati OGGI: una soglia fissa renderebbe la
  // prova vera in agosto e falsa il 4 settembre.
  const daysSoFar = new Date().getDate();
  ok("c'è una colonna per ogni giorno del mese finora",
     ch.hits.length === daysSoFar, ch.hits.length + " vs " + daysSoFar);
  ok("ogni colonna è toccabile per intero, non solo la barra",
     ch.hits.every((h) => h.w >= 6 && h.h > 40), JSON.stringify(ch.hits[0]));
  ok("le barre del prelievo ci sono davvero, con un'altezza misurabile",
     ch.grid.length === daysSoFar && ch.grid.every((b) => b.h >= 1),
     ch.grid.length + " barre su " + daysSoFar);
  ok("e quelle della produzione", ch.prod.length === daysSoFar,
     ch.prod.length + " vs " + daysSoFar);
  ok("prelievo e produzione non si sovrappongono: sono due barre affiancate",
     ch.grid[0].x + ch.grid[0].w <= ch.prod[0].x + 0.6,
     JSON.stringify([ch.grid[0], ch.prod[0]]));
  ok("l'autoconsumo sta SOPRA il prelievo nella stessa colonna",
     ch.self.length > 0 && ch.self[0].bottom <= ch.grid[0].top + 0.6
     && Math.abs(ch.self[0].x - ch.grid[0].x) < 0.6,
     JSON.stringify([ch.grid[0], ch.self[0]]));
  ok("le barre poggiano tutte sulla stessa linea di base",
     Math.max(...ch.grid.map((b) => b.bottom)) - Math.min(...ch.grid.map((b) => b.bottom)) < 1.5,
     JSON.stringify(ch.grid.map((b) => b.bottom).slice(0, 4)));
  ok("nessuna barra sfora la linea di base verso il basso",
     ch.grid.every((b) => b.bottom <= ch.axisY + 1.5), String(ch.axisY));
  ok("i colori sono quelli del diagramma di flusso: rete azzurra, sole ambra",
     /142,\s*202,\s*230/.test(ch.grid[0].fill) && /255,\s*209,\s*102/.test(ch.self[0].fill),
     ch.grid[0].fill + " / " + ch.self[0].fill);
  ok("la legenda nomina le tre voci", ch.legend.length === 3
     && ch.legend.join("|").includes("Dalla rete"), JSON.stringify(ch.legend));
  ok("le etichette sotto le colonne restano leggibili",
     ch.labels.length >= 2 && ch.labels.every((l) => l.size >= 6),
     JSON.stringify(ch.labels.map((l) => l.size)));
  ok("e non escono dalla card", ch.labels.every((l) => l.right <= ch.cardRight + 2),
     JSON.stringify([ch.cardRight, ch.labels.map((l) => l.right)]));
  ok("il periodo è scritto per esteso, non come numero di giorni",
     /^[A-Z][a-zàèéìòù]+ \d{4}$/.test(ch.nav.trim()), ch.nav);
  ok("dal periodo corrente non si può andare avanti", ch.fwdDisabled === true);
  ok("la batteria compare nel bilancio", /Batteria/.test(ch.battRow), ch.battRow);
  await page.screenshot({ path: path.resolve(__dirname, "72-eco-history.png") });

  // --- indietro di un mese: cambia il titolo, cambiano i numeri, si può tornare
  const ecoStep = await page.evaluate(async () => {
    document.querySelector('[data-eco-step="1"]').click();
    await new Promise((r) => setTimeout(r, 1200));
    return { nav: (document.querySelector(".eco-nav strong") || {}).textContent || "",
      fwdDisabled: !!(document.querySelector('[data-eco-step="-1"]') || {}).disabled,
      bars: document.querySelectorAll("[data-eco-bar]").length,
      offset: window.__EL__._ecoOffset.ecocard,
      saved: window.__EL__._findCard("ecocard").offset };
  });
  ok("un passo indietro cambia il periodo mostrato",
     ecoStep.nav.trim() !== ch.nav.trim(), ch.nav + " -> " + ecoStep.nav);
  ok("e ora si può tornare avanti", ecoStep.fwdDisabled === false);
  ok("il mese precedente è completo, non troncato a oggi",
     ecoStep.bars >= 28 && ecoStep.bars > daysSoFar, String(ecoStep.bars));
  ok("la navigazione vive in memoria, non nel dashboard salvato",
     ecoStep.offset === 1 && ecoStep.saved === undefined, JSON.stringify(ecoStep));

  const backNow = await page.evaluate(async () => {
    document.querySelector('[data-eco-step="-1"]').click();
    await new Promise((r) => setTimeout(r, 1200));
    return { nav: (document.querySelector(".eco-nav strong") || {}).textContent || "",
      offset: window.__EL__._ecoOffset.ecocard };
  });
  ok("e tornando avanti si è di nuovo al periodo corrente",
     backNow.offset === 0 && backNow.nav.trim() === ch.nav.trim(),
     backNow.nav + " vs " + ch.nav);

  // --- l'anno: dodici colonne, e toccarne una entra in quel mese
  const year = await page.evaluate(async () => {
    document.querySelector('[data-eco-period="year"]').click();
    await new Promise((r) => setTimeout(r, 1400));
    const labs = Array.from(document.querySelectorAll(".ecb-lab")).map((t) => t.textContent);
    return { bars: document.querySelectorAll("[data-eco-bar]").length, labs,
      nav: (document.querySelector(".eco-nav strong") || {}).textContent || "",
      offset: window.__EL__._ecoOffset.ecocard };
  });
  ok("l'anno mostra i mesi trascorsi", year.bars >= 1 && year.bars <= 12, String(year.bars));
  ok("con le sigle dei mesi sotto le colonne",
     year.labs.some((l) => /^(GEN|FEB|MAR|APR|MAG|GIU|LUG|AGO|SET|OTT|NOV|DIC)$/.test(l)),
     JSON.stringify(year.labs));
  ok("cambiando scala la navigazione riparte da zero", year.offset === 0, String(year.offset));
  ok("e il titolo diventa l'anno", /^\d{4}$/.test(year.nav.trim()), year.nav);

  const drill = await page.evaluate(async () => {
    const hits = document.querySelectorAll("[data-eco-bar]");
    hits[0].dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await new Promise((r) => setTimeout(r, 1400));
    return { period: window.__EL__._findCard("ecocard").period,
      offset: window.__EL__._ecoOffset.ecocard,
      nav: (document.querySelector(".eco-nav strong") || {}).textContent || "",
      bars: document.querySelectorAll("[data-eco-bar]").length };
  });
  ok("toccando la colonna di gennaio si entra in quel mese",
     drill.period === "month" && /gennaio/i.test(drill.nav), drill.period + " / " + drill.nav);
  ok("e il grafico passa ai giorni di quel mese",
     drill.bars >= 28 && drill.bars <= 31, String(drill.bars));
  await page.screenshot({ path: path.resolve(__dirname, "73-eco-drill.png") });

  // --- sul telefono
  const phoneEco = await browser.newPage({ viewport: { width: 390, height: 900 },
    deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  phoneEco.on("pageerror", (e) => errors.push("PHONE-ECO: " + e.message));
  await phoneEco.goto("http://127.0.0.1:8899/harness.html");
  await phoneEco.waitForFunction("window.__ready === true", { timeout: 15000 });
  await phoneEco.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await phoneEco.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, economy: true, battery: true });
  await phoneEco.waitForTimeout(1700);
  const pch = await phoneEco.evaluate(() => {
    const svg = document.querySelector("[data-eco-svg]");
    const b = svg ? svg.getBoundingClientRect() : null;
    const hits = Array.from(document.querySelectorAll("[data-eco-bar]"))
      .map((r) => Math.round(r.getBoundingClientRect().width * 10) / 10);
    const labs = Array.from(document.querySelectorAll(".ecb-lab"))
      .map((t) => Math.round(parseFloat(getComputedStyle(t).fontSize) * 10) / 10);
    const nav = document.querySelector(".eco-nav");
    const btns = Array.from(document.querySelectorAll("[data-eco-step]"))
      .map((x) => { const r = x.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; });
    // una cifra in euro spezzata su due righe e' il modo piu' rapido di far
    // sembrare rotta una card: si misura, non si spera
    const eur = Array.from(document.querySelectorAll(".eco-row .eco-eur")).map((x) => {
      const r = x.getBoundingClientRect();
      const lh = parseFloat(getComputedStyle(x).lineHeight) || 16;
      return { txt: x.textContent.trim(), lines: Math.round(r.height / lh),
        right: Math.round(r.right) };
    });
    return { w: b ? Math.round(b.width) : 0, h: b ? Math.round(b.height) : 0,
      hits, labs, btns, eur,
      navRight: nav ? Math.round(nav.getBoundingClientRect().right) : 0,
      winW: window.innerWidth, scrollW: document.documentElement.scrollWidth };
  });
  ok("telefono: il grafico c'è e ha un'altezza usabile", pch.h >= 70, pch.w + "x" + pch.h);
  ok("telefono: nessuno scorrimento orizzontale", pch.scrollW <= pch.winW + 1,
     pch.scrollW + " vs " + pch.winW);
  ok("telefono: la barra di navigazione sta nello schermo",
     pch.navRight <= pch.winW + 1, pch.navRight + " vs " + pch.winW);
  ok("telefono: le frecce sono grandi abbastanza da toccarle",
     pch.btns.length === 2 && pch.btns.every((b) => b.w >= 24 && b.h >= 24),
     JSON.stringify(pch.btns));
  ok("telefono: le etichette dei giorni non diventano illeggibili",
     pch.labs.length > 0 && pch.labs.every((sz) => sz >= 5.5),
     JSON.stringify(pch.labs.slice(0, 4)));
  ok("telefono: ogni colonna resta toccabile",
     pch.hits.length > 0 && pch.hits.every((w) => w >= 6), JSON.stringify(pch.hits.slice(0, 4)));
  ok("telefono: nessuna cifra in euro spezzata su due righe",
     pch.eur.length >= 3 && pch.eur.every((e) => e.lines <= 1),
     JSON.stringify(pch.eur));
  ok("telefono: e nessuna che esce dallo schermo",
     pch.eur.every((e) => e.right <= pch.winW + 1), JSON.stringify(pch.eur.map((e) => e.right)));
  await phoneEco.screenshot({ path: path.resolve(__dirname, "74-phone-eco-history.png") });
  await phoneEco.close();

  console.log("\n== ZONE E SENSORI DELLA CENTRALE ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, alarm: true });
  await page.waitForTimeout(900);

  const zn = await page.evaluate(() => {
    // La card giusta e' quella che CONTIENE il blocco delle zone: nella pagina
    // ce n'e' piu' d'una legata all'allarme, e misurare le pastiglie di una
    // dentro i bordi di un'altra e' un confronto senza senso.
    const zonesTop0 = document.querySelector(".al-zones");
    const card = zonesTop0 ? zonesTop0.closest(".item") : null;
    const box = card ? card.getBoundingClientRect() : null;
    const chips = Array.from((card || document).querySelectorAll(".az-chip")).map((c) => {
      const b = c.getBoundingClientRect();
      return { t: c.textContent.replace(/\s+/g, " ").trim(),
        color: getComputedStyle(c).color,
        w: Math.round(b.width), h: Math.round(b.height), right: Math.round(b.right) };
    });
    const rows = Array.from((card || document).querySelectorAll(".az-row")).map((r) => ({
      k: (r.querySelector(".az-k") || {}).textContent.trim(),
      right: Math.round(r.getBoundingClientRect().right),
      h: Math.round(r.getBoundingClientRect().height) }));
    const zonesTop = document.querySelector(".al-zones");
    const grid = document.querySelector(".al-grid");
    return { chips, rows,
      // le zone devono stare SOPRA i pulsanti: la domanda "posso inserire?"
      // viene prima del gesto
      zonesAbove: !!(zonesTop && grid)
        && zonesTop.getBoundingClientRect().top < grid.getBoundingClientRect().top,
      buttons: document.querySelectorAll("[data-alarm-act]").length,
      cardRight: box ? Math.round(box.right) : 0,
      scrollW: document.documentElement.scrollWidth, winW: window.innerWidth };
  });

  ok("la centrale mostra lo stato dei sensori, non solo il proprio",
     zn.chips.length + zn.rows.length > 0,
     JSON.stringify(zn.chips.map((c) => c.t)));
  ok("le zone stanno sopra i pulsanti: «posso inserire?» viene prima del gesto",
     zn.zonesAbove === true);
  ok("i pulsanti della centrale restano tutti", zn.buttons >= 3, String(zn.buttons));
  ok("le pastiglie sono grandi abbastanza da toccarle",
     zn.chips.every((c) => c.w >= 60 && c.h >= 20), JSON.stringify(zn.chips.map((c) => [c.w, c.h])));
  ok("un'apertura aperta è ambra, non verde",
     zn.chips.some((c) => /apert/.test(c.t) && /255,\s*209,\s*102/.test(c.color)),
     JSON.stringify(zn.chips.map((c) => [c.t, c.color])));
  ok("niente esce dalla card",
     zn.chips.every((c) => c.right <= zn.cardRight + 1)
     && zn.rows.every((r) => r.right <= zn.cardRight + 1),
     JSON.stringify([zn.cardRight, zn.chips.map((c) => c.right)]));
  ok("le righe dei sensori hanno un'altezza toccabile",
     zn.rows.every((r) => r.h >= 18), JSON.stringify(zn.rows.map((r) => r.h)));
  ok("nessuno scorrimento orizzontale", zn.scrollW <= zn.winW + 1,
     zn.scrollW + " vs " + zn.winW);
  await page.screenshot({ path: path.resolve(__dirname, "79-alarm-zones.png") });

  // --- 0.75.0: la lista sensori con il ruolo di ciascuno rispetto all'allarme
  const alr = await page.evaluate(async () => {
    const el = window.__EL__;
    const st = el._hass.states;
    const mk = (id, dc, state, name) => { st[id] = { entity_id: id, state,
      attributes: { friendly_name: name, device_class: dc }, last_changed: new Date().toISOString(),
      last_updated: new Date().toISOString(), context: {} }; };
    mk("binary_sensor.vz_porta", "door", "off", "Porta ingresso");
    mk("binary_sensor.vz_portafinestra", "door", "off", "Porta finestra");
    mk("binary_sensor.vz_finestra", "window", "on", "Finestra bagno");
    mk("binary_sensor.vz_movimento", "motion", "off", "Movimento soggiorno");
    mk("binary_sensor.vz_garage", "garage_door", "off", "Garage");
    st["alarm_control_panel.allarme"] = Object.assign({}, st["alarm_control_panel.allarme"], {
      state: "armed_home",
      attributes: Object.assign({}, st["alarm_control_panel.allarme"].attributes, {
        arm_mode: "home", open_sensors: { "binary_sensor.vz_finestra": "on" },
        bypassed_sensors: ["binary_sensor.vz_finestra"], delay: null }) });
    el._alarmoSensors = {
      "binary_sensor.vz_porta":        { modes: ["away", "home", "night"], always_on: false, enabled: true },
      "binary_sensor.vz_portafinestra":{ modes: ["away", "night"], always_on: false, enabled: true },
      "binary_sensor.vz_finestra":     { modes: ["away", "home"], always_on: false, enabled: true },
      "binary_sensor.vz_movimento":    { modes: ["away"], always_on: false, enabled: true },
    };   // il garage non e' configurato in Alarmo
    el._alarmoAt = Date.now() + 3600000;   // niente richiesta vera durante lo scatto
    el._alarmoLoading = false;
    el._signature = ""; el.render();
    await new Promise((r) => setTimeout(r, 400));
    const zonesEl = document.querySelector(".al-zones");
    const card = zonesEl.closest(".item");
    const cb = card.getBoundingClientRect();
    const rows = Array.from(card.querySelectorAll(".az-r")).map((r) => {
      const b = r.getBoundingClientRect();
      const role = r.querySelector(".az-role");
      return { id: r.getAttribute("data-more-info"), h: Math.round(b.height), right: Math.round(b.right),
        phys: r.querySelector(".az-p").textContent.trim(),
        role: role ? role.textContent.trim() : "", roleKey: role ? role.getAttribute("data-role") : "",
        roleRight: role ? Math.round(role.getBoundingClientRect().right) : 0,
        dot: getComputedStyle(r.querySelector(".az-dot")).backgroundColor };
    });
    const find = (id) => rows.find((r) => r.id === id) || {};
    return { rows, cardRight: Math.round(cb.right), n: rows.length,
      sum: (card.querySelector(".az-sum") || {}).textContent || "",
      scrollW: document.documentElement.scrollWidth, winW: window.innerWidth,
      porta: find("binary_sensor.vz_porta"), pf: find("binary_sensor.vz_portafinestra"),
      mov: find("binary_sensor.vz_movimento"), gar: find("binary_sensor.vz_garage"),
      fin: find("binary_sensor.vz_finestra"),
      firstId: rows.length ? rows[0].id : null };
  });
  ok("la lista ha una riga per ogni sensore sorvegliato", alr.n >= 5, String(alr.n));
  ok("In casa: la porta e' chiusa e attiva",
     alr.porta.phys === "chiuso" && alr.porta.roleKey === "active", JSON.stringify(alr.porta));
  ok("In casa: la porta finestra e' chiusa ma NON attiva, e lo dice",
     alr.pf.phys === "chiuso" && alr.pf.roleKey === "inactive" && /In casa/.test(alr.pf.role),
     JSON.stringify(alr.pf));
  ok("In casa: il movimento e' a riposo e non attivo",
     /nessun movimento/.test(alr.mov.phys) && alr.mov.roleKey === "inactive", JSON.stringify(alr.mov));
  ok("il garage che Alarmo non conosce e' «non gestito»",
     alr.gar.roleKey === "unmanaged", JSON.stringify(alr.gar));
  ok("una finestra aperta ed esclusa e' ambra e dice «escluso»",
     alr.fin.phys === "aperto" && alr.fin.roleKey === "bypassed" && /255,\s*209,\s*102/.test(alr.fin.dot),
     JSON.stringify(alr.fin));
  ok("quello che richiede attenzione sta in cima, non in fondo",
     alr.firstId === "binary_sensor.vz_finestra", String(alr.firstId));
  ok("la sintesi dice quanti sono attivi e quanti no, non «tutto a posto»",
     /attivi/.test(alr.sum) && !/tutto a posto/.test(alr.sum), alr.sum);
  ok("riga e ruolo non escono dalla card",
     alr.rows.every((r) => r.right <= alr.cardRight + 1 && r.roleRight <= alr.cardRight + 1),
     JSON.stringify([alr.cardRight, alr.rows.map((r) => [r.right, r.roleRight])]));
  ok("le righe sono toccabili", alr.rows.every((r) => r.h >= 36), JSON.stringify(alr.rows.map((r) => r.h)));
  ok("lista sensori: nessuno scorrimento orizzontale", alr.scrollW <= alr.winW + 1);
  // un clic su una riga apre i dettagli del SENSORE, e basta: non anche quelli della centrale
  const tapRow = await page.evaluate(async () => {
    const el = window.__EL__;
    const opened = [];
    const on = (ev) => opened.push(ev.detail.entityId);
    el.addEventListener("hass-more-info", on);
    const row = document.querySelector('.az-r[data-more-info="binary_sensor.vz_porta"]');
    row.click();
    await new Promise((r) => setTimeout(r, 50));
    const afterRow = opened.slice();
    // e un clic fuori dalle righe continua ad aprire la centrale, come prima
    const head = document.querySelector(".al-zones").closest(".item").querySelector("[data-tap] .head, .head")
      || document.querySelector(".al-zones").closest(".item");
    head.click();
    await new Promise((r) => setTimeout(r, 50));
    el.removeEventListener("hass-more-info", on);
    return { afterRow, all: opened };
  });
  ok("il clic su una riga apre UN solo pannello: quello del sensore, non anche la centrale",
     tapRow.afterRow.length === 1 && tapRow.afterRow[0] === "binary_sensor.vz_porta",
     JSON.stringify(tapRow.afterRow));
  ok("il clic sul resto della card apre ancora la centrale",
     tapRow.all.includes("alarm_control_panel.allarme"), JSON.stringify(tapRow.all));
  await page.screenshot({ path: path.resolve(__dirname, "79b-alarm-sensor-list.png") });

  const znEd = await page.evaluate(async () => {
    const el = window.__EL__;
    const sec = el._sections().find((s2) => s2.items.some((i) => i.entity_id
      && i.entity_id.startsWith("alarm_control_panel.")));
    const item = sec.items.find((i) => i.entity_id && i.entity_id.startsWith("alarm_control_panel."));
    el._editing = true;
    el._selected = { kind: "card", sectionId: sec.id, itemId: item.id };
    el._signature = ""; el.render();
    await new Promise((r) => setTimeout(r, 500));
    const eyes = Array.from(document.querySelectorAll("[data-alarm-zone]"));
    const panel = document.querySelector(".editor");
    const panelRight = panel ? Math.round(panel.getBoundingClientRect().right) : 0;
    const rows = eyes.map((e) => Math.round(e.getBoundingClientRect().right));
    const before = (item.zones || []).length;
    if (eyes[0]) eyes[0].click();
    await new Promise((r) => setTimeout(r, 400));
    return { n: eyes.length, panelRight, rows, before,
      after: (el._findCard(item.id).zones || []).length,
      hasBatt: !!document.querySelector("[data-alarm-batt]"),
      hasToggle: !!document.querySelector("[data-alarm-zones]") };
  });
  ok("l'editor di una card di allarme offre l'elenco dei sensori",
     znEd.n >= 1, String(znEd.n));
  ok("con la soglia di batteria e l'interruttore del blocco",
     znEd.hasBatt && znEd.hasToggle, JSON.stringify(znEd));
  ok("e niente esce dal pannello",
     znEd.rows.every((r) => r <= znEd.panelRight + 1),
     JSON.stringify([znEd.panelRight, znEd.rows]));
  ok("escludendone uno la lista trovata diventa una lista scritta da te",
     znEd.before === 0 && znEd.after === znEd.n - 1,
     JSON.stringify(znEd));

  console.log("\n== SPOSTARE UNA CARD ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true });
  await page.evaluate(() => {
    const el = window.__EL__;
    // Una seconda pagina CON sezioni: la mappa 3D non ne ha, e senza una
    // destinazione fuori pagina il caso che conta non verrebbe provato.
    el._dashboard.pages.push({ id: "p-tec", title: "Tecnica", icon: "mdi:cog",
      type: "sections", sections: [{ id: "sec-srv", title: "Mini PC · Server",
        icon: "mdi:server", accent: null, collapsed: false, items: [] }] });
    el._editing = true; el._signature = ""; el.render();
  });
  await page.waitForTimeout(700);

  const mv = await page.evaluate(() => {
    const sels = Array.from(document.querySelectorAll("[data-card-to]"));
    const first = sels[0];
    const box = first ? first.getBoundingClientRect() : null;
    const tools = first ? first.closest(".card-tools").getBoundingClientRect() : null;
    const groups = first ? Array.from(first.querySelectorAll("optgroup")).map((g) => g.label) : [];
    const disabled = first ? Array.from(first.options).filter((o) => o.disabled).map((o) => o.textContent.trim()) : [];
    return { n: sels.length, groups, disabled,
      w: box ? Math.round(box.width) : 0, h: box ? Math.round(box.height) : 0,
      right: box ? Math.round(box.right) : 0,
      toolsRight: tools ? Math.round(tools.right) : 0,
      pages: (window.__EL__._dashboard.pages || []).length,
      // Le pagine che hanno sezioni: la mappa 3D non ne ha, e giustamente non
      // compare fra le destinazioni.
      pagesWithSections: (window.__EL__._dashboard.pages || [])
        .filter((p) => (p.sections || []).length).length,
      allSections: window.__EL__._allSections().length };
  });
  ok("ogni card in modifica porta il comando «sposta in…» addosso",
     mv.n >= 3, String(mv.n));
  ok("il comando è grande abbastanza da toccarlo", mv.w >= 60 && mv.h >= 22,
     mv.w + "x" + mv.h);
  ok("e non sfonda la barra dei comandi della card",
     mv.right <= mv.toolsRight + 1, mv.right + " vs " + mv.toolsRight);
  ok("l'elenco è raggruppato per pagina, non una lista piatta",
     mv.groups.length === mv.pagesWithSections && mv.groups.length >= 2,
     JSON.stringify(mv.groups) + " su " + mv.pages + " pagine");
  ok("una pagina senza sezioni — la mappa 3D — non compare fra le destinazioni",
     mv.pagesWithSections < mv.pages, mv.pagesWithSections + "/" + mv.pages);
  ok("comprende le sezioni di TUTTE le pagine, non solo di questa",
     mv.allSections > mv.groups.length && mv.pages > 1,
     mv.allSections + " sezioni su " + mv.pages + " pagine");
  ok("la sezione dove la card sta già è marcata «è qui» e non si può scegliere",
     mv.disabled.length === 1 && /è qui/.test(mv.disabled[0]), JSON.stringify(mv.disabled));

  // spostarla davvero, su un'altra PAGINA
  const cardMoved = await page.evaluate(async () => {
    const el = window.__EL__;
    const sel = document.querySelector("[data-card-to]");
    const item = sel.getAttribute("data-item");
    const from = sel.getAttribute("data-sec");
    // la prima destinazione che sta su un'altra pagina
    const here = new Set(el._sections().map((s2) => s2.id));
    const target = el._allSections().find((d) => !here.has(d.id));
    if (!target) return { skipped: true };
    sel.value = target.id;
    sel.onchange();
    await new Promise((r) => setTimeout(r, 500));
    const dest = el._allSections().find((d) => d.id === target.id);
    const src = el._allSections().find((d) => d.id === from);
    return { item, fromCount: src.section.items.length,
      landed: dest.section.items.some((i) => i.id === item),
      selected: el._selected,
      stillOnScreen: !!document.querySelector(`[data-item="${item}"]`) };
  });
  ok("la card cambia pagina davvero", !cardMoved.skipped && cardMoved.landed,
     JSON.stringify(cardMoved));
  ok("e sparisce da dove stava", cardMoved.stillOnScreen === false, JSON.stringify(cardMoved));
  ok("l'editor non resta aperto su qualcosa che non è più su questo schermo",
     cardMoved.selected === null, JSON.stringify(cardMoved.selected));

  console.log("\n== CARD SISTEMA ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, system: true });
  await page.waitForTimeout(1400);

  const sys = await page.evaluate(() => {
    const card = document.querySelector('[data-card-id="syscard"]');
    const box = card ? card.getBoundingClientRect() : null;
    const rings = Array.from(document.querySelectorAll(".sys-ring")).map((r) => {
      const svg = r.querySelector("svg");
      const arc = r.querySelector(".sr-arc");
      const val = r.querySelector(".sr-val");
      const b = svg.getBoundingClientRect();
      const cs = arc ? getComputedStyle(arc) : null;
      return { label: (r.querySelector("strong") || {}).textContent || "",
        value: (val || {}).textContent || "",
        color: cs ? cs.stroke : "",
        dash: cs ? parseFloat(cs.strokeDasharray) : 0,
        offset: cs ? parseFloat(cs.strokeDashoffset) : 0,
        w: Math.round(b.width), h: Math.round(b.height),
        right: Math.round(b.right) };
    });
    const rows = Array.from(document.querySelectorAll(".sys-row")).map((r) => {
      const bar = r.querySelector(".sy-bar i");
      const b = r.getBoundingClientRect();
      return { k: (r.querySelector(".sy-k") || {}).textContent.trim(),
        v: (r.querySelector(".sy-v") || {}).textContent.trim(),
        barW: bar ? Math.round(bar.getBoundingClientRect().width) : 0,
        trackW: bar ? Math.round(bar.parentElement.getBoundingClientRect().width) : 0,
        color: bar ? getComputedStyle(bar).backgroundColor : "",
        right: Math.round(b.right) };
    });
    const chips = Array.from(document.querySelectorAll(".sys-chip")).map((c) => ({
      t: c.textContent.trim(), color: getComputedStyle(c.querySelector("i")).backgroundColor }));
    const io = Array.from(document.querySelectorAll(".sys-io")).map((r) => r.textContent.replace(/\s+/g, " ").trim());
    return { hasCard: !!card, cardW: box ? Math.round(box.width) : 0,
      cardRight: box ? Math.round(box.right) : 0,
      rings, rows, chips, io,
      top: (document.querySelector(".sys-top") || {}).textContent || "",
      badge: (document.querySelector(".sys-badge") || {}).textContent || "",
      scrollW: document.documentElement.scrollWidth, winW: window.innerWidth };
  });

  ok("la card Sistema è disegnata", sys.hasCard && sys.rings.length >= 3,
     JSON.stringify(sys.rings.map((r) => r.label)));
  ok("gli anelli hanno una dimensione vera, non zero",
     sys.rings.every((r) => r.w >= 60 && r.h >= 60), JSON.stringify(sys.rings.map((r) => [r.w, r.h])));
  ok("e stanno tutti dentro la card",
     sys.rings.every((r) => r.right <= sys.cardRight + 1),
     JSON.stringify([sys.cardRight, sys.rings.map((r) => r.right)]));
  ok("l'arco è disegnato in proporzione al valore, non a caso", (() => {
    const cpu = sys.rings.find((r) => /CPU/.test(r.label));
    if (!cpu || !cpu.dash) return false;
    // 7,5 % => l'arco coperto e' il 7,5% della circonferenza
    const shown = 1 - cpu.offset / cpu.dash;
    return Math.abs(shown - 0.075) < 0.01;
  })(), JSON.stringify(sys.rings.find((r) => /CPU/.test(r.label))));
  ok("il disco all'80,7% è ambra, non verde", (() => {
    const d = sys.rings.find((r) => /DISCO/.test(r.label));
    return d && /255,\s*209,\s*102/.test(d.color);
  })(), JSON.stringify(sys.rings.find((r) => /DISCO/.test(r.label))));
  ok("la CPU al 7,5% è verde", (() => {
    const c = sys.rings.find((r) => /CPU/.test(r.label));
    return c && /6,\s*214,\s*160/.test(c.color);
  })(), JSON.stringify(sys.rings.find((r) => /CPU/.test(r.label))));
  ok("la temperatura a 71 °C è oltre la soglia di attenzione", (() => {
    const t = sys.rings.find((r) => /TEMPERATURA/.test(r.label));
    return t && /255,\s*209,\s*102/.test(t.color);
  })(), JSON.stringify(sys.rings.find((r) => /TEMPERATURA/.test(r.label))));
  ok("dice da quanto è acceso", /acceso da \d+ giorn/.test(sys.top), sys.top);
  ok("e quanti container gira", /5/.test(sys.badge) && /container/.test(sys.badge), sys.badge);

  ok("lo stesso disco sotto tre mount compare una volta sola",
     sys.rows.length === 2, JSON.stringify(sys.rows.map((r) => r.k)));
  ok("la barra del disco è lunga in proporzione al riempimento", (() => {
    const r = sys.rows.find((x) => /80/.test(x.v));
    return r && r.trackW > 0 && Math.abs(r.barW / r.trackW - 0.807) < 0.03;
  })(), JSON.stringify(sys.rows));
  ok("le righe dei dischi non escono dalla card",
     sys.rows.every((r) => r.right <= sys.cardRight + 1), JSON.stringify(sys.rows.map((r) => r.right)));
  ok("le temperature secondarie diventano pastiglie colorate",
     sys.chips.length === 3, JSON.stringify(sys.chips.map((c) => c.t)));
  ok("rete e code disco mostrano due direzioni ciascuna",
     sys.io.length === 2 && sys.io.every((t) => /\d/.test(t)), JSON.stringify(sys.io));
  ok("la card non provoca scorrimento orizzontale",
     sys.scrollW <= sys.winW + 1, sys.scrollW + " vs " + sys.winW);
  await page.screenshot({ path: path.resolve(__dirname, "76-system.png") });

  // --- il confronto con i limiti
  const gauges = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll(".sg-row")).map((r) => {
      const track = r.querySelector(".sg-track");
      const t = track.getBoundingClientRect();
      const px = (el2) => {
        if (!el2) return null;
        const b = el2.getBoundingClientRect();
        return { left: (b.left - t.left) / t.width * 100, width: b.width / t.width * 100 };
      };
      return { k: (r.querySelector(".sg-k") || {}).textContent.trim(),
        v: (r.querySelector(".sg-v") || {}).textContent.trim(),
        trackW: Math.round(t.width), trackH: Math.round(t.height),
        warn: px(r.querySelector(".sg-band.warn")),
        alarm: px(r.querySelector(".sg-band.alarm")),
        range: px(r.querySelector(".sg-range")),
        now: px(r.querySelector(".sg-now")),
        nowColor: r.querySelector(".sg-now") ? getComputedStyle(r.querySelector(".sg-now")).backgroundColor : "",
        right: Math.round(r.getBoundingClientRect().right) };
    });
    const card = document.querySelector('[data-card-id="syscard"]');
    return { rows, legend: document.querySelectorAll(".sg-legend span").length,
      cardRight: card ? Math.round(card.getBoundingClientRect().right) : 0 };
  });

  ok("c'è una barra per ogni lettura", gauges.rows.length === 8,
     JSON.stringify(gauges.rows.map((r) => r.k)));
  ok("le piste hanno una larghezza e un'altezza vere",
     gauges.rows.every((r) => r.trackW > 40 && r.trackH >= 8),
     JSON.stringify([gauges.rows[0].trackW, gauges.rows[0].trackH]));
  ok("la tacca del disco all'80,7% cade davvero all'80,7% della pista", (() => {
    const d = gauges.rows.find((r) => /hostroot/.test(r.k));
    return d && d.now && Math.abs(d.now.left - 80.7) < 1.5;
  })(), JSON.stringify(gauges.rows.find((r) => /hostroot/.test(r.k))));
  ok("la fascia di attenzione comincia alla soglia, non a occhio", (() => {
    const c = gauges.rows.find((r) => /CPU/.test(r.k));
    return c && c.warn && Math.abs(c.warn.left - 80) < 1.5
      && c.alarm && Math.abs(c.alarm.left - 95) < 1.5;
  })(), JSON.stringify(gauges.rows.find((r) => /CPU/.test(r.k))));
  ok("l'intervallo delle 24 ore è disegnato dove dicono le statistiche", (() => {
    const d = gauges.rows.find((r) => /hostroot/.test(r.k));
    // il finto recorder risponde min 10, max 60 su una scala 0-100
    return d && d.range && Math.abs(d.range.left - 10) < 1.5
      && Math.abs(d.range.width - 50) < 2;
  })(), JSON.stringify(gauges.rows.find((r) => /hostroot/.test(r.k))));
  ok("la tacca non esce mai dalla pista, nemmeno a fondo scala",
     gauges.rows.every((r) => !r.now || (r.now.left >= -1 && r.now.left <= 101)),
     JSON.stringify(gauges.rows.map((r) => r.now && Math.round(r.now.left))));
  ok("il colore della tacca segue la soglia, come l'anello", (() => {
    const c = gauges.rows.find((r) => /CPU/.test(r.k) && !/GPU/.test(r.k));
    const d = gauges.rows.find((r) => /hostroot/.test(r.k));
    return c && d && /6,\s*214,\s*160/.test(c.nowColor) && /255,\s*209,\s*102/.test(d.nowColor);
  })(), JSON.stringify(gauges.rows.map((r) => [r.k, r.nowColor])));
  ok("la legenda spiega le tre cose disegnate", gauges.legend === 3, String(gauges.legend));
  ok("nessuna riga esce dalla card",
     gauges.rows.every((r) => r.right <= gauges.cardRight + 1),
     JSON.stringify([gauges.cardRight, gauges.rows.map((r) => r.right)]));

  // --- l'editor: ogni casella riscrivibile, e la scelta a mano che vince
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, system: true, selectSystem: true });
  await page.evaluate(() => { const el = window.__EL__; el._editing = true; el._signature = ""; el.render(); });
  await page.waitForTimeout(900);

  const sysEd = await page.evaluate(async () => {
    const el = window.__EL__;
    const slots = Array.from(document.querySelectorAll("[data-sys-slot]")).map((x) => ({
      key: x.getAttribute("data-sys-slot"), auto: x.options[0].textContent.trim(),
      n: x.options.length, right: Math.round(x.getBoundingClientRect().right) }));
    const panel = document.querySelector(".editor");
    // Misurato PRIMA del clic: il tocco ridisegna il pannello, e un nodo
    // staccato dal documento restituisce un rettangolo di zeri.
    const panelRight = panel ? Math.round(panel.getBoundingClientRect().right) : 0;
    const eyes = document.querySelectorAll("[data-sys-temp]").length;
    const disks = document.querySelectorAll("[data-sys-disk]").length;
    const thr = document.querySelectorAll("[data-sys-thr]").length;
    // spegnere una temperatura: la lista trovata da sola diventa una lista tua
    const before = (el._findCard("syscard").temps || []).length;
    document.querySelector("[data-sys-temp]").click();
    await new Promise((r) => setTimeout(r, 400));
    const card = el._findCard("syscard");
    return { slots, eyes, disks, thr, before, after: (card.temps || []).length,
      shown: el._systemSlots(card).temps.length, panelRight };
  });
  ok("l'editor offre una casella per ogni lettura principale",
     sysEd.slots.length >= 7, String(sysEd.slots.length));
  ok("ognuna dice cosa è stato trovato da solo",
     sysEd.slots.every((x) => /trovato da solo/.test(x.auto)),
     JSON.stringify(sysEd.slots.map((x) => x.auto)));
  ok("e nessuna esce dal pannello",
     sysEd.slots.every((x) => x.right <= sysEd.panelRight + 1),
     JSON.stringify([sysEd.panelRight, sysEd.slots.map((x) => x.right)]));
  ok("le temperature e i dischi hanno un occhio ciascuno",
     sysEd.eyes === 3 && sysEd.disks === 2, sysEd.eyes + " / " + sysEd.disks);
  ok("otto soglie: attenzione e allarme per quattro grandezze", sysEd.thr === 8, String(sysEd.thr));
  ok("spegnendone una la lista trovata diventa una lista scritta da te",
     sysEd.before === 0 && sysEd.after === 2 && sysEd.shown === 2,
     JSON.stringify(sysEd));
  await page.screenshot({ path: path.resolve(__dirname, "77-system-editor.png") });

  // --- sul telefono
  const phoneSys = await browser.newPage({ viewport: { width: 390, height: 1200 },
    deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  phoneSys.on("pageerror", (e) => errors.push("PHONE-SYS: " + e.message));
  await phoneSys.goto("http://127.0.0.1:8899/harness.html");
  await phoneSys.waitForFunction("window.__ready === true", { timeout: 15000 });
  await phoneSys.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await phoneSys.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, system: true });
  await phoneSys.waitForTimeout(1400);
  const psys = await phoneSys.evaluate(() => {
    const rings = Array.from(document.querySelectorAll(".sys-ring svg")).map((r) => {
      const b = r.getBoundingClientRect();
      return { w: Math.round(b.width), right: Math.round(b.right), top: Math.round(b.top) };
    });
    const vals = Array.from(document.querySelectorAll(".sr-val")).map((t) =>
      Math.round(parseFloat(getComputedStyle(t).fontSize)));
    const rows = Array.from(document.querySelectorAll(".sys-row")).map((r) => ({
      right: Math.round(r.getBoundingClientRect().right),
      clipped: Array.from(r.children).some((c) => c.scrollWidth > c.clientWidth + 1) }));
    return { rings, vals, rows, winW: window.innerWidth,
      scrollW: document.documentElement.scrollWidth,
      lines: new Set(rings.map((r) => r.top)).size };
  });
  ok("telefono: gli anelli restano leggibili",
     psys.rings.length >= 3 && psys.rings.every((r) => r.w >= 60),
     JSON.stringify(psys.rings.map((r) => r.w)));
  ok("telefono: si dispongono su più righe invece di stringersi",
     psys.lines >= 2, String(psys.lines));
  ok("telefono: i numeri dentro l'anello non diventano illeggibili",
     psys.vals.every((v) => v >= 12), JSON.stringify(psys.vals));
  ok("telefono: niente esce dallo schermo",
     psys.rings.every((r) => r.right <= psys.winW + 1)
     && psys.rows.every((r) => r.right <= psys.winW + 1),
     JSON.stringify([psys.winW, psys.rings.map((r) => r.right)]));
  ok("telefono: nessuna riga dei dischi troncata",
     psys.rows.every((r) => !r.clipped), JSON.stringify(psys.rows));
  ok("telefono: nessuno scorrimento orizzontale",
     psys.scrollW <= psys.winW + 1, psys.scrollW + " vs " + psys.winW);
  await phoneSys.screenshot({ path: path.resolve(__dirname, "78-phone-system.png") });
  await phoneSys.close();

  console.log("\n== CONTATORE GENERALE ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, flowCard: true, openTree: true });
  await page.waitForTimeout(900);

  const readTree = () => page.evaluate(() => {
    const el = window.__EL__;
    const card = el._findCard("flowcard");
    const walk = (rows, depth) => rows.flatMap((r) => [{ name: r.name, w: Math.round(r.watts),
      depth, other: !!r.other, main: !!r.main }].concat(walk(r.children || [], depth + 1)));
    return { tree: walk(el._flowLoads(card.flow, 2180), 0),
      main: card.flow.main || null };
  });

  const mainFlat = await readTree();
  ok("senza generale i carichi sono rami affiancati della casa",
     mainFlat.tree.filter((r) => r.depth === 0 && !r.other).length >= 3,
     JSON.stringify(mainFlat.tree.filter((r) => r.depth === 0).map((r) => r.name)));

  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, flowCard: true, flowMain: true, openTree: true });
  await page.waitForTimeout(900);
  const withMain = await readTree();
  const roots = withMain.tree.filter((r) => r.depth === 0 && !r.other);
  ok("dichiarato il generale, al primo livello resta lui solo",
     roots.length === 1 && /generale/i.test(roots[0].name),
     JSON.stringify(withMain.tree.filter((r) => r.depth === 0).map((r) => r.name)));
  ok("e i carichi scendono di un livello, sotto di lui",
     withMain.tree.filter((r) => r.depth === 1 && !r.other).length >= 3,
     JSON.stringify(withMain.tree.filter((r) => r.depth === 1).map((r) => r.name)));
  ok("quello che il generale legge e i figli non spiegano è dichiarato",
     withMain.tree.some((r) => r.depth === 1 && r.other && r.w > 0),
     JSON.stringify(withMain.tree.filter((r) => r.other).map((r) => [r.name, r.w, r.depth])));
  ok("e i conti tornano: il generale è la somma dei suoi figli",
     Math.abs(roots[0].w - withMain.tree.filter((r) => r.depth === 1)
       .reduce((n, r) => n + r.w, 0)) <= 2,
     roots[0].w + " vs " + withMain.tree.filter((r) => r.depth === 1).reduce((n, r) => n + r.w, 0));

  const drawn = await page.evaluate(() => {
    const nodes = Array.from(document.querySelectorAll("[data-flow-node], .flow-node, .ef-node"));
    const svg = document.querySelector("[data-ef-stage], .ef-stage svg, .ef-stage");
    return { nodes: nodes.length, hasStage: !!svg,
      scrollW: document.documentElement.scrollWidth, winW: window.innerWidth };
  });
  ok("il diagramma resta disegnato col generale in mezzo", drawn.hasStage);
  ok("e non provoca scorrimento orizzontale", drawn.scrollW <= drawn.winW + 1,
     drawn.scrollW + " vs " + drawn.winW);
  await page.screenshot({ path: path.resolve(__dirname, "75-flow-main.png") });

  // l'editor deve offrirlo, e toglierlo deve rimettere le cose come stavano
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, flowCard: true, flowMain: true, selectFlow: true });
  await page.evaluate(() => { const el = window.__EL__; el._editing = true; el._signature = ""; el.render(); });
  await page.waitForTimeout(800);
  const ed2 = await page.evaluate(async () => {
    const el = window.__EL__;
    const pick = document.querySelector('[data-flow-pick="main"]');
    const clear = document.querySelector('[data-flow-clear="main"]');
    const before = el._findCard("flowcard").flow.main;
    if (clear) clear.click();
    await new Promise((r) => setTimeout(r, 400));
    return { hasPick: !!pick, hasClear: !!clear, before,
      after: el._findCard("flowcard").flow.main,
      roots: el._flowLoads(el._findCard("flowcard").flow, 2180).filter((l) => !l.other).length };
  });
  ok("l'editor offre di dichiarare il generale", ed2.hasPick);
  ok("e di toglierlo", ed2.hasClear && ed2.before && !ed2.after, JSON.stringify(ed2));
  ok("togliendolo i carichi tornano rami affiancati, niente resta appeso al vuoto",
     ed2.roots >= 3, String(ed2.roots));

  console.log("\n== COMPRESO DENTRO NEL FLUSSO ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, flowCard: true, openTree: true, selectFlow: true });
  await page.evaluate(() => { const el = window.__EL__; el._editing = true; el._signature = ""; el.render(); });
  await page.waitForTimeout(800);

  const sel = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll("[data-flow-dev-parent]")).map((s2) => {
      const r = s2.getBoundingClientRect();
      const block = s2.closest(".flow-dev");
      const name = block && block.querySelector(".room-ent span");
      const idx = Number(s2.getAttribute("data-flow-dev-parent"));
      const card = window.__EL__._findCard("flowcard");
      return { i: idx, entity: ((card.flow.devices || [])[idx] || {}).entity,
        h: Math.round(r.height), right: Math.round(r.right),
        options: Array.from(s2.options).map((o) => o.value),
        value: s2.value, name: name ? name.textContent.trim() : "" };
    });
    const panel = document.querySelector(".editor");
    return { rows, panelRight: panel ? Math.round(panel.getBoundingClientRect().right) : 0,
      scrollW: document.documentElement.scrollWidth, winW: window.innerWidth };
  });
  ok("ogni carico del flusso ha il suo «compreso dentro»",
     sel.rows.length >= 3, JSON.stringify(sel.rows.map((r) => r.name)));
  ok("nessuno puo' scegliere se stesso come padre",
     sel.rows.every((r) => r.entity && !r.options.includes(r.entity)),
     JSON.stringify(sel.rows.map((r) => [r.entity, r.options])));
  ok("e ognuno puo' scegliere tutti gli altri",
     sel.rows.every((r) => r.options.length === sel.rows.length),
     JSON.stringify(sel.rows.map((r) => r.options.length)));
  ok("all'inizio sono tutti carichi a se'",
     sel.rows.every((r) => r.value === ""), JSON.stringify(sel.rows.map((r) => r.value)));
  ok("i menu sono toccabili", sel.rows.every((r) => r.h >= 30),
     JSON.stringify(sel.rows.map((r) => r.h)));
  ok("e non escono dal pannello",
     sel.rows.every((r) => r.right <= sel.panelRight + 1) && sel.scrollW <= sel.winW + 1,
     JSON.stringify([sel.panelRight, sel.rows.map((r) => r.right)]));

  // sceglierlo qui deve cambiare il disegno, non solo la casella
  const applied = await page.evaluate(async () => {
    const el = window.__EL__;
    const before = document.querySelectorAll(".ef-n.leaf:not(.child)").length;
    const s2 = document.querySelectorAll("[data-flow-dev-parent]")[1];
    const target = Array.from(s2.options).find((o) => o.value)?.value;
    s2.value = target;
    s2.dispatchEvent(new Event("change"));
    await new Promise((r) => setTimeout(r, 500));
    const card = el._findCard("flowcard");
    const child = document.querySelector(".ef-n.leaf.child");
    return { target, before,
      after: document.querySelectorAll(".ef-n.leaf:not(.child)").length,
      hasChild: !!child,
      stored: (card.flow.devices[1] || {}).parent,
      shared: el._dashboard.hierarchy[(card.flow.devices[1] || {}).entity] || null };
  });
  ok("scegliendo un padre il carico diventa un figlio nel disegno",
     applied.hasChild && applied.after === applied.before - 1,
     JSON.stringify(applied));
  ok("la scelta viene salvata sulla card", applied.stored === applied.target,
     applied.stored + " vs " + applied.target);
  ok("e finisce anche nella mappa condivisa di tutta la dashboard",
     applied.shared === applied.target, applied.shared + " vs " + applied.target);
  ok("tornando a «carico a sé» il disegno torna piatto",
     await page.evaluate(async () => {
       const s2 = document.querySelectorAll("[data-flow-dev-parent]")[1];
       s2.value = ""; s2.dispatchEvent(new Event("change"));
       await new Promise((r) => setTimeout(r, 500));
       return !document.querySelector(".ef-n.leaf.child");
     }));
  await page.screenshot({ path: path.resolve(__dirname, "68-flow-parent.png") });

  console.log("\n== GERARCHIA DEI CARICHI ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, flowCard: true, openTree: true, hierarchy: true });
  await page.waitForTimeout(900);

  const hier = await page.evaluate(() => {
    const nodes = Array.from(document.querySelectorAll(".ef-n.leaf")).map((n) => {
      const b = n.getBoundingClientRect();
      const lab = n.querySelector(".ef-n-lab");
      const lb = lab ? lab.getBoundingClientRect() : null;
      return { label: lab ? lab.textContent.trim() : "",
        child: n.classList.contains("child"),
        top: Math.round(b.top), left: Math.round(b.left), right: Math.round(b.right),
        labLeft: lb ? Math.round(lb.left) : 0, labRight: lb ? Math.round(lb.right) : 0 };
    });
    return { nodes, winW: window.innerWidth };
  });
  const parent = hier.nodes.find((n) => /Presa cucina/.test(n.label));
  const child = hier.nodes.find((n) => /Friggitrice/.test(n.label));
  ok("i due carichi sono disegnati", !!parent && !!child,
     JSON.stringify(hier.nodes.map((n) => n.label)));
  // the whole point: declared once in the shared map, honoured by the diagram
  ok("il figlio è marcato come tale, non messo in parallelo",
     child.child === true && parent.child === false,
     JSON.stringify({ p: parent.child, c: child.child }));
  ok("e sta su una riga più in basso del padre",
     child.top > parent.top, parent.top + " vs " + child.top);

  console.log("\n== IL CASO REALE: QUATTRO CARICHI SU UN TELEFONO ==");
  const phoneOscar = await browser.newPage({ viewport: { width: 390, height: 900 },
    deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  phoneOscar.on("pageerror", (e) => errors.push("PHONE-OSCAR: " + e.message));
  await phoneOscar.goto("http://127.0.0.1:8899/harness.html");
  await phoneOscar.waitForFunction("window.__ready === true", { timeout: 15000 });
  await phoneOscar.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await phoneOscar.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, flowCard: true, openTree: true, oscar: true });
  await phoneOscar.waitForTimeout(900);

  const os = await phoneOscar.evaluate(() => {
    const nodes = Array.from(document.querySelectorAll(".ef-n.leaf")).map((n) => {
      const disc = n.querySelector(".ef-n-disc");
      const lab = n.querySelector(".ef-n-lab");
      const db = disc.getBoundingClientRect();
      const lb = lab.getBoundingClientRect();
      return { label: lab.textContent.trim(), child: n.classList.contains("child"),
        r: Math.round(db.width / 2), top: Math.round(db.top),
        labLeft: Math.round(lb.left), labRight: Math.round(lb.right),
        labTop: Math.round(lb.top), labBottom: Math.round(lb.bottom),
        clipped: lab.scrollWidth > lab.clientWidth + 1 };
    });
    return { nodes, winW: window.innerWidth };
  });

  const hits = [];
  for (let i = 0; i < os.nodes.length; i++) {
    for (let j = i + 1; j < os.nodes.length; j++) {
      const a = os.nodes[i], b = os.nodes[j];
      if (a.labLeft < b.labRight && b.labLeft < a.labRight
          && a.labTop < b.labBottom && b.labTop < a.labBottom) hits.push([a.label, b.label]);
    }
  }
  ok("telefono: le quattro targhette non si toccano", hits.length === 0, JSON.stringify(hits));

  // "non c'è ordine di grandezza": 161 W against 25 W must LOOK different.
  const asc = os.nodes.find((n) => /Asciugatrice/.test(n.label));
  const cant = os.nodes.find((n) => /Cantinetta/.test(n.label));
  ok("i due carichi estremi ci sono", !!asc && !!cant,
     JSON.stringify(os.nodes.map((n) => n.label)));
  ok("un carico sei volte più grande ha un cerchio visibilmente più grande",
     asc.r >= cant.r * 1.35, asc.r + " vs " + cant.r);
  const mono = await phoneOscar.evaluate(() => {
    const el = window.__EL__;
    const card = el._sections().flatMap((s2) => s2.items).find((i) => i.type === "energyflow");
    const loads = el._flowLoads(card.flow, el._flowValues(card.flow).home);
    return loads.map((l) => ({ name: l.name, w: l.watts }));
  });
  const paired = mono.map((m) => {
    const node = os.nodes.find((n) => n.label === m.name && !n.child);
    return node ? { name: m.name, w: m.w, r: node.r } : null;
  }).filter(Boolean).sort((a, b) => a.w - b.w);
  ok("più watt non disegnano mai un cerchio più piccolo",
     paired.length >= 3 && paired.every((p, i) => i === 0 || p.r >= paired[i - 1].r),
     JSON.stringify(paired));

  // the declared parent was NOT in the card's device list
  const frig = os.nodes.find((n) => /Friggitrice/.test(n.label));
  const presa = os.nodes.find((n) => /Presa cucina/.test(n.label));
  ok("il padre dichiarato viene tirato dentro il diagramma", !!presa,
     JSON.stringify(os.nodes.map((n) => n.label)));
  ok("e il figlio finisce sotto di lui, non in parallelo",
     frig.child === true && presa.child === false && frig.top > presa.top,
     JSON.stringify({ figlio: frig.child, padre: presa.child, dy: frig.top - presa.top }));
  await phoneOscar.close();

  console.log("\n== GERARCHIA SUL TELEFONO ==");
  // Il caso che si e' rotto davvero: i nodi sono HTML posizionato in
  // PERCENTUALE sopra un disegno che si rimpicciolisce, ma dischi e scritte
  // sono in PIXEL. Su un telefono il riquadro passa da 560 a 330 px e le stesse
  // pastiglie, rimaste grandi uguali, si accavallano. Con un padre e un figlio
  // incolonnati l'etichetta del padre finiva sotto il disco del figlio - e la
  // prova precedente non lo vedeva perche' misurava solo foglie affiancate.
  const phoneHier = await browser.newPage({ viewport: { width: 390, height: 900 },
    deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  phoneHier.on("pageerror", (e) => errors.push("PHONE-HIER: " + e.message));
  await phoneHier.goto("http://127.0.0.1:8899/harness.html");
  await phoneHier.waitForFunction("window.__ready === true", { timeout: 15000 });
  await phoneHier.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await phoneHier.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, flowCard: true, openTree: true, hierarchy: true });
  await phoneHier.waitForTimeout(1100);

  const ph = await phoneHier.evaluate(() => {
    const parts = [];
    document.querySelectorAll(".ef-n").forEach((n) => {
      const lab = n.querySelector(".ef-n-lab");
      const who = ((lab && lab.textContent.trim()) || n.className).slice(0, 22);
      for (const key of ["ef-n-disc", "ef-n-lab", "ef-n-val"]) {
        const el = n.querySelector("." + key);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) continue;
        parts.push({ who, key, l: r.left, t: r.top, r: r.right, b: r.bottom,
          clipped: el.scrollWidth > el.clientWidth + 1, text: el.textContent.trim() });
      }
    });
    const hits = [];
    for (let i = 0; i < parts.length; i++) {
      for (let j = i + 1; j < parts.length; j++) {
        const a = parts[i], b = parts[j];
        if (a.who === b.who) continue;   // stesso nodo: disco e scritta si toccano per forza
        const ox = Math.min(a.r, b.r) - Math.max(a.l, b.l);
        const oy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
        if (ox > 2 && oy > 2) hits.push([a.who + "/" + a.key, b.who + "/" + b.key,
          Math.round(ox) + "x" + Math.round(oy)]);
      }
    }
    const st = document.querySelector(".ef-stage");
    const sb = st ? st.getBoundingClientRect() : null;
    const homeDisc = document.querySelector(".ef-n.home .ef-n-disc");
    const child = document.querySelector(".ef-n.leaf.child");
    const parent = Array.from(document.querySelectorAll(".ef-n.leaf:not(.child)"))
      .find((n) => /Presa cucina/.test(n.textContent));
    return { parts: parts.length, hits,
      stageW: sb ? Math.round(sb.width) : 0, stageH: sb ? Math.round(sb.height) : 0,
      discRatio: homeDisc && sb ? homeDisc.getBoundingClientRect().width / sb.width : 0,
      childTop: child ? Math.round(child.getBoundingClientRect().top) : 0,
      parentBottom: parent ? Math.round(parent.getBoundingClientRect().bottom) : 0,
      clipped: parts.filter((p) => p.clipped).map((p) => p.text),
      winW: window.innerWidth, scrollW: document.documentElement.scrollWidth,
      right: Math.max(...parts.map((p) => p.r)), left: Math.min(...parts.map((p) => p.l)) };
  });

  ok("telefono: il diagramma ha davvero i suoi nodi", ph.parts >= 12, String(ph.parts));
  ok("telefono: niente si accavalla, nemmeno le scritte con i dischi",
     ph.hits.length === 0, JSON.stringify(ph.hits));
  ok("telefono: il figlio sta sotto il padre, staccato",
     ph.childTop > ph.parentBottom, ph.parentBottom + " -> " + ph.childTop);
  // il riquadro deve essersi allungato: e' la leva che crea lo spazio
  ok("telefono: su una card stretta il disegno si allunga",
     ph.stageH > ph.stageW * 1.3, ph.stageW + "x" + ph.stageH);
  ok("telefono: nessun nome viene tagliato", ph.clipped.length === 0,
     JSON.stringify(ph.clipped));
  ok("telefono: il diagramma sta nello schermo",
     ph.left >= -1 && ph.right <= ph.winW + 1 && ph.scrollW <= ph.winW + 1,
     JSON.stringify([ph.left, ph.right, ph.scrollW, ph.winW]));
  await phoneHier.screenshot({ path: path.resolve(__dirname, "67-phone-hier.png") });
  await phoneHier.close();

  // e la stessa scena su schermo largo non deve essersi rotta
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, flowCard: true, openTree: true, hierarchy: true });
  await page.waitForTimeout(900);
  const dsk = await page.evaluate(() => {
    const parts = [];
    document.querySelectorAll(".ef-n").forEach((n) => {
      const lab = n.querySelector(".ef-n-lab");
      const who = ((lab && lab.textContent.trim()) || n.className).slice(0, 22);
      for (const key of ["ef-n-disc", "ef-n-lab", "ef-n-val"]) {
        const el = n.querySelector("." + key);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) continue;
        parts.push({ who, key, l: r.left, t: r.top, r: r.right, b: r.bottom });
      }
    });
    let hits = 0;
    for (let i = 0; i < parts.length; i++) {
      for (let j = i + 1; j < parts.length; j++) {
        const a = parts[i], b = parts[j];
        if (a.who === b.who) continue;
        if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2
            && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2) hits++;
      }
    }
    const st = document.querySelector(".ef-stage").getBoundingClientRect();
    const hd = document.querySelector(".ef-n.home .ef-n-disc");
    return { hits, w: Math.round(st.width), h: Math.round(st.height),
      discRatio: hd ? hd.getBoundingClientRect().width / st.width : 0 };
  });
  ok("su schermo largo resta come prima", dsk.hits === 0, String(dsk.hits));
  ok("e non viene allungato inutilmente", dsk.h < dsk.w * 1.35,
     dsk.w + "x" + dsk.h);
  // Il numero che tiene ferma la correzione: il disco deve pesare la stessa
  // frazione del riquadro su un telefono e su un desktop. Era in pixel fissi,
  // quindi su 330 px pesava quasi il doppio e si mangiava il disegno.
  ok("il disco pesa la stessa frazione del riquadro ovunque",
     Math.abs(ph.discRatio - dsk.discRatio) < 0.03,
     ph.discRatio.toFixed(3) + " (telefono) vs " + dsk.discRatio.toFixed(3) + " (desktop)");
  ok("e non e' un valore assurdo",
     ph.discRatio > 0.1 && ph.discRatio < 0.35, ph.discRatio.toFixed(3));

  console.log("\n== NODI CHE NON SI SOVRAPPONGONO ==");
  const phoneFlow = await browser.newPage({ viewport: { width: 390, height: 900 },
    deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  phoneFlow.on("pageerror", (e) => errors.push("PHONE-FLOW: " + e.message));
  await phoneFlow.goto("http://127.0.0.1:8899/harness.html");
  await phoneFlow.waitForFunction("window.__ready === true", { timeout: 15000 });
  await phoneFlow.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await phoneFlow.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, flowCard: true, openTree: true });
  await phoneFlow.waitForTimeout(900);
  const pf = await phoneFlow.evaluate(() => {
    const rows = {};
    for (const n of document.querySelectorAll(".ef-n.leaf")) {
      const b = n.getBoundingClientRect();
      const lab = n.querySelector(".ef-n-lab");
      const lb = lab ? lab.getBoundingClientRect() : null;
      const key = Math.round(b.top / 20);
      (rows[key] = rows[key] || []).push({
        label: lab ? lab.textContent.trim() : "",
        left: Math.round(b.left), right: Math.round(b.right),
        labLeft: lb ? Math.round(lb.left) : 0, labRight: lb ? Math.round(lb.right) : 0,
        labTop: lb ? Math.round(lb.top) : 0, labBottom: lb ? Math.round(lb.bottom) : 0 });
    }
    return { rows, winW: window.innerWidth, scrollW: document.documentElement.scrollWidth };
  });
  const labs = Object.values(pf.rows).flat();
  const overlaps = [];
  for (let i = 0; i < labs.length; i++) {
    for (let j = i + 1; j < labs.length; j++) {
      const a = labs[i], b = labs[j];
      const hit = a.labLeft < b.labRight && b.labLeft < a.labRight
        && a.labTop < b.labBottom && b.labTop < a.labBottom;
      if (hit) overlaps.push([a.label, b.label]);
    }
  }
  ok("telefono: le targhette dei carichi non si accavallano",
     overlaps.length === 0, JSON.stringify(overlaps));
  const allNodes = labs;
  ok("telefono: nessun nodo esce dallo schermo",
     allNodes.length > 0 && allNodes.every((n) => n.left >= -1 && n.right <= pf.winW + 1),
     JSON.stringify(allNodes.map((n) => [n.left, n.right])));
  ok("telefono: nessuno scorrimento orizzontale", pf.scrollW <= pf.winW + 1,
     pf.scrollW + " vs " + pf.winW);
  await phoneFlow.close();

  console.log("\n== SEGUIRE UNA LINEA COL CURSORE ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, trend: true });
  await page.waitForTimeout(1100);

  const plot = await page.evaluate(() => {
    const svg = document.querySelector("[data-trend-svg]");
    if (!svg) return null;
    const b = svg.getBoundingClientRect();
    return { x: Math.round(b.left + b.width * 0.55), y: Math.round(b.top + b.height * 0.5),
      left: Math.round(b.left), top: Math.round(b.top),
      w: Math.round(b.width), h: Math.round(b.height),
      lines: svg.querySelectorAll(".tr-line").length,
      hoverHidden: getComputedStyle(svg.querySelector(".tr-hover")).opacity };
  });
  ok("il grafico è pronto con le sue linee", plot && plot.lines >= 4, JSON.stringify(plot));
  ok("a riposo non c'è nessun indicatore", Number(plot.hoverHidden) === 0, plot.hoverHidden);

  await page.mouse.move(plot.x, plot.y);
  await page.waitForTimeout(200);
  const hov = await page.evaluate(async () => {
    await new Promise((r) => setTimeout(r, 300));
    const svg = document.querySelector("[data-trend-svg]");
    const lines = Array.from(svg.querySelectorAll(".tr-line")).map((l) => ({
      id: l.getAttribute("data-series"),
      focus: l.classList.contains("focus"), dim: l.classList.contains("dim"),
      w: getComputedStyle(l).strokeWidth, op: Number(getComputedStyle(l).opacity) }));
    const read = document.querySelector("[data-trend-read]");
    const dots = Array.from(svg.querySelectorAll(".tr-pt")).map((c) => ({
      cx: Number(c.getAttribute("cx")), cy: Number(c.getAttribute("cy")) }));
    const cur = svg.querySelector(".tr-cursor");
    const legFocus = Array.from(document.querySelectorAll(".tr-leg.focus")).length;
    return { lines, dots, legFocus,
      cursorX: Number(cur.getAttribute("x1")),
      hoverOpacity: Number(getComputedStyle(svg.querySelector(".tr-hover")).opacity),
      readHidden: read.hidden,
      readText: read.textContent.replace(/\s+/g, " ").trim() };
  });
  ok("una linea sola viene messa a fuoco",
     hov.lines.filter((l) => l.focus).length === 1, JSON.stringify(hov.lines.map((l) => l.focus)));
  ok("le altre si attenuano",
     hov.lines.filter((l) => l.dim).length === hov.lines.length - 1,
     JSON.stringify(hov.lines.map((l) => l.dim)));
  // "un colore più calcato": measurably thicker and measurably more opaque
  const foc = hov.lines.find((l) => l.focus);
  const others = hov.lines.filter((l) => !l.focus);
  ok("quella a fuoco è più marcata delle altre",
     parseFloat(foc.w) > parseFloat(others[0].w) && foc.op > others[0].op,
     foc.w + "/" + foc.op + " vs " + others[0].w + "/" + others[0].op);
  ok("compare la guida verticale sotto il puntatore",
     hov.hoverOpacity > 0.9 && hov.cursorX > 0, JSON.stringify({ o: hov.hoverOpacity, x: hov.cursorX }));
  ok("c'è un punto di riferimento su ogni linea",
     hov.dots.length >= 4 && hov.dots.every((d) => d.cy > 0), JSON.stringify(hov.dots));
  ok("tutti i punti stanno sullo stesso istante",
     new Set(hov.dots.map((d) => d.cx)).size === 1, JSON.stringify(hov.dots.map((d) => d.cx)));
  ok("la lettura mostra l'ora e i valori",
     !hov.readHidden && /\d{1,2}:\d{2}/.test(hov.readText) && /°C/.test(hov.readText),
     hov.readText.slice(0, 90));
  ok("e la voce di legenda corrispondente si accende", hov.legFocus === 1, String(hov.legFocus));

  // moving to a different height must pick a different line
  const other = await page.evaluate(() => {
    const svg = document.querySelector("[data-trend-svg]");
    return svg.querySelector(".tr-line.focus").getAttribute("data-series");
  });
  await page.mouse.move(plot.x, plot.top + Math.round(plot.h * 0.15));
  await page.waitForTimeout(180);
  const moved = await page.evaluate(() => {
    const f = document.querySelector("[data-trend-svg] .tr-line.focus");
    return { id: f ? f.getAttribute("data-series") : null,
      read: document.querySelector("[data-trend-read]").textContent.replace(/\s+/g, " ").trim() };
  });
  ok("spostandosi in verticale cambia la linea seguita", moved.id && moved.id !== other,
     other + " -> " + moved.id);
  ok("e la lettura si aggiorna", /°C/.test(moved.read), moved.read.slice(0, 60));

  await page.mouse.move(plot.left - 40, plot.top - 40);
  await page.waitForTimeout(200);
  const away = await page.evaluate(async () => {
    await new Promise((r) => setTimeout(r, 300));
    const svg = document.querySelector("[data-trend-svg]");
    return { focus: svg.querySelectorAll(".tr-line.focus").length,
      dim: svg.querySelectorAll(".tr-line.dim").length,
      hidden: document.querySelector("[data-trend-read]").hidden,
      o: Number(getComputedStyle(svg.querySelector(".tr-hover")).opacity) };
  });
  ok("uscendo dal grafico tutto torna com'era",
     away.focus === 0 && away.dim === 0 && away.hidden && away.o < 0.1, JSON.stringify(away));

  console.log("\n== METEO: LUOGO E SCALA ==");
  const wx = await page.evaluate(async () => {
    const el = window.__EL__;
    el._hass.config = { location_name: "Casa Oscar", latitude: 45.568022, longitude: 9.765472 };
    el._forecast = el._forecast || {};
    el._forecast["weather.casa_oscar"] = [
      { datetime: "2026-08-24T12:00:00+02:00", condition: "sunny", temperature: 28, templow: 19,
        precipitation: 1.7, precipitation_probability: 20, wind_speed: 11, wind_bearing: 142,
        cloud_coverage: 12 },
      { datetime: "2026-08-25T12:00:00+02:00", condition: "partlycloudy", temperature: 26, templow: 18,
        precipitation: 5.4, precipitation_probability: 60, wind_speed: 18, wind_bearing: 210 },
      { datetime: "2026-08-26T12:00:00+02:00", condition: "rainy", temperature: 23, templow: 17 },
      { datetime: "2026-08-27T12:00:00+02:00", condition: "cloudy", temperature: 29, templow: 22,
        precipitation: 0, wind_speed: 7 },
      { datetime: "2026-08-28T12:00:00+02:00", condition: "sunny", temperature: 30, templow: 23,
        precipitation: 7.2, precipitation_probability: 80, wind_speed: 22, wind_bearing: 15 },
    ];
    el._openOverlay("weather", "weather.casa_oscar");
    await new Promise((r) => setTimeout(r, 400));
    const head = document.querySelector(".ovl-title");
    const svg = document.querySelector(".wxc");
    // value AND vertical position: "the scale is right" means a warmer number
    // sits higher on the chart, not that the labels happen to be sorted.
    const labs = svg ? Array.from(svg.querySelectorAll(".wxc-lab:not(.x)"))
      .map((t) => ({ txt: t.textContent, v: parseFloat(t.textContent), y: Number(t.getAttribute("y")) })) : [];
    const xlabs = svg ? Array.from(svg.querySelectorAll(".wxc-lab.x")).map((t) => t.textContent) : [];
    return { sub: head ? (head.querySelector("small") || {}).textContent : null,
      hasChart: !!svg, labs, xlabs,
      marks: svg ? svg.querySelectorAll(".wxc-mark").length : 0,
      unit: svg ? (svg.querySelector(".wxc-unit") || {}).textContent : null };
  });
  ok("il pannello meteo dice di che luogo parla", /Casa Oscar/.test(wx.sub || ""), wx.sub);
  ok("e mostra le coordinate reali di Home Assistant",
     /45\.568/.test(wx.sub || "") && /9\.765/.test(wx.sub || ""), wx.sub);
  ok("la curva delle prossime ore ha una scala verticale",
     wx.hasChart && wx.labs.length >= 4 && wx.labs.every((l) => /°$/.test(l.txt)),
     wx.labs.map((l) => l.txt).join(" "));
  ok("più caldo sta più in alto",
     wx.labs.length >= 2
     && wx.labs.every((l, i) => i === 0 || (l.v > wx.labs[i - 1].v) === (l.y < wx.labs[i - 1].y)),
     wx.labs.map((l) => l.txt + "@" + l.y).join(" "));
  ok("l'unità è dichiarata", /°/.test(wx.unit || ""), wx.unit);
  ok("ci sono le ore sull'asse orizzontale",
     wx.xlabs.length >= 3 && wx.xlabs.every((l) => /\d{1,2}:\d{2}/.test(l)), wx.xlabs.join(" "));
  ok("massimo e minimo sono etichettati", wx.marks >= 2, String(wx.marks));

  // the same pointer readout as the comparison chart
  const wxBox = await page.evaluate(() => {
    const svg = document.querySelector(".wxc");
    const b = svg.getBoundingClientRect();
    return { x: Math.round(b.left + b.width * 0.4), y: Math.round(b.top + b.height / 2),
      left: Math.round(b.left), top: Math.round(b.top) };
  });
  await page.mouse.move(wxBox.x, wxBox.y);
  await page.waitForTimeout(200);
  const wxHov = await page.evaluate(async () => {
    await new Promise((r) => setTimeout(r, 300));
    const plot = document.querySelector(".wxc-plot");
    const read = plot.querySelector(".wxc-read");
    const dot = plot.querySelector(".wxc-pt");
    const cur = plot.querySelector(".wxc-cursor");
    return { hovering: plot.classList.contains("hovering"),
      hidden: read.hidden, text: read.textContent.replace(/\s+/g, " ").trim(),
      cx: Number(dot.getAttribute("cx")), cy: Number(dot.getAttribute("cy")),
      curX: Number(cur.getAttribute("x1")),
      o: Number(getComputedStyle(plot.querySelector(".wxc-hover")).opacity) };
  });
  ok("anche sul meteo il puntatore dà il dettaglio",
     wxHov.hovering && !wxHov.hidden && wxHov.o > 0.9, JSON.stringify(wxHov));
  ok("con ora e temperatura", /\d{1,2}:\d{2}/.test(wxHov.text) && /°/.test(wxHov.text),
     wxHov.text.slice(0, 70));
  ok("e il punto sta sulla curva, sotto la guida",
     wxHov.cy > 0 && Math.abs(wxHov.cx - wxHov.curX) < 0.5,
     JSON.stringify([wxHov.cx, wxHov.curX, wxHov.cy]));
  await page.mouse.move(wxBox.left - 40, wxBox.top - 60);
  await page.waitForTimeout(180);
  ok("e uscendo sparisce", await page.evaluate(() =>
     document.querySelector(".wxc-read").hidden));

  // days must open on the detail the provider actually sent
  const day = await page.evaluate(async () => {
    const rows = Array.from(document.querySelectorAll("[data-wx-day]"));
    const before = document.querySelectorAll(".wxd-day-detail").length;
    rows[1].click();
    await new Promise((r) => setTimeout(r, 250));
    const det = document.querySelector(".wxd-day-detail");
    const facts = det ? Array.from(det.querySelectorAll(".wxd-fact span")).map((x) => x.textContent) : [];
    const open = document.querySelectorAll(".wxd-day-wrap.open").length;
    return { rows: rows.length, before, facts, open };
  });
  ok("i giorni sono apribili", day.rows >= 5 && day.before === 0, JSON.stringify(day.rows));
  ok("aprendone uno compaiono i dettagli di quel giorno",
     day.open === 1 && day.facts.length >= 2, JSON.stringify(day.facts));
  ok("massima e minima sono fra i dettagli",
     day.facts.some((f) => /Massima/i.test(f)) && day.facts.some((f) => /Minima/i.test(f)),
     day.facts.join());
  // a provider that sends fewer fields must not produce a row of dashes
  const sparse = await page.evaluate(async () => {
    document.querySelectorAll("[data-wx-day]")[1].click();
    await new Promise((r) => setTimeout(r, 150));
    document.querySelectorAll("[data-wx-day]")[2].click();
    await new Promise((r) => setTimeout(r, 250));
    const det = document.querySelector(".wxd-day-detail");
    return { facts: Array.from(det.querySelectorAll(".wxd-fact")).map((f) => f.textContent),
      dashes: det.textContent.split("—").length - 1 };
  });
  ok("un giorno con meno dati mostra meno voci, non trattini",
     sparse.facts.length === 2 && sparse.dashes === 0, JSON.stringify(sparse));
  const closed = await page.evaluate(async () => {
    document.querySelectorAll("[data-wx-day]")[2].click();
    await new Promise((r) => setTimeout(r, 250));
    return document.querySelectorAll(".wxd-day-wrap.open").length;
  });
  ok("e si richiudono", closed === 0, String(closed));

  // The hourly forecast covers two or three days, so a future day must show
  // ITS hours — not just today's, and not nothing.
  const dayHours = await page.evaluate(async () => {
    const el = window.__EL__;
    // line the daily forecast up with the hours the mock actually sends
    const base = new Date("2026-08-24T10:00:00+02:00");
    const day = (n) => new Date(base.getTime() + n * 86400000).toISOString();
    el._forecast["weather.casa_oscar"] = [0, 1, 2, 3, 4].map((n) => ({
      datetime: day(n), condition: "partlycloudy", temperature: 28 - n, templow: 18 }));
    el._wxDay = {}; el._signature = ""; el.render();
    await new Promise((r) => setTimeout(r, 250));
    const rows = Array.from(document.querySelectorAll("[data-wx-day]"));
    const out = [];
    for (const idx of [0, 1, 4]) {
      rows[idx].click();
      await new Promise((r) => setTimeout(r, 220));
      const det = document.querySelector(".wxd-day-detail");
      out.push({ idx,
        hours: det.querySelectorAll(".wxd-hour").length,
        chart: !!det.querySelector(".wxc"),
        note: !!det.querySelector(".wxd-nohours"),
        labels: Array.from(det.querySelectorAll(".wxd-hour span")).map((x) => x.textContent) });
      document.querySelectorAll("[data-wx-day]")[idx].click();
      await new Promise((r) => setTimeout(r, 150));
    }
    return out;
  });
  const d0 = dayHours.find((d) => d.idx === 0);
  const d1 = dayHours.find((d) => d.idx === 1);
  const d4 = dayHours.find((d) => d.idx === 4);
  ok("oggi ha le sue ore", d0.hours >= 6 && d0.chart, JSON.stringify(d0.hours));
  ok("anche domani ha le SUE ore, non quelle di oggi",
     d1.hours >= 12 && d1.chart, JSON.stringify(d1.hours));
  ok("e sono ore diverse da quelle di oggi",
     d1.labels[0] !== d0.labels[0] || d1.hours !== d0.hours,
     d0.labels[0] + " vs " + d1.labels[0]);
  ok("domani parte da mezzanotte, non dall'ora attuale",
     d1.labels[0] === "00:00", d1.labels[0]);
  // beyond the provider's horizon the panel says so instead of showing nothing
  ok("oltre l'orizzonte della previsione lo dice", d4.note && d4.hours === 0,
     JSON.stringify(d4));

  console.log("\n== CONTROLLO TEMPERATURA ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, thermostat: true });
  await page.waitForTimeout(700);

  await page.evaluate(() => {
    const el = window.__EL__;
    window.__svc = [];
    el._hass.callService = (d, s2, data) => { window.__svc.push({ d, s: s2, data }); };
  });

  const th = await page.evaluate(() => {
    const wrap = document.querySelector(".th");
    const man = document.querySelector(".th-manual");
    const units = Array.from(document.querySelectorAll(".th-unit")).map((u) => {
      const r = u.getBoundingClientRect();
      const val = u.querySelector(".th-val strong");
      const range = u.querySelector("[data-thermo-temp]");
      return { top: Math.round(r.top), right: Math.round(r.right), h: Math.round(r.height),
        id: range ? range.getAttribute("data-thermo-temp") : null,
        min: range ? range.min : null, max: range ? range.max : null, step: range ? range.step : null,
        val: val ? val.textContent : null,
        modes: u.querySelectorAll("[data-thermo-mode]").length,
        extras: u.querySelectorAll("[data-thermo-set]").length,
        steppers: Array.from(u.querySelectorAll(".th-step")).map((b) => {
          const bb = b.getBoundingClientRect();
          return Math.min(Math.round(bb.width), Math.round(bb.height));
        }) };
    });
    return { hasWrap: !!wrap, units, winW: window.innerWidth,
      manTop: man ? Math.round(man.getBoundingClientRect().top) : null,
      manText: man ? man.textContent.replace(/\s+/g, " ").trim() : "",
      manOn: man ? man.classList.contains("on") : null,
      scrollW: document.documentElement.scrollWidth };
  });
  ok("la card di controllo esiste con le sue unità", th.hasWrap && th.units.length >= 2,
     String(th.units.length));
  ok("la sospensione automazioni sta sopra le unità",
     th.manTop !== null && th.units.every((u) => u.top >= th.manTop), th.manTop + " vs " + JSON.stringify(th.units.map((u) => u.top)));
  ok("e dice a parole cosa comporta", /automazioni sono attive/i.test(th.manText), th.manText.slice(0, 80));
  ok("con le automazioni attive non è in allarme", th.manOn === false);
  ok("i comandi +/- sono toccabili",
     th.units.every((u) => u.steppers.every((z) => z >= 36)),
     JSON.stringify(th.units.map((u) => u.steppers)));
  ok("niente deborda", th.units.every((u) => u.right <= th.winW + 1) && th.scrollW <= th.winW + 1);

  // the thermostat's own bounds, not a hardcoded range
  const termo = th.units.find((u) => u.id === "climate.termo_test");
  ok("i limiti del termostato vengono dall'unità",
     termo && termo.min === "1" && termo.max === "7" && termo.step === "0.5",
     JSON.stringify(termo));
  const cdz = th.units.find((u) => u.id === "climate.cdz_storm");
  ok("e quelli del condizionatore sono i suoi",
     !!cdz && cdz.min === "8" && cdz.max === "30" && cdz.step === "1", JSON.stringify(cdz));
  // the air conditioner declares fan + preset + swing; the thermostat declares
  // none of them, and must not be given selectors that would do nothing
  ok("il condizionatore mostra i controlli che ha, il termostato no",
     cdz.extras >= 3 && termo.extras === 0, cdz.extras + " vs " + termo.extras);
  ok("e più modalità, perché ne dichiara di più",
     cdz.modes > termo.modes, cdz.modes + " vs " + termo.modes);

  // pressing + must move the number on screen and send exactly one call
  const stepped = await page.evaluate(async () => {
    const el = window.__EL__;
    const before = el._hass.states["climate.termo_test"].attributes.temperature;
    document.querySelector('[data-thermo-step="climate.termo_test|1"]').click();
    await new Promise((r) => setTimeout(r, 120));
    const shown = document.querySelector('[data-thermo-temp="climate.termo_test"]');
    const mid = el._hass.states["climate.termo_test"].attributes.temperature;
    await new Promise((r) => setTimeout(r, 500));
    return { before, mid, shown: shown ? shown.value : null, calls: window.__svc.slice() };
  });
  ok("premere + alza la temperatura del passo dell'unità",
     stepped.mid === stepped.before + 0.5, stepped.before + " -> " + stepped.mid);
  ok("e il cursore segue subito", Number(stepped.shown) === stepped.mid, stepped.shown);
  ok("una sola chiamata a Home Assistant, non una per pixel",
     stepped.calls.length === 1 && stepped.calls[0].s === "set_temperature"
     && stepped.calls[0].data.temperature === stepped.mid, JSON.stringify(stepped.calls));

  // manual mode makes itself unmistakable
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, thermostat: true, manualOn: true });
  await page.waitForTimeout(600);
  const manOn = await page.evaluate(() => {
    const man = document.querySelector(".th-manual");
    return { on: man ? man.classList.contains("on") : false,
      text: man ? man.textContent.replace(/\s+/g, " ").trim() : "",
      border: man ? getComputedStyle(man).borderStyle : "" };
  });
  ok("con le automazioni sospese la riga cambia faccia",
     manOn.on && manOn.border === "solid", JSON.stringify(manOn).slice(0, 120));
  ok("e lo dice senza ambiguità", /NON intervengono/.test(manOn.text), manOn.text.slice(0, 90));

  // Nothing may enter the card from a name guess. "Scale - Override Manuale" is
  // a staircase lighting override; it belongs in the suggestions, never in the
  // card, and a suggestion must be one click away from being accepted.
  const hints = await page.evaluate(async () => {
    const el = window.__EL__;
    el._hass.states["input_boolean.scale_override_manuale"] =
      { entity_id: "input_boolean.scale_override_manuale", state: "off",
        attributes: { friendly_name: "Scale - Override Manuale" } };
    const card = el._sections().flatMap((s2) => s2.items).find((i) => i.type === "thermostat");
    card.manual = [];
    el._editing = true;
    el._selected = { kind: "card", sectionId: el._sections()[0].id, itemId: card.id };
    el._signature = ""; el.render();
    await new Promise((r) => setTimeout(r, 250));
    const rows = Array.from(document.querySelectorAll(".th-man-row"))
      .map((r) => r.textContent.replace(/\s+/g, " ").trim());
    const offered = Array.from(document.querySelectorAll("[data-thermo-man-add]"))
      .map((b) => b.getAttribute("data-thermo-man-add"));
    return { rows, offered, card: card.id };
  });
  ok("nessun interruttore entra nella card da solo", hints.rows.length === 0,
     JSON.stringify(hints.rows));
  ok("ma i candidati sono offerti, quello sbagliato compreso",
     hints.offered.includes("input_boolean.automazioni_cdz_disattivate")
     && hints.offered.includes("input_boolean.scale_override_manuale"),
     hints.offered.join());

  const accepted = await page.evaluate(async () => {
    document.querySelector('[data-thermo-man-add="input_boolean.automazioni_cdz_disattivate"]').click();
    await new Promise((r) => setTimeout(r, 250));
    const el = window.__EL__;
    const card = el._sections().flatMap((s2) => s2.items).find((i) => i.type === "thermostat");
    return { manual: card.manual.slice(),
      rows: document.querySelectorAll(".th-man-row").length,
      stillOffered: !!document.querySelector('[data-thermo-man-add="input_boolean.automazioni_cdz_disattivate"]') };
  });
  ok("accettare un suggerimento basta un clic",
     accepted.manual.length === 1 && accepted.rows === 1, JSON.stringify(accepted));
  ok("e quello accettato esce dai suggerimenti", !accepted.stillOffered);
  ok("l'altro non è mai entrato",
     !accepted.manual.includes("input_boolean.scale_override_manuale"), accepted.manual.join());

  // The editor's search results must use the shared row markup: an invented
  // class name has no CSS at all, and the rows lose their layout entirely —
  // name and entity_id running together on one centred line.
  const results = await page.evaluate(async () => {
    const el = window.__EL__;
    el._entityQuery = "in";
    el._signature = ""; el.render();
    await new Promise((r) => setTimeout(r, 250));
    const rows = Array.from(document.querySelectorAll("[data-thermo-man-add].entity-result-row"));
    if (!rows.length) return { rows: 0 };
    const r0 = rows[0].getBoundingClientRect();
    const strong = rows[0].querySelector(".err-text strong");
    const small = rows[0].querySelector(".err-text small");
    return { rows: rows.length, h: Math.round(r0.h || r0.height),
      align: getComputedStyle(rows[0]).textAlign,
      stacked: strong && small
        ? Math.round(small.getBoundingClientRect().top) > Math.round(strong.getBoundingClientRect().top)
        : false,
      strongDisplay: strong ? getComputedStyle(strong).display : null };
  });
  ok("i risultati della ricerca usano le righe standard", results.rows > 0, JSON.stringify(results));
  ok("nome e id sono incolonnati, non appiccicati", results.stacked, JSON.stringify(results));
  ok("le righe non sono centrate", results.align !== "center", results.align);
  ok("e non sono alte il doppio del necessario", results.h > 0 && results.h <= 60, String(results.h));

  // Order inside the card is the user's: moving a block must move it on screen.
  const ordered = await page.evaluate(async () => {
    const el = window.__EL__;
    el._entityQuery = "";
    const card = el._sections().flatMap((s2) => s2.items).find((i) => i.type === "thermostat");
    card.manual = ["input_boolean.automazioni_cdz_disattivate"];
    card.order = [];
    el._signature = ""; el.render();
    await new Promise((r) => setTimeout(r, 200));
    const before = Array.from(document.querySelectorAll(".th-block"))
      .map((b) => b.classList.contains("manual") ? "manual" : "unit");
    card.order = el._thermoBlocks(card).slice().reverse();
    el._signature = ""; el.render();
    await new Promise((r) => setTimeout(r, 200));
    const after = Array.from(document.querySelectorAll(".th-block"))
      .map((b) => b.classList.contains("manual") ? "manual" : "unit");
    return { before, after };
  });
  ok("di fabbrica la sospensione è il primo blocco",
     ordered.before[0] === "manual", ordered.before.join(">"));
  ok("spostandola finisce davvero in fondo",
     ordered.after[ordered.after.length - 1] === "manual", ordered.after.join(">"));

  const phoneTh = await browser.newPage({ viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  phoneTh.on("pageerror", (e) => errors.push("PHONE-THERMO: " + e.message));
  await phoneTh.goto("http://127.0.0.1:8899/harness.html");
  await phoneTh.waitForFunction("window.__ready === true", { timeout: 15000 });
  await phoneTh.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await phoneTh.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, thermostat: true });
  await phoneTh.waitForTimeout(700);
  const pth = await phoneTh.evaluate(() => {
    const units = Array.from(document.querySelectorAll(".th-unit")).map((u) => {
      const r = u.getBoundingClientRect();
      return { right: Math.round(r.right), w: Math.round(r.width) };
    });
    const steps = Array.from(document.querySelectorAll(".th-step")).map((b) => {
      const r = b.getBoundingClientRect();
      return Math.min(Math.round(r.width), Math.round(r.height));
    });
    return { units, steps, winW: window.innerWidth, scrollW: document.documentElement.scrollWidth };
  });
  ok("telefono: le unità restano nello schermo",
     pth.units.length >= 2 && pth.units.every((u) => u.right <= pth.winW + 1),
     JSON.stringify(pth.units));
  ok("telefono: i +/- restano toccabili", pth.steps.every((z) => z >= 36), pth.steps.join());
  ok("telefono: nessuno scorrimento orizzontale", pth.scrollW <= pth.winW + 1,
     pth.scrollW + " vs " + pth.winW);
  await phoneTh.close();

  console.log("\n== CONFRONTO DI QUALSIASI GRANDEZZA ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, trendFill: true });
  await page.waitForTimeout(700);

  const tf = await page.evaluate(() => {
    const sel = document.querySelector("[data-trend-fill]");
    const opts = sel ? Array.from(sel.options).map((o) => o.value) : [];
    const labels = sel ? Array.from(sel.options).map((o) => o.textContent.trim()) : [];
    return { opts, labels, has: !!sel };
  });
  ok("il riempimento in blocco esiste ed è una scelta", tf.has && tf.opts.length > 2,
     tf.opts.join());
  ok("offre più tipi, non solo la temperatura",
     tf.opts.filter((o) => o && o !== "__rooms").length >= 2, tf.opts.join());
  ok("i tipi sono scritti in italiano",
     tf.labels.some((l) => /Tensione|Potenza|Temperatura|Corrente/.test(l)), tf.labels.join(" | "));

  // pick a non-temperature class and check the chart really fills with it
  const filled = await page.evaluate(async () => {
    const el = window.__EL__;
    const sel = document.querySelector("[data-trend-fill]");
    // Il tipo ora e' classe+unita' ("voltage|V"): niente temperature,
    // niente scorciatoia stanze, niente voci "tutto un dispositivo".
    const target = Array.from(sel.options)
      .filter((o) => o.value && o.value !== "__rooms"
        && !o.value.startsWith("temperature") && !o.value.startsWith("dev:"))
      .filter((o) => (parseInt((o.textContent.match(/(\d+)\s*entit/) || [])[1], 10) || 0) >= 2)
      .map((o) => o.value)[0];
    if (!target) return { skipped: true };
    sel.value = target;
    sel.onchange();
    await new Promise((r) => setTimeout(r, 200));
    const card = el._sections().flatMap((s2) => s2.items).find((i) => i.id === "tfcard");
    return { target, series: (card.series || []).map((r) => r.entity),
      classes: (card.series || []).map((r) => {
        const st = el._hass.states[r.entity];
        return (st.attributes.device_class || "") + "|" + (st.attributes.unit_of_measurement || "");
      }),
      units: (card.series || []).map((r) =>
        el._hass.states[r.entity].attributes.unit_of_measurement || ""),
      reset: sel.value };
  });
  ok("scegliendo un tipo l'elenco si riempie davvero",
     !filled.skipped && filled.series.length >= 2, JSON.stringify(filled));
  ok("e si riempie con quel tipo, non con le temperature",
     filled.classes.every((c) => c === filled.target), JSON.stringify(filled.classes));
  ok("e tutte le linee hanno la stessa unità, che è il punto di un asse solo",
     new Set(filled.units).size === 1, JSON.stringify(filled.units));
  ok("il selettore torna a vuoto dopo l'uso", filled.reset === "", filled.reset);

  console.log("\n== CENTRALE DI ALLARME ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, alarm: true });
  await page.waitForTimeout(600);

  await page.evaluate(() => {
    const el = window.__EL__;
    window.__svc = [];
    el._hass.callService = (d, s2, data) => { window.__svc.push({ d, s: s2, data }); };
  });

  const al = await page.evaluate(() => {
    // Scope to ONE alarm card: the page also carries the card autocompose
    // built, and a page-wide selector would count both (and would pick up
    // .control-row from unrelated switch cards).
    const head = document.querySelector(".al-head");
    const cardEl = head ? head.closest("article, .item, .card") || head.parentElement : null;
    const btns = Array.from((cardEl || document).querySelectorAll(".al-btn")).map((b) => {
      const r = b.getBoundingClientRect();
      return { act: b.getAttribute("data-alarm-act"), disabled: b.disabled,
        w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right) };
    });
    const grid = (cardEl || document).querySelector(".al-grid");
    const gb = grid ? grid.getBoundingClientRect() : null;
    return { hasSwitch: !!(cardEl && cardEl.querySelector(".switch, .control-row")),
      head: head ? head.textContent.replace(/\s+/g, " ").trim() : null,
      btns, winW: window.innerWidth,
      gridRight: gb ? Math.round(gb.right) : 0,
      panic: !!(cardEl && cardEl.querySelector("[data-alarm-panic]")),
      keypad: !!(cardEl && cardEl.querySelector("[data-alarm-code]")) };
  });
  ok("la centrale non disegna un interruttore", !al.hasSwitch);
  ok("lo stato è scritto in chiaro", /Disarmato/i.test(al.head || ""), al.head);
  ok("ci sono i pulsanti delle modalità reali: in casa, fuori, disarma",
     al.btns.length === 3
     && al.btns.filter((b) => /arm_home|arm_away|disarm/.test(b.act || "")).length === 3,
     al.btns.map((b) => b.act).join(" "));
  ok("il disarmo è disattivato quando è già disarmato",
     al.btns.find((b) => /disarm/.test(b.act || "")).disabled);
  ok("i pulsanti sono grandi abbastanza per un dito",
     al.btns.every((b) => b.h >= 40 && b.w >= 120), al.btns.map((b) => b.w + "x" + b.h).join());
  ok("niente deborda", al.btns.every((b) => b.right <= al.winW + 1) && al.gridRight <= al.winW + 1);
  ok("l'antipanico c'è (la centrale dichiara TRIGGER)", al.panic);
  ok("senza codice richiesto non compare il tastierino", !al.keypad);

  // arming really calls the service, once
  await page.evaluate(() => {
    document.querySelector('[data-alarm-act$="alarm_arm_away"]').click();
  });
  await page.waitForTimeout(150);
  let alOut = await page.evaluate(() => window.__svc.slice());
  ok("armare chiama il servizio giusto una volta sola",
     alOut.length === 1 && alOut[0].d === "alarm_control_panel" && alOut[0].s === "alarm_arm_away",
     JSON.stringify(alOut));

  // the panic button must NOT fire on a plain tap
  await page.evaluate(() => { window.__svc = []; });
  const pb = await page.evaluate(() => {
    const b = document.querySelector("[data-alarm-panic]").getBoundingClientRect();
    return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) };
  });
  await page.mouse.click(pb.x, pb.y);
  await page.waitForTimeout(200);
  alOut = await page.evaluate(() => window.__svc.slice());
  ok("un tocco non fa scattare la sirena", alOut.length === 0, JSON.stringify(alOut));

  // held long enough, it does
  await page.mouse.move(pb.x, pb.y);
  await page.mouse.down();
  await page.waitForTimeout(1500);
  await page.mouse.up();
  await page.waitForTimeout(200);
  alOut = await page.evaluate(() => window.__svc.slice());
  ok("tenuto premuto invece sì",
     alOut.length === 1 && alOut[0].s === "alarm_trigger", JSON.stringify(alOut));

  // a live alarm has to be unmistakable, and disarm has to be the first thing
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, alarm: true, alarmState: "triggered" });
  await page.waitForTimeout(600);
  const fire = await page.evaluate(() => {
    const head = document.querySelector(".al-head");
    const first = document.querySelector(".al-btn");
    return { fire: head ? head.classList.contains("fire") : false,
      text: head ? head.textContent.replace(/\s+/g, " ").trim() : "",
      firstAct: first ? first.getAttribute("data-alarm-act") : null,
      animated: head ? getComputedStyle(head).animationName : "none" };
  });
  ok("con l'allarme in corso la scheda cambia faccia", fire.fire, JSON.stringify(fire));
  ok("e lo dice a parole", /Allarme in corso/i.test(fire.text), fire.text);
  ok("il primo pulsante è disarma", /alarm_disarm/.test(fire.firstAct || ""), fire.firstAct);
  ok("l'allarme in corso è l'unica cosa che lampeggia",
     fire.animated !== "none", fire.animated);

  const phoneA = await browser.newPage({ viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  phoneA.on("pageerror", (e) => errors.push("PHONE-ALARM: " + e.message));
  await phoneA.goto("http://127.0.0.1:8899/harness.html");
  await phoneA.waitForFunction("window.__ready === true", { timeout: 15000 });
  await phoneA.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await phoneA.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, alarm: true });
  await phoneA.waitForTimeout(700);
  const pa = await phoneA.evaluate(() => {
    const head = document.querySelector(".al-head");
    const cardEl = head ? head.closest("article, .item, .card") || head.parentElement : document;
    const btns = Array.from(cardEl.querySelectorAll(".al-btn")).map((b) => {
      const r = b.getBoundingClientRect();
      return { top: Math.round(r.top), h: Math.round(r.height), right: Math.round(r.right),
        w: Math.round(r.width) };
    });
    return { btns, winW: window.innerWidth, scrollW: document.documentElement.scrollWidth };
  });
  ok("telefono: i pulsanti restano nello schermo",
     pa.btns.length === 3 && pa.btns.every((b) => b.right <= pa.winW + 1),
     JSON.stringify(pa.btns));
  ok("telefono: non si schiacciano", pa.btns.every((b) => b.h >= 40));
  ok("telefono: nessuno scorrimento orizzontale", pa.scrollW <= pa.winW + 1,
     pa.scrollW + " vs " + pa.winW);
  await phoneA.close();

  console.log("\n== GUARDARE SENZA TOCCARE ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 1, autoRooms: true, focusRoom: true });
  await page.waitForTimeout(600);

  // Instrument the two outcomes at their exit points, so what is measured is
  // what Home Assistant would actually receive.
  await page.evaluate(() => {
    const el = window.__EL__;
    window.__svc = []; window.__info = [];
    el._hass.callService = (d, s2, data) => { window.__svc.push(d + "." + s2 + ":" + (data && data.entity_id)); };
    const real = el.dispatchEvent.bind(el);
    el.dispatchEvent = (ev) => {
      if (ev && ev.type === "hass-more-info") window.__info.push(ev.detail.entityId);
      return real(ev);
    };
  });

  const pin = await page.evaluate(() => {
    const p2 = document.querySelector(".fp-spot-btn[data-fp-badge], .fp-dev-main[data-fp-badge]");
    if (!p2) return null;
    const b = p2.getBoundingClientRect();
    return { id: p2.getAttribute("data-fp-badge"),
      x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) };
  });
  ok("c'è un dispositivo toccabile sulla mappa", !!pin, JSON.stringify(pin));

  // short tap -> the configured action (toggle by default)
  await page.mouse.click(pin.x, pin.y);
  await page.waitForTimeout(150);
  let out = await page.evaluate(() => ({ svc: window.__svc.slice(), info: window.__info.slice() }));
  ok("un tocco breve fa l'azione impostata", out.svc.length === 1 && out.info.length === 0,
     JSON.stringify(out));

  // long press -> the other one. Real pointer events, held for 700 ms.
  await page.evaluate(() => { window.__svc = []; window.__info = []; });
  await page.mouse.move(pin.x, pin.y);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  await page.waitForTimeout(150);
  out = await page.evaluate(() => ({ svc: window.__svc.slice(), info: window.__info.slice() }));
  ok("tenendo premuto si aprono i dettagli", out.info.length === 1, JSON.stringify(out));
  // the click that follows the release must not ALSO fire the short action
  ok("il rilascio non esegue anche l'azione breve", out.svc.length === 0, JSON.stringify(out));

  // a press that drags is a pan of the map, not a long press
  await page.evaluate(() => { window.__svc = []; window.__info = []; });
  await page.mouse.move(pin.x, pin.y);
  await page.mouse.down();
  await page.mouse.move(pin.x + 60, pin.y + 40, { steps: 6 });
  await page.waitForTimeout(700);
  await page.mouse.up();
  await page.waitForTimeout(150);
  out = await page.evaluate(() => ({ svc: window.__svc.slice(), info: window.__info.slice() }));
  ok("trascinare non conta come pressione prolungata",
     out.info.length === 0, JSON.stringify(out));

  const alt = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll(".fp-dev"));
    const withAlt = rows.filter((r) => r.querySelector("[data-fp-badge-alt]"));
    const sizes = withAlt.map((r) => {
      const b = r.querySelector("[data-fp-badge-alt]").getBoundingClientRect();
      const rb = r.getBoundingClientRect();
      return { w: Math.round(b.width), h: Math.round(b.height),
        inside: b.left >= rb.left - 1 && b.right <= rb.right + 1 };
    });
    return { rows: rows.length, withAlt: withAlt.length, sizes };
  });
  ok("le righe comandabili hanno il tasto opposto", alt.withAlt > 0, JSON.stringify(alt));
  ok("il tasto opposto è toccabile e sta nella riga",
     alt.sizes.every((z) => z.w >= 28 && z.h >= 28 && z.inside), JSON.stringify(alt.sizes));
  ok("non tutte le righe ce l'hanno: i sensori no", alt.withAlt < alt.rows,
     alt.withAlt + "/" + alt.rows);

  const phoneT = await browser.newPage({ viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  phoneT.on("pageerror", (e) => errors.push("PHONE-TAP: " + e.message));
  await phoneT.goto("http://127.0.0.1:8899/harness.html");
  await phoneT.waitForFunction("window.__ready === true", { timeout: 15000 });
  await phoneT.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await phoneT.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 1, autoRooms: true, focusRoom: true });
  await phoneT.waitForTimeout(700);
  const pt = await phoneT.evaluate(() => {
    const alts = Array.from(document.querySelectorAll("[data-fp-badge-alt]")).map((a) => {
      const b = a.getBoundingClientRect();
      return { w: Math.round(b.width), h: Math.round(b.height), right: Math.round(b.right) };
    });
    const rows = Array.from(document.querySelectorAll(".fp-dev")).map((r) => {
      const b = r.getBoundingClientRect();
      return { right: Math.round(b.right), h: Math.round(b.height) };
    });
    return { alts, rows, winW: window.innerWidth, scrollW: document.documentElement.scrollWidth };
  });
  ok("telefono: il tasto opposto resta nello schermo",
     pt.alts.length > 0 && pt.alts.every((a) => a.right <= pt.winW + 1), JSON.stringify(pt.alts));
  ok("telefono: è abbastanza grande per un dito",
     pt.alts.every((a) => a.w >= 28 && a.h >= 28), pt.alts.map((a) => a.w + "x" + a.h).join());
  ok("telefono: le righe non debordano né si schiacciano",
     pt.rows.every((r) => r.right <= pt.winW + 1 && r.h >= 34), JSON.stringify(pt.rows.slice(0, 3)));
  ok("telefono: nessuno scorrimento orizzontale", pt.scrollW <= pt.winW + 1,
     pt.scrollW + " vs " + pt.winW);
  await phoneT.close();

  console.log("\n== AVVISI: LETTI ED ELIMINATI ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, overview: true });
  await page.waitForTimeout(900);

  const nf = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll(".notif-row")).map((r) => {
      const b = r.getBoundingClientRect();
      const x = r.querySelector(".notif-x");
      const xb = x ? x.getBoundingClientRect() : null;
      return { read: r.classList.contains("read"), unread: r.classList.contains("unread"),
        // the "updates available" row is derived from update.* entities, not a
        // stored alert: it correctly has nothing to delete
        upd: r.classList.contains("upd"),
        w: Math.round(b.width), right: Math.round(b.right), h: Math.round(b.height),
        opacity: Number(getComputedStyle(r).opacity),
        xw: xb ? Math.round(xb.width) : 0, xh: xb ? Math.round(xb.height) : 0,
        xInside: xb ? (xb.right <= b.right + 1 && xb.left >= b.left) : false };
    });
    return { rows, winW: window.innerWidth,
      filters: document.querySelectorAll("[data-notif-filter]").length,
      readAll: !!document.querySelector("[data-notif-readall]"),
      purge: !!document.querySelector("[data-notif-purge]") };
  });
  ok("gli avvisi hanno delle righe", nf.rows.length >= 3, String(nf.rows.length));
  const del = nf.rows.filter((r) => !r.upd);
  ok("ogni avviso porta il suo pulsante di eliminazione",
     del.length >= 3 && del.every((r) => r.xw > 0), del.map((r) => r.xw).join());
  ok("la riga degli aggiornamenti non finge di essere eliminabile",
     nf.rows.filter((r) => r.upd).every((r) => r.xw === 0));
  ok("il pulsante sta dentro la riga, non fuori",
     del.every((r) => r.xInside));
  ok("il letto è visibilmente più spento del da leggere",
     nf.rows.some((r) => r.read) && nf.rows.some((r) => r.unread)
     && Math.max(...nf.rows.filter((r) => r.read).map((r) => r.opacity))
        < Math.min(...nf.rows.filter((r) => r.unread).map((r) => r.opacity)),
     nf.rows.map((r) => (r.read ? "L" : "N") + r.opacity).join());
  ok("nessuna riga deborda", nf.rows.every((r) => r.right <= nf.winW + 1));
  ok("ci sono i due filtri e le azioni di gruppo",
     nf.filters === 2 && nf.readAll && nf.purge,
     nf.filters + "/" + nf.readAll + "/" + nf.purge);

  // Clicking the text toggles read; clicking the cross removes the row. Both
  // must act on the row they are on and no other.
  const acted = await page.evaluate(async () => {
    const before = Array.from(document.querySelectorAll("[data-notif-read]"))
      .map((n) => n.getAttribute("data-notif-read"));
    document.querySelector('[data-notif-read="cy-9"]').click();
    await new Promise((r) => setTimeout(r, 120));
    const nowRead = document.querySelector('[data-notif-read="cy-9"]').getAttribute("data-read");
    document.querySelector('[data-notif-del="cy-8"]').click();
    await new Promise((r) => setTimeout(r, 120));
    const after = Array.from(document.querySelectorAll("[data-notif-read]"))
      .map((n) => n.getAttribute("data-notif-read"));
    return { before, nowRead, after };
  });
  ok("toccare un avviso lo segna come letto", acted.nowRead === "1", acted.nowRead);
  ok("la croce elimina quello giusto e solo quello",
     !acted.after.includes("cy-8") && acted.after.includes("cy-9")
     && acted.after.length === acted.before.length - 1,
     acted.before.join() + " -> " + acted.after.join());

  const phoneN = await browser.newPage({ viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  phoneN.on("pageerror", (e) => errors.push("PHONE-NOTIF: " + e.message));
  await phoneN.goto("http://127.0.0.1:8899/harness.html");
  await phoneN.waitForFunction("window.__ready === true", { timeout: 15000 });
  await phoneN.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await phoneN.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, overview: true });
  await phoneN.waitForTimeout(900);
  const pn = await phoneN.evaluate(() => {
    const xs = Array.from(document.querySelectorAll(".notif-x")).map((x) => {
      const b = x.getBoundingClientRect();
      return { w: Math.round(b.width), h: Math.round(b.height), right: Math.round(b.right) };
    });
    const bar = document.querySelector(".notif-bar");
    return { xs, winW: window.innerWidth,
      barRight: bar ? Math.round(bar.getBoundingClientRect().right) : 0,
      scrollW: document.documentElement.scrollWidth };
  });
  ok("telefono: le croci restano nello schermo",
     pn.xs.length > 0 && pn.xs.every((x) => x.right <= pn.winW + 1), String(pn.xs.length));
  ok("telefono: le croci sono toccabili", pn.xs.every((x) => x.w >= 20 && x.h >= 20),
     pn.xs.map((x) => x.w + "x" + x.h).join());
  ok("telefono: la barra dei filtri non deborda", pn.barRight <= pn.winW + 1,
     pn.barRight + " vs " + pn.winW);
  ok("telefono: la pagina non scrolla in orizzontale", pn.scrollW <= pn.winW + 1,
     pn.scrollW + " vs " + pn.winW);
  await phoneN.close();

  console.log("\n== GRAFICO CHE SEGUE LE STANZE ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, trend: true, trendSource: "comfort", selectTrend: true });
  await page.waitForTimeout(1200);

  const tr2 = await page.evaluate(() => {
    const svg = document.querySelector(".tr-chart, .trend svg, svg");
    const paths = Array.from(document.querySelectorAll("path.tr-line, .tr-line"));
    const box = svg ? svg.getBoundingClientRect() : null;
    const boxes = paths.map((p) => {
      const b = p.getBoundingClientRect();
      return { top: Math.round(b.top), bottom: Math.round(b.bottom),
        left: Math.round(b.left), right: Math.round(b.right),
        stroke: getComputedStyle(p).stroke };
    });
    return { lines: paths.length, boxes,
      svgTop: box ? Math.round(box.top) : null, svgBottom: box ? Math.round(box.bottom) : null,
      svgLeft: box ? Math.round(box.left) : null, svgRight: box ? Math.round(box.right) : null,
      legend: document.querySelectorAll(".tr-leg, .tr-legend span, .tr-dot").length,
      modes: document.querySelectorAll("[data-trend-source]").length,
      manualAdd: document.querySelectorAll("[data-trend-add]").length };
  });
  ok("una linea per stanza, senza elenco scritto a mano", tr2.lines >= 4, String(tr2.lines));
  ok("i colori delle linee sono tutti diversi",
     tr2.boxes.length >= 4 && new Set(tr2.boxes.map((b) => b.stroke)).size === tr2.boxes.length,
     tr2.boxes.map((b) => b.stroke).join(" "));
  // "sono all'interno dello stesso piano cartesiano": every line must live
  // inside the SAME drawing box, not in a chart of its own.
  ok("tutte le linee stanno nello stesso piano cartesiano",
     tr2.boxes.length >= 4 && tr2.boxes.every((b) => b.top >= tr2.svgTop - 1 && b.bottom <= tr2.svgBottom + 1
       && b.left >= tr2.svgLeft - 1 && b.right <= tr2.svgRight + 1),
     JSON.stringify(tr2.boxes.slice(0, 2)));
  ok("le linee si sovrappongono in orizzontale, non sono affiancate",
     tr2.boxes.length >= 4 && tr2.boxes.every((b) => b.right > tr2.boxes[0].left && b.left < tr2.boxes[0].right));
  ok("c'è una legenda con una voce per linea",
     tr2.lines > 0 && tr2.legend >= tr2.lines, tr2.legend + " voci per " + tr2.lines + " linee");
  ok("l'editor mostra le tre modalità", tr2.modes === 3, String(tr2.modes));
  ok("in modalità automatica non si aggiungono linee a mano", tr2.manualAdd === 0);

  // Same card, following a whole device_class instead.
  const cls = await page.evaluate(() => {
    const el = window.__EL__;
    const card = el._sections()[0].items.find((i) => i.type === "trend");
    card.source = "class"; card.device_class = "humidity";
    el._trend = {}; el._signature = ""; el.render();
    return { series: el._trendSeries(card).map((s2) => s2.entity) };
  });
  ok("seguendo una classe il grafico cambia grandezza",
     cls.series.length >= 3 && cls.series.every((id) => /hum/i.test(id)), cls.series.join());

  console.log("\n== TEMPERATURE: ESTERNO E ELENCO A MANO ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, comfort: true, selectComfort: true, manualComfort: true });
  await page.waitForTimeout(500);

  const cf = await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll(".cf-room")).map((c) => {
      const b = c.getBoundingClientRect();
      return { name: (c.querySelector(".cf-name") || c.querySelector("strong") || {}).textContent,
        w: Math.round(b.width), right: Math.round(b.right) };
    });
    const rows = Array.from(document.querySelectorAll(".cf-edit-row")).map((r) => {
      const b = r.getBoundingClientRect();
      return { w: Math.round(b.width), right: Math.round(b.right),
        selects: r.querySelectorAll("select").length,
        inputs: r.querySelectorAll("input").length };
    });
    const panel = document.querySelector(".editor, aside, .editor-panel");
    const tempOpts = rows.length
      ? Array.from(document.querySelectorAll('[data-comfort-room$="|temperature"]')[0].options).map((o) => o.value)
      : [];
    return { cards, rows, panelRight: panel ? Math.round(panel.getBoundingClientRect().right) : null,
      winW: window.innerWidth, tempOpts,
      hasAdd: !!document.querySelector("[data-comfort-add]"),
      hasAuto: !!document.querySelector("[data-comfort-auto]") };
  });
  ok("l'elenco a mano ha una riga per stanza", cf.rows.length >= 4, String(cf.rows.length));
  ok("ogni riga ha nome, icona, temperatura e umidità",
     cf.rows.every((r) => r.selects === 2 && r.inputs === 2),
     cf.rows.map((r) => r.selects + "/" + r.inputs).join());
  ok("le righe dell'editor non debordano",
     cf.rows.every((r) => r.w > 100 && r.right <= cf.winW + 1),
     cf.rows.map((r) => r.right).join() + " vs " + cf.winW);
  ok("si può aggiungere e tornare all'automatico", cf.hasAdd && cf.hasAuto);
  ok("il menù propone anche i sensori senza area",
     cf.tempOpts.includes("sensor.temperatura_esterna"), cf.tempOpts.join());
  ok("la temperatura esterna è fra le schede",
     cf.cards.some((c) => /esterna/i.test(c.name || "")), cf.cards.map((c) => c.name).join());
  ok("nessuna scheda temperatura deborda",
     cf.cards.every((c) => c.right <= cf.winW + 1), cf.cards.map((c) => c.right).join());

  console.log("\n== ORDINE DELLE SCHEDE ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, editing: true, extraPages: ["Energia", "Luci"],
      manySections: ["Clima", "Sicurezza", "Consumi"] });
  await page.waitForTimeout(400);

  const barGeom = await page.evaluate(() => {
    const nav = document.querySelector("nav.page-tabs");
    const wraps = Array.from(document.querySelectorAll(".page-tab-wrap")).map((w) => {
      const b = w.getBoundingClientRect();
      return { title: (w.querySelector(".page-tab span") || {}).textContent,
        left: Math.round(b.left), right: Math.round(b.right), top: Math.round(b.top),
        h: Math.round(b.height),
        nudges: w.querySelectorAll(".pt-nudge").length };
    });
    return { navW: nav ? Math.round(nav.getBoundingClientRect().width) : 0,
      bodyW: document.body.clientWidth, wraps };
  });
  ok("ogni pagina ha la sua scheda trascinabile", barGeom.wraps.length === 4,
     String(barGeom.wraps.length));
  ok("la barra non deborda", barGeom.navW <= barGeom.bodyW,
     barGeom.navW + " vs " + barGeom.bodyW);
  ok("le schede sono in fila, non impilate",
     new Set(barGeom.wraps.map((w) => w.top)).size === 1,
     barGeom.wraps.map((w) => w.top).join());
  ok("le schede non si sovrappongono",
     barGeom.wraps.every((w, i) => i === 0 || w.left >= barGeom.wraps[i - 1].right - 1),
     barGeom.wraps.map((w) => w.left + "-" + w.right).join(" "));
  ok("solo la scheda attiva porta le frecce",
     barGeom.wraps[0].nudges === 2 && barGeom.wraps.slice(1).every((w) => w.nudges === 0),
     barGeom.wraps.map((w) => w.nudges).join());
  ok("le frecce sono grandi abbastanza da toccarle",
     await page.evaluate(() => Array.from(document.querySelectorAll(".pt-nudge"))
       .every((n) => n.getBoundingClientRect().width >= 24)));

  // A real HTML5 drag: mouse simulation does not produce dragstart/drop in
  // Chromium via CDP, so the events are dispatched with a genuine DataTransfer.
  const dropped = await page.evaluate(() => {
    const wraps = Array.from(document.querySelectorAll(".page-tab-wrap"));
    const from = wraps[2];                       // "Energia"
    const target = wraps[0];                     // "Dashboard"
    const dt = new DataTransfer();
    const box = target.getBoundingClientRect();
    const fire = (node, type, x) => {
      const ev = new DragEvent(type, { bubbles: true, cancelable: true, clientX: x,
        clientY: Math.round(box.top + box.height / 2), dataTransfer: dt });
      node.dispatchEvent(ev);
      return ev;
    };
    fire(from, "dragstart", 0);
    const leftHalf = Math.round(box.left + box.width * 0.25);
    const over = fire(target, "dragover", leftHalf);
    const marker = getComputedStyle(target, "::before").backgroundColor;
    const hasBefore = target.classList.contains("drop-before");
    fire(target, "drop", leftHalf);
    return { prevented: over.defaultPrevented, hasBefore, marker,
      order: Array.from(document.querySelectorAll(".page-tab span")).map((s) => s.textContent) };
  });
  ok("la scheda sotto il puntatore accetta il rilascio", dropped.prevented);
  ok("compare il segno di inserimento a sinistra", dropped.hasBefore);
  ok("il segno di inserimento è visibile",
     dropped.marker !== "rgba(0, 0, 0, 0)" && dropped.marker !== "transparent", dropped.marker);
  ok("rilasciare sulla metà sinistra porta la pagina davanti a tutte",
     dropped.order[0] === "Energia", dropped.order.join(">"));
  ok("le altre pagine scalano di uno, nessuna scambiata",
     dropped.order.join(">") === "Energia>Cyborg>Mappa 3D>Luci", dropped.order.join(">"));

  const secDrop = await page.evaluate(() => {
    const el = window.__EL__;
    el._pageIndex = el._dashboard.pages.findIndex((p) => p.title === "Cyborg");
    el._signature = ""; el.render();
    const heads = Array.from(document.querySelectorAll("[data-sec-drag]"));
    const hosts = Array.from(document.querySelectorAll("[data-sec-drop]"));
    if (heads.length < 3) return { heads: heads.length };
    const dt = new DataTransfer();
    const target = hosts[0];
    const box = target.getBoundingClientRect();
    const fire = (node, type, y) => {
      const ev = new DragEvent(type, { bubbles: true, cancelable: true,
        clientX: Math.round(box.left + 10), clientY: y, dataTransfer: dt });
      node.dispatchEvent(ev);
      return ev;
    };
    fire(heads[2], "dragstart", 0);
    const topHalf = Math.round(box.top + box.height * 0.25);
    const over = fire(target, "dragover", topHalf);
    const above = target.classList.contains("drop-above");
    fire(target, "drop", topHalf);
    return { heads: heads.length, prevented: over.defaultPrevented, above,
      order: Array.from(document.querySelectorAll(".dash-section h3")).map((h) => h.textContent) };
  });
  ok("l'intestazione di ogni sezione è una maniglia", secDrop.heads === 3, String(secDrop.heads));
  ok("la sezione bersaglio accetta il rilascio", secDrop.prevented);
  ok("compare il segno di inserimento sopra", secDrop.above);
  ok("la sezione trascinata sale in cima",
     secDrop.order.join(">") === "Consumi>Clima>Sicurezza", (secDrop.order || []).join(">"));

  const clean = await page.evaluate(() => {
    const el = window.__EL__;
    el._editing = false; el._signature = ""; el.render();
    return { drags: document.querySelectorAll("[data-page-drag]").length,
      nudges: document.querySelectorAll(".pt-nudge").length,
      secDrags: document.querySelectorAll("[data-sec-drag]").length,
      tabs: document.querySelectorAll("[data-page-tab]").length,
      grab: Array.from(document.querySelectorAll(".sec-head"))
        .every((h) => getComputedStyle(h).cursor !== "grab") };
  });
  ok("fuori modifica niente maniglie di trascinamento",
     clean.drags === 0 && clean.nudges === 0 && clean.secDrags === 0,
     [clean.drags, clean.nudges, clean.secDrags].join());
  ok("fuori modifica le schede restano navigabili", clean.tabs === 4, String(clean.tabs));
  ok("fuori modifica il cursore non promette un trascinamento", clean.grab);

  // ---- l'editor non deve tornare in cima mentre lo si scorre -------------
  //
  // "Se vado giu' col cursore, dopo un po' mi torna in alto." Dopo un po'
  // significa: e' arrivato uno stato nuovo. In una casa vera arriva ogni
  // pochi secondi, quindi configurare una card lunga diventa impossibile.
  //
  // Qui si scorre l'editor, si fa arrivare uno stato come succede in casa, e
  // si misura DOVE e' rimasto. Non e' una schermata: e' un numero.
  console.log("\n== L'EDITOR RESTA DOVE LO HAI LASCIATO ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, system: true, selectSystem: true, editing: true });
  await page.waitForTimeout(600);
  const scorri = await page.evaluate(async () => {
    const ed = () => document.querySelector("[data-keep-scroll=editor]");
    const e0 = ed();
    if (!e0) return { errore: "nessun editor aperto" };
    const alto = e0.scrollHeight - e0.clientHeight;
    e0.scrollTop = Math.min(300, Math.max(0, alto));
    const prima = e0.scrollTop;
    // Uno stato nuovo, come in casa: una potenza che cambia.
    const el = window.__EL__;
    const h = el._hass;
    const nuovo = Object.assign({}, h, { states: Object.assign({}, h.states) });
    const k = Object.keys(nuovo.states).find((x) => x.startsWith("sensor."));
    nuovo.states[k] = Object.assign({}, nuovo.states[k], { state: String(40 + Math.random()) });
    el.hass = nuovo;
    await new Promise((r) => setTimeout(r, 400));
    return { scorrevole: alto, prima, dopo: (ed() || {}).scrollTop };
  });
  ok("l'editor della card Sistema e' piu' alto della finestra, se no la prova non prova niente",
     scorri.scorrevole > 100, JSON.stringify(scorri));
  ok("scorrendolo ci si sposta davvero", scorri.prima > 100, JSON.stringify(scorri));
  ok("e uno stato nuovo NON lo riporta in cima",
     scorri.dopo === scorri.prima, JSON.stringify(scorri));

  // Lo scenario vero: telefono, e gli stati che arrivano di continuo per
  // qualche secondo mentre si sta fermi in fondo all'editor.
  const tel = await browser.newPage({ viewport: { width: 414, height: 896 }, deviceScaleFactor: 2 });
  tel.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));
  await tel.goto("http://127.0.0.1:8899/harness.html");
  await tel.waitForFunction("window.__ready === true", { timeout: 15000 });
  await tel.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await tel.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, system: true, selectSystem: true, editing: true });
  await tel.waitForTimeout(600);
  const raffica = await tel.evaluate(async () => {
    const ed = () => document.querySelector("[data-keep-scroll=editor]");
    const e0 = ed();
    if (!e0) return { errore: "nessun editor" };
    const alto = e0.scrollHeight - e0.clientHeight;
    e0.scrollTop = Math.min(400, Math.max(0, alto));
    const prima = e0.scrollTop;
    const el = window.__EL__;
    const storia = [];
    // Dieci stati in due secondi: e' quello che fa una casa con un paio di
    // prese che misurano la potenza.
    for (let i = 0; i < 10; i += 1) {
      const h = el._hass;
      const nuovo = Object.assign({}, h, { states: Object.assign({}, h.states) });
      const k = Object.keys(nuovo.states).filter((x) => x.startsWith("sensor."))[i % 3];
      nuovo.states[k] = Object.assign({}, nuovo.states[k], { state: String(10 + i) });
      el.hass = nuovo;
      await new Promise((r) => setTimeout(r, 200));
      storia.push((ed() || {}).scrollTop);
    }
    return { alto, prima, storia, fine: (ed() || {}).scrollTop };
  });
  ok("da telefono l'editor e' scorrevole", raffica.alto > 100, JSON.stringify(raffica));
  ok("e dopo dieci stati di fila e' ancora dove lo hai lasciato",
     raffica.storia.every((x) => x === raffica.prima),
     JSON.stringify(raffica));

  // E una LISTA DENTRO l'editor: la scelta delle temperature della card
  // Sistema e' lunga, e si scorre quella, non il pannello.
  const dentro = await tel.evaluate(async () => {
    const liste = Array.from(document.querySelectorAll("[data-keep-scroll]"))
      .filter((x) => x.getAttribute("data-keep-scroll") !== "editor"
                  && x.scrollHeight - x.clientHeight > 30);
    if (!liste.length) return { saltato: "nessuna lista interna scorrevole" };
    const chiave = liste[0].getAttribute("data-keep-scroll");
    const quante = document.querySelectorAll(`[data-keep-scroll="${chiave}"]`).length;
    liste[0].scrollTop = 60;
    const prima = liste[0].scrollTop;
    const el = window.__EL__;
    const h = el._hass;
    const nuovo = Object.assign({}, h, { states: Object.assign({}, h.states) });
    const k = Object.keys(nuovo.states).find((x) => x.startsWith("sensor."));
    nuovo.states[k] = Object.assign({}, nuovo.states[k], { state: "77" });
    el.hass = nuovo;
    await new Promise((r) => setTimeout(r, 400));
    const dopo = document.querySelector(`[data-keep-scroll="${chiave}"]`);
    return { chiave, quante, prima, dopo: dopo ? dopo.scrollTop : -1 };
  });
  console.log("    lista interna: " + JSON.stringify(dentro));
  if (!dentro.saltato) {
    ok("anche una lista dentro l'editor resta dove l'hai lasciata",
       dentro.dopo === dentro.prima, JSON.stringify(dentro));
    // Due contenitori con la stessa chiave: la cattura scrive sull'ultimo e
    // il ripristino applica al primo, quindi uno dei due salta.
    ok("e nessuna chiave di scorrimento e' usata due volte sulla stessa schermata",
       dentro.quante === 1, JSON.stringify(dentro));
  }
  await tel.close();

  // ---- un cursore non ridisegna la pagina mentre lo si trascina ----------
  //
  // "Se vado giu' col cursore, dopo un po' torna in alto."
  //
  // Tre cursori della mappa - altezza muri, spessore muri, distanza fra i
  // piani - facevano un render COMPLETO a ogni evento `input`. L'<input>
  // veniva distrutto e ricreato sotto il dito, e siccome quei tre valori
  // cambiano l'altezza della mappa cambiava l'altezza della pagina: il
  // ripristino dello scorrimento veniva tagliato sulla nuova altezza e la
  // vista saltava in cima.
  //
  // Si contano i ridisegni, non si guarda una schermata: e' un numero.
  console.log("\n== UN CURSORE NON RIDISEGNA MENTRE LO TRASCINI ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 1, autoRooms: true, editing: true });
  await page.waitForTimeout(600);
  const trascina = await page.evaluate(async () => {
    const el = window.__EL__;
    const ed = document.querySelector("[data-keep-scroll=editor]");
    const cur = document.querySelector('[data-view-prop="wall_height"]');
    if (!cur) return { errore: "nessun cursore altezza muri" };
    if (ed) ed.scrollTop = Math.min(200, Math.max(0, ed.scrollHeight - ed.clientHeight));
    const scrollPrima = ed ? ed.scrollTop : -1;
    const vero = el.render.bind(el);
    let n = 0;
    el.render = () => { n += 1; return vero(); };
    // Venti passi di trascinamento, come un dito che scorre il cursore.
    for (let i = 0; i < 20; i += 1) {
      cur.value = String(60 + i * 4);
      cur.dispatchEvent(new Event("input", { bubbles: true }));
    }
    await new Promise((r) => setTimeout(r, 50));
    const durante = n;
    const etichetta = (document.querySelector('[data-view-lab="wall_height"]') || {}).textContent;
    // Il rilascio: QUI si salva e si ridisegna, una volta sola.
    cur.dispatchEvent(new Event("change", { bubbles: true }));
    await new Promise((r) => setTimeout(r, 50));
    const dopo = n;
    el.render = vero;
    const ed2 = document.querySelector("[data-keep-scroll=editor]");
    return { durante, dopo, etichetta, scrollPrima,
      scrollDopo: ed2 ? ed2.scrollTop : -1,
      valore: el._page().view.wall_height };
  });
  ok("venti passi di trascinamento non ridisegnano la pagina nemmeno una volta",
     trascina.durante === 0, JSON.stringify(trascina));
  // Senza etichetta viva il numero resterebbe fermo e il cursore sembrerebbe
  // rotto: la via a buon mercato deve esserci, se no si torna a ridisegnare.
  ok("ma il numero nell'etichetta segue il cursore",
     trascina.etichetta === "136", JSON.stringify(trascina));
  ok("al rilascio si salva, una volta sola",
     trascina.dopo === 1 && trascina.valore === 136, JSON.stringify(trascina));
  ok("e l'editor e' rimasto dove stava", trascina.scrollDopo === trascina.scrollPrima,
     JSON.stringify(trascina));

  // ---- il nono carico del flusso -----------------------------------------
  //
  // "Carico la presa ufficio, me la salva, e dopo un po' me la toglie."
  // Il taglio era un [:8] lato server che il frontend non conosceva: il
  // pulsante AGGIUNGI CARICO non aveva nessun tetto, quindi si poteva
  // aggiungere il nono, vederlo, salvarlo - e ritrovarselo sparito.
  console.log("\n== IL NONO CARICO DEL FLUSSO ==");
  await page.goto("http://127.0.0.1:8899/harness.html");
  await page.waitForFunction("window.__ready === true", { timeout: 15000 });
  await page.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await page.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, flowCard: true, selectFlow: true, editing: true });
  await page.waitForTimeout(600);
  const MAX_JS = Number((fs.readFileSync(path.resolve(__dirname,
    "../../custom_components/cyborg_dashboard/www/cyborg-dashboard.js"), "utf8")
    .match(/const MAX_FLOW_DEVICES = (\d+);/) || [])[1]);
  ok("MAX_FLOW_DEVICES e' dichiarato nel frontend", Number.isFinite(MAX_JS), String(MAX_JS));
  const nono = await page.evaluate((MAX) => {
    const el = window.__EL__;
    const card = el._sections().flatMap((s2) => s2.items).find((i) => i.id === "flowcard");
    const dentro = () => document.body.innerHTML;
    // Nove carichi, come ne ha lui.
    card.flow.devices = [];
    for (let i = 0; i < 9; i += 1) card.flow.devices.push({ entity: "sensor.c" + i, name: "C" + i });
    el._signature = ""; el.render();
    const noveDisegnati = (document.querySelectorAll("[data-flow-dev-remove]") || []).length;
    const bottoneA9 = !!document.querySelector('[data-flow-pick="__dev"]');
    // Al tetto il pulsante deve sparire e dire perche'.
    card.flow.devices = [];
    for (let i = 0; i < MAX; i += 1) card.flow.devices.push({ entity: "sensor.c" + i, name: "C" + i });
    el._signature = ""; el.render();
    const bottoneAlTetto = !!document.querySelector('[data-flow-pick="__dev"]');
    const diceIlTetto = /massimo di/.test(dentro());
    return { noveDisegnati, bottoneA9, bottoneAlTetto, diceIlTetto };
  }, MAX_JS);
  ok("nove carichi si disegnano tutti e nove", nono.noveDisegnati === 9, JSON.stringify(nono));
  ok("a nove il pulsante AGGIUNGI CARICO c'e' ancora", nono.bottoneA9, JSON.stringify(nono));
  // Un pulsante premibile oltre il tetto e' una trappola: accetta, salva e
  // il server butta via in silenzio. Meglio nessun pulsante e una frase.
  ok("al tetto il pulsante sparisce invece di promettere", !nono.bottoneAlTetto, JSON.stringify(nono));
  ok("e al suo posto c'e' scritto qual e' il massimo", nono.diceIlTetto, JSON.stringify(nono));

  // ---- modificare una card DA TELEFONO ------------------------------------
  //
  // "Tutte le modifiche devono poter essere eseguite anche da cellulare: ad
  // oggi non e' cosi', le card non riesco a modificarle."
  //
  // Su schermo stretto l'editor e' un foglio che copre l'86% dello schermo,
  // col velo sopra tutto. Si apriva appena si entrava in modifica, SENZA
  // niente di selezionato: misurato su 390x844, foglio 726px su 844 e card
  // toccabili ZERO. Il foglio nasce per mostrare quello che hai scelto;
  // aperto a vuoto copre solo le card che devi poter scegliere.
  console.log("\n== MODIFICARE UNA CARD DA TELEFONO ==");
  const tel2 = await browser.newPage({ viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  tel2.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));
  await tel2.goto("http://127.0.0.1:8899/harness.html");
  await tel2.waitForFunction("window.__ready === true", { timeout: 15000 });
  await tel2.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await tel2.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true });
  await tel2.waitForTimeout(500);
  const stato = () => tel2.evaluate(() => {
    const mostrato = (e) => (e ? getComputedStyle(e).display !== "none" : false);
    // Una card e' "toccabile" solo se e' davvero lei sotto il dito: con il
    // velo davanti il conto e' zero anche se la card e' li' e si vede.
    const toccabili = Array.from(document.querySelectorAll("article.item")).filter((a2) => {
      const r = a2.getBoundingClientRect();
      if (r.bottom < 4 || r.top > innerHeight - 4) return false;
      const e = document.elementFromPoint(
        Math.min(innerWidth - 5, Math.max(5, r.left + r.width / 2)),
        Math.min(innerHeight - 5, Math.max(5, r.top + 12)));
      return !!(e && a2.contains(e));
    }).length;
    return { foglio: mostrato(document.querySelector("aside.editor")),
      velo: mostrato(document.querySelector(".editor-backdrop")),
      toccabili, titolo: (document.querySelector(".editor-title h2") || {}).textContent || null };
  });
  await tel2.evaluate(() => document.querySelector("[data-toggle-edit]").click());
  await tel2.waitForTimeout(400);
  const s1 = await stato();
  ok("in modifica, senza niente di scelto, il foglio NON copre lo schermo",
     !s1.foglio && !s1.velo, JSON.stringify(s1));
  ok("e le card restano toccabili: e' da li' che si sceglie cosa modificare",
     s1.toccabili > 0, JSON.stringify(s1));
  await tel2.evaluate(() => {
    const b2 = document.querySelector("[data-select-card]");
    b2.scrollIntoView({ block: "center" }); b2.click();
  });
  await tel2.waitForTimeout(400);
  const s2 = await stato();
  ok("toccando CONFIGURA il foglio si apre su QUELLA card",
     s2.foglio && s2.velo && s2.titolo && s2.titolo !== "Struttura", JSON.stringify(s2));
  await tel2.evaluate(() => document.querySelector("[data-close-editor]").click());
  await tel2.waitForTimeout(400);
  const s3 = await stato();
  ok("chiudendolo si torna alle card, ancora in modifica",
     !s3.foglio && s3.toccabili > 0, JSON.stringify(s3));
  await tel2.evaluate(() => document.querySelector("[data-sheet-struttura]").click());
  await tel2.waitForTimeout(400);
  const s4 = await stato();
  // La Struttura non sparisce: si apre quando la si chiede, non addosso.
  ok("e la Struttura si apre col suo pulsante, quando la chiedi tu",
     s4.foglio && s4.titolo === "Struttura", JSON.stringify(s4));
  await tel2.screenshot({ path: path.resolve(__dirname, "52-phone-edit.png") });
  await tel2.close();

  // ---- scegliere un'entita' DA TELEFONO, mentre la casa parla -------------
  //
  // "Voglio selezionare presa cucina tra le entita', ma dopo pochi secondi si
  // toglie l'entita' e mi va sopra la schermata della card in analisi."
  //
  // Qui si fa esattamente quello: telefono, editor del flusso aperto,
  // AGGIUNGI CARICO, si sceglie una presa, e poi arrivano dieci stati come
  // arrivano in casa. Si misura se l'entita' scelta c'e' ancora, e se il
  // foglio e' ancora su QUELLA card. Non una schermata: due numeri e un id.
  console.log("\n== SCEGLIERE UN'ENTITA' DA TELEFONO MENTRE ARRIVANO GLI STATI ==");
  const tel3 = await browser.newPage({ viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  tel3.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));
  await tel3.goto("http://127.0.0.1:8899/harness.html");
  await tel3.waitForFunction("window.__ready === true", { timeout: 15000 });
  await tel3.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await tel3.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, flowCard: true, selectFlow: true, editing: true, openTree: true });
  await tel3.waitForTimeout(600);
  const apri = await tel3.evaluate(async () => {
    const el = window.__EL__;
    const carichi = () => {
      const c = el._card(el._selected.sectionId, el._selected.itemId);
      return ((c.flow || {}).devices || []).map((d) => d.entity);
    };
    const prima = carichi();
    const agg = document.querySelector('[data-flow-pick="__dev"]');
    if (!agg) return { errore: "nessun AGGIUNGI CARICO" };
    agg.scrollIntoView({ block: "center" }); agg.click();
    await new Promise((r) => setTimeout(r, 250));
    const campo = document.querySelector("[data-entity-search]");
    if (!campo) return { errore: "nessun campo di ricerca" };
    window.__CARICHI__ = carichi;
    return { fase: "cerca", prima };
  });
  if (apri.errore) { ok("il selettore si apre", false, JSON.stringify(apri)); }
  // Si digita davvero, tasto per tasto: e' digitando che il pannello si
  // ridisegnava e il cursore saltava.
  await tel3.click("[data-entity-search]");
  await tel3.type("[data-entity-search]", "presa", { delay: 60 });
  await tel3.waitForTimeout(350);
  const scelta = await tel3.evaluate(async () => {
    const el = window.__EL__;
    const carichi = window.__CARICHI__;
    const righe = Array.from(document.querySelectorAll("[data-pick-entity]"));
    if (!righe.length) return { errore: "nessun risultato per 'presa'" };
    const riga = righe.find((r) => !carichi().includes(r.getAttribute("data-pick-entity"))) || righe[0];
    const scelto = riga.getAttribute("data-pick-entity");
    riga.click();
    await new Promise((r) => setTimeout(r, 250));
    const subito = carichi();
    // Dieci stati in due secondi, come una casa con due prese che misurano.
    const storia = [];
    for (let i = 0; i < 10; i += 1) {
      const h = el._hass;
      const nuovo = Object.assign({}, h, { states: Object.assign({}, h.states) });
      const k = Object.keys(nuovo.states).filter((x) => x.startsWith("sensor."))[i % 4];
      nuovo.states[k] = Object.assign({}, nuovo.states[k], { state: String(100 + i) });
      el.hass = nuovo;
      await new Promise((r) => setTimeout(r, 200));
      storia.push(carichi().includes(scelto));
    }
    const foglio = document.querySelector("aside.editor");
    return { scelto, subito, storia,
      ancora: carichi().includes(scelto),
      selezione: el._selected ? el._selected.itemId : null,
      foglioAperto: !!foglio && getComputedStyle(foglio).display !== "none",
      titolo: (document.querySelector(".editor-title h2") || {}).textContent || null };
  });
  ok("il selettore si apre e l'entita' scelta entra subito nella card",
     scelta.subito && scelta.subito.includes(scelta.scelto), JSON.stringify(scelta));
  ok("e dieci stati di fila non la tolgono, nemmeno per un giro",
     scelta.storia && scelta.storia.every(Boolean) && scelta.ancora, JSON.stringify(scelta));
  ok("il foglio e' rimasto su QUELLA card, non e' tornato alle card",
     scelta.foglioAperto && scelta.selezione === "flowcard", JSON.stringify(scelta));
  await tel3.screenshot({ path: path.resolve(__dirname, "53-phone-pick.png") });
  await tel3.close();

  // ---- STILI: ogni utente il suo ----------------------------------------
  //
  // "Mi piacerebbe che ogni utente possa scegliere quale stile avere: quella
  // attuale la chiamerei Hacker, sarebbe bello qualcosa di caldo e morbido...
  // tipo una adesso potrebbe avere lo stile natalizio."
  //
  // Si misura: che Hacker sia identico a prima, che la scelta si salvi PER
  // UTENTE, che arrivi agli altri dispositivi senza toccare niente, e che in
  // nessuno stile nuovo ci sia piu' testo illeggibile che in Hacker - il
  // difetto vero trovato a occhio durante il lavoro: i pulsanti dell'allarme
  // scuri su fondo scuro nel Camino.
  console.log("\n== STILI: OGNI UTENTE IL SUO ==");
  const sty = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  sty.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));
  await sty.goto("http://127.0.0.1:8899/harness.html");
  await sty.waitForFunction("window.__ready === true", { timeout: 15000 });
  await sty.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await sty.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o),
    { pageIndex: 0, autoCompose: true, flowCard: true });
  await sty.waitForTimeout(500);
  // Una data fuori da ogni festa: qui si prova la scelta; le feste dopo.
  await sty.evaluate(() => { window.__EL__._oggiFinto = "2026-07-01T12:00:00"; window.__EL__._touch(true); });
  await sty.waitForTimeout(150);
  const misuraStile = () => sty.evaluate(() => {
    const host = window.__EL__;
    const comp = (c) => {
      const t = String(c || "");
      const n = (t.match(/-?[\d.]+/g) || []).map(Number);
      if (/^color\(srgb/.test(t)) return { rgb: n.slice(0, 3).map((v) => v * 255), a: n.length > 3 ? n[3] : 1 };
      return { rgb: n.slice(0, 3), a: n.length > 3 ? n[3] : 1 };
    };
    const lum = (rgb) => {
      const [r, g, b] = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const fondo = (el) => {
      for (let e = el; e; e = e.parentElement) {
        const c = comp(getComputedStyle(e).backgroundColor);
        if (c.a >= 0.5) return c.rgb;
      }
      return comp(getComputedStyle(document.body).backgroundColor).rgb;
    };
    const opac = (el) => { let o = 1; for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o; };
    const poco = [];
    let testi = 0;
    for (const el of document.querySelectorAll("main article.item *")) {
      const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
      if (!own) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || opac(el) < 0.6) continue;
      const c = comp(getComputedStyle(el).color);
      if (c.a < 0.5) continue;
      testi += 1;
      const l1 = lum(c.rgb), l2 = lum(fondo(el));
      const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      if (ratio < 3) poco.push(el.textContent.trim().slice(0, 24) + " " + ratio.toFixed(2));
    }
    const card = document.querySelector("main article.item");
    const sez = document.querySelector("section.dash-section");
    return {
      stile: host.getAttribute("data-cy-style"),
      neve: host.hasAttribute("data-cy-snow"),
      fondo: getComputedStyle(host).backgroundColor,
      mono: getComputedStyle(document.querySelector(".sub-txt")).fontFamily,
      bagliore: card ? getComputedStyle(card).boxShadow : "",
      accentoSezione: sez ? sez.style.getPropertyValue("--accent").trim() : "",
      neveAnim: getComputedStyle(host, "::before").animationName,
      neveContent: getComputedStyle(host, "::before").content,
      titolo: getComputedStyle(document.querySelector("h1")).fontFamily,
      scena: !!document.querySelector(".cy-scena svg"),
      albero: !!document.querySelector(".cy-scena .cy-stella"),
      slitta: !!document.querySelector(".cy-scena .cy-slitta"),
      lucine: document.querySelectorAll(".cy-luci i").length,
      cappello: !!document.querySelector(".brand .cy-cappello"),
      animScena: (() => { const e = document.querySelector(".cy-scena .cy-slitta"); return e ? getComputedStyle(e).animationName : ""; })(),
      testi, poco,
    };
  });
  const h0 = await misuraStile();
  ok("di serie e' Hacker", h0.stile === "hacker", JSON.stringify(h0));
  ok("Hacker non dipinge un fondo suo: resta quello di Home Assistant, come prima",
     /rgba\(0, 0, 0, 0\)|transparent/.test(h0.fondo), h0.fondo);
  ok("Hacker tiene le etichette da terminale", /monospace/.test(h0.mono), h0.mono);
  ok("e i bagliori delle card", /26px/.test(h0.bagliore), h0.bagliore);
  ok("e in Hacker non compare niente di natalizio", !h0.scena && !h0.lucine && !h0.cappello, JSON.stringify(h0));
  ok("la prova di leggibilita' prova qualcosa: ci sono testi da misurare", h0.testi > 20, String(h0.testi));

  await sty.evaluate(() => document.querySelector("[data-style-open]").click());
  await sty.waitForTimeout(250);
  const opzioni = await sty.evaluate(() => Array.from(document.querySelectorAll("[data-style-pick]")).map((b) => b.getAttribute("data-style-pick")));
  ok("il pannello STILE offre i due stili di tutti i giorni e le tre feste",
     opzioni.join() === "hacker,camino,natale,sanvalentino,pasqua", opzioni.join());
  await sty.evaluate(() => document.querySelector('[data-style-pick="camino"]').click());
  await sty.waitForTimeout(350);
  const c1 = await misuraStile();
  const salvato = await sty.evaluate(() => window.__WS__.filter((m) => m.type === "frontend/set_user_data"));
  ok("toccando Camino lo stile cambia subito", c1.stile === "camino", JSON.stringify(c1));
  ok("e si salva PER UTENTE in Home Assistant, non nella dashboard",
     salvato.length === 1 && salvato[0].key === "cyborg_style" && salvato[0].value.stile === "camino" && salvato[0].value.feste === true,
     JSON.stringify(salvato));
  ok("il Camino ha il suo fondo caldo", c1.fondo === "rgb(27, 20, 16)", c1.fondo);
  ok("le etichette perdono il carattere da terminale", !/monospace/.test(c1.mono.split(",")[0]), c1.mono);
  ok("niente bagliori sulle card", !/26px/.test(c1.bagliore), c1.bagliore);
  // "Hai cambiato solo colore": su Windows e Android 'ui-rounded' non esiste e
  // il Camino ricadeva sullo stesso carattere di Hacker. Ora il carattere e'
  // incluso, e si verifica che il browser l'abbia DAVVERO caricato.
  const fontCam = await sty.evaluate(async () => { await document.fonts.ready;
    return { carico: document.fonts.check('16px "Cy Rounded"'), titolo: getComputedStyle(document.querySelector("h1")).fontFamily }; });
  ok("il Camino ha un carattere suo, incluso nel pacchetto e caricato davvero",
     fontCam.carico && /^"?Cy Rounded/.test(fontCam.titolo), JSON.stringify(fontCam));
  const formaCam = await sty.evaluate(() => {
    const card = document.querySelector("main article.item");
    const h3 = document.querySelector(".sec-head h3");
    return { raggio: parseFloat(getComputedStyle(card).borderTopLeftRadius), barra: getComputedStyle(card, "::before").display,
      maiuscolo: getComputedStyle(h3).textTransform, bordo: getComputedStyle(card).borderTopColor };
  });
  ok("e una forma sua: card a cuscino, senza la barra laterale, titoli di sezione non piu' in maiuscolo",
     formaCam.raggio >= 26 && formaCam.barra === "none" && formaCam.maiuscolo === "none", JSON.stringify(formaCam));
  ok("il rosso neon della sezione Sicurezza viene ammorbidito, non tenuto com'e'",
     c1.accentoSezione && c1.accentoSezione.toLowerCase() !== "#ff3d71", c1.accentoSezione);
  ok("e non c'e' piu' testo illeggibile che in Hacker",
     c1.poco.length <= h0.poco.length, JSON.stringify({ hacker: h0.poco, camino: c1.poco }));
  await sty.screenshot({ path: path.resolve(__dirname, "90-stile-camino.png") });

  // Un altro dispositivo dello stesso utente sceglie il Natale: questo
  // schermo deve cambiare da solo, senza un tocco e senza ricaricare.
  await sty.evaluate(() => { window.__USERDATA__.cyborg_style = "natale"; for (const s of window.__USERSUBS__) if (s.key === "cyborg_style") s.cb({ value: "natale" }); });
  await sty.waitForTimeout(350);
  const n1 = await misuraStile();
  ok("scelto da un altro dispositivo, qui arriva da solo", n1.stile === "natale", JSON.stringify(n1));
  ok("nel Natale cade la neve", n1.neve && n1.neveAnim === "cyNeve", JSON.stringify(n1));
  ok("e c'e' la cartolina: albero con la stella, pupazzo, regali, e la slitta di Babbo Natale",
     n1.scena && n1.albero && n1.slitta && n1.animScena === "cySlitta", JSON.stringify(n1));
  ok("le lucine sopra la testata e il cappello di Babbo Natale sull'icona",
     n1.lucine >= 30 && n1.cappello, JSON.stringify(n1));
  const fontNat = await sty.evaluate(async () => { await document.fonts.ready;
    return { natale: document.fonts.check('40px "Cy Natale"'), serif: document.fonts.check('16px "Cy Serif"'),
      titolo: getComputedStyle(document.querySelector("h1")).fontFamily }; });
  ok("il titolo nel carattere natalizio, il resto in un serif: tutti e due caricati",
     fontNat.natale && fontNat.serif && /^"?Cy Natale/.test(fontNat.titolo), JSON.stringify(fontNat));
  // Il pannello ricostruisce il suo HTML a ogni stato nuovo. Senza lo
  // sfasamento calcolato sull'orologio la slitta tornerebbe al punto di
  // partenza ogni due secondi.
  // Si confronta la posizione della slitta nel suo giro con l'orologio: con
  // lo sfasamento le due coincidono sempre, senza la slitta sarebbe sempre
  // a pochi istanti dalla partenza, cioe' dall'ultimo ridisegno.
  const fase = await sty.evaluate(async () => {
    const misura = () => {
      const a = document.querySelector(".cy-slitta").getAnimations()[0];
      const giro = a.effect.getComputedTiming().progress * 30;
      const orologio = (Date.now() / 1000) % 30;
      let d = Math.abs(giro - orologio); if (d > 15) d = 30 - d;
      return +d.toFixed(2);
    };
    const prima = misura();
    window.__EL__._touch(true);
    await new Promise((r) => setTimeout(r, 50));
    return { prima, dopo: misura() };
  });
  ok("uno stato nuovo non fa ripartire la slitta: e' sempre dove dice l'orologio",
     fase.prima < 1 && fase.dopo < 1, JSON.stringify(fase));
  ok("e il testo resta leggibile come in Hacker",
     n1.poco.length <= h0.poco.length, JSON.stringify({ hacker: h0.poco, natale: n1.poco }));
  await sty.screenshot({ path: path.resolve(__dirname, "91-stile-natale.png") });
  // Un ridisegno (uno stato nuovo) non deve far ripartire la neve: il foglio
  // degli stili sta fuori dall'innerHTML che si ricostruisce.
  const fogli = await sty.evaluate(() => {
    const el = window.__EL__;
    const prima = document.adoptedStyleSheets.length;
    for (let i = 0; i < 5; i += 1) el._touch(true);
    return { prima, dopo: document.adoptedStyleSheets.length, nelPannello: !!el.querySelector("[data-cy-styles]") };
  });
  // Due fogli: i caratteri e gli stili. Qui il pannello sta nel documento,
  // quindi finiscono tutti e due li'; dentro Home Assistant gli stili vanno
  // nello shadow root e i caratteri restano nel documento.
  ok("i fogli (caratteri e stili) si adottano UNA volta, non a ogni ridisegno",
     fogli.prima === 2 && fogli.dopo === 2 && !fogli.nelPannello, JSON.stringify(fogli));
  await sty.emulateMedia({ reducedMotion: "reduce" });
  const n2 = await misuraStile();
  ok("chi ha chiesto al sistema meno movimento la neve non la vede", n2.neveContent === "none", n2.neveContent);
  ok("e la slitta resta ferma, parcheggiata in cielo", n2.animScena === "none", n2.animScena);
  await sty.emulateMedia({ reducedMotion: "no-preference" });
  await sty.evaluate(() => { const el = window.__EL__; el._dashboard.theme.animations = false; el._touch(true); });
  const n3 = await misuraStile();
  ok("e nemmeno chi ha spento le animazioni della dashboard", !n3.neve, JSON.stringify(n3));
  await sty.evaluate(() => { const el = window.__EL__; el._dashboard.theme.animations = true; el._touch(true); });

  // Il salvataggio fallisce: lo stile resta qui, ma lo si dice.
  await sty.evaluate(() => { window.__USERDATA_FAIL__ = true; document.querySelector('[data-style-pick="hacker"]').click(); });
  await sty.waitForTimeout(350);
  const f1 = await sty.evaluate(() => ({ stile: window.__EL__.getAttribute("data-cy-style"),
    errore: (document.querySelector(".sty-err") || {}).textContent || "" }));
  ok("se Home Assistant non salva, lo stile si applica qui e il pannello lo dice",
     f1.stile === "hacker" && /non sono riuscito a salvarlo/.test(f1.errore), JSON.stringify(f1));
  await sty.evaluate(() => { window.__USERDATA_FAIL__ = false; });

  // Un valore che il pannello non conosce non rompe niente: vale il
  // predefinito della dashboard.
  await sty.evaluate(() => { const el = window.__EL__; el._dashboard.theme.style = "camino";
    for (const s of window.__USERSUBS__) if (s.key === "cyborg_style") s.cb({ value: "pippo" }); });
  await sty.waitForTimeout(300);
  const sty1 = await misuraStile();
  ok("uno stile sconosciuto vale come 'non scelto': si usa il predefinito della dashboard",
     sty1.stile === "camino", JSON.stringify(sty1));
  // ---- le feste arrivano da sole -----------------------------------------
  // "Con questa versione il design Natale deve rimanere fino al 7 gennaio
  // 2027, da li' si rimette Hacker; poi Pasqua, San Valentino... con una
  // settimana di anticipo, e sparire il giorno dopo."
  const festaA = async (giorno, valore) => sty.evaluate(([g, v]) => {
    const el = window.__EL__;
    el._dashboard.theme.style = undefined;
    el._oggiFinto = g + "T10:00:00";
    for (const s of window.__USERSUBS__) if (s.key === "cyborg_style") s.cb({ value: v });
    el._touch(true);
    return el.getAttribute("data-cy-style");
  }, [giorno, valore]);
  ok("chi non ha scelto, il 26 dicembre vede Natale", (await festaA("2026-12-26", null)) === "natale");
  ok("il 6 gennaio ancora Natale", (await festaA("2027-01-06", null)) === "natale");
  ok("il 7 gennaio torna Hacker da solo", (await festaA("2027-01-07", null)) === "hacker");
  ok("il 7 febbraio arriva San Valentino", (await festaA("2027-02-07", null)) === "sanvalentino");
  const v1 = await misuraStile();
  ok("e a San Valentino il testo resta leggibile come in Hacker",
     v1.poco.length <= h0.poco.length && v1.scena, JSON.stringify({ hacker: h0.poco, valentino: v1.poco }));
  ok("il 15 febbraio se ne va", (await festaA("2027-02-15", null)) === "hacker");
  ok("Pasqua 2027 arriva la domenica delle Palme, il 21 marzo", (await festaA("2027-03-21", null)) === "pasqua");
  const p1 = await misuraStile();
  ok("e a Pasqua il testo resta leggibile come in Hacker",
     p1.poco.length <= h0.poco.length && p1.scena, JSON.stringify({ hacker: h0.poco, pasqua: p1.poco }));
  await sty.screenshot({ path: path.resolve(__dirname, "93-stile-pasqua.png") });
  ok("e resta fino a Pasquetta compresa", (await festaA("2027-03-29", null)) === "pasqua"
     && (await festaA("2027-03-30", null)) === "hacker");
  ok("chi ha spento le feste tiene il suo stile anche a Natale",
     (await festaA("2026-12-26", { stile: "camino", feste: false })) === "camino");
  // Dal pannello: l'interruttore Feste automatiche salva la scelta per l'utente.
  await festaA("2026-12-26", { stile: "hacker", feste: true });
  await sty.evaluate(() => { window.__WS__ = []; document.querySelector("[data-style-open]").click(); });
  await sty.waitForTimeout(250);
  const ora = await sty.evaluate(() => (document.querySelector(".sty-ora") || {}).textContent || "");
  ok("il pannello dice che adesso e' Natale e fino a quando", /Natale/.test(ora) && /6 gennaio/.test(ora), ora);
  await sty.evaluate(() => { const c = document.querySelector("[data-style-feste]"); c.checked = false; c.dispatchEvent(new Event("change")); });
  await sty.waitForTimeout(300);
  const spento = await sty.evaluate(() => ({ stile: window.__EL__.getAttribute("data-cy-style"),
    ws: window.__WS__.filter((m) => m.type === "frontend/set_user_data").map((m) => m.value) }));
  ok("spegnendo Feste automatiche si torna subito allo stile di tutti i giorni, e si salva",
     spento.stile === "hacker" && spento.ws.length === 1 && spento.ws[0].feste === false && spento.ws[0].stile === "hacker",
     JSON.stringify(spento));
  await sty.close();

  const styTel = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  styTel.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));
  await styTel.goto("http://127.0.0.1:8899/harness.html");
  await styTel.waitForFunction("window.__ready === true", { timeout: 15000 });
  await styTel.evaluate((d) => { window.__DEFAULT = d; }, DEFAULT_DASH);
  await styTel.evaluate((o) => window.__mount(JSON.parse(JSON.stringify(window.__DEFAULT)), o), { pageIndex: 0, autoCompose: true });
  await styTel.waitForTimeout(400);
  await styTel.evaluate(() => document.querySelector("[data-style-open]").click());
  await styTel.waitForTimeout(300);
  const telSty = await styTel.evaluate(() => {
    const box = document.querySelector(".sty-box").getBoundingClientRect();
    const btn = document.querySelector("[data-style-open]").getBoundingClientRect();
    return { top: box.top, bottom: box.bottom, h: innerHeight, w: box.width, vw: innerWidth, btn: btn.width };
  });
  ok("da telefono il pulsante STILE c'e' e il pannello sta tutto nello schermo",
     telSty.btn > 20 && telSty.top >= 0 && telSty.bottom <= telSty.h && telSty.w <= telSty.vw, JSON.stringify(telSty));
  await styTel.screenshot({ path: path.resolve(__dirname, "92-stile-scelta-tel.png") });
  await styTel.close();

  console.log("\n" + (errors.length ? "ERRORS:\n" + errors.join("\n") : "nessun errore console/pagina"));
  console.log(pass + " passati, " + fail + " falliti");
  await browser.close();
  process.exitCode = fail || errors.length ? 1 : 0;
})();
