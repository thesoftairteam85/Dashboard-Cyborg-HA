"""Schema/migration tests. Run: python3 tests/schema.test.py"""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "custom_components", "cyborg_dashboard", "core"))
import schema

d = schema.default_dashboard()
assert d["version"] == schema.SCHEMA_VERSION and len(d["pages"][1]["sections"]) == 6

v2 = {"version": 2, "revision": 7, "pages": [{"id": "home", "items": [
    {"id": "c1", "entity_id": "alarm_control_panel.allarme", "section": "Sicurezza"},
    {"id": "c2", "entity_id": "sensor.a_potenza", "section": "energia"},
    {"id": "c3", "entity_id": "sensor.b_potenza", "section": "Energia"},
    {"id": "c4", "entity_id": "event.backup"}]}]}
m = schema.normalize_dashboard(v2)
secs = m["pages"][0]["sections"]
assert m["version"] == schema.SCHEMA_VERSION and m["revision"] == 7
assert len(secs) == 3 and len(secs[1]["items"]) == 2, "case-insensitive merge"
assert secs[2]["title"] == "Generale"
assert "items" not in m["pages"][0], "legacy items must be dropped"
assert schema.normalize_dashboard(m) == m, "normalize must be idempotent"
for bad in [None, [], "x", {"pages": "no"}, {"pages": [{"sections": [None, 5, {"title": "A"}]}]}]:
    assert isinstance(schema.normalize_dashboard(bad)["pages"][0]["sections"], list)
assert schema.normalize_dashboard({"revision": "abc"})["revision"] == 0
print("schema: all tests passed")

# ---- v4: floorplan pages ---------------------------------------------------
d = schema.default_dashboard()
assert d["version"] == schema.SCHEMA_VERSION
assert [p["type"] for p in d["pages"]] == ["sections", "sections", "floorplan"]
assert [p["id"] for p in d["pages"]] == ["overview", "home", "map"]
assert d["pages"][0]["sections"] == [], "la panoramica parte vuota, si compone in un click"
assert d["pages"][2]["view"]["pitch"] == 56 and d["pages"][2]["rooms"] == []

# a v3 page (no "type") must become a sections page and keep its cards
v3 = {"version": 3, "pages": [{"id": "home", "sections": [
    {"id": "s", "title": "X", "items": [{"id": "c", "entity_id": "light.a"}]}]}]}
r = schema.normalize_dashboard(v3)
assert r["version"] == schema.SCHEMA_VERSION
assert r["pages"][0]["type"] == "sections"
assert r["pages"][0]["sections"][0]["items"][0]["entity_id"] == "light.a"
assert "rooms" not in r["pages"][0] and "view" not in r["pages"][0]

# floorplan page normalization + clamping of hostile values
fp = {"pages": [{"id": "m", "type": "floorplan",
                 "view": {"yaw": 400, "pitch": 999, "zoom": -5, "wall_height": "abc"},
                 "rooms": [{"id": "r1", "x": "12.7", "y": 3, "w": 5, "h": "nope"},
                           "garbage", None, {"title": "Bagno"}]}]}
r = schema.normalize_dashboard(fp)
pg = r["pages"][0]
assert pg["type"] == "floorplan"
assert pg["view"]["yaw"] == 40, pg["view"]["yaw"]          # 400 % 360
assert pg["view"]["pitch"] == 85                            # clamped
assert pg["view"]["zoom"] == 0.3                            # clamped
assert pg["view"]["wall_height"] == 62                      # bad -> default
assert len(pg["rooms"]) == 2, pg["rooms"]                   # garbage dropped
assert pg["rooms"][0]["x"] == 13 and pg["rooms"][0]["w"] == 40  # rounded + min
assert pg["rooms"][0]["h"] == 160                           # bad -> default
assert pg["rooms"][1]["id"] == "room-2"
assert "sections" not in pg, "floorplan page must not keep sections"
assert schema.normalize_dashboard(r) == r, "v4 normalize must be idempotent"

# unknown page type falls back to sections rather than rendering nothing
assert schema.normalize_dashboard({"pages": [{"type": "wat"}]})["pages"][0]["type"] == "sections"
print("schema v4: all tests passed")

# ---- energyflow card -------------------------------------------------------
d = schema.normalize_dashboard({"pages": [{"sections": [{"items": [
    {"id": "f", "type": "energyflow", "flow": {
        "grid": "sensor.g", "solar": "", "battery": None, "invert_grid": "yes",
        "devices": [{"entity": "sensor.a", "name": "A"}, {"entity": ""}, "junk",
                    {"name": "no entity"}] + [{"entity": "sensor.x%d" % i} for i in range(12)]}},
    {"id": "n", "type": "sensor", "entity_id": "sensor.z"}]}]}]})
f = d["pages"][0]["sections"][0]["items"][0]["flow"]
assert f["grid"] == "sensor.g" and f["solar"] is None and f["battery"] is None
assert f["invert_grid"] is True and f["invert_solar"] is False
# 13 righe buone su 16 ammesse: non si taglia niente. Questa riga prima
# diceva `== 8` e verificava il difetto invece del requisito - il tetto a 8
# era quello che faceva sparire il nono carico di Oscar al salvataggio.
assert len(f["devices"]) == 13, len(f["devices"])
assert f["devices"][0] == {"entity": "sensor.a", "name": "A", "icon": "", "parent": None}
assert all(x["entity"] for x in f["devices"])
assert "flow" not in d["pages"][0]["sections"][0]["items"][1], "non-flow card must not gain a flow key"
assert schema.normalize_dashboard(d) == d, "energyflow normalize must be idempotent"

# ---- composite overview cards ---------------------------------------------
d = schema.normalize_dashboard({"pages": [{"sections": [{"items": [
    {"id": "a", "type": "active", "domains": ["light", 5, None, "switch"], "max": "99"},
    {"id": "b", "type": "active", "max": "boh"},
    {"id": "p", "type": "people", "people": ["person.x", 7, ""]},
    {"id": "n", "type": "notifications"},
    {"id": "n2", "type": "notifications", "show_updates": 0},
    {"id": "s", "type": "sensor", "entity_id": "sensor.z"}]}]}]})
it = {c["id"]: c for c in d["pages"][0]["sections"][0]["items"]}
assert it["a"]["domains"] == ["light", "switch"], it["a"]["domains"]
assert it["a"]["max"] == 30, it["a"]["max"]          # clamped
assert it["b"]["max"] == 8                            # bad -> default
assert it["p"]["people"] == ["person.x"]
assert it["n"]["show_updates"] is True
assert it["n2"]["show_updates"] is False
assert "domains" not in it["s"] and "people" not in it["s"], "una card sensore non deve ereditare campi compositi"
assert schema.normalize_dashboard(d) == d, "composite normalize must be idempotent"
print("composite schema: all tests passed")

# load hierarchy
d = schema.normalize_dashboard({"pages": [{"sections": [{"items": [
    {"id": "f", "type": "energyflow", "flow": {"devices": [
        {"entity": "sensor.quadro"},
        {"entity": "sensor.forno", "parent": "sensor.quadro"},
        {"entity": "sensor.piano", "parent": ""},
        {"entity": "sensor.altro", "parent": 42}]}}]}]}]})
devs = d["pages"][0]["sections"][0]["items"][0]["flow"]["devices"]
assert devs[0]["parent"] is None
assert devs[1]["parent"] == "sensor.quadro"
assert devs[2]["parent"] is None, "stringa vuota -> nessun genitore"
assert devs[3]["parent"] is None, "tipo sbagliato -> nessun genitore"
assert schema.normalize_dashboard(d) == d
print("hierarchy schema: all tests passed")
print("energyflow schema: all tests passed")

# ---- monitor card ----------------------------------------------------------
d = schema.normalize_dashboard({"pages": [{"sections": [{"items": [
    {"id": "m", "type": "monitor", "limit_w": "6000", "groups": ["voltage", 3, "current"],
     "grid_entity": "", "max_per_group": "99"},
    {"id": "m2", "type": "monitor", "limit_w": "boh"},
    {"id": "s", "type": "sensor", "entity_id": "sensor.z"}]}]}]})
it = {c["id"]: c for c in d["pages"][0]["sections"][0]["items"]}
assert it["m"]["limit_w"] == 6000
assert it["m"]["groups"] == ["voltage", "current"]
assert it["m"]["grid_entity"] is None, "stringa vuota -> non collegato"
assert it["m"]["max_per_group"] == 30, "clamp"
assert it["m2"]["limit_w"] == 3300, "valore non numerico -> default"
assert "limit_w" not in it["s"], "una card sensore non deve ereditare campi del monitoraggio"
assert schema.normalize_dashboard(d) == d
print("monitor schema: all tests passed")

# ---- camera card -----------------------------------------------------------
d = schema.normalize_dashboard({"pages": [{"sections": [{"items": [
    {"id": "c", "type": "camera", "cameras": ["camera.a", 5, "", "camera.b"], "refresh": "999"},
    {"id": "c2", "type": "camera", "refresh": "boh"},
    {"id": "s", "type": "sensor", "entity_id": "sensor.z"}]}]}]})
it = {c["id"]: c for c in d["pages"][0]["sections"][0]["items"]}
assert it["c"]["cameras"] == ["camera.a", "camera.b"]
assert it["c"]["refresh"] == 120, "clamp"
assert it["c2"]["refresh"] == 10, "default"
assert "cameras" not in it["s"]
assert it["c"]["thumb"] == "m", "senza scelta: via di mezzo"
assert schema.normalize_dashboard(d) == d
for v, want in (("s", "s"), ("l", "l"), ("enorme", "m"), (None, "m")):
    x = schema.normalize_dashboard({"pages": [{"sections": [{"items": [
        {"id": "c", "type": "camera", "thumb": v}]}]}]})
    assert x["pages"][0]["sections"][0]["items"][0]["thumb"] == want, (v, want)
print("camera schema: all tests passed")

