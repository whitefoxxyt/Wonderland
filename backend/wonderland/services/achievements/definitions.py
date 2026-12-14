"""Les 25 succès du jeu : le but des équipes est de tous les débloquer avec leur algorithme.

Chaque succès a :
    hint        une énigme floue, affichée tant qu'il est verrouillé ;
    extra_hint  un indice clair, révélé par l'organisateur (POST /api/admin/hints {"level": 2}).
Pour en ajouter un : une classe ici + l'ajouter à ALL_ACHIEVEMENTS.
"""

from __future__ import annotations

from functools import cache

from wonderland.engine.events import (
    DamageDealt,
    Event,
    InvalidAction,
    ItemPicked,
    MobKilled,
    ParrySucceeded,
    PlayerDied,
    PlayerHealed,
    PlayerMoved,
    PlayerWaited,
    TimedOut,
    TrapTriggered,
)
from wonderland.engine.state import GameState, Status
from wonderland.levels import available_levels, level_summary
from wonderland.runs.models import RunMode, RunStatus
from wonderland.services.achievements.base import Achievement, AchievementContext

BOSS_LEVEL = 5
TIME_LIMIT_TICKS = 900  # « 15 minutes » : 1 tick = 1 seconde de jeu
TEA_CHAIR = (2, (11, 9))  # (niveau, case) : la chaise vide de la table du thé
CHESHIRE_SPOT = (3, (10, 2))  # (niveau, case) : au cœur de la brume
RIPOSTE_WINDOW = 3  # ticks après une parade pour achever le mob


@cache
def _hats() -> set[str]:
    return {f"{n}:{x}:{y}" for n in available_levels() for x, y in level_summary(n)["hats"]}


@cache
def _levels_with_mobs() -> set[int]:
    return {n for n in available_levels() if level_summary(n)["mobs"] > 0}


def _won(state: GameState, level: int | None = None) -> bool:
    return state.status is Status.WON and (level is None or state.config.level_id == level)


def _campaign_won(ctx: AchievementContext) -> bool:
    return ctx.run.mode is RunMode.CAMPAIGN and ctx.run.status is RunStatus.WON


# ---------- progression dans le conte ----------


class _LevelWon(Achievement):
    level = 0

    def on_level_end(self, ctx: AchievementContext, state: GameState) -> bool:
        return _won(state, self.level)


class DownTheRabbitHole(_LevelWon):
    id = "down_the_rabbit_hole"
    name = "Dans le terrier"
    description = "Terminer le niveau 1."
    hint = "Tout commence par une chute, et un lapin pressé à suivre."
    extra_hint = "Terminez le niveau 1."
    points = 10
    level = 1


class MadTeaParty(_LevelWon):
    id = "mad_tea_party"
    name = "Un thé très, très fou"
    description = "Terminer le niveau 2."
    hint = "Quittez la table avant que le thé ne refroidisse… s'il refroidit un jour."
    extra_hint = "Terminez le niveau 2."
    points = 25
    level = 2


class OutOfTheMist(_LevelWon):
    id = "out_of_the_mist"
    name = "Sortir du brouillard"
    description = "Terminer le niveau 3."
    hint = "Celui qui ne voit qu'à trois pas doit pourtant trouver la lisière."
    extra_hint = "Terminez le niveau 3 (la forêt brumeuse)."
    points = 50
    level = 3


class HedgeWalker(_LevelWon):
    id = "hedge_walker"
    name = "Plus fort que les haies"
    description = "Terminer le niveau 4."
    hint = "Les murs sont verts, taillés au cordeau, et la Reine attend derrière."
    extra_hint = "Terminez le niveau 4 (le labyrinthe de haies)."
    points = 75
    level = 4


class QueenDefeated(_LevelWon):
    id = "queen_defeated"
    name = "Audience royale"
    description = "Vaincre la Reine de Cœur."
    hint = "Une couronne tombe, et personne n'a perdu la tête."
    extra_hint = "Gagnez le niveau 5 en battant la Reine."
    points = 150
    level = BOSS_LEVEL


