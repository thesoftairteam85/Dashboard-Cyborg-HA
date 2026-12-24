"""L'interruttore «Accesso Claude»."""
from __future__ import annotations

from homeassistant.components.switch import SwitchEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect

from .core.claude_lock import SIGNAL_LOCK, ClaudeLock

DOMAIN = "cyborg_dashboard"


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities) -> None:
    """Crea l'interruttore solo dove esiste un utente «Claude»."""
    lock: ClaudeLock = hass.data[DOMAIN]["claude_lock"]
    added = False

    @callback
    def _maybe_add() -> None:
        nonlocal added
        if lock.present and not added:
            added = True
            async_add_entities([ClaudeAccessSwitch(lock)])

    entry.async_on_unload(async_dispatcher_connect(hass, SIGNAL_LOCK, _maybe_add))
    _maybe_add()


class ClaudeAccessSwitch(SwitchEntity):
    """Acceso = Claude puo' entrare."""

    _attr_name = "Accesso Claude"
    _attr_unique_id = "cyborg_dashboard_accesso_claude"
    _attr_should_poll = False
    # Impostazione, non dispositivo: cosi' non finisce in «Attivi ora».
    _attr_entity_category = EntityCategory.CONFIG

    def __init__(self, lock: ClaudeLock) -> None:
        self._lock = lock

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(
            async_dispatcher_connect(self.hass, SIGNAL_LOCK, self.async_write_ha_state)
        )

    @property
    def available(self) -> bool:
        return self._lock.present and self._lock.healthy

    @property
    def is_on(self) -> bool:
        return self._lock.is_open

    @property
    def icon(self) -> str:
        return "mdi:lock-open-variant" if self._lock.is_open else "mdi:lock"

    @property
    def extra_state_attributes(self) -> dict:
        until = self._lock.until
        return {
            "cyborg_serratura": True,
            "fino_a": until.isoformat() if until else None,
            "aperto_da": self._lock.opened_by if self._lock.is_open else None,
        }

    def _user_id(self) -> str | None:
        return self._context.user_id if self._context else None

    async def async_turn_on(self, **kwargs) -> None:
        await self._lock.async_open(self._user_id())

    async def async_turn_off(self, **kwargs) -> None:
        uid = self._user_id()
        user = await self.hass.auth.async_get_user(uid) if uid else None
        await self._lock.async_close("chiusa a mano", user.name if user else None)