# ---- economy card ----------------------------------------------------------
d = schema.normalize_dashboard({"pages": [{"sections": [{"items": [
    {"id": "e", "type": "economy", "grid_import": "sensor.imp", "grid_export": "",
     "price_import": "0.2456", "price_export": -3, "period": "decade"},
    {"id": "e2", "type": "economy", "price_import": "boh"},
    {"id": "s", "type": "sensor", "entity_id": "sensor.z"}]}]}]})
it = {c["id"]: c for c in d["pages"][0]["sections"][0]["items"]}
assert it["e"]["grid_import"] == "sensor.imp"
assert it["e"]["grid_export"] is None, "stringa vuota -> non collegato"
assert it["e"]["solar"] is None
assert it["e"]["price_import"] == 0.2456
assert it["e"]["price_export"] == 0.0, "prezzo negativo azzerato"
assert it["e"]["period"] == "month", "periodo sconosciuto -> default"
assert it["e2"]["price_import"] == 0.25
assert "price_import" not in it["s"]
assert schema.normalize_dashboard(d) == d
print("economy schema: all tests passed")

# ---- an existing dashboard must gain the 3D map page -----------------------
old_install = {"version": 3, "revision": 12, "pages": [
    {"id": "home", "title": "Cyborg", "icon": "mdi:x", "sections": [
        {"id": "s1", "title": "Energia", "items": [{"id": "c1", "entity_id": "sensor.a"}]}]}]}
m = schema.normalize_dashboard(old_install)
assert len(m["pages"]) == 2, [p["id"] for p in m["pages"]]
assert m["pages"][0]["id"] == "home", "la pagina esistente resta la prima"
assert m["pages"][0]["sections"][0]["items"][0]["entity_id"] == "sensor.a", "contenuto intatto"
assert m["pages"][1]["type"] == "floorplan" and m["pages"][1]["rooms"] == []
assert m["revision"] == 12, "la revisione non viene toccata"
assert schema.normalize_dashboard(m) == m, "non deve aggiungere una seconda mappa"
assert len([p for p in schema.normalize_dashboard(m)["pages"] if p["type"] == "floorplan"]) == 1
print("map-page backfill: all tests passed")

# ---- v5: storeys, polygon footprints, device spots -------------------------

# a v4 room survives untouched and gains the new fields with safe defaults
v4room = schema.normalize_room({"id": "r1", "title": "Cucina", "x": 10, "y": 20, "w": 200, "h": 160}, 0)
assert v4room["level"] == 0
assert v4room["points"] is None, "a plain room must stay a cheap rectangle"
assert v4room["spots"] == {}
assert v4room["x"] == 10 and v4room["w"] == 200, "existing geometry must not move"

# storey is clamped both ways: it multiplies a vertical offset in the 3D scene
assert schema.normalize_room({"level": 99}, 0)["level"] == 8
assert schema.normalize_room({"level": -99}, 0)["level"] == -3
assert schema.normalize_room({"level": "2"}, 0)["level"] == 2
assert schema.normalize_room({"level": 1.9}, 0)["level"] == 1
assert schema.normalize_room({"level": "primo"}, 0)["level"] == 0
assert schema.normalize_room({"level": None}, 0)["level"] == 0

# polygon footprint
lshape = [[0, 0], [1, 0], [1, 0.5], [0.5, 0.5], [0.5, 1], [0, 1]]
r = schema.normalize_room({"points": lshape}, 0)
assert r["points"] == [[float(a), float(b)] for a, b in lshape]
assert schema.normalize_room({"points": [[0, 0], [1, 0]]}, 0)["points"] is None, "under 3 vertices is not a polygon"
assert schema.normalize_room({"points": "triangolo"}, 0)["points"] is None
assert schema.normalize_room({"points": [[0, 0], [1, 0], [1, 1], "x", [None, 2]]}, 0)["points"] == [[0.0, 0.0], [1.0, 0.0], [1.0, 1.0]]
# out-of-box vertices are clamped, never dropped: dropping one would silently
# change the shape, clamping keeps the vertex count the editor is showing
assert schema.normalize_room({"points": [[-3, 0], [1, 0], [1, 9]]}, 0)["points"] == [[0.0, 0.0], [1.0, 0.0], [1.0, 1.0]]
assert len(schema.normalize_room({"points": [[0, 0]] * 40}, 0)["points"]) == 24

# spots
r = schema.normalize_room({"spots": {"light.cucina": [0.25, 0.75], "nonsense": [0, 0],
                                     "light.bad": "x", "light.short": [1]}}, 0)
assert r["spots"] == {"light.cucina": [0.25, 0.75]}, r["spots"]
assert schema.normalize_room({"spots": {"light.a": [5, -5]}}, 0)["spots"] == {"light.a": [1.0, 0.0]}
assert schema.normalize_room({"spots": []}, 0)["spots"] == {}

# view: distance between storeys and the isolate-one-storey filter
v = schema.normalize_view({})
assert v["level_gap"] == 150 and v["active_level"] is None
assert schema.normalize_view({"level_gap": 9999})["level_gap"] == 400
assert schema.normalize_view({"level_gap": 1})["level_gap"] == 40
assert schema.normalize_view({"level_gap": "sopra"})["level_gap"] == 150
assert schema.normalize_view({"active_level": 2})["active_level"] == 2
assert schema.normalize_view({"active_level": 77})["active_level"] == 8
assert schema.normalize_view({"active_level": "tutti"})["active_level"] is None
assert schema.normalize_view({"active_level": ""})["active_level"] is None

# a stored v4 dashboard gains the new room fields without losing its map
stored = {"version": 4, "revision": 12, "pages": [
    {"id": "map", "type": "floorplan", "title": "Mappa 3D",
     "view": {"yaw": 32, "pitch": 56, "zoom": 1.0, "wall_height": 62,
              "show_walls": True, "show_labels": True},
     "rooms": [{"id": "room-1", "title": "Salotto", "x": 0, "y": 0, "w": 230, "h": 180,
                "area_id": "salotto", "entities": None}]}]}
mig = schema.normalize_dashboard(stored)
room = mig["pages"][0]["rooms"][0]
assert mig["version"] == schema.SCHEMA_VERSION and mig["revision"] == 12
assert room["title"] == "Salotto" and room["area_id"] == "salotto" and room["w"] == 230
assert room["level"] == 0 and room["points"] is None and room["spots"] == {}
assert mig["pages"][0]["view"]["level_gap"] == 150
assert schema.normalize_dashboard(mig) == mig, "v5 normalization must be idempotent"

# a multi-storey plan round-trips exactly
multi = {"version": 5, "pages": [{"id": "m", "type": "floorplan",
    "view": {"level_gap": 180, "active_level": 1},
    "rooms": [{"id": "a", "level": 0, "w": 200, "h": 200},
              {"id": "b", "level": 1, "w": 200, "h": 200, "points": lshape,
               "spots": {"light.b": [0.3, 0.4]}},
              {"id": "c", "level": -1, "w": 200, "h": 200}]}]}
rt = schema.normalize_dashboard(multi)
assert [r["level"] for r in rt["pages"][0]["rooms"]] == [0, 1, -1]
assert rt["pages"][0]["rooms"][1]["spots"]["light.b"] == [0.3, 0.4]
assert rt["pages"][0]["view"]["active_level"] == 1
assert schema.normalize_dashboard(rt) == rt


# ---- economy per-device rows + notification log ----------------------------

eco = schema.normalize_item({"type": "economy", "devices": [
    {"entity": "sensor.lavatrice", "name": "Lavatrice"},
    {"entity": "sensor.pv2", "kind": "source"},
    {"entity": "sensor.brutto", "kind": "chissa"},
    {"name": "senza entita"},
    "non un dizionario",
    {"entity": 42},
]}, 0)
assert [d["entity"] for d in eco["devices"]] == ["sensor.lavatrice", "sensor.pv2", "sensor.brutto"]
assert eco["devices"][0]["kind"] == "load", "il default e' un carico, non una sorgente"
assert eco["devices"][1]["kind"] == "source"
assert eco["devices"][2]["kind"] == "load", "un kind sconosciuto non deve diventare sorgente"
assert eco["devices"][0]["name"] == "Lavatrice" and eco["devices"][1]["name"] == ""
assert schema.normalize_item({"type": "economy"}, 0)["devices"] == []
assert schema.normalize_item({"type": "economy", "devices": "tutti"}, 0)["devices"] == []
# 24 righe e' il tetto: una lista arbitrariamente lunga diventa una query
# statistiche arbitrariamente lunga a ogni ridisegno
assert len(schema.normalize_item(
    {"type": "economy", "devices": [{"entity": f"sensor.d{i}"} for i in range(80)]}, 0)["devices"]) == 24
assert schema.normalize_item({"type": "economy", "devices": [
    {"entity": "sensor.x", "name": "n" * 500, "icon": "i" * 500}]}, 0)["devices"][0]["name"] == "n" * 80

nt = schema.normalize_item({"type": "notifications"}, 0)
assert nt["show_sent"] is True and nt["show_updates"] is True and nt["max"] == 8
assert schema.normalize_item({"type": "notifications", "show_sent": False}, 0)["show_sent"] is False
assert schema.normalize_item({"type": "notifications", "max": 999}, 0)["max"] == 60
assert schema.normalize_item({"type": "notifications", "max": "tutti"}, 0)["max"] == 8

# a stored card from before the breakdown existed keeps everything it had
old_eco = {"id": "e1", "type": "economy", "entity_id": "", "grid_import": "sensor.rete",
           "price_import": 0.31, "period": "year"}
mig_eco = schema.normalize_item(old_eco, 0)
assert mig_eco["grid_import"] == "sensor.rete" and mig_eco["price_import"] == 0.31
assert mig_eco["period"] == "year" and mig_eco["devices"] == []
assert schema.normalize_item(mig_eco, 0) == mig_eco

print("schema: tutti i test passati")

# ---- monitor thresholds + trend series -------------------------------------

