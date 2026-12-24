"""Cyborg Dashboard Home Assistant integration."""
from __future__ import annotations

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant

from .core.claude_lock import ClaudeLock
from .core.notifications import NotificationLog
from .core.reminders import WasteReminders
from .core.renames import EntityRenameFollower
from .core.scheduler import CyborgScheduler
from .core.services import async_register_services
from .core.storage import DashboardStorage
from .panel import async_register_panel, async_unregister_panel
from .websocket import async_register_websocket

DOMAIN = "cyborg_dashboard"
PLATFORMS = ["switch"]


async def _async_ensure_services(hass: HomeAssistant) -> None:
    """Start the long-lived helpers once, whichever setup path runs first.

    Both of these must survive a config-entry reload. The notification log is
    the only record of the alerts Home Assistant has sent, and the scheduler
    holds live countdowns: tearing either down on every reload would throw away
    the history the panel exists to show, and would leave an irrigation valve
    open with nothing left to close it.
    """
    data = hass.data.setdefault(DOMAIN, {})
    # Per prima: se piu' sotto qualcosa si rompe, l'accesso di Claude e' gia' chiuso.
    if data.get("claude_lock") is None:
        data["claude_lock"] = ClaudeLock(hass)
    await data["claude_lock"].async_start()

    if data.get("notifications") is None:
        data["notifications"] = NotificationLog(hass)
    await data["notifications"].async_start()

    if data.get("scheduler") is None:
        data["scheduler"] = CyborgScheduler(hass)
    await data["scheduler"].async_start()

    # Gli avvisi della raccolta: si armano all'orario scritto sulla card e
    # devono sopravvivere a una ricarica della config entry come gli altri due.
    #
    # Lo storage si crea QUI se non c'e' invece di contare sul fatto che
    # qualcuno l'abbia gia' fatto: questa funzione e' chiamata da due strade
    # (async_setup e async_setup_entry) e dipendere dall'ordine fra le due e'
    # il modo in cui si prende un KeyError solo su una delle due.
    data.setdefault("storage", DashboardStorage(hass))
    if data.get("reminders") is None:
        data["reminders"] = WasteReminders(hass, data["storage"], data["notifications"])
    await data["reminders"].async_start()
    # La domanda "cosa esce nei prossimi giorni?" per le automazioni (il
    # riepilogo della domenica): risponde dalle stesse regole della card.
    async_register_services(hass, data["storage"])

    # Chi segue le rinomine degli entity_id: deve esistere prima che qualcuno
    # rinomini qualcosa, quindi parte qui insieme agli altri servizi di fondo.
    if data.get("renames") is None:
        data["renames"] = EntityRenameFollower(hass, data["storage"])
    await data["renames"].async_start()


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """Set up the Cyborg Dashboard integration."""
    data = hass.data.setdefault(DOMAIN, {})
    data.setdefault("storage", DashboardStorage(hass))
    if not data.get("websocket_registered"):
        async_register_websocket(hass)
        data["websocket_registered"] = True
    await _async_ensure_services(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Set up Cyborg Dashboard from a config entry."""
    data = hass.data.setdefault(DOMAIN, {})
    data[entry.entry_id] = entry.data
    data.setdefault("storage", DashboardStorage(hass))
    if not data.get("websocket_registered"):
        async_register_websocket(hass)
        data["websocket_registered"] = True
    await _async_ensure_services(hass)
    await async_register_panel(hass)
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload Cyborg Dashboard."""
    if not await hass.config_entries.async_unload_platforms(entry, PLATFORMS):
        return False
    # Senza Cyborg non resta nessuno a richiudere allo scadere dell'ora.
    if lock := hass.data.get(DOMAIN, {}).get("claude_lock"):
        await lock.async_close("Cyborg disattivato")
    async_unregister_panel(hass)
    hass.data.get(DOMAIN, {}).pop(entry.entry_id, None)
    return True
