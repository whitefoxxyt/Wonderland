"""Bot « parfait » : un bot configurable par un Plan, capable de décrocher les 25 succès.

Chaque partie poursuit un objectif précis (mourir, s'asseoir au thé, danser sur les pièges,
battre la Reine avec les pièges…). Le script tools/perfect_run.py enchaîne les parties
jusqu'à 25/25. Chaque action est accompagnée d'une NOTE qui explique le choix :
elle apparaît dans le journal de debug de l'admin.

⚠️ Ne pas distribuer aux équipes : c'est la solution complète du jeu !
"""

from __future__ import annotations

import heapq
from dataclasses import dataclass, field
from typing import Any

Pos = tuple[int, int]
Obs = dict[str, Any]
Decision = tuple[str, str]

DIRS: dict[str, Pos] = {"UP": (0, -1), "DOWN": (0, 1), "LEFT": (-1, 0), "RIGHT": (1, 0)}
TRAP_COST = 8
MOB_COST = 15
LAUNCHER_RANGE = 6
QUEEN_NO_SUMMON_HP = 5  # sous 25 % de ses PV, la Reine n'invoque plus de gardes
HEDGEHOG_KEEP_HP = 7  # en phase 2 (≤ 12 PV) mais loin de la phase 3 (≤ 5 PV)


@dataclass(frozen=True)
class Plan:
    name: str = "standard"
    collect_hats: bool = True
    exterminate: bool = False  # tuer tous les ennemis avant de sortir
    shoot: bool = True  # autorisé à utiliser le lance-sucres
    prefer_shoot: bool = False  # vise activement les ennemis alignés
    no_melee_kinds: frozenset[str] = frozenset()  # ennemis à ne jamais achever au couteau
    no_revisit: bool = False  # ne jamais repasser par une case (Tout droit, sans hésiter)
    sit: tuple[int, Pos] | None = None  # (niveau, case) où rester immobile
    sit_ticks: int = 0
    sit_wait_only: bool = False
    get_hurt_then_potion: bool = False  # se faire toucher puis boire une potion (Bois-moi)
    tightrope: int = 0  # nombre de pas sur un piège éteint (Pas de deux)
    suicide: bool = False  # mourir dans le niveau (Plus mort que vif)
    flawless: bool = False  # ne jamais encaisser de coup (Sans une égratignure)
    hat_first: bool = False  # niveau 5 : ramasser le chapeau avant de blesser la Reine
    boss: str = "normal"  # normal | knife | traps | sugar
    sugar_target: int = 5


@dataclass
class Memory:
    level: int | None = None
    items: dict[int, dict[str, Any]] = field(default_factory=dict)
    mobs: dict[int, dict[str, Any]] = field(default_factory=dict)
    visited: set[Pos] = field(default_factory=set)
    sit_count: int = 0
    sit_done: bool = False
    dances: int = 0
    hurt: bool = False
    sugar_kills: int = 0
    station: tuple[Pos, Pos] | None = None  # (piège, case d'attente) pour Pas de deux
    explore_target: Pos | None = None  # cible d'exploration gardée tant qu'elle reste inconnue
    hedgehog_parried: bool = False


