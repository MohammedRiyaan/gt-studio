"""Writes report.json: the result and the reason for every photo and clip of one run."""

import json
from dataclasses import asdict
from pathlib import Path


def write_report(file: Path, limits: dict, photos: list = (), clips: list = ()) -> None:
    """The lists hold PhotoResults (from filters.py) and ClipResults (from clips.py)."""
    everything = [*photos, *clips]
    kept = sum(item.result == "kept" for item in everything)
    report = {
        "kept": kept,
        "removed": len(everything) - kept,
        "limits": limits,
        "photos": [asdict(photo) for photo in photos],
        "clips": [asdict(clip) for clip in clips],
    }
    file.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
