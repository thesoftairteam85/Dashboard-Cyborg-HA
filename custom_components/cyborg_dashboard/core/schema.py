"""Core dashboard configuration schema.

Schema version history
----------------------
v2  pages[].items[]                      flat card list, optional free-text
                                         ``section`` string on each card
v3  pages[].sections[].items[]           sections are first-class objects with
                                         their own id/title/icon/accent
v4  pages[].type                         a page is either a "sections" page or a
                                         "floorplan" page (3D map with rooms[])
v19 items[].zones / show_zones /        an alarm card also answers "posso
    battery_warn                        inserire?": which contact is open,
                                        which sensor has a flat battery, which
                                        stopped answering. Matched on
                                        device_class, never on brand.
v18 items[].device + slot/soglie        the "system" card: one computer watched
                                        by picking the DEVICE, with every slot
                                        it finds by itself overridable by hand.
v17 items[].battery_in / battery_out    the economy card closes the balance of
                                        a house with storage: self-consumption
                                        becomes produced + discharged -
                                        charged - exported, so energy put
                                        aside at noon and used at night is no
                                        longer counted as bought.
v16 pages[].kiosk, sections[].kiosk,    kiosk mode for the wall tablets: one
    kiosk{}                             dashboard, with the owner deciding
                                        page by page and section by section
                                        what a non-admin user sees.
v15 items[].entities{gruppo}            the monitor card lets the owner pick
                                        which readings appear under each
                                        group, instead of only discovering
                                        them by device_class.
v14 items[].tariff_mode / bands /       the economy card can bill by ARERA
    fixed / vat                         time bands instead of a single price,
                                        and carries the standing charges that
                                        make a real bill comparable.
v13 items[].hidden_series               lines switched off by hand on a trend
                                        chart, and theme.pack for the
                                        interlocking card layout.
v12 hierarchy                           re-seeded from the cards once more: the
                                        v10 pass only ran for dashboards older
                                        than 10, so a parent declared AFTER
                                        that migration never reached the
                                        shared map and only one card honoured
                                        it.
v11 items[].grouping                    a room card groups by state (on/off)
                                        instead of by kind of device; the
                                        default applies to existing cards too,
                                        because the key had never been stored.
v5  pages[].rooms[].level                a room sits on a storey; the map became
    pages[].rooms[].points               genuinely three-dimensional. Rooms also
    pages[].rooms[].spots                gained a free polygon footprint and a
                                         per-device position inside the room.
v6  vehicles[]                           electric vehicles are declared ONCE at
    pages[].rooms[].vehicles[]           the root and referenced by id from the
    ...items[].vehicles[]                garage, the energy flow and the EV
                                         card. Defining a car three times means
                                         three places to keep in sync, and one
                                         of them is always wrong.

v2 documents are migrated to v3 on load (see ``_migrate_page_v2``), so an
existing stored dashboard keeps its cards and its section grouping without
the user having to rebuild anything.
"""
from __future__ import annotations

import datetime
import re
from typing import Any

# AAAA-MM-GG, la chiave con cui la card Turni segna un giorno. Solo forma:
# la validita' del giorno non conta, un 2026-02-31 semplicemente non verra'
# mai disegnato da nessuna vista.
DAY_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
HHMM_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")


def _clean_day(value):
    """Una data vera, o niente.

    DAY_RE controlla la FORMA, non l'esistenza: "2026-13-45" la passa, perche'
    sono quattro cifre, due cifre e due cifre. Una data impossibile non e'
    innocua: nell'editor un <input type="date"> non riesce a mostrarla e la
    casella appare VUOTA, mentre la regola continua a essere filtrata da
    quel valore. Una casella vuota che filtra e' il peggiore dei difetti -
    non c'e' niente da guardare che spieghi perche' non esce nulla.
    """
    testo = str(value or "").strip()[:10]
    if not DAY_RE.match(testo):
        return ""
    try:
        giorno = datetime.date.fromisoformat(testo)
    except ValueError:
        return ""
    # E un anno PLAUSIBILE. "0002-10-04" e' una data vera e nessuno la scrive
    # apposta: e' quello che resta quando un <input type="date"> commette
    # l'anno mentre lo stai ancora digitando. Accettarla significa salvare
    # silenziosamente una regola ancorata all'anno 2 e non capire piu' perche'
    # l'alternanza e' sfasata.
    if not 2000 <= giorno.year <= 2100:
        return ""
    return testo


def _clean_hhmm(value):
    """Un orario o niente. "25:99" non e' un'ora: vale come non scritto."""
    testo = str(value or "").strip()
    return testo if HHMM_RE.match(testo) else ""

SCHEMA_VERSION = 25

#: Hard ceiling on the lines of one comparison chart. Twelve is already past
#: what most readers can tell apart; it exists so an automatic source cannot
#: quietly turn a chart into a hairball.
MAX_TREND_SERIES = 20
# Mirrors MAX_CONS_LOADS / CONS_RANGES in cyborg-dashboard.js.
MAX_CONS_LOADS = 12

#: I carichi del Flusso energetico. Rispecchia MAX_FLOW_DEVICES in
#: cyborg-dashboard.js, e i due numeri DEVONO restare uguali.
#:
#: Prima era un `[:8]` scritto a mano qui dentro, e il frontend non lo sapeva:
#: il pulsante AGGIUNGI CARICO non aveva nessun tetto. Si poteva aggiungere il
#: nono carico, vederlo nell'editor, salvarlo senza errori - e ritrovarselo
#: sparito al caricamento dopo, perche' il taglio avveniva qui, in silenzio, e
#: colpiva sempre l'ULTIMO aggiunto. Un tetto applicato in un posto e ignoto
#: all'altro non e' un limite: e' una trappola.
MAX_FLOW_DEVICES = 16
CONS_HOURS = (6, 24, 72, 168, 720)

#: La card Raccolta. Sei tipi sono gia' piu' di quanti ne usi un comune
#: italiano; il tetto esiste perche' una lista incollata da fuori non possa
#: trasformare la card in un elenco infinito.
MAX_WASTE_KINDS = 10
MAX_WASTE_RULES = 12
MAX_WASTE_EXCEPTIONS = 120

DEFAULT_THEME = {
    "mode": "dark", "density": "comfortable", "radius": 16, "gap": 16,
    "surface": "card", "background": None, "accent": "#00e5ff",
    "text": None, "animations": True,
}

# Skeleton shipped on first install. Empty on purpose: the frontend offers a
# one-click "componi automaticamente" that fills these from the real entity
# registry. Shipping the *structure* immediately means the user sees a real
# dashboard tree from the first load instead of a blank canvas.
DEFAULT_SECTIONS: list[dict[str, Any]] = [
    {"id": "sec-sicurezza", "title": "Sicurezza", "icon": "mdi:shield-home",
     "accent": "#ff3d71", "items": []},
    {"id": "sec-energia", "title": "Energia", "icon": "mdi:flash",
     "accent": "#ffd166", "items": []},
    {"id": "sec-clima", "title": "Clima", "icon": "mdi:thermostat",
     "accent": "#00e5ff", "items": []},
    {"id": "sec-illuminazione", "title": "Illuminazione",
     "icon": "mdi:lightbulb-group", "accent": "#c77dff", "items": []},
    {"id": "sec-presenza", "title": "Presenza", "icon": "mdi:account-group",
     "accent": "#06d6a0", "items": []},
    {"id": "sec-sistema", "title": "Sistema", "icon": "mdi:chip",
     "accent": "#8d99ae", "items": []},
]


PAGE_TYPES = ("sections", "floorplan")

#: A charging vehicle is not just another load. Its power is the largest single
#: thing in a domestic installation, it is deferrable, and its interesting
#: state — how full it is — lives on a different entity from the one that
#: measures the power. So it gets a first-class definition instead of being
#: squeezed into a generic device row.
MAX_VEHICLES = 8

VEHICLE_FIELDS = (
    # entity_id fields, all optional: a plain wallbox with no car integration
    # still works with only "power" set.
    "battery",     # sensor, % state of charge
    "charging",    # binary_sensor / sensor / switch: is it charging now
    "power",       # sensor, W drawn by the wallbox
    "energy",      # sensor, kWh delivered (long-term statistic)
    "range",       # sensor, km of range
    "plugged",     # binary_sensor, cable connected
    "target",      # number / sensor, target state of charge
    "switch",      # switch, start/stop charging
    "current",     # number, charging current limit
)