mon = schema.normalize_item({"type": "monitor", "limits": {
    "voltage": {"warnLow": 210, "warnHigh": "250"},
    "temperature": {"warnHigh": "caldo", "alarmHigh": 95},
    "inventato": {"warnHigh": 1},
    "current": {"nonEsiste": 5},
    "battery": "tutta",
}}, 0)
assert mon["limits"]["voltage"] == {"warnLow": 210.0, "warnHigh": 250.0}
assert mon["limits"]["temperature"] == {"alarmHigh": 95.0}, mon["limits"]["temperature"]
assert "inventato" not in mon["limits"], "un gruppo sconosciuto non deve entrare"
assert "current" not in mon["limits"], "una chiave sconosciuta non lascia un gruppo vuoto"
assert "battery" not in mon["limits"]
assert schema.normalize_item({"type": "monitor"}, 0)["limits"] == {}
assert schema.normalize_item({"type": "monitor", "limits": "boh"}, 0)["limits"] == {}
assert schema.normalize_item(mon, 0) == mon

tr = schema.normalize_item({"type": "trend", "hours": 168, "series": [
    {"entity": "sensor.est", "name": "Esterna", "color": "#00e5ff"},
    {"entity": "sensor.bagno"},
    {"nome": "senza entita"},
    "spazzatura",
]}, 0)
assert [r["entity"] for r in tr["series"]] == ["sensor.est", "sensor.bagno"]
assert tr["series"][1]["name"] == "" and tr["series"][1]["color"] == ""
assert tr["hours"] == 168
assert schema.normalize_item({"type": "trend", "hours": 9999}, 0)["hours"] == 720
assert schema.normalize_item({"type": "trend", "hours": "sempre"}, 0)["hours"] == 24
assert schema.normalize_item({"type": "trend"}, 0)["series"] == []
# il tetto assoluto delle linee su un piano cartesiano
assert len(schema.normalize_item({"type": "trend", "series": [
    {"entity": f"sensor.s{i}"} for i in range(30)]}, 0)["series"]) == schema.MAX_TREND_SERIES
# where the lines come from: a snapshot, the discovered rooms, or a whole class
assert schema.normalize_item({"type": "trend"}, 0)["source"] == "manual"
assert schema.normalize_item({"type": "trend", "source": "comfort"}, 0)["source"] == "comfort"
assert schema.normalize_item({"type": "trend", "source": "class"}, 0)["source"] == "class"
# an unknown source must not silently disable the card
assert schema.normalize_item({"type": "trend", "source": "boh"}, 0)["source"] == "manual"
assert schema.normalize_item({"type": "trend"}, 0)["device_class"] == "temperature"
assert schema.normalize_item({"type": "trend", "device_class": "humidity"}, 0)["device_class"] == "humidity"
assert schema.normalize_item({"type": "trend"}, 0)["max_series"] == 8
# Il tetto e' 20 e non 12: un mini PC con dodici core piu' i sensori dei
# dischi supera la dozzina, e restare fuori per un solo posto e' assurdo.
assert schema.MAX_TREND_SERIES == 20, schema.MAX_TREND_SERIES
assert schema.normalize_item({"type": "trend", "max_series": 99}, 0)["max_series"] == schema.MAX_TREND_SERIES
assert schema.normalize_item({"type": "trend", "max_series": 0}, 0)["max_series"] == 1
assert schema.normalize_item({"type": "trend", "max_series": "sei"}, 0)["max_series"] == 8
assert schema.normalize_item({"type": "trend", "y_min": "auto"}, 0)["y_min"] is None
assert schema.normalize_item({"type": "trend", "y_min": "12.5"}, 0)["y_min"] == 12.5
assert schema.normalize_item(tr, 0) == tr

# irrigation + lights
irr = schema.normalize_item({"type": "irrigation", "zones": [
    {"entity": "valve.prato", "minutes": 900},
    {"entity": "switch.orto", "moisture": "sensor.terreno"},
    {"entity": "non-un-entity"},
], "presets": [5, "dieci", 20], "rain_sensor": ""}, 0)
assert [z["entity"] for z in irr["zones"]] == ["valve.prato", "switch.orto"]
assert irr["zones"][0]["minutes"] == 720, "una durata assurda viene limitata"
assert irr["zones"][1]["moisture"] == "sensor.terreno"
assert irr["zones"][0]["moisture"] is None
assert irr["presets"] == [5, 20]
assert irr["rain_sensor"] is None
assert schema.normalize_item(irr, 0) == irr

lig = schema.normalize_item({"type": "lights", "lights": ["light.a", 7, ""]}, 0)
assert lig["lights"] == ["light.a"] and lig["group_by_area"] is True
assert schema.normalize_item({"type": "lights", "group_by_area": False}, 0)["group_by_area"] is False

# room visibility list
rv = schema.normalize_room({"hidden": ["sensor.x", "rotto", 5]}, 0)
assert rv["hidden"] == ["sensor.x"]
assert schema.normalize_room({}, 0)["hidden"] == []

print("schema: soglie, andamenti, irrigazione e visibilita' ok")

# ---- v6: auto elettriche ----------------------------------------------------

d6 = schema.normalize_dashboard({"vehicles": [
    {"id": "ev1", "name": "Model 3", "battery": "sensor.soc", "power": "sensor.wb",
     "capacity": 60, "charging": "binary_sensor.ch"},
    {"id": "ev1", "name": "Doppione", "battery": "sensor.soc2"},
    {"name": "Senza entita"},
    {"id": "ev3", "power": "non-un-entity"},
    "spazzatura",
]})
assert [v["id"] for v in d6["vehicles"]] == ["ev1", "ev1-2"], [v["id"] for v in d6["vehicles"]]
assert d6["vehicles"][0]["capacity"] == 60.0
assert d6["vehicles"][0]["charging"] == "binary_sensor.ch"
assert d6["vehicles"][0]["range"] is None
assert d6["version"] == schema.SCHEMA_VERSION
# a vehicle with no entity at all would be a name and nothing else
assert all(v["name"] != "Senza entita" for v in d6["vehicles"])
assert all(v["name"] != "" for v in d6["vehicles"])
assert schema.normalize_dashboard({})["vehicles"] == []
assert schema.normalize_dashboard({"vehicles": "una"})["vehicles"] == []
assert schema.normalize_dashboard(d6) == d6, "v6 idempotente"

# capacity out of range is dropped, not clamped: a wrong number would produce a
# confident and wrong charging estimate
assert schema.normalize_vehicle({"id": "x", "power": "sensor.p", "capacity": 9000}, 0)["capacity"] is None
assert schema.normalize_vehicle({"id": "x", "power": "sensor.p", "capacity": -5}, 0)["capacity"] is None
assert schema.normalize_vehicle({"id": "x", "power": "sensor.p", "capacity": "grande"}, 0)["capacity"] is None
assert schema.normalize_vehicle({"id": "x", "power": "sensor.p", "capacity": 77.5}, 0)["capacity"] == 77.5
assert schema.normalize_vehicle("no", 0) is None
assert len(schema.normalize_dashboard({"vehicles": [
    {"id": f"e{i}", "power": "sensor.p"} for i in range(30)]})["vehicles"]) == 8

# rooms and cards reference vehicles by id
r6 = schema.normalize_room({"vehicles": ["ev1", 5, "", "ev2"]}, 0)
assert r6["vehicles"] == ["ev1", "ev2"]
assert schema.normalize_room({}, 0)["vehicles"] == []
evc = schema.normalize_item({"type": "ev", "vehicles": ["ev1"]}, 0)
assert evc["vehicles"] == ["ev1"] and evc["show_controls"] is True
assert schema.normalize_item({"type": "ev"}, 0)["vehicles"] == []
assert schema.normalize_item({"type": "ev", "show_controls": False}, 0)["show_controls"] is False

# the energy flow opts in by default
ef = schema.normalize_item({"type": "energyflow", "flow": {"grid": "sensor.g"}}, 0)
assert ef["flow"]["show_vehicles"] is True
assert schema.normalize_item({"type": "energyflow", "flow": {"show_vehicles": False}}, 0)["flow"]["show_vehicles"] is False

# a v5 dashboard gains the key without losing anything
old5 = {"version": 5, "revision": 3, "pages": [
    {"id": "h", "type": "sections", "title": "Cyborg", "sections": [
        {"id": "s", "title": "Energia", "icon": "mdi:flash", "accent": "#ffd166",
         "items": [{"id": "c", "type": "energyflow", "entity_id": "", "flow": {"grid": "sensor.g"}}]}]}]}
m6 = schema.normalize_dashboard(old5)
assert m6["version"] == schema.SCHEMA_VERSION and m6["revision"] == 3 and m6["vehicles"] == []
assert m6["pages"][0]["sections"][0]["items"][0]["flow"]["grid"] == "sensor.g"
assert schema.normalize_dashboard(m6) == m6

print("schema: auto elettriche ok")

# The defaults must survive their own normalizer unchanged: the first save of a
# fresh install used to write a document that differed from what the next load
# produced, which looks like a phantom edit to anything watching revisions.
fresh = schema.normalize_dashboard(None)
assert schema.normalize_dashboard(fresh) == fresh, "il dashboard di fabbrica deve essere idempotente"
assert all("collapsed" in sec for pg in fresh["pages"] for sec in pg.get("sections", []))
assert all(pg.get("layout") for pg in fresh["pages"])
assert schema.normalize_dashboard({"pages": []}) == fresh
assert schema.normalize_dashboard({"pages": "no"}) == fresh

print("schema: valori di fabbrica idempotenti")

# ---- rotazione, azione di riga, esclusioni ---------------------------------

assert schema.normalize_room({}, 0)["rotation"] == 0.0
assert schema.normalize_room({"rotation": 30}, 0)["rotation"] == 30.0
# a handle spun round and round must not leave a five-figure angle in the store
assert schema.normalize_room({"rotation": 725}, 0)["rotation"] == 5.0
assert schema.normalize_room({"rotation": -90}, 0)["rotation"] == 270.0
assert schema.normalize_room({"rotation": "storto"}, 0)["rotation"] == 0.0

for kind in ("active", "room", "lights"):
    assert schema.normalize_item({"type": kind}, 0)["row_action"] == "toggle"
    assert schema.normalize_item({"type": kind, "row_action": "more-info"}, 0)["row_action"] == "more-info"
    # anything unrecognised falls back to the safe historical behaviour
    assert schema.normalize_item({"type": kind, "row_action": "boh"}, 0)["row_action"] == "toggle"
