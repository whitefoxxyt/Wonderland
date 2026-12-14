"""Enchaîne des parties du bot parfait jusqu'à débloquer les 25 succès.

Contre un serveur qui tourne (le journal de debug est alors visible dans /admin) :
    python tools/perfect_run.py --url ws://localhost:8000 --token change-me-1

Sans serveur, en mémoire (rapide, pour vérifier que tout est faisable) :
    python tools/perfect_run.py --local
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
import time
import urllib.request
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "tools" / "bots"), str(ROOT / "sdk" / "python"), str(ROOT / "backend")]

from perfect_bot import PerfectBot, Plan

TEA_CHAIR = (2, (11, 9))
CHESHIRE_SPOT = (3, (10, 2))


@dataclass
class Session:
    title: str
    mode: str  # "practice" | "campaign"
    level: int | None
    plan: Plan
    expects: set[str] = field(default_factory=set)  # succès visés
    must_die: bool = False  # le but est de mourir dans ce niveau
    attempts: int | None = None  # essais max propres à cette partie (sinon --attempts)

    def done(self, unlocked: set[str], died_in: set[int]) -> bool:
        if self.must_die and self.level not in died_in:
            return False
        return self.expects <= unlocked


def die(level: int) -> Session:
    return Session(f"Niveau {level} : mourir exprès", "practice", level, Plan(name="mourir", suicide=True), must_die=True)


SESSIONS: list[Session] = [
    Session("Niveau 1 : terrier + chapeau", "practice", 1, Plan(name="terrier"), {"down_the_rabbit_hole"}),
    die(1),
    Session(
        "Niveau 2 : thé parfait (chasse, chaise, sans égratignure)",
        "practice",
        2,
        Plan(name="thé parfait", exterminate=True, flawless=True, sit=TEA_CHAIR, sit_ticks=6),
        {"mad_tea_party", "tea_time", "hare_hunt", "not_a_scratch"},
    ),
    Session("Niveau 2 : Bois-moi", "practice", 2, Plan(name="bois-moi", get_hurt_then_potion=True), {"drink_me"}),
    die(2),
    Session(
        "Niveau 3 : forêt (chasse, chat du Cheshire)",
        "practice",
        3,
        Plan(name="forêt", exterminate=True, sit=CHESHIRE_SPOT, sit_ticks=3, sit_wait_only=True),
        {"out_of_the_mist", "cheshire_smile"},
    ),
    die(3),
    Session(
        "Niveau 4 : tout droit",
        "practice",
        4,
        Plan(name="tout droit", no_revisit=True, collect_hats=False, shoot=False),
        {"hedge_walker", "shortest_path"},
    ),
    Session(
        "Niveau 4 : chasse au lance-sucres + pas de deux",
        "practice",
        4,
        Plan(name="haies", exterminate=True, prefer_shoot=True, no_melee_kinds=frozenset({"card_archer"}), tightrope=5),
        {"tightrope", "card_sniper"},
    ),
    die(4),
    Session(
        "Niveau 5 : duel au couteau (gardes d'abord)",
        "practice",
        5,
        Plan(name="duel", exterminate=True, shoot=False, boss="knife"),
        {"queen_defeated", "knife_is_enough"},
    ),
    Session(
        "Niveau 5 : pluie de sucre + hérissons",
        "practice",
        5,
        Plan(name="sucre", boss="sugar", prefer_shoot=True),
        {"sugar_rain", "hedgehog_return"},
    ),
    Session(
        "Niveau 5 : croquet truqué (pièges uniquement)",
        "practice",
        5,
        Plan(name="croquet truqué", boss="traps", shoot=False, collect_hats=False),
        {"rigged_croquet"},
        attempts=30,  # tactique aléatoire sur la carte actuelle (~10 % de réussite par essai)
    ),
    die(5),
    Session(
        "Campagne éclair et propre",
        "campaign",
        None,
        Plan(name="campagne", collect_hats=False),
        {"end_of_the_tale", "late_rabbit", "clean_code"},
    ),
]

# Succès cumulés : s'ils manquent à la fin, on rejoue les parties qui les nourrissent.
CATCH_UP: dict[str, list[Session]] = {
    "hat_collector": [
        Session(f"Rattrapage chapeau niveau {n}", "practice", n, Plan(name="chapeau", hat_first=True)) for n in range(1, 6)
    ],
    "off_with_their_heads": [
        Session("Rattrapage chasse niveau 2", "practice", 2, Plan(name="chasse", exterminate=True)),
        Session("Rattrapage chasse niveau 3", "practice", 3, Plan(name="chasse", exterminate=True)),
        Session("Rattrapage chasse niveau 4", "practice", 4, Plan(name="chasse", exterminate=True, prefer_shoot=True)),
        Session("Rattrapage chasse niveau 5", "practice", 5, Plan(name="chasse", exterminate=True, boss="knife", shoot=False)),
    ],
    "royal_guard": [Session("Rattrapage garde royale", "practice", 5, Plan(name="duel", boss="knife", shoot=False))],
    "riposte": [Session("Rattrapage riposte", "practice", 2, Plan(name="riposte", exterminate=True))],
}


# ==================================================================== exécution


class Runner:
    """Joue une partie et renvoie (statut final, niveaux où l'on est mort)."""

    def play(self, session: Session) -> dict[str, Any]: ...

    def unlocked(self) -> set[str]: ...


class LocalRunner(Runner):
    def __init__(self) -> None:
        from wonderland.config import Settings
        from wonderland.persistence import Database
        from wonderland.runs import RunManager
        from wonderland.services.achievements import AchievementService
        from wonderland.services.scoring import ScoringService
        from wonderland.teams import Team

        settings = Settings()
        settings.run_cooldown = 0
        settings.campaign_tick_delay = 0
        settings.tick_timeout = 5
        self.team = Team("perfect", "Bot parfait", "local")
        self.manager = RunManager(settings)
        self.achievements = AchievementService(Database(":memory:"))
        self.manager.subscribe(ScoringService())
        self.manager.subscribe(self.achievements)

    def play(self, session: Session) -> dict[str, Any]:
        from wonderland.runs import RunMode

        bot = PerfectBot(session.plan)
        info = self.manager.prepare(self.team, RunMode(session.mode), session.level)
        asyncio.run(self.manager.execute(info, _LocalConnection(bot)))
        return {
            "status": info.status.value,
            "ticks": info.total_ticks,
            "died_in": {r.level for r in info.results if r.status == "DEAD"},
            "achievements": info.achievements_unlocked,
        }

    def unlocked(self) -> set[str]:
        return set(self.achievements.unlocked(self.team.id))


class _LocalConnection:
    def __init__(self, bot: PerfectBot) -> None:
        self.bot = bot
        self.queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue()

    async def send(self, message: dict[str, Any]) -> None:
        if message["type"] == "observation":
            action, note = self.bot.decide(message["data"])
            await self.queue.put({"type": "action", "tick": message["tick"], "action": action, "note": note})

    async def receive(self) -> Any:
        return await self.queue.get()


class RemoteRunner(Runner):
    def __init__(self, url: str, token: str) -> None:
        self.url = url
        self.token = token
        self.http = url.replace("ws://", "http://").replace("wss://", "https://").rstrip("/")

    def play(self, session: Session) -> dict[str, Any]:
        from wonderland_sdk import ServerError, play

        bot = PerfectBot(session.plan)
        died: set[int] = set()

        def decide(obs: dict[str, Any]) -> tuple[str, str]:
            if any(e["type"] == "PlayerDied" for e in obs["events"]):
                died.add(obs["level"]["id"])
            return bot.decide(obs)

        for _ in range(10):
            try:
                end = play(decide, url=self.url, token=self.token, mode=session.mode, level=session.level, verbose=False)
                break
            except ServerError as exc:
                if "Patiente" not in str(exc):
                    raise
                time.sleep(1)  # cooldown entre deux parties
        else:
            raise RuntimeError("Le serveur refuse les parties (cooldown)")
        if end["status"] == "DEAD" and session.level:
            died.add(session.level)
        return {"status": end["status"], "ticks": end["total_ticks"], "died_in": died, "achievements": end["achievements"]}

    def unlocked(self) -> set[str]:
        request = urllib.request.Request(f"{self.http}/api/teams/me", headers={"X-Team-Token": self.token})
        with urllib.request.urlopen(request) as response:
            data = json.load(response)
        return {a["id"] for a in data["achievements"] if a["unlocked"] and a["id"]}


def run_all(runner: Runner, attempts: int) -> set[str]:
    died_in: set[int] = set()
    started = time.monotonic()

    def run(session: Session) -> None:
        for attempt in range(1, (session.attempts or attempts) + 1):
            if session.done(runner.unlocked(), died_in):
                return
            result = runner.play(session)
            died_in.update(result["died_in"])
            gained = ", ".join(result["achievements"]) or "—"
            print(f"  [{session.title}] essai {attempt} : {result['status']} en {result['ticks']} ticks · succès : {gained}")

    for session in SESSIONS:
        print(f"▶ {session.title}")
        run(session)
    for achievement, sessions in CATCH_UP.items():
        for _ in range(attempts):
            if achievement in runner.unlocked():
                break
            for session in sessions:  # chaque partie nourrit le succès cumulé : on les rejoue toutes
                result = runner.play(session)
                died_in.update(result["died_in"])
                print(f"▶ {session.title} : {result['status']} · succès : {', '.join(result['achievements']) or '—'}")
                if achievement in runner.unlocked():
                    break
    unlocked = runner.unlocked()
    print(f"\n{len(unlocked)}/25 succès en {time.monotonic() - started:.0f} s")
    return unlocked


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--local", action="store_true", help="sans serveur, tout en mémoire")
    parser.add_argument("--url", default="ws://localhost:8000")
    parser.add_argument("--token", help="token de l'équipe qui jouera (mode serveur)")
    parser.add_argument("--attempts", type=int, default=8, help="essais max par objectif")
    args = parser.parse_args()
    if args.local:
        runner: Runner = LocalRunner()
    else:
        if not args.token:
            parser.error("--token est obligatoire sans --local")
        runner = RemoteRunner(args.url, args.token)
    unlocked = run_all(runner, args.attempts)

    from wonderland.services.achievements import ALL_ACHIEVEMENTS

    missing = [a.name for a in ALL_ACHIEVEMENTS if a.id not in unlocked]
    if missing:
        print("Manquants :", ", ".join(missing))


if __name__ == "__main__":
    main()
