"""Chooses which photos and clip pieces go into a YouTube video, so that it never gets longer than 5 minutes.

backend/video/src/youtube/plan.mjs decides the exact times. It can show a photo for 3 to 8 seconds, so if there are
few of them, they simply stay longer. It also gives the message when there is too little for 2 minutes.
"""

from dataclasses import dataclass
from pathlib import Path

ROOM = 290  # seconds for photos and clips: 5 minutes without the opening (4 s) and the ending (6 s)
PHOTO_TIME = 3.5  # seconds per photo. One alone gets more, but photos that share a scene get less

ENOUGH = 110  # seconds for photos and clips in the shortest video: 2 minutes without the opening and the ending
LONGEST_PHOTO = 8  # seconds
NORMAL_PIECES = 2  # per clip. More of them look repetitive, so they are only used if there is too little else


@dataclass
class Item:
    """One good photo, or one piece of a clip."""

    source: str  # the name of the original file
    file: Path  # the prepared copy
    sharpness: float
    time: float = PHOTO_TIME  # how many seconds of the video it needs


def choose(photos: list[Item], clips: list[Item]) -> list[Item]:
    """Gives back the items to use. If all of them fit, that is everything but the spare pieces of clips."""
    clips = without_spare_pieces(clips, ENOUGH - len(photos) * LONGEST_PHOTO)

    # Photos and clips get half of the video each. What one of them doesn't need, the other one can have.
    room_for_clips = max(ROOM / 2, ROOM - total_time(photos))
    chosen_clips = as_many_as_fit(clips, room_for_clips)
    chosen_photos = as_many_as_fit(photos, ROOM - total_time(chosen_clips))
    return chosen_photos + chosen_clips


def without_spare_pieces(clips: list[Item], needed: float) -> list[Item]:
    """Keeps the sharpest pieces of every clip, and spare ones only until the clips fill the needed seconds."""
    sharpest_first = sorted(clips, key=lambda item: item.sharpness, reverse=True)
    normal, spare, count = [], [], {}
    for item in sharpest_first:
        count[item.source] = count.get(item.source, 0) + 1
        (normal if count[item.source] <= NORMAL_PIECES else spare).append(item)
    while spare and total_time(normal) < needed:
        normal.append(spare.pop(0))
    return [item for item in clips if item in normal]


def total_time(items: list[Item]) -> float:
    return sum(item.time for item in items)


def as_many_as_fit(items: list[Item], room: float) -> list[Item]:
    count = len(items)
    while total_time(chosen := pick(items, count)) > room:
        count -= 1
    return chosen


def pick(items: list[Item], count: int) -> list[Item]:
    """Picks this many items. Every clip gets its best piece in before any clip gets a second one."""
    best = {}
    for item in items:
        if item.source not in best or item.sharpness > best[item.source].sharpness:
            best[item.source] = item
    first = list(best.values())
    if count <= len(first):
        return spread(first, count)
    others = [item for item in items if item is not best[item.source]]
    return first + spread(others, count - len(first))


def spread(items: list[Item], count: int) -> list[Item]:
    """Divides the items into equal groups and takes the sharpest of each, so no part of the event is missing."""
    edges = [i * len(items) // count for i in range(count + 1)] if count else []
    groups = [items[start:end] for start, end in zip(edges, edges[1:], strict=False)]
    return [max(group, key=lambda item: item.sharpness) for group in groups]