assert "row_action" not in schema.normalize_item({"type": "sensor", "entity_id": "sensor.x"}, 0)

exc = schema.normalize_item({"type": "active", "exclude": ["switch.a", 7, "", "light.b"]}, 0)
assert exc["exclude"] == ["switch.a", "light.b"]
assert schema.normalize_item({"type": "active"}, 0)["exclude"] == []
inc = schema.normalize_item({"type": "active", "include": ["input_boolean.a", 7, "x"]}, 0)
assert inc["include"] == ["input_boolean.a"]
assert schema.normalize_item({"type": "active", "include": "no"}, 0)["include"] == []
assert schema.normalize_item({"type": "active", "exclude": "no"}, 0)["exclude"] == []
assert schema.normalize_item(exc, 0) == exc

# --- v8: the lighting card's tap action was a dead setting -------------------
# Whatever an older document stores there was written by a build that never
# read it, so it carries no intent. Resetting it once reproduces the behaviour
# those users actually saw; keeping it would invert every existing card.
old_doc = {"version": 7, "revision": 4, "pages": [
    {"id": "p", "type": "sections", "title": "Casa", "sections": [
        {"id": "s", "title": "Luci", "items": [
            {"id": "lc", "type": "lights", "row_action": "toggle"},
            {"id": "rc", "type": "room", "row_action": "toggle"},
        ]}]}]}
mig8 = schema.normalize_dashboard(old_doc)
lights_card = mig8["pages"][0]["sections"][0]["items"][0]
room_card = mig8["pages"][0]["sections"][0]["items"][1]
assert mig8["version"] == schema.SCHEMA_VERSION
assert lights_card["row_action"] == "more-info", lights_card
# the room card's setting DID work, so it must be left exactly as chosen
assert room_card["row_action"] == "toggle", room_card
# and a document already at v8 is never rewritten again
at8 = schema.normalize_dashboard(mig8)
assert at8["pages"][0]["sections"][0]["items"][0]["row_action"] == "more-info"
mig8["pages"][0]["sections"][0]["items"][0]["row_action"] = "toggle"
again = schema.normalize_dashboard(mig8)
assert again["pages"][0]["sections"][0]["items"][0]["row_action"] == "toggle", "una scelta a v8 va rispettata"

# --- the 3D map now has its own tap action ----------------------------------
view = schema.normalize_view({})
assert view["tap_action"] == "toggle"
assert schema.normalize_view({"tap_action": "more-info"})["tap_action"] == "more-info"
assert schema.normalize_view({"tap_action": "boh"})["tap_action"] == "toggle"

# --- controllo temperatura --------------------------------------------------
th = schema.normalize_item({"type": "thermostat"}, 0)
# empty means "everything there is", so a unit installed next month appears
assert th["units"] == [] and th["manual"] == []
assert th["show_manual"] is True and th["show_extras"] is True
th2 = schema.normalize_item({"type": "thermostat", "units": ["climate.a", "nonvalido", 7],
                             "manual": ["input_boolean.x"], "show_manual": 0}, 0)
assert th2["units"] == ["climate.a"], th2["units"]
assert th2["manual"] == ["input_boolean.x"]
assert th2["show_manual"] is False
assert len(schema.normalize_item({"type": "thermostat",
    "units": [f"climate.c{i}" for i in range(50)]}, 0)["units"]) == 20
assert schema.normalize_item(th2, 0) == th2
# the order inside the card belongs to the user
assert schema.normalize_item({"type": "thermostat"}, 0)["order"] == []
th3 = schema.normalize_item({"type": "thermostat",
                             "order": ["manual", "climate.a", 5, ""]}, 0)
assert th3["order"] == ["manual", "climate.a"], th3["order"]
# an entity that is momentarily missing keeps its place rather than being pruned
assert schema.normalize_item({"type": "thermostat",
    "order": ["climate.sparito", "manual"]}, 0)["order"] == ["climate.sparito", "manual"]
assert schema.normalize_item({"type": "thermostat"}, 0)["columns"] == "auto"
assert schema.normalize_item({"type": "thermostat", "columns": "2"}, 0)["columns"] == "2"
assert schema.normalize_item({"type": "thermostat", "columns": "9"}, 0)["columns"] == "auto"
assert schema.normalize_item(th3, 0) == th3

# --- v9: the room accordion is split into one section per room --------------
old_rooms = {"version": 8, "revision": 3, "pages": [
    {"id": "p", "type": "sections", "title": "Stanze", "sections": [
        {"id": "before", "title": "Meteo", "icon": "mdi:weather-sunny",
         "items": [{"id": "w", "type": "weather", "entity_id": "weather.casa"}]},
        {"id": "rooms", "title": "Stanze", "icon": "mdi:home-group", "accent": "#06d6a0",
         "items": [
             {"id": "c1", "type": "room", "name": "Soggiorno", "area": "sog",
              "appearance": {"icon": "mdi:sofa"}},
             {"id": "c2", "type": "room", "name": "Cucina", "area": "cuc",
              "appearance": {"icon": "mdi:silverware-fork-knife"}},
             {"id": "c3", "type": "room", "name": "Bagno", "area": "bag", "appearance": {}},
         ]},
        {"id": "mixed", "title": "Misto", "icon": "mdi:shape",
         "items": [{"id": "c4", "type": "room", "name": "Studio", "area": "stu"},
                   {"id": "c5", "type": "room", "name": "Garage", "area": "gar"},
                   {"id": "g", "type": "gauge", "entity_id": "sensor.x"}]},
    ]}]}
mig9 = schema.normalize_dashboard(old_rooms)
secs9 = mig9["pages"][0]["sections"]
assert mig9["version"] == schema.SCHEMA_VERSION
titles9 = [s["title"] for s in secs9]
# the accordion is replaced IN PLACE by the sections it contained
assert titles9 == ["Meteo", "Soggiorno", "Cucina", "Bagno", "Misto"], titles9
assert [len(s["items"]) for s in secs9] == [1, 1, 1, 1, 3], [len(s["items"]) for s in secs9]
# each room keeps its own card, untouched
assert secs9[1]["items"][0]["id"] == "c1" and secs9[1]["items"][0]["area"] == "sog"
# only the first room stays open
assert secs9[1]["collapsed"] is False
assert secs9[2]["collapsed"] is True and secs9[3]["collapsed"] is True
# the card's icon wins, the section's icon is the fallback
assert secs9[1]["icon"] == "mdi:sofa", secs9[1]["icon"]
assert secs9[3]["icon"] == "mdi:home-group", secs9[3]["icon"]
# a section mixing rooms with other cards is a layout somebody built: leave it
assert [c["id"] for c in secs9[4]["items"]] == ["c4", "c5", "g"]
# ids are unique, or two sections would fight over selection and drag
assert len({s["id"] for s in secs9}) == len(secs9)
# and running it again changes nothing
again9 = schema.normalize_dashboard(mig9)
assert [s["title"] for s in again9["pages"][0]["sections"]] == titles9
# a single room in its own section is already the target shape
one = schema.normalize_dashboard({"version": 8, "pages": [{"id": "p", "type": "sections",
    "sections": [{"id": "s", "title": "Soggiorno",
                  "items": [{"id": "c", "type": "room", "name": "Soggiorno", "area": "sog"}]}]}]})
assert len(one["pages"][0]["sections"]) == 1

# --- v10: one load hierarchy for the whole dashboard ------------------------
# The same wiring fact was stored twice — once per card — so declaring it in the
# economy card left the flow diagram drawing the two loads in parallel.
old_h = {"version": 9, "revision": 2, "pages": [
    {"id": "p", "type": "sections", "title": "Casa", "sections": [
        {"id": "s", "title": "Energia", "items": [
            {"id": "eco", "type": "economy", "devices": [
                {"entity": "sensor.presa", "name": "Presa"},
                {"entity": "sensor.friggitrice", "name": "Friggitrice", "parent": "sensor.presa"}]},
            {"id": "flow", "type": "energyflow", "flow": {"devices": [
                {"entity": "sensor.presa"}, {"entity": "sensor.friggitrice"}]}},
        ]}]}]}
mig10 = schema.normalize_dashboard(old_h)
assert mig10["version"] == schema.SCHEMA_VERSION
assert mig10["hierarchy"] == {"sensor.friggitrice": "sensor.presa"}, mig10["hierarchy"]
# a fresh dashboard simply has none
assert schema.normalize_dashboard(None)["hierarchy"] == {}
# junk is dropped rather than stored
messy = schema.normalize_dashboard({"version": 10, "hierarchy": {
    "sensor.a": "sensor.b", "sensor.c": "senzapunto", "nonvalido": "sensor.b",
    "sensor.d": "sensor.d", "sensor.e": 7}})
assert messy["hierarchy"] == {"sensor.a": "sensor.b"}, messy["hierarchy"]
# A cycle would make every total uncomputable and hang a renderer walking up.
# One link is removed, not the whole map: the rest of what the user declared
# is still valid and must survive. The invariant is that nothing loops.
cyc = schema.normalize_dashboard({"version": 10, "hierarchy": {
    "sensor.a": "sensor.b", "sensor.b": "sensor.c", "sensor.c": "sensor.a"}})


def loops(h):
    for start in h:
        seen, node = {start}, h.get(start)
        while node:
            if node in seen:
                return True
            seen.add(node)
            node = h.get(node)
    return False


assert not loops(cyc["hierarchy"]), cyc["hierarchy"]
assert 0 < len(cyc["hierarchy"]) < 3, cyc["hierarchy"]
assert not loops(schema.normalize_dashboard(cyc)["hierarchy"])
# and a legitimate chain survives untouched
chain = schema.normalize_dashboard({"version": 10, "hierarchy": {
    "sensor.a": "sensor.b", "sensor.b": "sensor.c"}})
assert chain["hierarchy"] == {"sensor.a": "sensor.b", "sensor.b": "sensor.c"}
assert schema.normalize_dashboard(mig10)["hierarchy"] == mig10["hierarchy"]

print("schema: rotazione, azione di riga ed esclusioni ok")