class EndOfTheTale(Achievement):
    id = "end_of_the_tale"
    name = "La fin du conte"
    description = "Gagner une campagne complète (les 5 niveaux d'affilée)."
    hint = "Un seul souffle, du terrier jusqu'au trône."
    extra_hint = "Gagnez une partie en mode campaign."
    points = 150

    def on_run_end(self, ctx: AchievementContext) -> bool:
        return _campaign_won(ctx)


class LateRabbit(Achievement):
    id = "late_rabbit"
    name = "Je suis en retard !"
    description = f"Gagner la campagne en moins de {TIME_LIMIT_TICKS} ticks (15 minutes de jeu)."
    hint = "Le Lapin consulte sa montre : un quart d'heure, pas une seconde de plus."
    extra_hint = f"Gagnez une campagne en moins de {TIME_LIMIT_TICKS} ticks au total."
    points = 150

    def on_run_end(self, ctx: AchievementContext) -> bool:
        return _campaign_won(ctx) and ctx.run.total_ticks < TIME_LIMIT_TICKS


class CleanCode(Achievement):
    id = "clean_code"
    name = "Code propre"
    description = "Gagner une campagne sans aucune action invalide ni dépassement de temps."
    hint = "Le Lapin déteste attendre, et ne comprend que les mots justes."
    extra_hint = "Une campagne gagnée sans action invalide ni dépassement de temps."
    points = 100

    def on_tick(self, ctx: AchievementContext, state: GameState, events: list[Event]) -> bool:
        if any(isinstance(e, (InvalidAction, TimedOut)) for e in events):
            ctx.scratch["dirty"] = True
        return False

    def on_run_end(self, ctx: AchievementContext) -> bool:
        return _campaign_won(ctx) and not ctx.scratch.get("dirty", False)


# ---------- exploration ----------


class HatCollector(Achievement):
    id = "hat_collector"
    name = "Collectionneur de chapeaux"
    description = "Ramasser tous les chapeaux du Chapelier fou."
    hint = "Le Chapelier sème ses couvre-chefs comme d'autres sèment des miettes."
    extra_hint = "Un chapeau est caché dans chacun des 5 niveaux : ramassez-les tous."
    points = 100

    def on_tick(self, ctx: AchievementContext, state: GameState, events: list[Event]) -> bool:
        picked = {
            f"{state.config.level_id}:{e.x}:{e.y}"
            for e in events
            if isinstance(e, ItemPicked) and e.kind == "HAT"
        }
        if not picked:
            return False
        ctx.progress["hats"] = sorted(set(ctx.progress.get("hats", [])) | picked)
        return set(ctx.progress["hats"]) >= _hats()


class DrinkMe(Achievement):
    id = "drink_me"
    name = "Bois-moi"
    description = "Boire une potion alors qu'on est blessé."
    hint = "Une petite fiole, une étiquette tentante, et des plaies qui se referment."
    extra_hint = "Ramassez une potion en ayant perdu des PV."
    points = 25

    def on_tick(self, ctx: AchievementContext, state: GameState, events: list[Event]) -> bool:
        return any(isinstance(e, PlayerHealed) and e.amount > 0 for e in events)


class TeaTime(Achievement):
    id = "tea_time"
    name = "Il est toujours six heures"
    description = "Rester assis 6 ticks sur la chaise vide de la table du thé (niveau 2)."
    hint = "À cette table, l'heure s'est arrêtée ; une chaise vous attend, ne la boudez pas."
    extra_hint = "Niveau 2 : restez 6 ticks sur la chaise vide, au cœur de la table."
    points = 50
    spot = TEA_CHAIR
    ticks_needed = 6
    waits_only = False

    def on_tick(self, ctx: AchievementContext, state: GameState, events: list[Event]) -> bool:
        level, position = self.spot
        here = state.config.level_id == level and state.player.position == position
        moved = any(isinstance(e, PlayerMoved) for e in events)
        waited = any(isinstance(e, PlayerWaited) for e in events)
        if here and not moved and (waited or not self.waits_only):
            ctx.scratch["count"] = ctx.scratch.get("count", 0) + 1
        else:
            ctx.scratch["count"] = 0
        return ctx.scratch["count"] >= self.ticks_needed