def normalize_vehicle(vehicle: Any, index: int) -> dict[str, Any] | None:
    """One electric vehicle, or None if there is nothing usable in it."""
    if not isinstance(vehicle, dict):
        return None
    result: dict[str, Any] = {
        "id": str(vehicle.get("id") or f"ev-{index + 1}")[:48],
        "name": str(vehicle.get("name") or "Auto elettrica")[:60],
        "icon": str(vehicle.get("icon") or "mdi:car-electric")[:64],
        "color": str(vehicle.get("color") or "#06d6a0")[:32],
    }
    for field in VEHICLE_FIELDS:
        value = vehicle.get(field)
        result[field] = value if isinstance(value, str) and "." in value else None

    # Usable capacity, used to turn "45% -> 80% at 7.4 kW" into a time. Without
    # it the card simply does not show an estimate rather than inventing one.
    try:
        capacity = float(vehicle.get("capacity") or 0)
    except (TypeError, ValueError):
        capacity = 0.0
    result["capacity"] = round(capacity, 1) if 0 < capacity <= 500 else None

    # A vehicle with no entity at all is a name and nothing else: it would
    # render as an empty card forever, so it is dropped.
    if not any(result[f] for f in VEHICLE_FIELDS):
        return None
    return result

# Camera defaults for the CSS-3D isometric view. pitch 56deg / yaw 32deg is the
# classic architectural-render angle: high enough to read the floor layout,
# shallow enough that extruded walls still communicate height.
DEFAULT_VIEW = {"yaw": 32, "pitch": 56, "zoom": 1.0, "wall_height": 62,
                "wall_thickness": 9,
                "show_walls": True, "show_labels": True, "level_gap": 150,
                "active_level": None, "tap_action": "toggle",
                "badges": "sintesi", "underlay": None}

# A storey index is deliberately signed and bounded: -3 covers cellars and
# garages below grade, +8 is far past any residential building. Bounding it at
# all matters because ``level`` multiplies the vertical offset in the CSS 3D
# scene, and an unbounded value from a hand-edited store would push a room
# millions of pixels out of the perspective frustum and simply vanish.
MIN_LEVEL, MAX_LEVEL = -3, 8

#: Diagnostic groups the monitor card knows about, and therefore the only ones
#: whose thresholds can be overridden.
MONITOR_GROUP_KEYS = ("voltage", "current", "temperature", "frequency",
                      "power_factor", "battery")

#: What can stand on one side of a room. "open" is a real choice — an archway
#: between kitchen and living room is not a wall — so it has to be storable.
#: Mirrors ROOM_MATERIALS in www/cyborg-dashboard.js — keep the two in step.
ROOM_MATERIAL_KEYS = ("parquet", "piastrelle", "cemento", "tappeto", "pietra",
                      "prato", "acqua", "neutro")

# Le aperture: porte e finestre che sono un BUCO in un lato, non il lato
# intero. Tutto in frazioni (0..1) e mai in pixel: la stanza si ridimensiona
# trascinando una maniglia, e una finestra misurata in pixel finirebbe fuori
# dal muro al primo trascinamento.
OPENING_KINDS = ("porta", "portafinestra", "finestra", "basculante", "passaggio")
# Dodici per stanza: una casa vera ne ha tre o quattro per stanza, dodici e'
# gia' il doppio del caso peggiore e tiene il documento leggibile.
MAX_OPENINGS = 12

WALL_TYPE_KEYS = ("wall", "glass", "window", "door", "garage", "railing",
                  "stairs", "open")


def normalize_room(room: dict[str, Any], index: int) -> dict[str, Any]:
    """Normalize one floorplan room.

    Geometry is stored in abstract plan units (not pixels): the renderer scales
    the whole world to fit the viewport, so a layout authored on a desktop keeps
    its proportions on a wall-mounted tablet.
    """
    result = dict(room)
    result.setdefault("id", f"room-{index + 1}")
    result.setdefault("area_id", None)
    result.setdefault("title", f"Stanza {index + 1}")
    result.setdefault("icon", "mdi:floor-plan")
    result.setdefault("color", "#00e5ff")
    for key, default in (("x", 0), ("y", 0), ("w", 200), ("h", 160)):
        try:
            result[key] = int(round(float(result.get(key, default))))
        except (TypeError, ValueError):
            result[key] = default
    result["w"] = max(40, result["w"])
    result["h"] = max(40, result["h"])

    # Storey. 0 is the entrance floor; the renderer lifts the room by
    # level * view.level_gap along the vertical axis of the scene.
    try:
        result["level"] = max(MIN_LEVEL, min(MAX_LEVEL, int(float(result.get("level", 0)))))
    except (TypeError, ValueError):
        result["level"] = 0

    result["points"] = _normalize_points(result.get("points"))
    result["spots"] = _normalize_spots(result.get("spots"))

    # Entities the user has explicitly hidden inside this room. Stored as an
    # exclusion list rather than an inclusion one so that a device added to the
    # area later shows up by itself: an inclusion list would silently swallow
    # every new device until somebody remembered to tick it.
    # Rotation of the room in the floor plane, degrees. A flat's rooms are not
    # all axis-aligned, and forcing them to be turns an accurate plan into a
    # diagram. Stored modulo 360 so a handle that has been spun ten times does
    # not accumulate a five-figure angle in the document.
    try:
        result["rotation"] = round(float(result.get("rotation", 0)) % 360, 2)
    except (TypeError, ValueError):
        result["rotation"] = 0.0

    # What stands on each side of the room, one entry per polygon edge. An
    # unknown value becomes a plain wall rather than disappearing: a missing
    # side would silently open the room up.
    walls = result.get("walls")
    result["walls"] = ([w if w in WALL_TYPE_KEYS else "wall" for w in walls][:24]
                       if isinstance(walls, list) else [])

    # Le aperture sul singolo lato. Fuori range non si scarta: si riporta
    # dentro. Un valore assurdo arriva quasi sempre da un documento scritto a
    # mano o da una versione futura, e buttare via la finestra e' peggio che
    # disegnarla larga il 98% invece del 140%.
    openings = result.get("openings")
    clean_openings = []
    if isinstance(openings, list):
        for raw in openings[:MAX_OPENINGS]:
            if not isinstance(raw, dict):
                continue
            try:
                wall = int(raw.get("wall"))
            except (TypeError, ValueError):
                continue
            if wall < 0 or wall > 23:
                continue
            kind = raw.get("kind")
            if kind not in OPENING_KINDS:
                kind = "finestra"

            def _frac(key, default, lo, hi):
                try:
                    return max(lo, min(hi, round(float(raw.get(key, default)), 4)))
                except (TypeError, ValueError):
                    return default

            at = _frac("at", 0.5, 0.02, 0.98)
            width = _frac("w", 0.3, 0.04, 0.98)
            sill = _frac("sill", 0.0, 0.0, 0.9)
            height = _frac("h", 0.5, 0.05, 1.0)
            # Un'apertura piu' alta del muro esce dal tetto. L'altezza cede,
            # non il davanzale: il davanzale e' una quota che l'utente sente
            # come "a che altezza sta", l'altezza e' quanto ci sta sopra.
            if sill + height > 1.0:
                height = round(max(0.05, 1.0 - sill), 4)
            clean_openings.append({"wall": wall, "kind": kind, "at": at,
                                   "w": width, "sill": sill, "h": height})
    result["openings"] = clean_openings

    # Floor material. Empty means "work it out from the name", so a room added
    # later gets a sensible floor without anybody choosing one, while a room
    # whose material was set keeps it.
    material = result.get("material")
    result["material"] = (material if material in ROOM_MATERIAL_KEYS else "")

    # Vehicles parked in this room, by id. The garage is a room like any other;
    # what makes it a garage is that a car is in it.
    vehicles = result.get("vehicles")
    result["vehicles"] = ([v for v in vehicles if isinstance(v, str) and v][:MAX_VEHICLES]
                          if isinstance(vehicles, list) else [])

    hidden = result.get("hidden")
    result["hidden"] = ([h for h in hidden if isinstance(h, str) and "." in h][:200]
                        if isinstance(hidden, list) else [])

    # entities: None/"auto" means "derive from the area registry at render time"
    entities = result.get("entities")
    result["entities"] = entities if isinstance(entities, list) else None
    return result


def _normalize_points(points: Any) -> list[list[float]] | None:
    """Validate a polygon footprint.

    Vertices are stored as fractions of the room bounding box (0..1), not as
    plan units. That decoupling is what makes a resize handle work on a
    non-rectangular room: dragging a corner only changes ``w``/``h`` and the
    polygon follows by construction, with no per-vertex rescaling pass that
    could accumulate rounding drift over dozens of gestures.

    ``None`` means "plain rectangle" and is the common case, so it stays the
    cheapest possible representation instead of four redundant vertices.
    """
    if not isinstance(points, list) or len(points) < 3:
        return None
    out: list[list[float]] = []
    for pt in points:
        if not isinstance(pt, (list, tuple)) or len(pt) < 2:
            continue
        try:
            fx = max(0.0, min(1.0, float(pt[0])))
            fy = max(0.0, min(1.0, float(pt[1])))
        except (TypeError, ValueError):
            continue
        out.append([round(fx, 4), round(fy, 4)])
    if len(out) < 3:
        return None
    return out[:24]