class PerfectBot:
    def __init__(self, plan: Plan | None = None) -> None:
        self.plan = plan or Plan()
        self.m = Memory()

    # ================================================================ entrée

    def decide(self, obs: Obs) -> Decision:
        self._remember(obs)
        for step in (
            self._suicide,
            self._defend,
            self._special,
            self._melee,
            self._shoot,
            self._navigate,
        ):
            decision = step(obs)
            if decision:
                return decision
        return "WAIT", "rien à faire"

    # ================================================================ mémoire

    def _remember(self, obs: Obs) -> None:
        level = obs["level"]["id"]
        if obs["tick"] == 0 or self.m.level != level:
            self.m = Memory(level=level)
        me = obs["you"]
        pos = (me["x"], me["y"])
        self.m.visited.add(pos)
        if me["hp"] < me["max_hp"]:
            self.m.hurt = True
        for item in obs["items"]:
            self.m.items[item["id"]] = item
        for mob in obs["mobs"]:
            self.m.mobs[mob["id"]] = mob
        for event in obs["events"]:
            kind = event["type"]
            if kind == "ItemPicked":
                self.m.items.pop(event["item_id"], None)
            elif kind == "ParrySucceeded" and event["kind"] == "projectile" and obs["level"]["win_condition"] == "boss":
                self.m.hedgehog_parried = True
            elif kind == "MobKilled":
                self.m.mobs.pop(event["mob_id"], None)
                if event["cause"] == "projectile" and event.get("killer_id") == me["id"]:
                    self.m.sugar_kills += 1
            elif kind == "PlayerMoved" and self.m.station and (event["x"], event["y"]) == self.m.station[0]:
                hurt = any(e["type"] == "TrapTriggered" and e["entity_id"] == me["id"] for e in obs["events"])
                if not hurt:
                    self.m.dances += 1
        # Un mob visible disparu de sa case (vision totale) a bougé : on garde la dernière position vue.
        visible_ids = {m["id"] for m in obs["mobs"]}
        if obs["level"]["vision_radius"] is None:
            for mob_id in [i for i in self.m.mobs if i not in visible_ids]:
                del self.m.mobs[mob_id]
        # Compteur d'immobilité sur la case « sit »
        if self.plan.sit and self.plan.sit[0] == level and pos == self.plan.sit[1]:
            moved = any(e["type"] == "PlayerMoved" for e in obs["events"])
            waited = any(e["type"] == "PlayerWaited" for e in obs["events"])
            ok = not moved and (waited or not self.plan.sit_wait_only)
            self.m.sit_count = self.m.sit_count + 1 if ok else 0
            if self.m.sit_count >= self.plan.sit_ticks:
                self.m.sit_done = True
        else:
            self.m.sit_count = 0

    # ================================================================ 1. mourir exprès

    def _suicide(self, obs: Obs) -> Decision | None:
        if not self.plan.suicide:
            return None
        pos = _pos(obs)
        if _trap_at(obs, pos):
            return "WAIT", "suicide : je reste sur le piège"
        if any(_dist(pos, (m["x"], m["y"])) == 1 for m in obs["mobs"]):
            return "WAIT", "suicide : je laisse l'ennemi frapper"
        traps = {(t["x"], t["y"]) for t in obs["traps"]}
        mobs = {c for m in self.m.mobs.values() for c in _around((m["x"], m["y"]))}
        for goals, why in ((traps, "vers un piège"), (mobs, "vers un ennemi"), (_unknown(obs), "j'explore")):
            step = _first_step(obs, pos, goals, trap_cost=1)
            if step:
                return f"MOVE_{step[0]}", f"suicide : {why}"
        return "WAIT", "suicide : j'attends"

    # ================================================================ 2. défense

    def _defend(self, obs: Obs) -> Decision | None:
        pos = _pos(obs)
        me = obs["you"]
        incoming = sum(
            2 if m["boss"] else 1
            for m in obs["mobs"]
            if m["state"] == "WINDUP" and _front(m) == pos
        )
        if incoming:
            if self.plan.get_hurt_then_potion and not self.m.hurt:
                return "WAIT", "Bois-moi : je prends un coup exprès"
            stunned = [m for m in _adjacent_mobs(obs, pos) if m["state"] == "STUNNED" and self._may_melee(obs, m)]
            if stunned and me["hp"] > incoming + 2 and not (self.plan.no_revisit or self.plan.flawless):
                return self._hit(obs, stunned[0], "riposte sur un ennemi étourdi malgré le coup")
            return "PARRY", f"parade : coup armé ({incoming} dégât(s))"

        for mob in obs["mobs"]:
            if mob["state"] != "CHARGING":
                continue
            distance = _heading_distance(obs, (mob["x"], mob["y"]), mob["facing"], pos)
            if distance is None:
                continue
            if distance <= 2:
                return "PARRY", f"parade : charge de la Reine à {distance} case(s)"
            if self.plan.boss == "traps" or self.plan.no_revisit:
                return "WAIT", "j'attends la charge sans bouger"
            side = _sidestep(obs, pos, mob["facing"])
            if side:
                return f"MOVE_{side}", "esquive latérale de la charge"
            return "PARRY", "charge : pas d'esquive possible"

        for p in obs["projectiles"]:
            if not p["hostile"]:
                continue
            distance = _heading_distance(obs, (p["x"], p["y"]), p["direction"], pos)
            if distance is not None and distance <= p["speed"]:
                return "PARRY", f"parade : projectile ({p['kind']}) à {distance} case(s)"
        return None

    # ================================================================ 3. objectifs spéciaux

    def _special(self, obs: Obs) -> Decision | None:
        plan = self.plan
        pos = _pos(obs)
        level = obs["level"]["id"]
        if plan.sit and plan.sit[0] == level and pos == plan.sit[1] and not self.m.sit_done:
            return "WAIT", f"je reste assis ({self.m.sit_count}/{plan.sit_ticks})"

        if plan.tightrope and level == 4 and self.m.dances < plan.tightrope:
            station = self.m.station or self._choose_station(obs)
            if station:
                self.m.station = station
                trap, rest = station
                if pos == trap:
                    return f"MOVE_{_direction(pos, rest)}", f"Pas de deux : je quitte le piège ({self.m.dances}/{plan.tightrope})"
                if pos == rest:
                    info = _trap_info(obs, trap)
                    if info and not info["active_this_turn"] and not _mob_at(obs, trap):
                        return f"MOVE_{_direction(pos, trap)}", "Pas de deux : piège éteint, j'y vais"
                    return "WAIT", "Pas de deux : j'attends que le piège s'éteigne"
        return None

    def _choose_station(self, obs: Obs) -> tuple[Pos, Pos] | None:
        pos = _pos(obs)
        best = None
        for t in obs["traps"]:
            if t["period"] <= t["active_for"]:
                continue
            trap = (t["x"], t["y"])
            for rest in _around(trap):
                if _walkable(obs, *rest) and not _trap_at(obs, rest):
                    d = abs(rest[0] - pos[0]) + abs(rest[1] - pos[1])
                    if best is None or d < best[0]:
                        best = (d, (trap, rest))
        return best[1] if best else None

    # ================================================================ 4. corps-à-corps

    def _may_melee(self, obs: Obs, mob: dict[str, Any]) -> bool:
        if mob["kind"] in self.plan.no_melee_kinds:
            return False
        if self.plan.boss == "sugar" and self.m.sugar_kills < self.plan.sugar_target and not mob["boss"]:
            return False  # pluie de sucre : les gardes doivent tomber sous le lance-sucres
        if mob["boss"]:
            return self._may_damage_boss(obs, ranged=False)
        return True

    def _may_damage_boss(self, obs: Obs, *, ranged: bool) -> bool:
        boss_mode = self.plan.boss
        if boss_mode == "traps":
            return False
        if self.plan.hat_first and any(i["kind"] == "HAT" for i in self.m.items.values()):
            return False  # le chapeau d'abord : la partie s'arrête dès que la Reine tombe
        if boss_mode == "knife" and ranged:
            return False
        if boss_mode == "sugar":
            if self.m.sugar_kills < self.plan.sugar_target:
                return False
            queen = _boss(obs)
            if not self.m.hedgehog_parried and queen and queen["hp"] <= HEDGEHOG_KEEP_HP:
                return False  # on la garde en phase 2 tant qu'on n'a pas paré un hérisson
        if self.plan.exterminate:
            queen = _boss(obs)
            minions = [m for m in self.m.mobs.values() if not m["boss"]]
            if queen and queen["hp"] <= QUEEN_NO_SUMMON_HP and minions:
                return False  # on finit d'abord les gardes, la Reine en dernier
        return True

    def _melee(self, obs: Obs) -> Decision | None:
        pos = _pos(obs)
        adjacent = _adjacent_mobs(obs, pos)
        if not adjacent:
            return None
        allowed = [m for m in adjacent if self._may_melee(obs, m)]
        front = _add(pos, DIRS[obs["you"]["facing"]])
        target_in_front = next((m for m in allowed if (m["x"], m["y"]) == front), None)
        if target_in_front:
            return "ATTACK", f"coup de couteau sur {target_in_front['kind']} (PV {target_in_front['hp']})"
        if allowed:
            allowed.sort(key=lambda m: (m["state"] != "STUNNED", m["hp"]))
            return self._hit(obs, allowed[0], "je me tourne vers l'ennemi")
        return None

    def _hit(self, obs: Obs, mob: dict[str, Any], why: str) -> Decision:
        pos = _pos(obs)
        direction = _direction(pos, (mob["x"], mob["y"]))
        if obs["you"]["facing"] == direction:
            return "ATTACK", f"{why} : attaque {mob['kind']}"
        return f"MOVE_{direction}", f"{why} (je pivote vers {mob['kind']})"

    # ================================================================ 5. tir

    def _shot_target(self, obs: Obs, origin: Pos, direction: str) -> dict[str, Any] | None:
        """Premier ennemi touché par un tir dans cette direction (ou None)."""
        dx, dy = DIRS[direction]
        x, y = origin
        for _ in range(LAUNCHER_RANGE):
            x, y = x + dx, y + dy
            if not _in_grid(obs, x, y) or obs["grid"][y][x] == "#":
                return None
            mob = _mob_at(obs, (x, y))
            if mob:
                return mob
        return None

    def _may_shoot(self, obs: Obs, mob: dict[str, Any]) -> bool:
        if mob["boss"]:
            return self._may_damage_boss(obs, ranged=True)
        return True

    def _shoot(self, obs: Obs) -> Decision | None:
        me = obs["you"]
        if not self.plan.shoot or me["weapon"] != "SUGAR_LAUNCHER":
            return None
        pos = _pos(obs)
        if me["shoot_cooldown"] == 0:
            target = self._shot_target(obs, pos, me["facing"])
            if target and self._may_shoot(obs, target):
                return "SHOOT", f"tir sur {target['kind']} (PV {target['hp']})"
        if not self.plan.prefer_shoot:
            return None
        for direction in DIRS:
            target = self._shot_target(obs, pos, direction)
            if not target or not self._may_shoot(obs, target):
                continue
            distance = _dist(pos, (target["x"], target["y"]))
            if direction == me["facing"]:
                return "WAIT", f"visée sur {target['kind']}, rechargement"
            # Avancer d'un pas vers lui nous tourne dans sa direction (ou nous tourne sur place)
            return f"MOVE_{direction}", f"je me tourne pour tirer sur {target['kind']} ({distance} case(s))"
        return None

    # ================================================================ 6. déplacements

    def _navigate(self, obs: Obs) -> Decision:
        pos = _pos(obs)
        for goals, why in self._goals(obs):
            if pos in goals:
                return "WAIT", f"en position ({why})"
            found = _first_step(
                obs,
                pos,
                goals,
                blocked=self.m.visited if self.plan.no_revisit else None,
            )
            if not found:
                continue
            direction, target = found
            if obs["grid"][target[1]][target[0]] == "?":
                self.m.explore_target = target  # on s'y tient (évite les allers-retours)
            nxt = _add(pos, DIRS[direction])
            trap = _trap_info(obs, nxt)
            if trap and trap["active_this_turn"]:
                always_on = trap["period"] == trap["active_for"]
                if not always_on or obs["you"]["hp"] <= trap["damage"]:
                    return "WAIT", f"piège actif devant moi, j'attends ({why})"
            return f"MOVE_{direction}", f"{why} → {target}"
        if self.plan.boss == "traps" and obs["level"]["win_condition"] == "boss":
            return "WAIT", "croquet truqué : en position, j'attends la charge"
        return "WAIT", "aucun objectif atteignable"

    def _goals(self, obs: Obs) -> list[tuple[set[Pos], str]]:
        plan = self.plan
        me = obs["you"]
        level = obs["level"]["id"]
        goals: list[tuple[set[Pos], str]] = []

        def items(kinds: set[str]) -> set[Pos]:
            return {(i["x"], i["y"]) for i in self.m.items.values() if i["kind"] in kinds}

        if plan.get_hurt_then_potion and not self.m.hurt:
            goals.append(({c for m in self.m.mobs.values() for c in _around((m["x"], m["y"]))}, "Bois-moi : je vais me faire toucher"))
        # Potion si blessé (au croquet truqué, seulement en cas d'urgence : on ne quitte pas la station)
        potion_hp = 2 if plan.boss == "traps" else me["max_hp"] - 1
        if me["hp"] <= potion_hp and items({"POTION"}):
            goals.append((items({"POTION"}), "potion (je suis blessé)"))
        if plan.tightrope and level == 4 and self.m.dances < plan.tightrope and self.m.station:
            goals.append(({self.m.station[1]}, "Pas de deux : vers la station"))
        if plan.sit and plan.sit[0] == level and not self.m.sit_done:
            goals.append(({plan.sit[1]}, "vers la case où s'asseoir"))
        if not plan.no_revisit:
            wanted = {"LAUNCHER"} | ({"HAT"} if plan.collect_hats else set())
            if items(wanted):
                goals.append((items(wanted), "objet à ramasser"))

        if obs["level"]["win_condition"] == "boss":
            goals.extend(self._boss_goals(obs))
        else:
            if plan.exterminate:
                targets = self._hunt_cells(obs)
                if targets:
                    goals.append((targets, "chasse : il reste des ennemis"))
                goals.extend(self._explore_goals(obs, "chasse : j'explore pour trouver les ennemis"))
            exits = {(x, y) for y, row in enumerate(obs["grid"]) for x, c in enumerate(row) if c == "E"}
            if exits:
                goals.append((exits, "vers la sortie"))
        goals.extend(self._explore_goals(obs, "exploration"))
        return goals

    def _explore_goals(self, obs: Obs, why: str) -> list[tuple[set[Pos], str]]:
        unknown = _unknown(obs)
        if not unknown:
            return []
        target = self.m.explore_target
        if target in unknown:
            return [({target}, why), (unknown, why)]
        return [(unknown, why)]

    def _hunt_cells(self, obs: Obs) -> set[Pos]:
        cells: set[Pos] = set()
        for mob in self.m.mobs.values():
            if mob["boss"]:
                continue
            if mob["kind"] in self.plan.no_melee_kinds or self.plan.prefer_shoot:
                cells |= _firing_cells(obs, (mob["x"], mob["y"]))
            else:
                cells |= set(_around((mob["x"], mob["y"])))
        return cells

    def _boss_goals(self, obs: Obs) -> list[tuple[set[Pos], str]]:
        queen = _boss(obs)
        if not queen:
            return []
        qpos = (queen["x"], queen["y"])
        pos = _pos(obs)
        if self.plan.boss == "traps":
            return self._trap_station_goals(obs, queen)
        if self.plan.boss == "sugar":
            minions = [m for m in self.m.mobs.values() if not m["boss"]]
            if minions and self.m.sugar_kills < self.plan.sugar_target:
                cells: set[Pos] = set()
                for m in minions:
                    cells |= _firing_cells(obs, (m["x"], m["y"]))
                return [(cells, "pluie de sucre : je m'aligne sur un garde")] if cells else []
            if self.m.sugar_kills < self.plan.sugar_target:
                return []  # on attend les invocations sans toucher la Reine
            # Objectif atteint : on reste aligné à distance de la Reine pour provoquer ses hérissons
            if _dist(pos, qpos) == 1 and not self.m.hedgehog_parried:
                away = max(
                    (c for c in _around(pos) if _free(obs, c) and not _trap_at(obs, c)),
                    key=lambda c: _dist(c, qpos),
                    default=None,
                )
                return [({away}, "je recule pour rester à distance (hérissons)")] if away else []
            return [(_firing_cells(obs, qpos), "aligné à distance de la Reine (hérissons)")]
        hunt = self._hunt_cells(obs) if self.plan.exterminate else set()
        if hunt and not self._may_damage_boss(obs, ranged=False):
            return [(hunt, "je finis les gardes avant la Reine")]
        if _dist(pos, qpos) == 1:
            return []
        return [(set(_around(qpos)), "vers la Reine")]

    def _trap_station_goals(self, obs: Obs, queen: dict[str, Any]) -> list[tuple[set[Pos], str]]:
        """Croquet truqué : se placer juste derrière un piège, aligné avec la Reine.

        La charge traverse le piège : soit il est actif (Reine étourdie dessus), soit on pare
        la charge et la Reine reste étourdie… sur le piège, collée à nous. Elle y reste ensuite
        pour nous frapper (on pare) pendant que le piège la ronge.
        """
        pos = _pos(obs)
        qpos = (queen["x"], queen["y"])
        if _dist(pos, qpos) == 1:
            if _trap_at(obs, qpos):
                return []  # elle est sur le piège : on reste, on pare
            away = max(
                (c for c in _around(pos) if _free(obs, c) and not _trap_at(obs, c)),
                key=lambda c: _dist(c, qpos),
                default=None,
            )
            return [({away}, "croquet truqué : je recule pour me réaligner")] if away else []
        stations: set[Pos] = set()
        aligned: set[Pos] = set()
        for t in obs["traps"]:
            trap = (t["x"], t["y"])
            for name, (dx, dy) in DIRS.items():
                spot = (trap[0] + dx, trap[1] + dy)
                if not _walkable(obs, *spot) or _trap_at(obs, spot) or _mob_at(obs, spot):
                    continue
                stations.add(spot)
                # Reine du côté opposé, sur la même ligne, sans mur entre elle et le piège
                same_line = _heading_distance(obs, qpos, _opposite(name), spot) is not None
                beyond_trap = (qpos[0] - trap[0]) * dx <= 0 and (qpos[1] - trap[1]) * dy <= 0
                if same_line and beyond_trap and qpos != trap:
                    aligned.add(spot)
        if pos in aligned:
            return []
        if aligned:
            return [(aligned, "croquet truqué : station alignée avec la Reine")]
        if pos in stations:
            return []
        return [(stations, "croquet truqué : vers une station derrière un piège")]


