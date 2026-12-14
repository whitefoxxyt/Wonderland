"""Boucle d'une partie : envoie une observation, attend l'action du bot (avec délai), joue le tick.

La boucle ne connaît pas les WebSockets : elle parle à un BotConnection.
→ testable avec une fausse connexion, et réutilisable pour un autre transport.
"""

from __future__ import annotations

import asyncio
import logging
import random
import time
from typing import Any, Protocol

from wonderland.config import Settings
from wonderland.engine import Engine, Status, observe
from wonderland.levels import load_level
from wonderland.runs.listeners import RunListener
from wonderland.runs.models import LevelResult, RunInfo, RunMode, RunStatus
from wonderland.runs.protocol import (
    Hello,
    LevelEnd,
    LevelStart,
    ObservationMessage,
    RunEnd,
    parse_action,
)

log = logging.getLogger(__name__)


class BotDisconnected(Exception):
    """Le bot a fermé la connexion."""


class BotConnection(Protocol):
    async def send(self, message: dict[str, Any]) -> None: ...

    async def receive(self) -> Any:
        """Renvoie le prochain message JSON décodé (None si illisible) ou lève BotDisconnected."""
        ...


# Événements trop fréquents pour le journal de debug (ils noieraient le reste)
_QUIET_EVENTS = {"MobMoved", "ProjectileEnded"}

_STATUS_BY_LEVEL_END = {Status.DEAD: RunStatus.DEAD, Status.TIMEOUT: RunStatus.TIMEOUT}


class Run:
    def __init__(
        self,
        info: RunInfo,
        connection: BotConnection,
        settings: Settings,
        listeners: list[RunListener] | None = None,
    ) -> None:
        self.info = info
        self.connection = connection
        self.settings = settings
        self.listeners = listeners or []
        self.engine = Engine()

    async def play(self) -> RunInfo:
        info = self.info
        connected = True
        try:
            await self._send(
                Hello(
                    run_id=info.id,
                    team=info.team_id,
                    mode=info.mode.value,
                    levels=info.levels,
                    tick_timeout=self.settings.tick_timeout,
                )
            )
            rng = random.Random(info.seed)
            for level in info.levels:
                # Entraînement : la graine choisie par l'équipe EST celle du niveau (rejouable).
                level_seed = info.seed if info.mode is RunMode.PRACTICE else rng.randrange(2**31)
                if not await self._play_level(level, level_seed):
                    break
            else:
                info.status = RunStatus.WON
        except BotDisconnected:
            connected = False
            info.status = RunStatus.DISCONNECTED
        except asyncio.CancelledError:
            # Remplacée ou arrêtée par le RunManager (qui a déjà fixé le statut).
            await self._finish(connected)
            raise
        await self._finish(connected)
        return info

    async def _play_level(self, level: int, seed: int) -> bool:
        """Joue un niveau ; renvoie True s'il est gagné."""
        info = self.info
        state = load_level(level, seed=seed)
        info.current_level = level
        info.current_tick = 0
        practice_seed = seed if info.mode is RunMode.PRACTICE else None
        await self._send(LevelStart(level=level, name=state.config.name, seed=practice_seed))
        self._notify("on_level_start", info, state)

        loop = asyncio.get_running_loop()
        delay = self.settings.campaign_tick_delay if info.mode is RunMode.CAMPAIGN else 0.0
        while state.running:
            tick_started = loop.time()
            await self._send(
                ObservationMessage(run_id=info.id, level=level, tick=state.tick, data=observe(state))
            )
            played_tick = state.tick
            action, timed_out, note = await self._await_action(state.tick)
            events = self.engine.step(state, action, timed_out=timed_out)
            info.current_tick = state.tick
            info.debug_log.append(
                {
                    "level": level,
                    "tick": played_tick,
                    "action": action if not timed_out else None,
                    "timed_out": timed_out,
                    "note": note,
                    "hp": state.player.hp,
                    "x": state.player.x,
                    "y": state.player.y,
                    "events": [e.type for e in events if e.type not in _QUIET_EVENTS],
                }
            )
            info.debug_seq += 1
            self._notify("on_tick", info, state, events)
            # Rythme minimal en campagne (spectateurs) ; sinon on laisse juste tourner les autres parties.
            await asyncio.sleep(max(0.0, delay - (loop.time() - tick_started)))

        info.total_ticks += state.tick
        info.results.append(
            LevelResult(level, state.status.name, state.tick, state.player.hp, len(state.player.hats))
        )
        self._notify("on_level_end", info, state)
        await self._send(
            LevelEnd(level=level, status=state.status.name, ticks=state.tick, hp=state.player.hp)
        )
        if state.status is Status.WON:
            return True
        info.status = _STATUS_BY_LEVEL_END.get(state.status, RunStatus.DEAD)
        return False

    async def _await_action(self, tick: int) -> tuple[str | None, bool, str | None]:
        """Attend l'action du tick `tick`. Renvoie (action, timed_out, note du bot)."""
        loop = asyncio.get_running_loop()
        start = loop.time()
        deadline = start + self.settings.tick_timeout
        while True:
            remaining = deadline - loop.time()
            if remaining <= 0:
                break
            try:
                raw = await asyncio.wait_for(self.connection.receive(), remaining)
            except TimeoutError:
                break
            message = parse_action(raw)
            if message is not None and message.tick < tick:
                continue  # réponse en retard à une observation précédente : ignorée
            self.info.latency.record(loop.time() - start)
            if message is None or message.tick != tick:
                return None, False, None  # message invalide → InvalidAction (compte comme WAIT)
            return message.action, False, message.note
        self.info.latency.timeouts += 1
        return None, True, None

    def _notify(self, hook: str, *args: Any) -> None:
        for listener in self.listeners:
            try:
                getattr(listener, hook)(*args)
            except Exception:
                log.exception("Écouteur %s.%s en erreur", type(listener).__name__, hook)

    async def _send(self, message: Any) -> None:
        await self.connection.send(message.model_dump())

    async def _finish(self, connected: bool) -> None:
        self.info.ended_at = time.time()
        self._notify("on_run_end", self.info)
        if not connected:
            return
        try:
            await self._send(
                RunEnd(
                    status=self.info.status.value,
                    levels_completed=self.info.levels_completed,
                    total_ticks=self.info.total_ticks,
                    score=self.info.score,
                    achievements=self.info.achievements_unlocked,
                )
            )
        except (BotDisconnected, RuntimeError):
            pass