def _normalize_spots(spots: Any) -> dict[str, list[float]]:
    """Per-entity position inside a room, as fractions of its bounding box.

    Only entities the user actually placed are stored; everything else is
    auto-arranged at render time. Storing a position for every entity would
    freeze the layout of devices that come and go from an area.
    """
    if not isinstance(spots, dict):
        return {}
    out: dict[str, list[float]] = {}
    for key, value in spots.items():
        if not isinstance(key, str) or "." not in key:
            continue
        if not isinstance(value, (list, tuple)) or len(value) < 2:
            continue
        try:
            fx = max(0.0, min(1.0, float(value[0])))
            fy = max(0.0, min(1.0, float(value[1])))
        except (TypeError, ValueError):
            continue
        out[key] = [round(fx, 4), round(fy, 4)]
    return out


def normalize_underlay(value: Any) -> dict[str, Any] | None:
    """La pianta di fondo della mappa 3D: un'entita' ``image.`` stesa sotto le stanze.

    Nata per la mappa del robot aspirapolvere (Ecovacs la pubblica come
    entita' ``image``): e' una pianta della casa disegnata da chi ci e'
    passato davvero, e ricalcarci sopra le stanze e' molto piu' facile che
    disegnarle a occhio.

    Solo ``image.`` e non ``camera.``: una telecamera e' un flusso, e uno
    stream sotto la mappa la terrebbe in movimento senza motivo. ``None``
    vuol dire nessuna pianta. Posizione e misura sono in pixel del mondo
    della mappa, come le stanze; i limiti tengono la pianta dentro la scena
    anche se qualcuno scrive a mano un numero assurdo.
    """
    if not isinstance(value, dict):
        return None
    entity = value.get("entity")
    if not isinstance(entity, str) or not entity.startswith("image.") or len(entity) > 255:
        return None

    def num(key: str, default: float, lo: float, hi: float) -> float:
        try:
            v = float(value.get(key, default))
        except (TypeError, ValueError):
            return default
        if v != v:          # NaN
            return default
        return max(lo, min(hi, v))

    return {
        "entity": entity,
        "opacity": round(num("opacity", 0.55, 0.1, 1.0), 2),
        "x": round(num("x", 0, -4000, 4000), 1),
        "y": round(num("y", 0, -4000, 4000), 1),
        "width": round(num("width", 600, 50, 6000), 1),
        "rotate": round(num("rotate", 0, -180, 180), 1),
    }


def normalize_view(view: dict[str, Any] | None) -> dict[str, Any]:
    result = dict(DEFAULT_VIEW)
    if isinstance(view, dict):
        result.update(view)
    try:
        result["yaw"] = float(result["yaw"]) % 360
    except (TypeError, ValueError):
        result["yaw"] = DEFAULT_VIEW["yaw"]
    try:
        result["pitch"] = max(0.0, min(85.0, float(result["pitch"])))
    except (TypeError, ValueError):
        result["pitch"] = DEFAULT_VIEW["pitch"]
    try:
        result["zoom"] = max(0.3, min(3.0, float(result["zoom"])))
    except (TypeError, ValueError):
        result["zoom"] = DEFAULT_VIEW["zoom"]
    try:
        result["wall_height"] = max(0, min(200, int(float(result["wall_height"]))))
    except (TypeError, ValueError):
        result["wall_height"] = DEFAULT_VIEW["wall_height"]
    # Lo spessore del muro e' una misura di pianta, non un effetto grafico:
    # sotto i 3 px il volume non si legge, sopra i 30 la stanza si mangia se
    # stessa.
    try:
        result["wall_thickness"] = max(3, min(30, int(float(result.get("wall_thickness", 9)))))
    except (TypeError, ValueError):
        result["wall_thickness"] = DEFAULT_VIEW["wall_thickness"]
    # Quante etichette galleggiano sopra una stanza. "sintesi" e' il default
    # perche' sei pastiglie per stanza coprono la pianta che dovrebbero
    # descrivere: la mappa diventa un mucchio di pillole invece di una casa.
    if result.get("badges") not in ("sintesi", "tutte", "nessuna"):
        result["badges"] = DEFAULT_VIEW["badges"]
    try:
        result["level_gap"] = max(40, min(400, int(float(result.get("level_gap", 150)))))
    except (TypeError, ValueError):
        result["level_gap"] = DEFAULT_VIEW["level_gap"]
    # active_level: None shows the whole building, an int isolates one storey.
    active = result.get("active_level")
    if active is None or active == "":
        result["active_level"] = None
    else:
        try:
            result["active_level"] = max(MIN_LEVEL, min(MAX_LEVEL, int(float(active))))
        except (TypeError, ValueError):
            result["active_level"] = None
    result["show_walls"] = bool(result.get("show_walls", True))
    result["show_labels"] = bool(result.get("show_labels", True))
    # What a tap on a device on the map does. It was hard-wired to "toggle",
    # so there was no way to INSPECT something on the map without operating
    # it — the same defect already fixed on the card rows, still present here.
    tap = result.get("tap_action")
    result["tap_action"] = tap if tap in ("toggle", "more-info") else "toggle"
    result["underlay"] = normalize_underlay(result.get("underlay"))
    return result


def default_dashboard() -> dict[str, Any]:
    return {
        "version": SCHEMA_VERSION,
        "hierarchy": {},
        "kiosk": {"dim_after": 0, "home_after": 0, "hide_header": False},
        "vehicles": [],
        "revision": 0,
        "pages": [{
            "id": "overview",
            "type": "sections",
            "title": "Panoramica",
            "icon": "mdi:view-dashboard-variant",
            "layout": {"type": "grid", "columns": 12, "gap": 16},
            "sections": [],
        }, {
            "id": "home",
            "title": "Cyborg",
            "icon": "mdi:hexagon-multiple-outline",
            "layout": {"type": "grid", "columns": 12, "gap": 16},
            "type": "sections",
            "sections": [dict(s, items=[]) for s in DEFAULT_SECTIONS],
        }, {
            "id": "map",
            "type": "floorplan",
            "title": "Mappa 3D",
            "icon": "mdi:floor-plan",
            "view": dict(DEFAULT_VIEW),
            "rooms": [],
        }],
        "theme": dict(DEFAULT_THEME),
    }