class CheshireSmile(TeaTime):
    id = "cheshire_smile"
    name = "Le sourire sans le chat"
    description = "Attendre 3 ticks au cœur de la brume de la forêt (niveau 3)."
    hint = "Un sourire flotte là où le brouillard est le plus épais, pour qui sait patienter."
    extra_hint = "Niveau 3 : attendez (WAIT) 3 ticks au centre de la brume du nord."
    points = 75
    spot = CHESHIRE_SPOT
    ticks_needed = 3
    waits_only = True


class ShortestPath(Achievement):
    id = "shortest_path"
    name = "Tout droit, sans hésiter"
    description = "Terminer le labyrinthe (niveau 4) sans jamais repasser par la même case."
    hint = "Dans le dédale vert, ne marchez jamais deux fois dans vos propres pas."
    extra_hint = "Terminez le niveau 4 sans jamais repasser sur une case."
    points = 100

    def on_level_start(self, ctx: AchievementContext, state: GameState) -> bool:
        ctx.scratch["visited"] = {state.player.position}
        ctx.scratch["clean"] = True
        return False

    def on_tick(self, ctx: AchievementContext, state: GameState, events: list[Event]) -> bool:
        for e in events:
            if isinstance(e, PlayerMoved):
                if (e.x, e.y) in ctx.scratch["visited"]:
                    ctx.scratch["clean"] = False
                ctx.scratch["visited"].add((e.x, e.y))
        return False

    def on_level_end(self, ctx: AchievementContext, state: GameState) -> bool:
        return _won(state, 4) and ctx.scratch.get("clean", False)


class Tightrope(Achievement):
    id = "tightrope"
    name = "Pas de deux"
    description = "Dans le labyrinthe, marcher 5 fois sur un piège pile quand il est éteint."
    hint = "Les pièges de la Reine respirent ; dansez sur leur souffle quand ils retiennent leur air."
    extra_hint = "Niveau 4 : marchez 5 fois sur un piège pendant qu'il est éteint."
    points = 75

    def on_tick(self, ctx: AchievementContext, state: GameState, events: list[Event]) -> bool:
        if state.config.level_id != 4:
            return False
        hurt = any(isinstance(e, TrapTriggered) and e.entity_id == state.player.id for e in events)
        for e in events:
            trap = state.traps.get((e.x, e.y)) if isinstance(e, PlayerMoved) else None
            if trap is not None and trap.period > trap.active_for and not hurt:
                ctx.scratch["dances"] = ctx.scratch.get("dances", 0) + 1
        return ctx.scratch.get("dances", 0) >= 5


class MoreDeadThanAlive(Achievement):
    id = "more_dead_than_alive"
    name = "Plus mort que vif"
    description = "Mourir au moins une fois dans chaque niveau."
    hint = "Pour connaître chaque recoin du pays, il faut parfois y laisser sa peau."
    extra_hint = "Mourez au moins une fois dans chacun des 5 niveaux."
    points = 50

    def on_tick(self, ctx: AchievementContext, state: GameState, events: list[Event]) -> bool:
        if not any(isinstance(e, PlayerDied) for e in events):
            return False
        ctx.progress["levels"] = sorted(set(ctx.progress.get("levels", [])) | {state.config.level_id})
        return set(ctx.progress["levels"]) >= set(available_levels())


# ---------- combat ----------


