"""Raccolta rifiuti: il pezzo che parla con Home Assistant.

L'avviso della sera prima deve uscire da Cyborg (Telegram, telefono) e il
riepilogo della domenica deve poter chiedere "cosa esce questa settimana?".
Due fili: l'evento `cyborg_dashboard_raccolta` e il servizio
`cyborg_dashboard.raccolta`. Tutti e due leggono le STESSE regole della card -
niente secondo calendario scritto dentro un'automazione.

Home Assistant non e' installato qui: si sostituiscono i pochi nomi che i due
moduli importano con delle controfigure. Le firme imitate sono quelle di core
2026.12.2: `bus.async_fire(event_type, event_data)`,
`services.async_register(domain, service, func, schema, supports_response)`,
`SupportsResponse.ONLY == "only"`.
"""
from __future__ import annotations

import asyncio
import datetime
import enum
import json
import pathlib
import sys
import types

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "custom_components" / "cyborg_dashboard"))

PASS = 0
FAIL = 0


def ok(nome, cond, extra=""):
    global PASS, FAIL
    if cond:
        PASS += 1
        print("  ok  " + nome)
    else:
        FAIL += 1
        print("  FAIL " + nome + ("  -> " + str(extra) if extra else ""))


# ---- controfigure di Home Assistant e voluptuous -------------------------
ADESSO = {"t": datetime.datetime(2026, 12, 23, 20, 0, 0)}


class SupportsResponse(enum.StrEnum):
    NONE = "none"
    OPTIONAL = "optional"
    ONLY = "only"


def _mod(nome, **attrs):
    m = types.ModuleType(nome)
    for k, v in attrs.items():
        setattr(m, k, v)
    sys.modules[nome] = m
    return m


_mod("homeassistant")
_mod("homeassistant.core", HomeAssistant=object, ServiceCall=object,
     SupportsResponse=SupportsResponse, callback=lambda f: f)
_mod("homeassistant.helpers")
_mod("homeassistant.helpers.event", async_track_time_change=lambda *a, **k: (lambda: None))
_mod("homeassistant.util")
_mod("homeassistant.util.dt", now=lambda: ADESSO["t"])
sys.modules["homeassistant.util"].dt = sys.modules["homeassistant.util.dt"]


class _Schema:
    def __init__(self, spec):
        self.spec = spec

    def __call__(self, data):
        return data


_mod("voluptuous", Schema=_Schema, Optional=lambda k, default=None: k,
     All=lambda *a: a, Coerce=lambda t: t, Range=lambda **k: k)

from core import reminders, services  # noqa: E402

GH = json.loads((ROOT / "tests" / "fixtures" / "raccolta-ghisalba.json").read_text(encoding="utf-8"))
CARD = dict(GH["card"], id="racc", title="Rifiuti Ghisalba")
DASH = {"pages": [{"sections": [{"id": "casa", "items": [CARD]}]}]}


class Bus:
    def __init__(self):
        self.eventi = []

    def async_fire(self, tipo, dati=None):
        self.eventi.append((tipo, dati))


class Servizi:
    def __init__(self):
        self.registrati = {}

    def has_service(self, dominio, nome):
        return (dominio, nome) in self.registrati

    def async_register(self, dominio, nome, func, schema=None, supports_response=SupportsResponse.NONE):
        self.registrati[(dominio, nome)] = (func, supports_response)


class Hass:
    def __init__(self):
        self.bus = Bus()
        self.services = Servizi()

    def async_create_task(self, coro):
        return asyncio.get_event_loop().create_task(coro)


class Storage:
    async def async_load(self):
        return DASH


class Notifiche:
    def __init__(self):
        self.locali = []

    def async_add_local(self, n):
        self.locali.append(n)


print("\n== 1. LA SERA PRIMA: L'EVENTO PER TELEGRAM ==")
hass, notif = Hass(), Notifiche()
r = reminders.WasteReminders(hass, Storage(), notif)
asyncio.run(r._async_fire())
ok("mercoledi' 23 alle 20:00 parte UN evento", len(hass.bus.eventi) == 1, str(hass.bus.eventi))
tipo, dati = hass.bus.eventi[0] if hass.bus.eventi else (None, {})
ok("si chiama cyborg_dashboard_raccolta", tipo == "cyborg_dashboard_raccolta", tipo)
ok("dice cosa esce, con il nome che si legge nella card",
   dati.get("rifiuti") == ["Secco"] and dati.get("sigle") == ["secco"], str(dati))
