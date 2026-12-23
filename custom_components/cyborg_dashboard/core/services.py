"""Il servizio `cyborg_dashboard.raccolta`: cosa esce nei prossimi giorni.

A cosa serve
------------
L'avviso della sera prima arriva da solo (evento `cyborg_dashboard_raccolta`).
Il riepilogo della settimana no: quello lo decide l'utente, a che ora e su
quale canale. Per scriverlo gli serve una domanda da fare a Cyborg - "cosa
esce nei prossimi sette giorni?" - e la risposta deve venire dalle STESSE
regole della card. Questo servizio e' quella domanda.

Risponde e basta (`SupportsResponse.ONLY`): non cambia niente, quindi non ha
senso chiamarlo senza leggere la risposta. Verificato su core 2026.12.2:
`ServiceRegistry.async_register(domain, service, func, schema,
supports_response)` e `SupportsResponse.ONLY = "only"`.
"""
from __future__ import annotations

import logging
from typing import Any

import voluptuous as vol

from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse
from homeassistant.util import dt as dt_util

from . import waste

_LOGGER = logging.getLogger(__name__)

DOMINIO = "cyborg_dashboard"
SERVIZIO_RACCOLTA = "raccolta"

SCHEMA_RACCOLTA = vol.Schema({
    vol.Optional("giorni", default=7): vol.All(vol.Coerce(int), vol.Range(min=1, max=31)),
    vol.Optional("includi_oggi", default=False): bool,
})


def risposta_raccolta(dashboard: Any, oggi, giorni: int = 7,
                      includi_oggi: bool = False) -> dict[str, Any]:
    """La risposta del servizio, senza Home Assistant di mezzo (cosi' si prova).

    I ritiri di tutte le card Raccolta, in ordine di data. Con una sola card -
    il caso normale - e' semplicemente il suo calendario; con due (casa e
    ufficio) ogni ritiro dice da quale card viene.
    """
    ritiri: list[dict[str, Any]] = []
    for trovata in waste.trova_card_raccolta(dashboard):
        card = trovata["card"]
        nome = str(card.get("title") or "Raccolta rifiuti")
        for r in waste.prossimi_ritiri(card, oggi, giorni, includi_oggi):
            ritiri.append(dict(r, card=nome, rifiuti=r["nomi"]))
    ritiri.sort(key=lambda r: r["data"])
    righe = [f"{r['giorno']}: {', '.join(r['rifiuti'])}" for r in ritiri]
    return {
        "ritiri": ritiri,
        "quanti": len(ritiri),
        # Pronto da mandare, come `testo` nell'evento serale.
        "testo": "\n".join(righe) if righe else "Nessun ritiro.",
    }


def async_register_services(hass: HomeAssistant, storage: Any) -> None:
    """Registra il servizio una volta sola, qualunque strada di avvio arrivi prima."""
    if hass.services.has_service(DOMINIO, SERVIZIO_RACCOLTA):
        return

    async def _raccolta(call: ServiceCall) -> dict[str, Any]:
        try:
            dashboard = await storage.async_load()
        except Exception:  # noqa: BLE001
            _LOGGER.debug("raccolta: dashboard illeggibile", exc_info=True)
            dashboard = {}
        return risposta_raccolta(dashboard, dt_util.now().date(),
                                 call.data.get("giorni", 7),
                                 bool(call.data.get("includi_oggi", False)))

    hass.services.async_register(
        DOMINIO, SERVIZIO_RACCOLTA, _raccolta,
        schema=SCHEMA_RACCOLTA, supports_response=SupportsResponse.ONLY,
    )
