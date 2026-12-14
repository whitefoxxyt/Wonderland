"""Le bot parfait débloque les 25 succès (hors croquet truqué, aléatoire sur la carte actuelle)."""

from __future__ import annotations

import sys

from conftest import ROOT

sys.path.insert(0, str(ROOT / "tools"))
sys.path.insert(0, str(ROOT / "sdk" / "python"))

import perfect_run
from wonderland_sdk import _safe_decide


def test_perfect_bot_unlocks_every_achievement():
    unlocked = perfect_run.run_all(perfect_run.LocalRunner(), attempts=3)
    from wonderland.services.achievements import ALL_ACHIEVEMENTS

    missing = {a.id for a in ALL_ACHIEVEMENTS} - unlocked
    assert missing <= {"rigged_croquet"}, missing


def test_sdk_accepts_action_with_note():
    assert _safe_decide(lambda obs: ("WAIT", "pourquoi"), {}) == ("WAIT", "pourquoi")
    assert _safe_decide(lambda obs: "WAIT", {}) == ("WAIT", None)
    assert _safe_decide(lambda obs: 1 / 0, {})[0] == "WAIT"