# ==================================================================== utilitaires


def _pos(obs: Obs) -> Pos:
    return obs["you"]["x"], obs["you"]["y"]


def _add(a: Pos, b: Pos) -> Pos:
    return a[0] + b[0], a[1] + b[1]


def _dist(a: Pos, b: Pos) -> int:
    return abs(a[0] - b[0]) + abs(a[1] - b[1])


def _around(p: Pos) -> list[Pos]:
    return [_add(p, d) for d in DIRS.values()]


def _opposite(name: str) -> str:
    return {"UP": "DOWN", "DOWN": "UP", "LEFT": "RIGHT", "RIGHT": "LEFT"}[name]


def _direction(a: Pos, b: Pos) -> str:
    delta = (b[0] - a[0], b[1] - a[1])
    return next(name for name, d in DIRS.items() if d == delta)


def _front(mob: dict[str, Any]) -> Pos:
    return _add((mob["x"], mob["y"]), DIRS[mob["facing"]])


def _in_grid(obs: Obs, x: int, y: int) -> bool:
    return 0 <= x < obs["width"] and 0 <= y < obs["height"]


def _walkable(obs: Obs, x: int, y: int) -> bool:
    return _in_grid(obs, x, y) and obs["grid"][y][x] not in "#?"


def _mob_at(obs: Obs, p: Pos) -> dict[str, Any] | None:
    return next((m for m in obs["mobs"] if (m["x"], m["y"]) == p), None)