# --- v11: una card stanza si raggruppa per stato, non per tipo ---------------
# La chiave non era mai stata memorizzata prima, quindi non c'e' una scelta
# dell'utente da rispettare: c'e' solo un default da scegliere, e il default e'
# quello che serve a un tablet a muro.
def _room(**kw):
    item = {"id": "rc", "type": "room", "area": "cucina"}
    item.update(kw)
    return schema.normalize_item(item, 0)


assert schema.SCHEMA_VERSION == 25, schema.SCHEMA_VERSION
assert _room()["grouping"] == "state", _room()["grouping"]
assert _room(grouping="domain")["grouping"] == "domain"
# qualunque valore inventato ricade sul default, non passa cosi' com'e'
for junk in ("stato", "", None, 7, [], {"a": 1}, "STATE", "Domain"):
    assert _room(grouping=junk)["grouping"] == "state", junk
# una card gia' esistente, senza la chiave, adotta il nuovo default
old_card = {"id": "rc", "type": "room", "area": "cucina", "hidden": ["switch.x"],
            "max_readings": 2, "show_others": False}
norm = schema.normalize_item(old_card, 0)
assert norm["grouping"] == "state"
# ...senza perdere niente di quello che l'utente aveva gia' scelto
assert norm["hidden"] == ["switch.x"]
assert norm["max_readings"] == 2
assert norm["show_others"] is False
# e la scelta, una volta fatta, sopravvive a un giro completo di salvataggio
dash = schema.normalize_dashboard({"version": 10, "pages": [{"id": "p", "title": "P",
    "sections": [{"id": "s", "title": "S", "items": [
        {"id": "rc", "type": "room", "area": "cucina", "grouping": "domain"}]}]}]})
assert dash["version"] == schema.SCHEMA_VERSION
assert dash["pages"][0]["sections"][0]["items"][0]["grouping"] == "domain"
assert schema.normalize_dashboard(dash)["pages"][0]["sections"][0]["items"][0]["grouping"] == "domain"
# la card di un altro tipo non guadagna la chiave
assert "grouping" not in schema.normalize_item({"id": "x", "type": "lights"}, 0)

print("schema: raggruppamento accesi/spenti ok")


# --- v12: la gerarchia dichiarata dopo la v10 arriva comunque alla mappa -----
d12 = schema.normalize_dashboard({"version": 11, "hierarchy": {}, "pages": [
    {"id": "p", "title": "P", "sections": [{"id": "s", "title": "S", "items": [
        {"id": "eco", "type": "economy", "devices": [
            {"entity": "sensor.quadro_energia"},
            {"entity": "sensor.presa_energia", "parent": "sensor.quadro_energia"},
            {"entity": "sensor.frigg_energia", "parent": "sensor.presa_energia"}]}]}]}]})
assert d12["version"] == schema.SCHEMA_VERSION, d12["version"]
assert d12["hierarchy"] == {"sensor.presa_energia": "sensor.quadro_energia",
                            "sensor.frigg_energia": "sensor.presa_energia"}, d12["hierarchy"]

# una dashboard gia' a 12 non viene riseminata: togliere un padre deve restare tolto
d12b = dict(d12)
d12b["hierarchy"] = {}
assert schema.normalize_dashboard(d12b)["hierarchy"] == {}

# la semina non inventa legami fuori dalle card
d12c = schema.normalize_dashboard({"version": 9, "pages": [{"id": "p", "title": "P",
    "sections": [{"id": "s", "title": "S", "items": [
        {"id": "f", "type": "energyflow", "flow": {"devices": [
            {"entity": "sensor.a_potenza"},
            {"entity": "sensor.b_potenza", "parent": "sensor.a_potenza"}]}}]}]}]})
assert d12c["hierarchy"] == {"sensor.b_potenza": "sensor.a_potenza"}, d12c["hierarchy"]

print("schema: risemina della gerarchia (v12) ok")

# --- v13: le linee spente a mano su un grafico ------------------------------
tr = schema.normalize_item({"id": "t", "type": "trend",
                            "hidden_series": ["sensor.a", "nonvalido", 7, "sensor.b"]}, 0)
assert tr["hidden_series"] == ["sensor.a", "sensor.b"], tr["hidden_series"]
assert schema.normalize_item({"id": "t", "type": "trend"}, 0)["hidden_series"] == []
assert schema.normalize_item({"id": "t", "type": "trend",
                              "hidden_series": "sensor.a"}, 0)["hidden_series"] == []
# non si possono nascondere piu' linee di quante il grafico ne possa disegnare
many = schema.normalize_item({"id": "t", "type": "trend",
    "hidden_series": ["sensor.s%d" % i for i in range(40)]}, 0)
assert len(many["hidden_series"]) == schema.MAX_TREND_SERIES, len(many["hidden_series"])
# la scelta sopravvive a un giro completo di salvataggio
d13 = schema.normalize_dashboard({"version": 12, "pages": [{"id": "p", "title": "P",
    "sections": [{"id": "s", "title": "S", "items": [
        {"id": "t", "type": "trend", "hidden_series": ["sensor.a"]}]}]}]})
assert d13["version"] == schema.SCHEMA_VERSION
assert d13["pages"][0]["sections"][0]["items"][0]["hidden_series"] == ["sensor.a"]
assert schema.normalize_dashboard(d13)["pages"][0]["sections"][0]["items"][0]["hidden_series"] == ["sensor.a"]
# una card di altro tipo non guadagna la chiave
assert "hidden_series" not in schema.normalize_item({"id": "x", "type": "room"}, 0)

print("schema: linee spente a mano (v13) ok")

# --- v14: tariffa a fasce, voci fisse, IVA ----------------------------------
def _eco(**kw):
    item = {"id": "e", "type": "economy"}
    item.update(kw)
    return schema.normalize_item(item, 0)


base = _eco()
assert base["tariff_mode"] == "single", base["tariff_mode"]
assert base["bands"] == {"f1": 0.30, "f2": 0.27, "f3": 0.24}, base["bands"]
assert base["fixed"] == [] and base["vat"] == 0.0
# il prezzo unico resta dov'era: niente due verita' per lo stesso numero
assert base["price_import"] == 0.25

assert _eco(tariff_mode="bands")["tariff_mode"] == "bands"
for junk in ("multifascia", "", None, 3, [], {"a": 1}, "BANDS"):
    assert _eco(tariff_mode=junk)["tariff_mode"] == "single", junk

# una fascia illeggibile ricade sul suo valore di fabbrica, non sullo zero:
# un prezzo a zero renderebbe l'energia gratis senza dirlo
assert _eco(bands={"f1": "abc", "f2": 0.2})["bands"] == {"f1": 0.30, "f2": 0.2, "f3": 0.24}
assert _eco(bands="niente")["bands"] == {"f1": 0.30, "f2": 0.27, "f3": 0.24}
assert _eco(bands={"f1": -5})["bands"]["f1"] == 0.0
assert _eco(bands={"f1": "0.3117"})["bands"]["f1"] == 0.3117

# voci fisse
fx = _eco(fixed=[
    {"label": "Canone RAI", "amount": 90, "every": "year"},
    {"label": "Quota", "amount": "12.5", "every": "month"},
    {"label": "Strana", "amount": 1, "every": "settimana"},
    {"label": "Senza importo"},
    "non un dizionario",
])["fixed"]
assert len(fx) == 4, fx
assert fx[0] == {"label": "Canone RAI", "amount": 90.0, "every": "year"}
assert fx[1]["amount"] == 12.5
assert fx[2]["every"] == "month", fx[2]          # periodo sconosciuto -> mensile
assert fx[3]["amount"] == 0.0                    # "Senza importo" -> zero, non scartata
assert _eco(fixed=[{"amount": 1}] * 40)["fixed"].__len__() == 12
assert _eco(fixed=[{"amount": 1}])["fixed"][0]["label"] == "Voce fissa"
assert _eco(fixed="niente")["fixed"] == []

# IVA
assert _eco(vat=22)["vat"] == 22.0
assert _eco(vat="10.5")["vat"] == 10.5
assert _eco(vat=-3)["vat"] == 0.0
assert _eco(vat=500)["vat"] == 100.0
assert _eco(vat="abc")["vat"] == 0.0

# giro completo di salvataggio: la tariffa sopravvive
d14 = schema.normalize_dashboard({"version": 13, "pages": [{"id": "p", "title": "P",
    "sections": [{"id": "s", "title": "S", "items": [
        {"id": "e", "type": "economy", "tariff_mode": "bands",
         "bands": {"f1": 0.31, "f2": 0.28, "f3": 0.22}, "vat": 22,
         "fixed": [{"label": "Potenza", "amount": 24, "every": "year"}]}]}]}]})
assert d14["version"] == schema.SCHEMA_VERSION
eco = d14["pages"][0]["sections"][0]["items"][0]
assert eco["tariff_mode"] == "bands" and eco["bands"]["f1"] == 0.31 and eco["vat"] == 22.0
assert eco["fixed"] == [{"label": "Potenza", "amount": 24.0, "every": "year"}]
assert schema.normalize_dashboard(d14)["pages"][0]["sections"][0]["items"][0] == eco

# una card di altro tipo non guadagna le chiavi della tariffa
other = schema.normalize_item({"id": "x", "type": "room"}, 0)
assert "tariff_mode" not in other and "bands" not in other and "fixed" not in other

print("schema: tariffa a fasce e voci fisse (v14) ok")

# --- v15: letture scelte a mano nel monitoraggio ----------------------------
def _mon(**kw):
    item = {"id": "m", "type": "monitor"}
    item.update(kw)
    return schema.normalize_item(item, 0)


assert _mon()["entities"] == {}
picked = _mon(entities={
    "temperature": ["sensor.a", "sensor.b", "non valido", 7],
    "voltage": [],                       # vuota = automatico, non conservata
    "corrente": "niente",                # non una lista
    7: ["sensor.c"],                     # chiave non stringa
})["entities"]
assert picked == {"temperature": ["sensor.a", "sensor.b"]}, picked
# un elenco lunghissimo viene tagliato, non rifiutato
assert len(_mon(entities={"temperature": ["sensor.s%d" % i for i in range(200)]})["entities"]["temperature"]) == 60
assert _mon(entities="niente")["entities"] == {}
# la scelta sopravvive a un giro completo di salvataggio
d15 = schema.normalize_dashboard({"version": 14, "pages": [{"id": "p", "title": "P",
    "sections": [{"id": "s", "title": "S", "items": [
        {"id": "m", "type": "monitor", "groups": ["temperature"],
         "entities": {"temperature": ["sensor.a"]}}]}]}]})