class OffWithTheirHeads(Achievement):
    id = "off_with_their_heads"
    name = "Qu'on leur coupe la tête !"
    description = "Gagner chaque niveau peuplé sans laisser un seul ennemi debout."
    hint = "Comme dirait la Reine : personne ne doit rester debout derrière vous."
    extra_hint = "Gagnez chaque niveau peuplé sans laisser un seul ennemi en vie."
    points = 100

    def on_level_end(self, ctx: AchievementContext, state: GameState) -> bool:
        level = state.config.level_id
        if _won(state) and not state.mobs and level in _levels_with_mobs():
            cleared = set(ctx.progress.get("levels", [])) | {level}
            ctx.progress["levels"] = sorted(cleared)
        return set(ctx.progress.get("levels", [])) >= _levels_with_mobs()


class HareHunt(Achievement):
    id = "hare_hunt"
    name = "Le lièvre ne court plus"
    description = "Vaincre un lièvre de mars."
    hint = "Il est fou comme un lièvre en mars, et pourtant il finit par s'arrêter."
    extra_hint = "Tuez un lièvre de mars (niveau 2)."
    points = 25

    def on_tick(self, ctx: AchievementContext, state: GameState, events: list[Event]) -> bool:
        return any(isinstance(e, MobKilled) and e.kind == "march_hare" for e in events)


class NotAScratch(Achievement):
    id = "not_a_scratch"
    name = "Sans une égratignure"
    description = "Terminer le niveau 2 sans perdre un seul PV."
    hint = "Sortez du goûter aussi impeccable que votre nappe."
    extra_hint = "Terminez le niveau 2 sans perdre un seul PV."
    points = 75

    def on_level_start(self, ctx: AchievementContext, state: GameState) -> bool:
        ctx.scratch["hurt"] = False
        return False

    def on_tick(self, ctx: AchievementContext, state: GameState, events: list[Event]) -> bool:
        if any(isinstance(e, DamageDealt) and e.target_id == state.player.id for e in events):
            ctx.scratch["hurt"] = True
        return False

    def on_level_end(self, ctx: AchievementContext, state: GameState) -> bool:
        return _won(state, 2) and not ctx.scratch.get("hurt", True)


class RoyalGuard(Achievement):
    id = "royal_guard"
    name = "Garde royale"
    description = "Réussir 10 parades dans une même partie."
    hint = "Dix fois le coup arrive, dix fois il rencontre l'acier."
    extra_hint = "10 parades réussies dans une même partie."
    points = 75

    def on_tick(self, ctx: AchievementContext, state: GameState, events: list[Event]) -> bool:
        ctx.scratch["parries"] = ctx.scratch.get("parries", 0) + sum(
            1 for e in events if isinstance(e, ParrySucceeded)
        )
        return ctx.scratch["parries"] >= 10


class Riposte(Achievement):
    id = "riposte"
    name = "Riposte"
    description = f"Achever un ennemi dans les {RIPOSTE_WINDOW} ticks qui suivent une parade contre lui."
    hint = "Celui qui vient de frapper dans le vide est encore étourdi : ne lui laissez pas le temps."
    extra_hint = f"Parez un ennemi puis tuez-le dans les {RIPOSTE_WINDOW} ticks qui suivent."
    points = 50

    def on_tick(self, ctx: AchievementContext, state: GameState, events: list[Event]) -> bool:
        parried: dict[int, int] = ctx.scratch.setdefault("parried", {})
        for e in events:
            if isinstance(e, ParrySucceeded):
                parried[e.attacker_id] = state.tick
        return any(
            isinstance(e, MobKilled)
            and e.mob_id in parried
            and state.tick - parried[e.mob_id] <= RIPOSTE_WINDOW
            for e in events
        )


class SugarRain(Achievement):
    id = "sugar_rain"
    name = "Pluie de sucre"
    description = "Abattre 5 ennemis au lance-sucres dans une même partie."
    hint = "Cinq morceaux de sucre, cinq silhouettes qui tombent."
    extra_hint = "5 ennemis abattus au lance-sucres dans une même partie."
    points = 75

    def on_tick(self, ctx: AchievementContext, state: GameState, events: list[Event]) -> bool:
        ctx.scratch["kills"] = ctx.scratch.get("kills", 0) + sum(
            1 for e in events if isinstance(e, MobKilled) and e.cause == "projectile"
        )
        return ctx.scratch["kills"] >= 5