def normalize_item(item: dict[str, Any], index: int) -> dict[str, Any]:
    """Normalize one card, preserving unknown/extension fields."""
    result = dict(item)
    result.setdefault("id", f"card-{index + 1}")
    result.setdefault("type", "entity")
    # ``size`` replaced the old x/y/w/h grid coordinates: cards now flow in
    # array order and only declare how wide they are. Manual coordinates were
    # a constant source of overlapping/invisible cards and meant the user had
    # to think in grid maths to move one card.
    result.setdefault("size", "md")
    if not isinstance(result.get("appearance"), dict):
        result["appearance"] = {}
    if not isinstance(result.get("states"), dict):
        result["states"] = {}
    if not isinstance(result.get("actions"), dict):
        result["actions"] = {}
    if result.get("type") == "active":
        # Entities the user has taken out one by one. Kept as an exclusion list
        # so that a device added tomorrow still appears instead of silently
        # never showing up.
        exclude = result.get("exclude")
        result["exclude"] = ([e for e in exclude if isinstance(e, str) and "." in e][:400]
                             if isinstance(exclude, list) else [])
        # The opposite list: helpers, apps and device settings are left out by
        # the panel on its own, and this is how the user overrules it.
        include = result.get("include")
        result["include"] = ([e for e in include if isinstance(e, str) and "." in e][:400]
                             if isinstance(include, list) else [])
        domains = result.get("domains")
        result["domains"] = [d for d in domains if isinstance(d, str)] if isinstance(domains, list) else []
        try:
            result["max"] = max(3, min(30, int(result.get("max", 8))))
        except (TypeError, ValueError):
            result["max"] = 8
    if result.get("type") == "people":
        people = result.get("people")
        result["people"] = [p for p in people if isinstance(p, str) and p] if isinstance(people, list) else []
    if result.get("type") == "energyflow":
        flow = result.get("flow")
        if isinstance(flow, dict):
            # Declared vehicles join the load sub-tree unless switched off.
            flow["show_vehicles"] = bool(flow.get("show_vehicles", True))
    if result.get("type") == "comfort":
        rows: list[dict[str, Any]] = []
        raw = result.get("rooms")
        if isinstance(raw, list):
            for row in raw:
                if not isinstance(row, dict):
                    continue
                temperature = row.get("temperature")
                if not isinstance(temperature, str) or "." not in temperature:
                    continue
                humidity = row.get("humidity")
                rows.append({
                    "temperature": temperature,
                    "humidity": humidity if isinstance(humidity, str) and "." in humidity else None,
                    "name": str(row.get("name") or "")[:60],
                    "icon": str(row.get("icon") or "")[:64],
                })
                if len(rows) >= 30:
                    break
        result["rooms"] = rows
        bands = result.get("bands")
        clean_bands: dict[str, float] = {}
        if isinstance(bands, dict):
            for key in ("cold", "warm", "dry", "humid"):
                if key not in bands or bands[key] in (None, ""):
                    continue
                try:
                    clean_bands[key] = float(bands[key])
                except (TypeError, ValueError):
                    continue
        result["bands"] = clean_bands
        room_filter = result.get("filter")
        result["filter"] = room_filter if isinstance(room_filter, str) else ""
    if result.get("type") == "ev":
        # Which of the declared vehicles this card shows. Empty means all of
        # them, so a second car appears without editing the card.
        vehicles = result.get("vehicles")
        result["vehicles"] = ([v for v in vehicles if isinstance(v, str) and v][:MAX_VEHICLES]
                              if isinstance(vehicles, list) else [])
        result["show_controls"] = bool(result.get("show_controls", True))
    if result.get("type") in ("active", "room", "lights"):
        # What tapping a device row does. The icon always does the other thing,
        # so a card set to "details" can still be operated and vice versa.
        result["row_action"] = ("more-info" if result.get("row_action") == "more-info"
                                else "toggle")
    if result.get("type") == "room":
        area = result.get("area")
        result["area"] = area if isinstance(area, str) and area else None
        hidden = result.get("hidden")
        result["hidden"] = ([h for h in hidden if isinstance(h, str) and "." in h][:200]
                            if isinstance(hidden, list) else [])
        try:
            result["max_readings"] = max(0, min(8, int(float(result.get("max_readings", 4)))))
        except (TypeError, ValueError):
            result["max_readings"] = 4
        result["show_others"] = bool(result.get("show_others", True))
        # How the room's devices are grouped. "state" splits them into what is
        # on and what is off, which is the only grouping that answers the
        # question a wall tablet is actually asked ("what is running, and what
        # do I switch on"). "domain" is the older grouping by kind and stays
        # available per card. The default is "state" for every card, existing
        # ones included: the key never existed before, so there is no stored
        # choice to overrule - only a default to pick.
        result["grouping"] = ("domain" if result.get("grouping") == "domain"
                              else "state")
    if result.get("type") == "monitor":
        # Per-group threshold overrides. Only known groups and known keys
        # survive; a value that will not parse is dropped so the panel falls
        # back to the standard instead of to no limit at all.
        limits = result.get("limits")
        clean: dict[str, dict[str, float]] = {}
        if isinstance(limits, dict):
            for group, values in limits.items():
                if group not in MONITOR_GROUP_KEYS or not isinstance(values, dict):
                    continue
                row: dict[str, float] = {}
                for key in ("warnLow", "warnHigh", "alarmLow", "alarmHigh"):
                    if key not in values or values[key] in (None, ""):
                        continue
                    try:
                        row[key] = float(values[key])
                    except (TypeError, ValueError):
                        continue
                if row:
                    clean[group] = row
        result["limits"] = clean
    if result.get("type") == "consumption":
        # Consumi per dispositivo (0.77.0): il generale in cima, i carichi
        # impilati sotto. Solo entita' scelte dall'utente: la card SUGGERISCE
        # il contatore e le prese, non le applica da sola (vincolo 7).
        total = result.get("total")
        result["total"] = total if isinstance(total, str) and "." in total else ""
        loads = result.get("loads")
        clean_loads: list[dict[str, Any]] = []
        seen: set[str] = set()
        if isinstance(loads, list):
            for row in loads:
                if not isinstance(row, dict):
                    continue
                entity = row.get("entity")
                if not isinstance(entity, str) or "." not in entity or entity in seen:
                    continue
                if entity == result["total"]:
                    continue
                seen.add(entity)
                clean_loads.append({"entity": entity, "name": str(row.get("name") or "")[:60]})
        result["loads"] = clean_loads[:MAX_CONS_LOADS]
        try:
            hours = int(float(result.get("hours", 24)))
        except (TypeError, ValueError):
            hours = 24
        result["hours"] = hours if hours in CONS_HOURS else 24
    if result.get("type") == "trend":
        # Where the lines come from.
        #
        # "manual" is the original behaviour: a fixed list the user picked. It
        # is a SNAPSHOT, and a snapshot cannot answer "today four rooms,
        # tomorrow ten" — a sensor added next month never joins the chart.
        # "comfort" follows the same room discovery the Temperature card uses,
        # and "class" follows a device_class across the whole instance. Both
        # are live: what exists when the card renders is what gets drawn.
        source = result.get("source")
        result["source"] = source if source in ("manual", "comfort", "class") else "manual"
        device_class = result.get("device_class")
        result["device_class"] = (
            str(device_class)[:32] if isinstance(device_class, str) and device_class else "temperature"
        )
        # Lines the user switched off by hand from the chart itself. Stored
        # per card and not per session: a choice made with a long press has to
        # still be there tomorrow, and on the other tablet.
        hidden_series = result.get("hidden_series")
        result["hidden_series"] = ([h for h in hidden_series
                                    if isinstance(h, str) and "." in h][:MAX_TREND_SERIES]
                                   if isinstance(hidden_series, list) else [])
        try:
            result["max_series"] = max(1, min(MAX_TREND_SERIES, int(float(result.get("max_series", 8)))))
        except (TypeError, ValueError):
            result["max_series"] = 8

        series = result.get("series")
        rows: list[dict[str, Any]] = []
        if isinstance(series, list):
            for row in series:
                if not isinstance(row, dict):
                    continue
                entity = row.get("entity")
                if not isinstance(entity, str) or "." not in entity:
                    continue
                rows.append({
                    "entity": entity,
                    "name": str(row.get("name") or "")[:60],
                    "color": str(row.get("color") or "")[:32],
                })
                # Past a dozen lines a single cartesian plane stops comparing
                # and starts hiding: the cap is a legibility limit, not a
                # storage one.
                if len(rows) >= MAX_TREND_SERIES:
                    break
        result["series"] = rows
        try:
            result["hours"] = max(1, min(720, int(float(result.get("hours", 24)))))
        except (TypeError, ValueError):
            result["hours"] = 24
        for key in ("y_min", "y_max"):
            try:
                result[key] = float(result[key]) if result.get(key) not in (None, "") else None
            except (TypeError, ValueError):
                result[key] = None
    # La card "Grafico" e' una sparkline sotto un numero, e fino alla 0.53.0
    # guardava SEMPRE le ultime 24 ore, senza che si potesse dirlo. Adesso
    # porta lo stesso `hours` della card Andamento: stessa parola, stesso
    # significato, stesso elenco di periodi.
    if result.get("type") == "chart":
        try:
            result["hours"] = max(1, min(720, int(float(result.get("hours", 24)))))
        except (TypeError, ValueError):
            result["hours"] = 24
    if result.get("type") == "thermostat":
        # Empty list means "every climate entity there is", which is what makes
        # a unit installed next month appear without editing the card. A
        # snapshot of today's units would quietly go stale.
        for key in ("units", "manual"):
            raw = result.get(key)
            result[key] = ([x for x in raw if isinstance(x, str) and "." in x][:20]
                           if isinstance(raw, list) else [])
        result["show_manual"] = bool(result.get("show_manual", True))
        result["show_extras"] = bool(result.get("show_extras", True))
        # Block order chosen by the user. Keys not present any more are kept
        # rather than pruned: an entity that is briefly unavailable must not
        # lose its place in the order.
        order = result.get("order")
        result["order"] = ([x for x in order if isinstance(x, str) and x][:40]
                           if isinstance(order, list) else [])
        columns = result.get("columns")
        result["columns"] = columns if columns in ("1", "2") else "auto"
    if result.get("type") == "lights":
        lights = result.get("lights")
        result["lights"] = [x for x in lights if isinstance(x, str) and x] if isinstance(lights, list) else []
        result["group_by_area"] = bool(result.get("group_by_area", True))
    if result.get("type") == "irrigation":
        zones = result.get("zones")
        rows: list[dict[str, Any]] = []
        if isinstance(zones, list):
            for zone in zones:
                if not isinstance(zone, dict):
                    continue
                entity = zone.get("entity")
                if not isinstance(entity, str) or "." not in entity:
                    continue
                try:
                    minutes = max(1, min(720, int(float(zone.get("minutes", 10)))))
                except (TypeError, ValueError):
                    minutes = 10
                moisture = zone.get("moisture")
                rows.append({
                    "entity": entity,
                    "name": str(zone.get("name") or "")[:80],
                    "icon": str(zone.get("icon") or "")[:64],
                    "minutes": minutes,
                    "moisture": moisture if isinstance(moisture, str) and moisture else None,
                })
                if len(rows) >= 24:
                    break
        result["zones"] = rows
        rain = result.get("rain_sensor")
        result["rain_sensor"] = rain if isinstance(rain, str) and rain else None
        presets = result.get("presets")
        clean_presets: list[int] = []
        if isinstance(presets, list):
            for value in presets:
                try:
                    clean_presets.append(max(1, min(720, int(float(value)))))
                except (TypeError, ValueError):
                    continue
        result["presets"] = clean_presets[:6]
    if result.get("type") == "camera":
        # Live thumbnails: an MJPEG stream per tile instead of a still refreshed
        # on a timer. Off by default because eight simultaneous streams saturate
        # a wall tablet, but on a card with one or two cameras it removes the
        # refresh delay entirely.
        result["live"] = bool(result.get("live", False))
    if result.get("type") == "notifications":
        result["show_updates"] = bool(result.get("show_updates", True))
        # Messages Cyborg saw leave the house (Telegram and the rest). Default
        # on: an install whose alarms all go to Telegram would otherwise show
        # an empty alerts card, which is exactly the complaint this answers.
        result["show_sent"] = bool(result.get("show_sent", True))
        try:
            result["max"] = max(3, min(60, int(result.get("max", 8))))
        except (TypeError, ValueError):
            result["max"] = 8
    if result.get("type") == "economy":
        # Per-device detail. Each row is one long-term statistic in kWh, the
        # same object the Home Assistant energy dashboard calls an "individual
        # device", so the list can be filled straight from energy/get_prefs
        # instead of asking the user to find twelve sensors by hand.
        devices = result.get("devices")
        rows: list[dict[str, Any]] = []
        if isinstance(devices, list):
            for dev in devices:
                if not isinstance(dev, dict):
                    continue
                entity = dev.get("entity")
                if not isinstance(entity, str) or not entity:
                    continue
                rows.append({
                    "entity": entity,
                    "name": str(dev.get("name") or "")[:80],
                    "icon": str(dev.get("icon") or "")[:64],
                    # "load" spends money, "source" produces it. A battery or a
                    # second string is not a consumer and must not be billed.
                    "kind": "source" if dev.get("kind") == "source" else "load",
                    # A load measured downstream of another meter — the fridge
                    # on a kitchen socket strip — must declare its parent, or
                    # its kWh are billed twice: once in its own row and once
                    # inside the parent's. Home Assistant models the same
                    # relation as included_in_stat.
                    "parent": (dev.get("parent")
                               if isinstance(dev.get("parent"), str) and dev.get("parent") else None),
                })
                if len(rows) >= 24:
                    break
        # Drop parents that point outside the list or form a cycle: a dangling
        # parent would silently exclude a row from every total, and a cycle
        # would make the nesting walk never terminate.
        known = {r["entity"] for r in rows}
        for row in rows:
            if row["parent"] not in known or row["parent"] == row["entity"]:
                row["parent"] = None
        by_entity = {r["entity"]: r for r in rows}
        for row in rows:
            seen = {row["entity"]}
            node = row
            while node["parent"]:
                if node["parent"] in seen:
                    node["parent"] = None
                    break
                seen.add(node["parent"])
                node = by_entity[node["parent"]]
        result["devices"] = rows
        # I due contatori dell'accumulo sono facoltativi: senza, l'autoconsumo
        # torna a essere prodotto meno immesso, che e' il comportamento giusto
        # per un impianto senza batteria.
        for key in ("grid_import", "grid_export", "solar", "battery_in", "battery_out"):
            value = result.get(key)
            result[key] = value if isinstance(value, str) and value else None
        for key, default in (("price_import", 0.25), ("price_export", 0.10)):
            try:
                result[key] = max(0.0, round(float(result.get(key, default)), 4))
            except (TypeError, ValueError):
                result[key] = default
        # Monoraria o multifascia. Il prezzo unico resta `price_import`, quindi
        # non ci sono due verita' per lo stesso numero: le tre fasce vivono in
        # `bands` e valgono solo quando il modo e' "bands".
        mode = result.get("tariff_mode")
        result["tariff_mode"] = mode if mode in ("single", "bands") else "single"
        raw_bands = result.get("bands")
        raw_bands = raw_bands if isinstance(raw_bands, dict) else {}
        bands: dict[str, float] = {}
        for key, default in (("f1", 0.30), ("f2", 0.27), ("f3", 0.24)):
            try:
                bands[key] = max(0.0, round(float(raw_bands.get(key, default)), 4))
            except (TypeError, ValueError):
                bands[key] = default
        result["bands"] = bands
        # Le voci fisse: canone, quota di commercializzazione, quota potenza.
        # Senza queste il totale della card non e' confrontabile con la
        # bolletta, che e' lo scopo dichiarato.
        fixed = result.get("fixed")
        rows_fixed: list[dict[str, Any]] = []
        if isinstance(fixed, list):
            for row in fixed:
                if not isinstance(row, dict):
                    continue
                try:
                    amount = round(float(row.get("amount", 0)), 4)
                except (TypeError, ValueError):
                    continue
                every = row.get("every")
                rows_fixed.append({
                    "label": str(row.get("label") or "Voce fissa")[:48],
                    "amount": amount,
                    "every": every if every in ("day", "month", "year") else "month",
                })
                if len(rows_fixed) >= 12:
                    break
        result["fixed"] = rows_fixed
        try:
            result["vat"] = max(0.0, min(100.0, round(float(result.get("vat", 0)), 2)))
        except (TypeError, ValueError):
            result["vat"] = 0.0
        period = result.get("period")
        result["period"] = period if period in ("today", "week", "month", "year") else "month"
    # Le zone della centrale: riconosciute per device_class, non per marca.
    # Vale per qualunque card collegata a un alarm_control_panel, quindi non e'
    # legato al `type` ma alla presenza delle chiavi.
    if str(result.get("entity_id") or "").startswith("alarm_control_panel."):
        result["show_zones"] = result.get("show_zones", True) is not False
        rows = result.get("zones")
        result["zones"] = (
            [i for i in rows if isinstance(i, str) and "." in i][:120]
            if isinstance(rows, list) else []
        )
        # Nomi scelti dall'utente per i due stati di ogni sensore («Porta aperta» /
        # «Porta chiusa»). Una mappa entity_id -> {on, off}: tiene solo testo
        # non vuoto, tagliato a 40 caratteri, e scarta le righe rimaste vuote.
        labels = result.get("zone_labels")
        clean_labels: dict[str, dict[str, str]] = {}
        if isinstance(labels, dict):
            for key, pair in labels.items():
                if not isinstance(key, str) or "." not in key or not isinstance(pair, dict):
                    continue
                row = {}
                for state in ("on", "off"):
                    text = pair.get(state)
                    if isinstance(text, str) and text.strip():
                        row[state] = text.strip()[:40]
                if row:
                    clean_labels[key] = row
                if len(clean_labels) >= 120:
                    break
        result["zone_labels"] = clean_labels
        try:
            result["battery_warn"] = max(1, min(99, int(float(result.get("battery_warn", 20)))))
        except (TypeError, ValueError):
            result["battery_warn"] = 20
    if result.get("type") == "system":
        # La card Sistema parte da un apparecchio e trova il resto da sola.
        # Ogni casella ha pero' la sua scrittura a mano, e una lista vuota
        # significa "cercale tu", non "non mostrarne nessuna": una lista vuota
        # che volesse dire zero righe renderebbe impossibile tornare indietro.
        value = result.get("device")
        result["device"] = value if isinstance(value, str) and value else None
        for key in ("cpu", "gpu", "mem_used", "mem_free", "mem_total", "mem_pct",
                    "swap", "uptime", "containers"):
            value = result.get(key)
            result[key] = value if isinstance(value, str) and "." in value else None
        # Il confronto con le soglie e' acceso di fabbrica: e' la ragione per
        # cui le soglie esistono. Si spegne, non si deve chiedere di accenderlo.
        result["gauges"] = result.get("gauges", True) is not False
        for key in ("temps", "disks"):
            rows = result.get(key)
            result[key] = (
                [i for i in rows if isinstance(i, str) and "." in i][:40]
                if isinstance(rows, list) else []
            )
        # Soglie: attenzione e allarme per quattro grandezze. `None` vuol dire
        # "nessuna soglia", ed e' diverso da zero - zero accenderebbe l'allarme
        # sempre.
        for key, default in (("warn_cpu", 80.0), ("alarm_cpu", 95.0),
                             ("warn_mem", 80.0), ("alarm_mem", 92.0),
                             ("warn_disk", 80.0), ("alarm_disk", 92.0),
                             ("warn_temp", 70.0), ("alarm_temp", 85.0)):
            raw = result.get(key, default)
            if raw is None:
                result[key] = None
                continue
            try:
                result[key] = max(0.0, min(200.0, round(float(raw), 1)))
            except (TypeError, ValueError):
                result[key] = default
    if result.get("type") == "camera":
        cams = result.get("cameras")
        result["cameras"] = [c for c in cams if isinstance(c, str) and c] if isinstance(cams, list) else []
        try:
            result["refresh"] = max(5, min(120, int(result.get("refresh", 10))))
        except (TypeError, ValueError):
            result["refresh"] = 10
        # Grandezza delle anteprime: un valore sconosciuto torna alla via di mezzo.
        if result.get("thumb") not in ("s", "m", "l"):
            result["thumb"] = "m"
    # La card Turni: il turnario dipinto a dita.
    #
    # Il dato sta QUI, nel dashboard, e non in un'integrazione: e' la ragione
    # per cui non serve nessun account, nessun OAuth e nessuna configurazione
    # esterna. Un anno di turni per due persone sono ~700 voci da una
    # ventina di byte: quindici kilobyte, che il dashboard regge senza
    # accorgersene. Si tiene comunque un tetto, e si buttano i giorni piu'
    # vecchi di due anni: un turnario non e' un archivio storico.
    if result.get("type") == "shifts":
        rows = result.get("people")
        people = []
        if isinstance(rows, list):
            for row in rows[:4]:
                if not isinstance(row, dict):
                    continue
                pid = str(row.get("id") or "")[:40]
                if not pid:
                    continue
                people.append({
                    "id": pid,
                    "name": str(row.get("name") or "Senza nome")[:24],
                    "color": str(row.get("color") or "#ff8fab")[:32],
                })
        result["people"] = people
        rows = result.get("types")
        types = []
        seen_k = set()
        if isinstance(rows, list):
            for row in rows[:10]:
                if not isinstance(row, dict):
                    continue
                key = str(row.get("k") or "").strip()[:3].upper()
                # Due turni con la stessa sigla renderebbero ambiguo ogni
                # giorno dipinto: il secondo si scarta.
                if not key or key in seen_k:
                    continue
                seen_k.add(key)
                types.append({
                    "k": key,
                    "l": str(row.get("l") or key)[:24],
                    "color": str(row.get("color") or "#00e5ff")[:32],
                    "from": str(row.get("from") or "")[:5],
                    "to": str(row.get("to") or "")[:5],
                    "off": row.get("off") is True,
                })
        result["types"] = types
        if result.get("view") not in ("settimana", "mese"):
            result["view"] = "mese"
        data = result.get("data")
        clean_data = {}
        if isinstance(data, dict):
            cutoff = (datetime.date.today() - datetime.timedelta(days=730)).isoformat()
            for pid, days in list(data.items())[:4]:
                if not isinstance(pid, str) or not isinstance(days, dict):
                    continue
                kept = {}
                for day, value in days.items():
                    if not isinstance(day, str) or not DAY_RE.match(day):
                        continue
                    if day < cutoff:
                        continue
                    if isinstance(value, str) and value.strip():
                        kept[day] = value.strip()[:3].upper()
                    if len(kept) >= 1200:
                        break
                clean_data[pid] = kept
        result["data"] = clean_data

        # Le note del giorno (v24): con chi si lavora, un paziente critico,
        # dove si va in trasferta e a che ora si torna.
        #
        # Mappa PARALLELA a `data`, non dentro. In `data` un giorno vale una
        # sigla, una stringa corta: cambiarne la forma vorrebbe dire migrare
        # ogni dashboard esistente e riscrivere la strada veloce che ridipinge
        # una sola casella. Una mappa a parte non rompe niente, e assente
        # vuol dire semplicemente "nessuna nota".
        notes = result.get("notes")
        clean_notes = {}
        if isinstance(notes, dict):
            cutoff_n = (datetime.date.today() - datetime.timedelta(days=730)).isoformat()
            for pid, days in list(notes.items())[:4]:
                if not isinstance(pid, str) or not isinstance(days, dict):
                    continue
                kept_n = {}
                for day, value in days.items():
                    if not isinstance(day, str) or not DAY_RE.match(day):
                        continue
                    if day < cutoff_n or not isinstance(value, dict):
                        continue
                    nota = {
                        "t": str(value.get("t") or "").strip()[:300],
                        "l": str(value.get("l") or "").strip()[:60],
                        "da": _clean_hhmm(value.get("da")),
                        "a": _clean_hhmm(value.get("a")),
                    }
                    # Una nota vuota non e' una nota: altrimenti la casella
                    # porterebbe il segnalino senza avere niente da dire.
                    if not any(nota.values()):
                        continue
                    kept_n[day] = nota
                    if len(kept_n) >= 400:
                        break
                clean_notes[pid] = kept_n
        result["notes"] = clean_notes

        rot = result.get("rotation")
        if isinstance(rot, dict):
            seq = rot.get("seq")
            clean_rot = {
                "person": str(rot.get("person") or "")[:40],
                "seq": ([str(x)[:3].upper() for x in seq if isinstance(x, str)][:30]
                        if isinstance(seq, list) else []),
                "start": str(rot.get("start") or "")[:10],
            }
            try:
                clean_rot["weeks"] = max(1, min(52, int(float(rot.get("weeks", 8)))))
            except (TypeError, ValueError):
                clean_rot["weeks"] = 8
            result["rotation"] = clean_rot
        else:
            result["rotation"] = {"person": "", "seq": [], "start": "", "weeks": 8}
    # La card Raccolta (v25): il calendario dei rifiuti come REGOLE, non come
    # un elenco di date incollato dentro.
    #
    # Il calendario del comune e' una griglia a COLORI: il tipo di rifiuto non
    # e' scritto da nessuna parte nel PDF, sta nel colore della cella. Non e'
    # leggibile da una macchina, quindi un sincronizzatore automatico non e'
    # una scelta di gusto: e' impossibile farlo in modo affidabile. Si scrivono
    # le regole una volta a semestre, in trenta secondi, e non puo' rompersi
    # niente di nascosto.
    #
    # Una regola e': questi rifiuti, in questi giorni della settimana, da
    # questa data a quest'altra, ogni settimana oppure a settimane alterne.
    if result.get("type") == "waste":
        rows = result.get("kinds")
        kinds = []
        seen_k = set()
        if isinstance(rows, list):
            for row in rows[:MAX_WASTE_KINDS]:
                if not isinstance(row, dict):
                    continue
                key = str(row.get("k") or "").strip()[:16]
                if not key or key in seen_k:
                    continue
                seen_k.add(key)
                kinds.append({
                    "k": key,
                    "l": str(row.get("l") or key)[:28],
                    "color": str(row.get("color") or "#9aa5b1")[:32],
                    "icon": str(row.get("icon") or "mdi:trash-can-outline")[:48],
                })
        result["kinds"] = kinds

        rows = result.get("rules")
        rules = []
        if isinstance(rows, list):
            for row in rows[:MAX_WASTE_RULES]:
                if not isinstance(row, dict):
                    continue
                ks = row.get("kinds")
                ks = ([str(x)[:16] for x in ks if isinstance(x, str) and x][:MAX_WASTE_KINDS]
                      if isinstance(ks, list) else [])
                days = row.get("days")
                days = (sorted({int(d) for d in days
                                if isinstance(d, (int, float)) and 0 <= int(d) <= 6})
                        if isinstance(days, list) else [])
                # Una regola senza rifiuti o senza giorni non produce niente:
                # tenerla vorrebbe dire mostrare una riga che non fa nulla
                # nell'editor e far credere che il calendario sia configurato.
                if not ks or not days:
                    continue
                # `every` e' 1 (ogni settimana) o 2 (a settimane alterne).
                try:
                    every = int(float(row.get("every", 1)))
                except (TypeError, ValueError):
                    every = 1
                every = every if every in (1, 2, 3, 4) else 1
                anchor = _clean_day(row.get("anchor"))
                rules.append({
                    "kinds": ks,
                    "days": days,
                    "from": _clean_day(row.get("from")),
                    "to": _clean_day(row.get("to")),
                    "every": every,
                    # L'ancora serve SOLO se la cadenza non e' settimanale.
                    # Senza ancora un "a settimane alterne" non sa in quale
                    # delle due settimane sta, e sarebbe sfasato per sempre.
                    "anchor": anchor if every > 1 else "",
                })
        result["rules"] = rules

        # Le eccezioni: quando il gestore sposta o salta un ritiro per una
        # festa. Mappa data -> lista di rifiuti, dove la LISTA VUOTA significa
        # "quel giorno non si raccoglie niente" ed e' diversa dall'assenza
        # della data, che significa "vale la regola".
        exc = result.get("exceptions")
        clean_exc = {}
        if isinstance(exc, dict):
            cutoff = (datetime.date.today() - datetime.timedelta(days=400)).isoformat()
            # In ordine di data, come fa il pannello: al tetto si tengono le
            # prime 120 date, non le prime 120 nell'ordine in cui il browser
            # le ha inserite, che e' un ordine che nessuno vede.
            for day, value in sorted(exc.items(), key=lambda kv: str(kv[0])):
                if not isinstance(day, str) or _clean_day(day) != day:
                    continue
                if day < cutoff:
                    continue
                if not isinstance(value, list):
                    continue
                clean_exc[day] = [str(x)[:16] for x in value if isinstance(x, str) and x][:MAX_WASTE_KINDS]
                if len(clean_exc) >= MAX_WASTE_EXCEPTIONS:
                    break
        result["exceptions"] = clean_exc

        # Quanti ritiri mostrare in elenco sotto al prossimo.
        try:
            result["horizon"] = max(3, min(30, int(float(result.get("horizon", 8)))))
        except (TypeError, ValueError):
            result["horizon"] = 8
        # Il PDF del comune dice che i rifiuti vanno esposti entro le 06:00
        # del giorno del ritiro: l'avviso utile e' quello della SERA PRIMA.
        result["remind"] = result.get("remind", True) is not False
        result["remind_at"] = _clean_hhmm(result.get("remind_at")) or "20:00"
        # Entro che ora il comune vuole i bidoni fuori. Assente = il valore di
        # sempre (06:00), cosi' una card salvata prima che il campo esistesse
        # non cambia frase. Vuoto = il comune non da' un orario, e l'avviso
        # dice solo "stasera" invece di inventarne uno.
        if "expose_by" in result:
            result["expose_by"] = _clean_hhmm(result.get("expose_by"))
        else:
            result["expose_by"] = "06:00"
    # La card Calendari: quali calendari, con che vista e con che colori.
    # Lista vuota = "trovali tu", come ovunque.
    if result.get("type") == "calendar":
        cals = result.get("calendars")
        result["calendars"] = (
            [c for c in cals if isinstance(c, str) and c.startswith("calendar.")][:20]
            if isinstance(cals, list) else []
        )
        if result.get("view") not in ("giorno", "settimana", "mese"):
            result["view"] = "settimana"
        colors = result.get("colors")
        clean_colors = {}
        if isinstance(colors, dict):
            for key, value in colors.items():
                if isinstance(key, str) and key.startswith("calendar.") and isinstance(value, str):
                    clean_colors[key] = value[:32]
        result["colors"] = clean_colors
    if result.get("type") == "monitor":
        groups = result.get("groups")
        result["groups"] = [g for g in groups if isinstance(g, str)] if isinstance(groups, list) else []
        grid = result.get("grid_entity")
        result["grid_entity"] = grid if isinstance(grid, str) and grid else None
        try:
            result["limit_w"] = max(500, min(100000, int(float(result.get("limit_w", 3300)))))
        except (TypeError, ValueError):
            result["limit_w"] = 3300
        try:
            result["max_per_group"] = max(3, min(30, int(result.get("max_per_group", 8))))
        except (TypeError, ValueError):
            result["max_per_group"] = 8
        # Le entita' scelte a mano, gruppo per gruppo. Una lista vuota o
        # assente significa "trovale da sole": e' la differenza fra "non ho
        # ancora scelto" e "ho scelto queste", e va conservata, perche' un
        # gruppo con la lista vuota tornerebbe automatico da solo.
        picked = result.get("entities")
        clean_pick: dict[str, list[str]] = {}
        if isinstance(picked, dict):
            for group, ids in picked.items():
                if not isinstance(group, str) or not isinstance(ids, list):
                    continue
                rows = [i for i in ids if isinstance(i, str) and "." in i][:60]
                if rows:
                    clean_pick[group[:32]] = rows
        result["entities"] = clean_pick
    if result.get("type") == "energyflow":
        flow = result.get("flow")
        flow = dict(flow) if isinstance(flow, dict) else {}
        # `main` e' il contatore a monte di tutto: dichiarato una volta, ogni
        # carico che non ha gia' un padre gli finisce sotto. Senza, una casa con
        # un interruttore generale misurato costringe a ripetere "questo sta
        # sotto il generale" per ogni singolo carico.
        for slot in ("grid", "solar", "battery", "home", "main"):
            value = flow.get(slot)
            flow[slot] = value if isinstance(value, str) and value else None
        for slot in ("grid", "solar", "battery"):
            flow["invert_" + slot] = bool(flow.get("invert_" + slot))
        devices = flow.get("devices")
        flow["devices"] = [
            {"entity": d["entity"],
             "name": str(d.get("name") or ""),
             "icon": str(d.get("icon") or ""),
             # a load nested inside another is already counted by its parent
             "parent": d["parent"] if isinstance(d.get("parent"), str) and d["parent"] else None}
            for d in devices
            if isinstance(d, dict) and isinstance(d.get("entity"), str) and d["entity"]
        ][:MAX_FLOW_DEVICES] if isinstance(devices, list) else []
        result["flow"] = flow
    return result