def _free(obs: Obs, p: Pos) -> bool:
    return _walkable(obs, *p) and _mob_at(obs, p) is None


def _trap_info(obs: Obs, p: Pos) -> dict[str, Any] | None:
    return next((t for t in obs["traps"] if (t["x"], t["y"]) == p), None)


def _trap_at(obs: Obs, p: Pos) -> bool:
    return _trap_info(obs, p) is not None


def _boss(obs: Obs) -> dict[str, Any] | None:
    return next((m for m in obs["mobs"] if m["boss"]), None)


def _adjacent_mobs(obs: Obs, pos: Pos) -> list[dict[str, Any]]:
    return [m for m in obs["mobs"] if _dist(pos, (m["x"], m["y"])) == 1]


def _unknown(obs: Obs) -> set[Pos]:
    return {(x, y) for y, row in enumerate(obs["grid"]) for x, c in enumerate(row) if c == "?"}


def _heading_distance(obs: Obs, start: Pos, facing: str, target: Pos) -> int | None:
    """Distance si `target` est droit devant `start` sans mur entre les deux."""
    dx, dy = DIRS[facing]
    x, y = start
    for distance in range(1, 25):
        x, y = x + dx, y + dy
        if not _in_grid(obs, x, y) or obs["grid"][y][x] == "#":
            return None
        if (x, y) == target:
            return distance
    return None