ok("e quando, come lo direbbe una persona",
   dati.get("data") == "2026-12-24" and dati.get("giorno") == "giovedì 24 dicembre", str(dati))
ok("il testo e' gia' pronto da mandare, con l'orario del comune della card",
   dati.get("testo") == "Domani esce secco\nDa esporre stasera, entro le 6 di domattina.",
   repr(dati.get("testo")))
ok("e porta il nome della card, per chi ne ha due", dati.get("card") == "Rifiuti Ghisalba")
ok("la notifica dentro Cyborg c'e' ancora, accanto all'evento", len(notif.locali) == 1)
asyncio.run(r._async_fire())
ok("lo stesso ritiro non si annuncia due volte", len(hass.bus.eventi) == 1, str(len(hass.bus.eventi)))

ADESSO["t"] = datetime.datetime(2026, 12, 22, 20, 0, 0)
hass2 = Hass()
asyncio.run(reminders.WasteReminders(hass2, Storage(), Notifiche())._async_fire())
ok("martedi' sera (mercoledi' esce plastica e vetro) i bidoni sono due",
   hass2.bus.eventi and hass2.bus.eventi[0][1]["rifiuti"] == ["Vetro e lattine", "Plastica"],
   str(hass2.bus.eventi))

ADESSO["t"] = datetime.datetime(2026, 12, 25, 20, 0, 0)
hass3 = Hass()
asyncio.run(reminders.WasteReminders(hass3, Storage(), Notifiche())._async_fire())
ok("venerdi' sera (sabato niente) NON parte niente: 'domani niente' ogni sera fa spegnere le notifiche",
   hass3.bus.eventi == [], str(hass3.bus.eventi))

ADESSO["t"] = datetime.datetime(2026, 12, 23, 19, 0, 0)
hass4 = Hass()
asyncio.run(reminders.WasteReminders(hass4, Storage(), Notifiche())._async_fire())
ok("a un orario che non e' quello della card non parte niente", hass4.bus.eventi == [])

print("\n== 2. IL RIEPILOGO: cyborg_dashboard.raccolta ==")
hass5 = Hass()
services.async_register_services(hass5, Storage())
ok("il servizio si registra", ("cyborg_dashboard", "raccolta") in hass5.services.registrati)
func, risponde = hass5.services.registrati.get(("cyborg_dashboard", "raccolta"), (None, None))
ok("e risponde soltanto: non cambia niente, quindi chiamarlo senza leggere non ha senso",
   risponde == SupportsResponse.ONLY, str(risponde))
services.async_register_services(hass5, Storage())
ok("chiamato due volte (due strade di avvio) si registra una volta sola",
   len(hass5.services.registrati) == 1)
ADESSO["t"] = datetime.datetime(2026, 12, 20, 19, 0, 0)
chiamata = types.SimpleNamespace(data={"giorni": 7, "includi_oggi": False})
risp = asyncio.run(func(chiamata))
ok("domenica 20 alle 19: tre ritiri nella settimana",
   risp["quanti"] == 3 and [x["data"] for x in risp["ritiri"]] == ["2026-12-21", "2026-12-23", "2026-12-24"],
   json.dumps(risp, ensure_ascii=False))
ok("ogni ritiro dice i bidoni per nome e da che card viene",
   risp["ritiri"][1]["rifiuti"] == ["Vetro e lattine", "Plastica"] and risp["ritiri"][1]["card"] == "Rifiuti Ghisalba")
ok("e c'e' il testo pronto, una riga per ritiro",
   risp["testo"].split("\n") == ["lunedì 21 dicembre: Umido",
                                 "mercoledì 23 dicembre: Vetro e lattine, Plastica",
                                 "giovedì 24 dicembre: Secco"], repr(risp["testo"]))
vuota = services.risposta_raccolta({"pages": []}, datetime.date(2026, 12, 20))
ok("senza card Raccolta risponde 'Nessun ritiro', non un errore",
   vuota["quanti"] == 0 and vuota["testo"] == "Nessun ritiro.")

print("\n" + "=" * 46)
print(f"{PASS} passati, {FAIL} falliti")
sys.exit(1 if FAIL else 0)