assert d15["version"] == schema.SCHEMA_VERSION
m15 = d15["pages"][0]["sections"][0]["items"][0]
assert m15["entities"] == {"temperature": ["sensor.a"]}
assert schema.normalize_dashboard(d15)["pages"][0]["sections"][0]["items"][0]["entities"] == {"temperature": ["sensor.a"]}
# una card di altro tipo non guadagna la chiave
assert "entities" not in schema.normalize_item({"id": "x", "type": "economy"}, 0)

print("schema: letture scelte a mano nel monitoraggio (v15) ok")

# --- v16: chiosco per i tablet a muro ---------------------------------------
d16 = schema.normalize_dashboard({"version": 15, "pages": [{"id": "p", "title": "P",
    "sections": [{"id": "s", "title": "S", "items": []}]}]})
assert d16["version"] == schema.SCHEMA_VERSION
# Una pagina scritta prima che la chiave esistesse era visibile a tutti:
# nasconderla il giorno in cui nasce l'utente chiosco sarebbe il sistema che
# decide al posto del proprietario.
assert d16["pages"][0]["kiosk"] is True
assert d16["pages"][0]["sections"][0]["kiosk"] is True
assert d16["kiosk"] == {"dim_after": 0, "home_after": 0, "hide_header": False}

off = schema.normalize_dashboard({"version": 16,
    "kiosk": {"dim_after": "5", "home_after": 999, "hide_header": 1},
    "pages": [{"id": "p", "title": "P", "kiosk": False,
        "sections": [{"id": "s", "title": "S", "kiosk": False, "items": []}]}]})
assert off["pages"][0]["kiosk"] is False
assert off["pages"][0]["sections"][0]["kiosk"] is False
assert off["kiosk"] == {"dim_after": 5, "home_after": 240, "hide_header": True}, off["kiosk"]
# valori illeggibili: zero, cioe' "mai", non un timer inventato
bad = schema.normalize_dashboard({"version": 16, "kiosk": {"dim_after": "abc", "home_after": -9}})
assert bad["kiosk"]["dim_after"] == 0 and bad["kiosk"]["home_after"] == 0
assert schema.normalize_dashboard({"version": 16, "kiosk": "niente"})["kiosk"]["dim_after"] == 0
# la scelta sopravvive a un giro completo di salvataggio
assert schema.normalize_dashboard(off)["pages"][0]["kiosk"] is False
assert schema.normalize_dashboard(off)["kiosk"]["dim_after"] == 5
# anche una pagina mappa 3D porta la sua spunta
fp = schema.normalize_dashboard({"version": 16, "pages": [
    {"id": "m", "title": "Mappa", "type": "floorplan", "kiosk": False, "rooms": []}]})
assert fp["pages"][0]["kiosk"] is False

print("schema: chiosco per i tablet (v16) ok")


# ---------------------------------------------------------------------------
# v17: i due contatori dell'accumulo nella card economica.
#
# Sono facoltativi: una casa senza batteria deve continuare a normalizzare
# esattamente come prima, con le due chiavi presenti e vuote invece che
# assenti, cosi' il frontend non deve distinguere "non configurato" da "chiave
# che non esiste".
def _eco(**kw):
    item = {"id": "ec", "type": "economy"}
    item.update(kw)
    return schema.normalize_item(item, 0)


eco = _eco()
for key in ("grid_import", "grid_export", "solar", "battery_in", "battery_out"):
    assert key in eco, key
    assert eco[key] is None, (key, eco[key])
eco = _eco(battery_in="sensor.carica", battery_out="sensor.scarica")
assert eco["battery_in"] == "sensor.carica"
assert eco["battery_out"] == "sensor.scarica"
# qualunque cosa non sia una stringa piena diventa "non collegato"
for junk in ("", None, 0, 7, [], {"a": 1}, True):
    assert _eco(battery_in=junk)["battery_in"] is None, junk
# e la scelta sopravvive a un giro completo di salvataggio
dash17 = schema.normalize_dashboard({"version": 16, "pages": [{"id": "p", "title": "P",
    "sections": [{"id": "s", "title": "S", "items": [
        {"id": "ec", "type": "economy", "battery_in": "sensor.carica",
         "battery_out": "sensor.scarica"}]}]}]})
# la normalizzazione porta sempre all'ultima versione: qui si verifica che i
# due contatori sopravvivano alla migrazione, non a quale numero si fermi
assert dash17["version"] == schema.SCHEMA_VERSION, dash17["version"]
kept = dash17["pages"][0]["sections"][0]["items"][0]
assert kept["battery_in"] == "sensor.carica", kept
assert kept["battery_out"] == "sensor.scarica", kept
print("schema: contatori della batteria nella card economica ok")


# ---------------------------------------------------------------------------
# v18: la card Sistema.
#
# Si sceglie un APPARECCHIO e la card trova il resto. Ogni casella ha pero' la
# sua scrittura a mano, e una lista vuota vuol dire "cercale tu" e non "non
# mostrarne nessuna": una lista vuota che significasse zero righe renderebbe
# impossibile tornare indietro dall'editor.
def _sys(**kw):
    item = {"id": "sy", "type": "system"}
    item.update(kw)
    return schema.normalize_item(item, 0)


sy = _sys()
assert sy["device"] is None
for key in ("cpu", "gpu", "mem_used", "mem_free", "mem_total", "swap",
            "uptime", "containers"):
    assert key in sy and sy[key] is None, key
assert sy["temps"] == [] and sy["disks"] == []
# le soglie di fabbrica
assert (sy["warn_cpu"], sy["alarm_cpu"]) == (80.0, 95.0), sy["warn_cpu"]
assert (sy["warn_disk"], sy["alarm_disk"]) == (80.0, 92.0)
assert (sy["warn_temp"], sy["alarm_temp"]) == (70.0, 85.0)
# una soglia esplicitamente assente resta assente: e' diverso da zero, che
# accenderebbe l'allarme sempre
assert _sys(warn_cpu=None)["warn_cpu"] is None
assert _sys(warn_cpu=0)["warn_cpu"] == 0.0
# valori fuori scala vengono riportati dentro, spazzatura torna al default
assert _sys(alarm_temp=9999)["alarm_temp"] == 200.0
assert _sys(alarm_temp="caldissimo")["alarm_temp"] == 85.0
# le caselle vogliono un entity_id, non una stringa qualunque
assert _sys(cpu="sensor.carico")["cpu"] == "sensor.carico"
for junk in ("carico", "", None, 7, [], {"a": 1}):
    assert _sys(cpu=junk)["cpu"] is None, junk
# le liste tengono solo entity_id, con un tetto
assert _sys(temps=["sensor.a", "nonvalido", 3, "sensor.b"])["temps"] == ["sensor.a", "sensor.b"]
assert len(_sys(disks=["sensor.d%d" % i for i in range(60)])["disks"]) == 40
# e sopravvivono a un giro completo di salvataggio
dash18 = schema.normalize_dashboard({"version": 17, "pages": [{"id": "p", "title": "P",
    "sections": [{"id": "s", "title": "S", "items": [
        {"id": "sy", "type": "system", "device": "abc123",
         "cpu": "sensor.cpu", "temps": ["sensor.t1"], "warn_disk": 90}]}]}]})
assert dash18["version"] == schema.SCHEMA_VERSION, dash18["version"]
kept18 = dash18["pages"][0]["sections"][0]["items"][0]
assert kept18["device"] == "abc123"
assert kept18["cpu"] == "sensor.cpu"
assert kept18["temps"] == ["sensor.t1"]
assert kept18["warn_disk"] == 90.0
print("schema: card Sistema (v18) ok")


# ---------------------------------------------------------------------------
# v19: zone e sensori della centrale di allarme.
#
# Non e' legato al `type` della card ma all'entita' collegata: qualunque card
# puntata a un alarm_control_panel deve poter dire quali sensori sorveglia.
def _al(**kw):
    item = {"id": "al", "type": "entity", "entity_id": "alarm_control_panel.casa"}
    item.update(kw)
    return schema.normalize_item(item, 0)


al = _al()
assert al["show_zones"] is True
assert al["zones"] == []
assert al["battery_warn"] == 20
# la lista tiene solo entity_id, con un tetto
assert _al(zones=["binary_sensor.a", "rotto", 3])["zones"] == ["binary_sensor.a"]
assert len(_al(zones=["binary_sensor.z%d" % i for i in range(200)])["zones"]) == 120
# la soglia di batteria sta fra 1 e 99: zero direbbe "mai", cento "sempre"
assert _al(battery_warn=0)["battery_warn"] == 1
assert _al(battery_warn=150)["battery_warn"] == 99
assert _al(battery_warn="boh")["battery_warn"] == 20
# i nomi scelti per gli stati: solo testo, tagliato, senza righe vuote
assert _al()["zone_labels"] == {}
zl = _al(zone_labels={"binary_sensor.a": {"on": " Porta aperta ", "off": "Porta chiusa", "x": "no"},
                      "binary_sensor.b": {"on": "", "off": "   "},
                      "rotto": {"on": "x"}, "binary_sensor.c": "testo", 5: {"on": "x"}})["zone_labels"]
assert zl == {"binary_sensor.a": {"on": "Porta aperta", "off": "Porta chiusa"}}, zl
assert len(_al(zone_labels={"binary_sensor.z%d" % i: {"on": "a"} for i in range(200)})["zone_labels"]) == 120
assert len(_al(zone_labels={"binary_sensor.a": {"on": "x" * 100}})["zone_labels"]["binary_sensor.a"]["on"]) == 40
assert _al(zone_labels="boh")["zone_labels"] == {}
print("schema: nomi degli stati ok")
# una card che NON punta a una centrale non si porta dietro queste chiavi
altro = schema.normalize_item({"id": "x", "type": "entity", "entity_id": "light.sala"}, 0)
assert "zones" not in altro and "battery_warn" not in altro
print("schema: zone della centrale (v19) ok")