def _sidestep(obs: Obs, pos: Pos, facing: str) -> str | None:
    perpendicular = ("LEFT", "RIGHT") if facing in ("UP", "DOWN") else ("UP", "DOWN")
    for name in perpendicular:
        cell = _add(pos, DIRS[name])
        trap = _trap_info(obs, cell)
        if _free(obs, cell) and not (trap and trap["active_this_turn"]):
            return name
    return None


def _firing_cells(obs: Obs, target: Pos) -> set[Pos]:
    """Cases d'où l'on peut tirer sur `target` (même ligne, 2 à 5 cases, sans mur)."""
    cells: set[Pos] = set()
    for dx, dy in DIRS.values():
        for distance in range(1, 6):
            cell = (target[0] + dx * distance, target[1] + dy * distance)
            if not _walkable(obs, *cell):
                break
            if distance >= 2 and not _trap_at(obs, cell):
                cells.add(cell)
    return cells


def _first_step(
    obs: Obs,
    start: Pos,
    goals: set[Pos],
    *,
    blocked: set[Pos] | None = None,
    trap_cost: int = TRAP_COST,
) -> tuple[str, Pos] | None:
    """Dijkstra : (premier pas, objectif atteint). Pièges et ennemis coûteux, inconnu traversable."""
    if not goals:
        return None
    mobs = {(m["x"], m["y"]) for m in obs["mobs"]}
    traps = {(t["x"], t["y"]) for t in obs["traps"]}
    queue: list[tuple[int, int, Pos, str | None]] = [(0, 0, start, None)]
    best = {start: 0}
    counter = 0
    while queue:
        cost, _, current, first = heapq.heappop(queue)
        if current in goals and current != start and first is not None:
            return first, current
        if cost > best.get(current, 10**9):
            continue
        if current != start and obs["grid"][current[1]][current[0]] == "?":
            continue
        for name, delta in DIRS.items():
            nxt = _add(current, delta)
            if not _in_grid(obs, *nxt) or obs["grid"][nxt[1]][nxt[0]] == "#":
                continue
            if blocked and nxt in blocked:
                continue
            step = cost + 1 + (trap_cost if nxt in traps else 0) + (MOB_COST if nxt in mobs else 0)
            if step < best.get(nxt, 10**9):
                best[nxt] = step
                counter += 1
                heapq.heappush(queue, (step, counter, nxt, first or name))
    return None