def normalize_section(section: dict[str, Any], index: int) -> dict[str, Any]:
    result = dict(section)
    result["kiosk"] = _kiosk_flag(result)
    result.setdefault("id", f"sec-{index + 1}")
    result.setdefault("title", f"Sezione {index + 1}")
    result.setdefault("icon", "mdi:shape-outline")
    result.setdefault("accent", None)
    result.setdefault("collapsed", False)
    items = result.get("items")
    result["items"] = [
        normalize_item(i, n)
        for n, i in enumerate(x for x in items if isinstance(x, dict))
    ] if isinstance(items, list) else []
    return result


def _migrate_page_v2(page: dict[str, Any]) -> list[dict[str, Any]]:
    """Turn a v2 flat ``items`` list into v3 ``sections``.

    v2 cards carried an optional free-text ``section`` name. Grouping is done
    case-insensitively but the first spelling seen wins as the display title,
    so "energia" and "Energia" collapse into one section rather than two —
    that duplicate-by-typo behaviour was the whole reason for promoting
    sections to real objects with a stable id.
    """
    groups: dict[str, dict[str, Any]] = {}
    order: list[str] = []
    for index, item in enumerate(page.get("items") or []):
        if not isinstance(item, dict):
            continue
        raw = str(item.get("section") or "").strip() or "Generale"
        key = raw.lower()
        if key not in groups:
            groups[key] = {
                "id": f"sec-migrated-{len(order) + 1}",
                "title": raw,
                "icon": "mdi:shape-outline",
                "accent": None,
                "collapsed": False,
                "items": [],
            }
            order.append(key)
        card = dict(item)
        card.pop("section", None)
        groups[key]["items"].append(normalize_item(card, index))
    return [groups[k] for k in order]