# ---------------------------------------------------------------------------
# v20: la memoria in percentuale.
#
# La card Sistema aveva quattro caselle di memoria tutte in byte, e la
# percentuale la calcolava lei. Con un totale scelto male (la dimensione di un
# disco) il risultato era 795%, tagliato a 100 e mostrato in rosso. La casella
# nuova prende la percentuale gia' pronta dall'apparecchio, che e' la fonte
# giusta quando esiste.
def _sysmem(**kw):
    item = {"id": "sy", "type": "system", "device": "dev1"}
    item.update(kw)
    return schema.normalize_item(item, 0)


assert _sysmem()["mem_pct"] is None
assert _sysmem(mem_pct="sensor.mem_percent")["mem_pct"] == "sensor.mem_percent"
# come le altre caselle: quello che non e' un entity_id non passa
for junk in ("", "niente", 7, [], {"a": 1}, None):
    assert _sysmem(mem_pct=junk)["mem_pct"] is None, junk
# e le caselle vecchie restano dove sono
old_sys = {"id": "sy", "type": "system", "device": "dev1",
           "mem_used": "sensor.u", "mem_free": "sensor.f", "mem_total": "sensor.t"}
n = schema.normalize_item(old_sys, 0)
assert n["mem_used"] == "sensor.u" and n["mem_free"] == "sensor.f"
assert n["mem_total"] == "sensor.t" and n["mem_pct"] is None
print("schema: memoria in percentuale (v20) ok")


# ---------------------------------------------------------------------------
# v21: la card Calendari.
def _cal(**kw):
    item = {"id": "ca", "type": "calendar"}
    item.update(kw)
    return schema.normalize_item(item, 0)


assert _cal()["calendars"] == []          # vuoto = "trovali tu"
assert _cal()["view"] == "settimana"
assert _cal()["colors"] == {}
# solo entity_id di calendari, con un tetto
assert _cal(calendars=["calendar.turni", "light.x", 7])["calendars"] == ["calendar.turni"]
assert len(_cal(calendars=["calendar.c%d" % i for i in range(40)])["calendars"]) == 20
# una vista inventata ricade sul default
for junk in ("anno", "", None, 3, []):
    assert _cal(view=junk)["view"] == "settimana", junk
# i colori restano solo per i calendari
assert _cal(colors={"calendar.turni": "#ff0000", "light.x": "#00ff00",
                    "calendar.b": 5})["colors"] == {"calendar.turni": "#ff0000"}
print("schema: card Calendari (v21) ok")


# ---------------------------------------------------------------------------
# v22: la card Turni. Il dato sta nel dashboard, quindi lo schema e' l'unica
# difesa: sigle duplicate, giorni inventati e archivi infiniti vanno fermati
# qui, non sullo schermo.
import datetime as _dt


def _sh(**kw):
    item = {"id": "sh", "type": "shifts"}
    item.update(kw)
    return schema.normalize_item(item, 0)


base = _sh()
assert base["people"] == [] and base["types"] == []   # vuoto = valori di fabbrica nel JS
assert base["view"] == "mese"
assert base["data"] == {}
assert base["rotation"] == {"person": "", "seq": [], "start": "", "weeks": 8}

# due turni con la stessa sigla renderebbero ambiguo ogni giorno dipinto
dup = _sh(types=[{"k": "M", "l": "Mattino"}, {"k": "m", "l": "Altro"},
                 {"k": "N", "l": "Notte"}])
assert [t["k"] for t in dup["types"]] == ["M", "N"], dup["types"]
# la sigla si normalizza maiuscola e corta
assert _sh(types=[{"k": " mat ", "l": "x"}])["types"][0]["k"] == "MAT"
# il flag "riposo" e' un booleano vero, non un valore qualunque
assert _sh(types=[{"k": "R", "off": "si"}])["types"][0]["off"] is False
assert _sh(types=[{"k": "R", "off": True}])["types"][0]["off"] is True

# i giorni: solo AAAA-MM-GG, e niente piu' vecchio di due anni
vecchio = (_dt.date.today() - _dt.timedelta(days=900)).isoformat()
recente = (_dt.date.today() - _dt.timedelta(days=10)).isoformat()
d = _sh(data={"p1": {recente: "M", vecchio: "N", "ieri": "P", "2026-13": "R"}})
assert list(d["data"]["p1"].keys()) == [recente], d["data"]
assert d["data"]["p1"][recente] == "M"

# il tetto delle persone e delle rotazioni
assert len(_sh(people=[{"id": "p%d" % i, "name": str(i)} for i in range(9)])["people"]) == 4
assert _sh(rotation={"seq": ["m", "p"], "start": "2026-09-21", "weeks": 999})["rotation"]["weeks"] == 52
assert _sh(rotation={"seq": ["m", "p"]})["rotation"]["seq"] == ["M", "P"]
# una persona senza id non e' indirizzabile: si scarta
assert _sh(people=[{"name": "senza id"}])["people"] == []
print("schema: card Turni (v22) ok")


# --- v23: le aperture sono buchi nel muro, non lati interi -----------------
def _rm(**kw):
    room = {"id": "r", "title": "R"}
    room.update(kw)
    return schema.normalize_room(room, 0)


# una stanza senza aperture non ne inventa
assert _rm()["openings"] == []

ok_op = _rm(openings=[{"wall": 0, "kind": "porta", "at": 0.5, "w": 0.2,
                       "sill": 0, "h": 0.9}])["openings"]
assert ok_op == [{"wall": 0, "kind": "porta", "at": 0.5, "w": 0.2,
                  "sill": 0.0, "h": 0.9}], ok_op

# fuori range NON si scarta: si riporta dentro. Buttare via la finestra e'
# peggio che disegnarla larga il 98% invece del 300%.
fix = _rm(openings=[{"wall": 1, "kind": "finestra", "at": 1.4, "w": 3,
                     "sill": 0.8, "h": 0.9}])["openings"][0]
assert fix["at"] == 0.98 and fix["w"] == 0.98, fix
# davanzale + altezza non possono uscire dal tetto: cede l'altezza
assert fix["sill"] == 0.8 and fix["h"] == 0.2, fix

# un lato non numerico non e' indirizzabile: quella si scarta
assert _rm(openings=[{"wall": "sinistra"}])["openings"] == []
assert _rm(openings=[{"wall": -1}])["openings"] == []
assert _rm(openings=[{"wall": 99}])["openings"] == []
# un tipo sconosciuto diventa finestra, non sparisce
assert _rm(openings=[{"wall": 0, "kind": "oblo"}])["openings"][0]["kind"] == "finestra"
# e il tetto per stanza
assert len(_rm(openings=[{"wall": 0} for _ in range(40)])["openings"]) == schema.MAX_OPENINGS
# openings non e' una lista -> nessuna apertura, non un errore
assert _rm(openings={"wall": 0})["openings"] == []
assert _rm(openings=[None, 5, "porta"])["openings"] == []
print("schema: aperture nei muri (v23) ok")


# --- v24: le note del giorno sui turni -------------------------------------
def _shn(**kw):
    item = {"id": "sh", "type": "shifts"}
    item.update(kw)
    return schema.normalize_item(item, 0)


assert _shn()["notes"] == {}
n = _shn(notes={"p1": {"2026-09-22": {"t": "  con Anna  ", "l": "Bergamo",
                                      "da": "08:00", "a": "18:00"}}})["notes"]
assert n == {"p1": {"2026-09-22": {"t": "con Anna", "l": "Bergamo",
                                   "da": "08:00", "a": "18:00"}}}, n
# "25:00" non e' un'ora: vale come non scritta, invece di finire sulla card
assert _shn(notes={"p1": {"2026-09-22": {"t": "x", "da": "25:00", "a": "7:5"}}}
            )["notes"]["p1"]["2026-09-22"] == {"t": "x", "l": "", "da": "", "a": ""}
# una nota senza niente dentro non e' una nota: la casella porterebbe il
# segnalino senza avere niente da dire
assert _shn(notes={"p1": {"2026-09-22": {"t": "", "l": "", "da": "", "a": ""}}})["notes"] == {"p1": {}}
# una chiave che non e' un giorno, e un valore che non e' una nota
assert _shn(notes={"p1": {"ieri": {"t": "x"}, "2026-09-22": "solo testo"}})["notes"] == {"p1": {}}
# i giorni vecchi cadono come per i turni
_vecchio = (_dt.date.today() - _dt.timedelta(days=900)).isoformat()
assert _shn(notes={"p1": {_vecchio: {"t": "x"}}})["notes"] == {"p1": {}}
# notes non e' un dizionario -> nessuna nota, non un errore
assert _shn(notes=[1, 2])["notes"] == {}
# il testo si accorcia invece di far crescere il documento senza limite
assert len(_shn(notes={"p1": {"2026-09-22": {"t": "x" * 999}}})["notes"]["p1"]["2026-09-22"]["t"]) == 300
print("schema: note del giorno sui turni (v24) ok")


# ---------------------------------------------------------------------------
# v25 — la card Raccolta: il calendario come regole, non come date incollate
# ---------------------------------------------------------------------------
def _wa(**kw):
    item = {"id": "wa", "type": "waste"}
    item.update(kw)
    return schema.normalize_item(item, 0)


# Valori di fabbrica: nessuna regola inventata. Una card che nascesse con un
# calendario plausibile mostrerebbe date false con la faccia di date vere.
base = _wa()
assert base["rules"] == [] and base["kinds"] == [] and base["exceptions"] == {}
assert base["horizon"] == 8 and base["remind"] is True and base["remind_at"] == "20:00"

# Una regola completa sopravvive intera
r = _wa(rules=[{"kinds": ["carta"], "days": [3], "every": 2,
                "anchor": "2026-07-02", "from": "2026-07-01", "to": "2026-12-31"}])["rules"]
assert r == [{"kinds": ["carta"], "days": [3], "from": "2026-07-01",
              "to": "2026-12-31", "every": 2, "anchor": "2026-07-02"}], r

