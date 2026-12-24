"""La serratura dell'accesso di Claude.

Home Assistant sa solo revocare una chiave, non sospenderla: disattivare un
utente dall'interfaccia cancella anche i suoi token, e a ogni riapertura
bisognerebbe crearne uno nuovo. Qui l'utente viene sospeso e i token restano.

Che cosa succede alla chiusura:
 1. `is_active = False`: ogni richiesta con il token viene rifiutata. Il valore
    e' salvato da Home Assistant, quindi resta chiusa anche se Cyborg non parte;
 2. le connessioni WebSocket gia' aperte vengono chiuse;
 3. si rinnova il segreto dei link firmati, che Home Assistant accetta senza
    guardare se l'utente e' attivo.

Usa funzioni interne di `hass.auth` (verificate sulla 2026.12.3). Se un
aggiornamento le cambia, `available` diventa falso e la serratura NON si apre.
Limite noto: una lettura continua di `/api/stream` aperta prima della chiusura
non viene interrotta da Home Assistant, nemmeno revocando il token.
"""
from __future__ import annotations

from datetime import datetime, timedelta
import logging
import secrets

from homeassistant.auth import EVENT_USER_ADDED, EVENT_USER_REMOVED, EVENT_USER_UPDATED
from homeassistant.components.http.auth import DATA_SIGN_SECRET
from homeassistant.const import EVENT_HOMEASSISTANT_STOP
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import async_call_later
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

_LOGGER = logging.getLogger(__name__)

LOCK_USER_NAME = "claude"
OPEN_FOR = timedelta(hours=1)
SIGNAL_LOCK = "cyborg_dashboard_serratura_stato"
EVENT_LOCK = "cyborg_dashboard_serratura"


class ClaudeLock:
    """Tiene sospeso l'utente «Claude» finche' il proprietario non apre."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store = Store(hass, 1, "cyborg_dashboard.serratura")
        self._ids: set[str] = set()
        self._started = False
        self._timer = None
        self.is_open = False
        self.healthy = True
        self.until: datetime | None = None
        self.opened_by: str | None = None
        self.new_users: list[str] = []

    @property
    def present(self) -> bool:
        """Esiste un utente da custodire?"""
        return bool(self._ids)

    async def async_start(self) -> None:
        if self._started:
            return
        self._started = True
        saved = await self._store.async_load() or {}
        # Per identificativo e non per nome: rinominare l'utente non lo libera.
        self._ids = set(saved.get("users", []))
        for event in (EVENT_USER_ADDED, EVENT_USER_UPDATED, EVENT_USER_REMOVED):
            self.hass.bus.async_listen(event, self._async_users_changed)
        self.hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, self._async_stop)
        await self._async_find_users()
        # Chiusa a ogni avvio, qualunque cosa ci fosse prima.
        await self._async_suspend()

    async def _async_stop(self, _event: Event) -> None:
        await self.async_close("riavvio")

    async def _async_find_users(self) -> None:
        users = await self.hass.auth.async_get_users()
        alive = {u.id for u in users}
        found = {
            u.id for u in users
            if not u.is_owner and not u.system_generated
            and (u.name or "").strip().lower() == LOCK_USER_NAME
        }
        ids = (self._ids & alive) | found
        if ids != self._ids:
            self._ids = ids
            await self._store.async_save({"users": sorted(ids)})

    async def _async_users_changed(self, event: Event) -> None:
        if self.is_open and event.event_type == EVENT_USER_ADDED:
            user = await self.hass.auth.async_get_user(event.data["user_id"])
            if user:
                self.new_users.append(user.name or "senza nome")
        await self._async_find_users()
        if not self.is_open:
            # Riattivato da un'altra strada: la serratura e' una sola.
            await self._async_suspend()
        async_dispatcher_send(self.hass, SIGNAL_LOCK)

    async def _async_users(self) -> list:
        users = [await self.hass.auth.async_get_user(uid) for uid in self._ids]
        return [u for u in users if u is not None and not u.is_owner]

    async def _async_suspend(self) -> None:
        """Sospende gli utenti custoditi senza cancellarne i token."""
        auth = self.hass.auth
        for user in await self._async_users():
            try:
                await auth._store.async_deactivate_user(user)  # noqa: SLF001
                callbacks = [
                    cb for token_id in user.refresh_tokens
                    for cb in tuple(auth._revoke_callbacks.get(token_id, ()))  # noqa: SLF001
                ]
                for cb in callbacks:
                    cb()
                self.healthy = user.is_active is False
            except Exception:  # noqa: BLE001
                # Le funzioni interne sono cambiate. Si ripiega sulla strada
                # pubblica: cancella i token, ma chiude davvero.
                self.healthy = False
                _LOGGER.exception("Serratura: sospensione non riuscita, revoco l'utente")
                await auth.async_deactivate_user(user)
        if self._ids and DATA_SIGN_SECRET in self.hass.data:
            self.hass.data[DATA_SIGN_SECRET] = secrets.token_hex()

    async def async_open(self, user_id: str | None) -> None:
        """Apre per un'ora. Solo il proprietario, di persona."""
        user = await self.hass.auth.async_get_user(user_id) if user_id else None
        if user is None or not user.is_owner or user.id in self._ids:
            raise ServiceValidationError(
                "Solo il proprietario di Home Assistant può aprire l'accesso di Claude"
            )
        if not self.healthy:
            raise ServiceValidationError(
                "La serratura non è compatibile con questa versione di Home Assistant: resta chiusa"
            )
        for locked in await self._async_users():
            await self.hass.auth.async_activate_user(locked)
        if self._timer:
            self._timer()
        self.is_open = True
        self.new_users = []
        self.opened_by = user.name
        self.until = dt_util.utcnow() + OPEN_FOR
        self._timer = async_call_later(self.hass, OPEN_FOR, self._async_expired)
        self._announce(True, "aperta", user.name)

    async def _async_expired(self, _now: datetime) -> None:
        self._timer = None
        await self.async_close("tempo scaduto")

    async def async_close(self, reason: str, by: str | None = None) -> None:
        was_open = self.is_open
        self.is_open = False
        self.until = None
        if self._timer:
            self._timer()
            self._timer = None
        await self._async_suspend()
        if was_open:
            self._announce(False, reason, by)

    @callback
    def _announce(self, is_open: bool, reason: str, by: str | None) -> None:
        self.hass.bus.async_fire(EVENT_LOCK, {
            "aperta": is_open, "motivo": reason, "da": by,
            "fino_alle": dt_util.as_local(self.until).strftime("%H:%M") if self.until else None,
            "nuovi_utenti": list(self.new_users),
        })
        async_dispatcher_send(self.hass, SIGNAL_LOCK)
