"""Loads the LabMind question bank (data/lab_questions.csv)."""
import csv
from dataclasses import dataclass
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"


@dataclass(frozen=True)
class Item:
    item_id: str
    device: str
    question: str
    steps: tuple
    difficulty: int
    policy_ids: tuple
    safety_critical_step: int  # -1 if none

    @property
    def n_steps(self):
        return len(self.steps)


def load_items(path=DATA / "lab_questions.csv"):
    items = []
    with open(path, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            items.append(Item(r["item_id"], r["device"], r["question"],
                              tuple(s.strip() for s in r["steps"].split("|")),
                              int(r["difficulty"]), tuple(r["policy_ids"].split(";")),
                              int(r["safety_critical_step"])))
    return items