# Una regola senza bidoni o senza giorni non produce nulla: si scarta invece
# di restare nell'editor a far credere che il calendario sia configurato.
assert _wa(rules=[{"kinds": [], "days": [3]}])["rules"] == []
assert _wa(rules=[{"kinds": ["carta"], "days": []}])["rules"] == []

# L'ancora serve SOLO alla cadenza alterna: su una regola settimanale e'
# rumore, e lasciarla farebbe credere che cambi qualcosa.
assert _wa(rules=[{"kinds": ["carta"], "days": [3], "every": 1,
                   "anchor": "2026-07-02"}])["rules"][0]["anchor"] == ""

# Giorni fuori scala e doppioni: un "7" non e' un giorno della settimana
g = _wa(rules=[{"kinds": ["x"], "days": [3, 3, 9, -1, 0]}])["rules"][0]["days"]
assert g == [0, 3], g

# Date non valide valgono come non scritte, non come date strane
bad = _wa(rules=[{"kinds": ["x"], "days": [1], "from": "boh", "to": "2026-13-45"}])["rules"][0]
assert bad["from"] == "" and bad["to"] == ""

# Cadenza assurda -> ogni settimana, che e' il comportamento prudente
assert _wa(rules=[{"kinds": ["x"], "days": [1], "every": 99}])["rules"][0]["every"] == 1

# Un'eccezione con lista VUOTA si conserva: vuol dire "quel giorno niente",
# ed e' diverso dall'assenza della data, che vuol dire "vale la regola".
e = _wa(exceptions={"2026-12-25": []})["exceptions"]
assert e == {"2026-12-25": []}, e

# I bidoni: sigle doppie scartate, campi accorciati
k = _wa(kinds=[{"k": "a", "l": "Carta"}, {"k": "a", "l": "Altro"}])["kinds"]
assert len(k) == 1 and k[0]["l"] == "Carta", k

# Idempotenza: normalizzare due volte non cambia niente
once = _wa(rules=[{"kinds": ["carta"], "days": [3], "every": 2, "anchor": "2026-07-02"}],
           kinds=[{"k": "carta", "l": "Carta", "color": "#6cb4e4"}])
twice = schema.normalize_item(dict(once), 0)
assert once == twice, (once, twice)

print("schema: raccolta rifiuti (v25) ok")


# Un anno implausibile non e' una data: e' quello che resta quando un
# <input type="date"> commette il valore mentre stai ancora scrivendo l'anno.
# "0002-10-04" e' una data valida per Python e nessuno la scrive apposta.
assert _wa(rules=[{"kinds": ["x"], "days": [1], "anchor": "0002-10-04",
                   "every": 2}])["rules"][0]["anchor"] == ""
assert _wa(rules=[{"kinds": ["x"], "days": [1], "from": "0002-10-04"}])["rules"][0]["from"] == ""
assert _wa(rules=[{"kinds": ["x"], "days": [1], "from": "1999-12-31"}])["rules"][0]["from"] == ""
assert _wa(rules=[{"kinds": ["x"], "days": [1], "from": "2101-01-01"}])["rules"][0]["from"] == ""
# Ma gli anni veri restano, estremi compresi
assert _wa(rules=[{"kinds": ["x"], "days": [1], "from": "2000-01-01"}])["rules"][0]["from"] == "2000-01-01"
assert _wa(rules=[{"kinds": ["x"], "days": [1], "from": "2100-12-31"}])["rules"][0]["from"] == "2100-12-31"
assert _wa(exceptions={"0002-10-04": []})["exceptions"] == {}

print("schema: anni implausibili scartati ok")

# --- 0.74: pianta di fondo della mappa 3D -----------------------------------
assert schema.normalize_view({})["underlay"] is None
u = schema.normalize_view({"underlay": {"entity": "image.negro_mappa"}})["underlay"]
assert u == {"entity": "image.negro_mappa", "opacity": 0.55, "x": 0.0, "y": 0.0,
             "width": 600.0, "rotate": 0.0}, u
# Una telecamera e' un flusso, non una pianta.
assert schema.normalize_view({"underlay": {"entity": "camera.salotto"}})["underlay"] is None
assert schema.normalize_view({"underlay": "image.x"})["underlay"] is None
u = schema.normalize_view({"underlay": {"entity": "image.m", "opacity": 7, "width": -3,
                                        "rotate": 999, "x": "nan"}})["underlay"]
assert u["opacity"] == 1.0 and u["width"] == 50.0 and u["rotate"] == 180.0 and u["x"] == 0.0, u
assert schema.normalize_view(schema.normalize_view({"underlay": {"entity": "image.m", "x": 12.34}}))["underlay"]["x"] == 12.3
print("schema: pianta di fondo ok")


# ---------------------------------------------------------------------------
# Il tetto dei carichi del Flusso energetico.
#
# Il caso vero: Oscar aggiungeva "Presa Ufficio" come NONO carico, la vedeva
# nell'editor, la salvava senza errori, e se la ritrovava sparita al
# caricamento dopo. Tre volte, sempre l'ultima aggiunta. Il taglio era un
# `[:8]` scritto a mano qui dentro, e il frontend non lo sapeva.
# ---------------------------------------------------------------------------
def _flow(n):
    item = {"id": "f", "type": "energyflow",
            "flow": {"devices": [{"entity": f"sensor.carico_{i}"} for i in range(n)]}}
    return schema.normalize_item(item, 0)["flow"]["devices"]


# Nove carichi devono entrare: e' il numero che aveva lui.
assert len(_flow(9)) == 9, len(_flow(9))
assert _flow(9)[8]["entity"] == "sensor.carico_8"
# Il tetto esiste ancora - un documento incollato non deve poter diventare
# infinito - ma e' un numero con un nome, non un 8 in mezzo al codice.
assert schema.MAX_FLOW_DEVICES == 16
assert len(_flow(40)) == 16
# E il tetto dev'essere LO STESSO dei due lati: se il frontend ne ammettesse
# piu' del server, il carico in piu' verrebbe buttato via al salvataggio
# senza dire niente, che e' il difetto da cui si parte.
import pathlib as _pl
import re as _re
_js = (_pl.Path(__file__).resolve().parents[1]
       / "custom_components" / "cyborg_dashboard" / "www" / "cyborg-dashboard.js").read_text(encoding="utf-8")
_m = _re.search(r"const MAX_FLOW_DEVICES = (\d+);", _js)
assert _m, "MAX_FLOW_DEVICES non e' piu' dichiarato nel frontend"
assert int(_m.group(1)) == schema.MAX_FLOW_DEVICES, (_m.group(1), schema.MAX_FLOW_DEVICES)
# Nessun `[:8]` superstite sui carichi
assert "][:8]" not in (_pl.Path(__file__).resolve().parents[1]
                       / "custom_components" / "cyborg_dashboard" / "core" / "schema.py").read_text(encoding="utf-8")
# Le righe senza entity continuano a non entrare
assert schema.normalize_item(
    {"id": "f", "type": "energyflow", "flow": {"devices": [{"name": "senza id"}]}}, 0
)["flow"]["devices"] == []

print("schema: tetto dei carichi del flusso, uguale sui due lati")

# --- 0.81.0: l'orario di esposizione e' quello del comune della card ------
# Il testo dell'avviso era fisso sull'orario di Martinengo: dopo il trasloco
# avrebbe dato ogni sera l'orario del paese vecchio.
_wa = {"id": "w", "type": "waste", "kinds": [{"k": "a", "l": "A"}],
       "rules": [{"kinds": ["a"], "days": [1]}]}
assert schema.normalize_item(dict(_wa), 0)["expose_by"] == "06:00", \
    "una card salvata prima del campo deve continuare a dire le 6"
assert schema.normalize_item(dict(_wa, expose_by="05:30"), 0)["expose_by"] == "05:30"
assert schema.normalize_item(dict(_wa, expose_by=""), 0)["expose_by"] == "", \
    "vuoto vuol dire 'il comune non da' un orario', non 'rimetti le 6'"
assert schema.normalize_item(dict(_wa, expose_by="25:99"), 0)["expose_by"] == ""

# Al tetto delle eccezioni si tengono le PRIME date, come fa il pannello,
# non le prime nell'ordine in cui il browser le ha inserite.
_molte = {}
for _i in range(130, 0, -1):
    _molte[(_dt.date(2027, 1, 1) + _dt.timedelta(days=_i - 1)).isoformat()] = []
_tenute = schema.normalize_item(dict(_wa, exceptions=_molte), 0)["exceptions"]
assert len(_tenute) == schema.MAX_WASTE_EXCEPTIONS
assert min(_tenute) == "2027-01-01" and max(_tenute) == "2027-04-30", (min(_tenute), max(_tenute))
print("schema: orario di esposizione ed eccezioni al tetto ok")

# --- 0.84.0: stile predefinito della dashboard ----------------------------
# Si controlla la forma, non l'elenco: gli stili vivono nel pannello, e una
# seconda lista qui divergerebbe alla prima aggiunta.
_d = schema.normalize_dashboard({"theme": {"style": "camino"}, "pages": []})
assert _d["theme"]["style"] == "camino"
_d = schema.normalize_dashboard({"theme": {"style": "nuovo"}, "pages": []})
assert _d["theme"]["style"] == "nuovo", "un nome ben fatto che il server non conosce resta: lo decide il pannello"
for _bad in ("<script>", "Camino", 42, "", "x" * 30):
    _d = schema.normalize_dashboard({"theme": {"style": _bad}, "pages": []})
    assert "style" not in _d["theme"], _bad
assert "style" not in schema.normalize_dashboard({"pages": []})["theme"], \
    "senza scelta niente chiave: vale Hacker, e una dashboard vecchia resta identica"
assert schema.normalize_dashboard({"theme": {"feste": False}, "pages": []})["theme"]["feste"] is False
assert "feste" not in schema.normalize_dashboard({"theme": {"feste": "si"}, "pages": []})["theme"]
assert "feste" not in schema.normalize_dashboard({"pages": []})["theme"], "assente = le decide il pannello (si')"
print("schema: stile predefinito e feste automatiche ok")