class CardSniper(Achievement):
    id = "card_sniper"
    name = "Tir à la carte"
    description = "Abattre une carte-archère au lance-sucres."
    hint = "Tirer sur celle qui tire : une carte se couche, transpercée de sucre."
    extra_hint = "Tuez une carte-archère avec un projectile (niveau 4)."
    points = 50

    def on_tick(self, ctx: AchievementContext, state: GameState, events: list[Event]) -> bool:
        return any(
            isinstance(e, MobKilled) and e.kind == "card_archer" and e.cause == "projectile"
            for e in events
        )


# ---------- la Reine ----------


class HedgehogReturn(Achievement):
    id = "hedgehog_return"
    name = "Retour à l'envoyeuse"
    description = "Parer un hérisson lancé par la Reine."
    hint = "Au croquet de la Reine, les balles ont des piquants ; renvoyez-les avec élégance."
    extra_hint = "Niveau 5 : parez un projectile (hérisson) lancé par la Reine."
    points = 50

    def on_tick(self, ctx: AchievementContext, state: GameState, events: list[Event]) -> bool:
        return state.config.level_id == BOSS_LEVEL and any(
            isinstance(e, ParrySucceeded) and e.kind == "projectile" for e in events
        )


class _BossDamageTracker(Achievement):
    """Mémorise les causes des dégâts reçus par la Reine pendant le niveau boss."""

    def on_level_start(self, ctx: AchievementContext, state: GameState) -> bool:
        boss = state.boss()
        ctx.scratch["boss_id"] = boss.id if boss else None
        ctx.scratch["causes"] = []
        return False

    def on_tick(self, ctx: AchievementContext, state: GameState, events: list[Event]) -> bool:
        boss_id = ctx.scratch.get("boss_id")
        for e in events:
            if isinstance(e, DamageDealt) and e.target_id == boss_id:
                ctx.scratch["causes"].append(e.cause)
        return False


class RiggedCroquet(_BossDamageTracker):
    id = "rigged_croquet"
    name = "Partie de croquet truquée"
    description = "Vaincre la Reine de Cœur sans jamais la frapper ni lui tirer dessus."
    hint = "La Reine ne regarde jamais où elle met les pieds ; laissez le sol régner à votre place."
    extra_hint = "Ses charges l'étourdissent sur un piège actif, et les pièges lui font double dégâts."
    points = 200

    def on_level_end(self, ctx: AchievementContext, state: GameState) -> bool:
        causes = set(ctx.scratch.get("causes", []))
        return _won(state, BOSS_LEVEL) and not causes & {"melee", "projectile"}


class KnifeIsEnough(_BossDamageTracker):
    id = "knife_is_enough"
    name = "Le couteau suffit"
    description = "Vaincre la Reine de Cœur uniquement au couteau."
    hint = "Face à la couronne, un simple couteau à beurre et beaucoup de courage."
    extra_hint = "Battez la Reine uniquement au corps-à-corps."
    points = 150

    def on_level_end(self, ctx: AchievementContext, state: GameState) -> bool:
        causes = set(ctx.scratch.get("causes", []))
        return _won(state, BOSS_LEVEL) and causes == {"melee"}


ALL_ACHIEVEMENTS: list[Achievement] = [
    DownTheRabbitHole(),
    MadTeaParty(),
    OutOfTheMist(),
    HedgeWalker(),
    QueenDefeated(),
    EndOfTheTale(),
    LateRabbit(),
    CleanCode(),
    HatCollector(),
    DrinkMe(),
    TeaTime(),
    CheshireSmile(),
    ShortestPath(),
    Tightrope(),
    MoreDeadThanAlive(),
    OffWithTheirHeads(),
    HareHunt(),
    NotAScratch(),
    RoyalGuard(),
    Riposte(),
    SugarRain(),
    CardSniper(),
    HedgehogReturn(),
    RiggedCroquet(),
    KnifeIsEnough(),
]