def normalize_page(page: dict[str, Any], index: int) -> dict[str, Any]:
    result = dict(page)
    result.setdefault("id", f"page-{index + 1}")
    result.setdefault("title", f"Pagina {index + 1}")
    result.setdefault("icon", "mdi:view-dashboard-outline")
    result.setdefault("layout", {"type": "grid", "columns": 12, "gap": 16})

    # v3 pages carry no "type"; they are all sections pages by definition.
    page_type = result.get("type")
    result["type"] = page_type if page_type in PAGE_TYPES else "sections"
    result["kiosk"] = _kiosk_flag(result)

    if result["type"] == "floorplan":
        result["view"] = normalize_view(result.get("view"))
        rooms = result.get("rooms")
        result["rooms"] = [
            normalize_room(r, n)
            for n, r in enumerate(x for x in rooms if isinstance(x, dict))
        ] if isinstance(rooms, list) else []
        # A floorplan page has no card sections; drop them so the two page
        # types can never both render on the same page.
        result.pop("sections", None)
        result.pop("items", None)
        return result

    result.pop("view", None)
    result.pop("rooms", None)
    sections = result.get("sections")
    if not isinstance(sections, list):
        # No sections key at all -> either a v2 page with items, or brand new.
        migrated = _migrate_page_v2(result)
        sections = migrated or [dict(s, items=[]) for s in DEFAULT_SECTIONS]
    result["sections"] = [
        normalize_section(sec, n)
        for n, sec in enumerate(x for x in sections if isinstance(x, dict))
    ]
    # Drop the legacy flat list once migrated so cards can never render twice.
    result.pop("items", None)
    return result


