"""Enregistrement des parties et classement des équipes.

Le but du jeu est de débloquer les 25 succès. Ordre du classement :
    1. nombre de succès débloqués
    2. départage : qui a atteint ce nombre en premier (date du dernier succès)
    3. puis niveau le plus haut gagné, puis meilleur score de campagne
"""

from __future__ import annotations

from typing import Any

from wonderland.persistence import Database
from wonderland.runs.listeners import RunListener
from wonderland.runs.models import RunInfo
from wonderland.services.achievements import AchievementService
from wonderland.teams import TeamRegistry

INFINITY = float("inf")


class RunRecorder(RunListener):
    """Sauvegarde chaque partie terminée. À abonner APRÈS le score et les succès."""

    def __init__(self, db: Database) -> None:
        self.db = db

    def on_run_end(self, run: RunInfo) -> None:
        self.db.save_run(run)


def leaderboard(
    db: Database, teams: TeamRegistry, achievements: AchievementService
) -> list[dict[str, Any]]:
    total = len(achievements.achievements)
    rows = []
    for team in teams.all():
        runs = db.runs_for_team(team.id)
        max_level = 0
        for run in runs:
            max_level = max([max_level, *run["levels_completed"]])
        campaign_scores = [r["score"] for r in runs if r["mode"] == "campaign"]
        unlocked = db.unlocked_achievements(team.id)
        rows.append(
            {
                "team_id": team.id,
                "team": team.name,
                "achievements": len(unlocked),
                "achievements_total": total,
                "last_unlock_at": max(unlocked.values()) if unlocked else None,
                "achievement_points": achievements.points(team.id),
                "max_level": max_level,
                "best_campaign_score": max(campaign_scores, default=0),
                "runs": len(runs),
            }
        )
    rows.sort(
        key=lambda r: (
            -r["achievements"],
            r["last_unlock_at"] or INFINITY,
            -r["max_level"],
            -r["best_campaign_score"],
        )
    )
    for rank, row in enumerate(rows, start=1):
        row["rank"] = rank
    return rows