def _kiosk_flag(source: dict[str, Any]) -> bool:
    """Visible on the wall tablets?

    Defaults to True. A page or a section written before this key existed was
    visible to everybody, and silently hiding it the day the owner creates the
    kiosk user would be the dashboard deciding instead of him.
    """
    return source.get("kiosk", True) is not False


def normalize_dashboard(data: dict[str, Any] | None) -> dict[str, Any]:
    """Normalize configuration while retaining extension fields."""
    # Falling through with an empty dict rather than returning the raw defaults:
    # returning them skipped normalization entirely, so a brand new install got
    # a document that its own normalizer would have written differently.
    if not isinstance(data, dict):
        data = {}
    result = default_dashboard()
    result.update(data)

    # The stored version BEFORE this normalization: a few fixes have to know
    # whether a value was chosen by the user or merely written by an older
    # build that ignored it.
    try:
        stored_version = int(data.get("version", 0))
    except (TypeError, ValueError):
        stored_version = 0
    result["version"] = SCHEMA_VERSION
    try:
        result["revision"] = int(data.get("revision", 0))
    except (TypeError, ValueError):
        result["revision"] = 0

    # ------------------------------------------------------------ hierarchy
    #
    # "This load hangs off that one" is a fact about the WIRING, not about a
    # card. It used to be stored twice — once in the energy-flow card's device
    # list and once in the economy card's — so declaring it in one left the
    # other drawing the same two loads side by side, in parallel, as if the
    # fryer were not plugged into the socket strip that measures it.
    #
    # One map for the whole dashboard: entity -> parent entity. The cards read
    # it; their own per-card `parent` still works and wins when set, so nothing
    # configured before this change is lost.
    raw_hier = data.get("hierarchy")
    hierarchy: dict[str, str] = {}
    if isinstance(raw_hier, dict):
        for child, parent in raw_hier.items():
            if (isinstance(child, str) and "." in child
                    and isinstance(parent, str) and "." in parent
                    and child != parent):
                hierarchy[child] = parent

    # v10: seed it from whatever the cards already declared, so an existing
    # installation keeps the hierarchy it configured and immediately gets it
    # in both cards instead of one.
    if stored_version and stored_version < 12:
        for page in result["pages"] if isinstance(result.get("pages"), list) else []:
            for section in page.get("sections") or []:
                for card in section.get("items") or []:
                    lists = []
                    if isinstance(card.get("devices"), list):
                        lists.append(card["devices"])
                    flow = card.get("flow")
                    if isinstance(flow, dict) and isinstance(flow.get("devices"), list):
                        lists.append(flow["devices"])
                    for devices in lists:
                        for dev in devices:
                            if not isinstance(dev, dict):
                                continue
                            child, parent = dev.get("entity"), dev.get("parent")
                            if (isinstance(child, str) and "." in child
                                    and isinstance(parent, str) and "." in parent
                                    and child != parent):
                                hierarchy.setdefault(child, parent)

    # A cycle would make a total impossible to compute and would hang any
    # renderer walking upwards, so it is broken here rather than in four
    # different places that each have to remember to guard.
    for child in list(hierarchy):
        seen = {child}
        node = hierarchy.get(child)
        while node:
            if node in seen:
                del hierarchy[child]
                break
            seen.add(node)
            node = hierarchy.get(node)
    result["hierarchy"] = hierarchy

    # ------------------------------------------------------------ chiosco
    # Un solo cruscotto: i tablet a muro vedono le stesse pagine, con meno
    # poteri. Lo spegnimento e il ritorno a casa sono in MINUTI, zero = mai.
    raw_kiosk = data.get("kiosk")
    raw_kiosk = raw_kiosk if isinstance(raw_kiosk, dict) else {}
    kiosk: dict[str, Any] = {}
    for key, default, top in (("dim_after", 0, 240), ("home_after", 0, 240)):
        try:
            kiosk[key] = max(0, min(top, int(float(raw_kiosk.get(key, default)))))
        except (TypeError, ValueError):
            kiosk[key] = default
    kiosk["hide_header"] = bool(raw_kiosk.get("hide_header", False))
    result["kiosk"] = kiosk

    vehicles = data.get("vehicles")
    if isinstance(vehicles, list):
        rows = [normalize_vehicle(v, i) for i, v in enumerate(vehicles)]
        clean = [v for v in rows if v is not None][:MAX_VEHICLES]
        # Ids have to be unique: rooms and flow nodes reference them, and two
        # cars sharing an id would follow each other around the dashboard.
        seen: set[str] = set()
        unique = []
        for v in clean:
            base = v["id"]
            candidate, n = base, 2
            while candidate in seen:
                candidate = f"{base}-{n}"
                n += 1
            v["id"] = candidate
            seen.add(candidate)
            unique.append(v)
        result["vehicles"] = unique
    else:
        result["vehicles"] = []

    theme = dict(DEFAULT_THEME)
    if isinstance(data.get("theme"), dict):
        theme.update(data["theme"])
    # Lo stile predefinito (per chi non ne ha scelto uno). Qui si controlla
    # solo la FORMA, non l'elenco: gli stili esistono nel pannello, e una
    # seconda lista scritta qui divergerebbe alla prima aggiunta. Un nome che
    # il pannello non conosce vale Hacker, quindi non rompe niente.
    if "style" in theme:
        style = theme.get("style")
        if not (isinstance(style, str) and re.fullmatch(r"[a-z]{1,24}", style)):
            theme.pop("style", None)
    # Feste automatiche per chi non ha scelto: un si' o un no, nient'altro.
    # Assente vale si' (lo decide il pannello), quindi non si aggiunge.
    if "feste" in theme and not isinstance(theme.get("feste"), bool):
        theme.pop("feste", None)
    result["theme"] = theme

    pages = data.get("pages")
    source = pages if isinstance(pages, list) and pages else default_dashboard()["pages"]
    normalized = [
        normalize_page(pg, i)
        for i, pg in enumerate(x for x in source if isinstance(x, dict))
    ]
    # The fallback goes through normalize_page like everything else. It used to
    # be handed back raw, so the very first save wrote a document missing the
    # fields the normalizer adds (section "collapsed", page "layout") and the
    # next load produced a *different* document from the same input. Anything
    # comparing revisions or diffing the store saw a phantom change.
    result["pages"] = normalized or [
        normalize_page(pg, i) for i, pg in enumerate(default_dashboard()["pages"])
    ]

    # v9: explode a section that holds several rooms into one section per room.
    #
    # The one-section-per-room layout shipped with a builder that refused to
    # touch anything already there — correct for "add the new rooms", useless
    # for an installation built by the OLD builder, which put every room card
    # inside a single "Stanze" accordion. Those users pressed the button, were
    # told every room already had its section, and saw nothing change.
    #
    # So the split happens here, once, on the document itself: each room card
    # becomes its own section titled after the room, in the same order, in the
    # same page, at the same position. Nothing the user arranged is lost — the
    # accordion is replaced in place by the sections it contained.
    if stored_version and stored_version < 9:
        for page in result["pages"]:
            sections = page.get("sections")
            if not isinstance(sections, list):
                continue
            rebuilt: list[dict[str, Any]] = []
            for section in sections:
                cards = section.get("items") or []
                rooms = [c for c in cards if isinstance(c, dict) and c.get("type") == "room"]
                # Only a section that is ENTIRELY rooms, and more than one, is a
                # room accordion. A section mixing a room card with other cards
                # is a layout the user built on purpose and must be left alone.
                if len(rooms) < 2 or len(rooms) != len(cards):
                    rebuilt.append(section)
                    continue
                for i, card in enumerate(rooms):
                    appearance = card.get("appearance") if isinstance(card.get("appearance"), dict) else {}
                    title = str(card.get("name") or "").strip() or f"Stanza {i + 1}"
                    rebuilt.append({
                        "id": f"{section.get('id', 'sec')}-r{i}",
                        "title": title,
                        "icon": appearance.get("icon") or section.get("icon") or "mdi:home-outline",
                        "accent": section.get("accent"),
                        # Only the first stays open: a page that greets you with
                        # the whole house expanded is the problem being fixed.
                        "collapsed": i > 0,
                        "items": [card],
                    })
            page["sections"] = rebuilt

    # v8: the Illuminazione card advertised an "azione al tocco" setting that
    # its rows never read. Whatever is stored there was written by a build that
    # ignored it, so it carries no user intent — and the behaviour those users
    # actually saw (name opens the details, bulb switches) is "more-info".
    # Resetting it once reproduces exactly what was on screen before; leaving
    # the old value would silently INVERT every existing lighting card the
    # moment the setting started working.
    if stored_version and stored_version < 8:
        for page in result["pages"]:
            for section in page.get("sections") or []:
                for card in section.get("items") or []:
                    if card.get("type") == "lights":
                        card["row_action"] = "more-info"

    # A dashboard saved before the 3D map existed keeps only the pages it was
    # stored with: ``result.update(data)`` replaces the whole page list, so
    # every page added to the defaults since then never reaches an existing
    # install. Appending the missing map page is additive, touches nothing the
    # user configured, and without it the feature stays unreachable.
    if not any(p.get("type") == "floorplan" for p in result["pages"]):
        result["pages"].append(normalize_page({
            "id": "map",
            "type": "floorplan",
            "title": "Mappa 3D",
            "icon": "mdi:floor-plan",
            "view": dict(DEFAULT_VIEW),
            "rooms": [],
        }, len(result["pages"])))
    return result
