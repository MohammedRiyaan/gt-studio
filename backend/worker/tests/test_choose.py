"""Tests for choosing the media of a YouTube video. The last one asks the real planner in backend/video/."""

import json
import random
import subprocess
from pathlib import Path

from choose import PHOTO_TIME, ROOM, Item, choose, total_time

PLAN = Path(__file__).resolve().parents[2] / "video" / "src" / "youtube" / "plan.mjs"


def photos(count: int) -> list[Item]:
    return [Item(f"p{i:03}.jpg", Path(f"p{i:03}.jpg"), sharpness=50) for i in range(count)]


def clips(count: int, pieces: int = 2, length: float = 8) -> list[Item]:
    return [
        Item(f"c{i:02}.mp4", Path(f"c{i:02}-{piece}.mp4"), 50 + piece, length - 0.7)
        for i in range(count)
        for piece in range(pieces)
    ]


def test_everything_is_used_if_it_fits():
    media = photos(20), clips(10)
    assert len(choose(*media)) == 40


def test_the_largest_upload_fits():
    chosen = choose(photos(200), clips(50))
    assert ROOM - 10 < total_time(chosen) <= ROOM
    # About half of the time for each
    assert 130 < total_time([item for item in chosen if item.source.startswith("c")]) <= ROOM / 2


def test_photos_get_the_time_that_clips_do_not_need():
    chosen = choose(photos(200), clips(2))
    assert len(chosen) == 4 + int((ROOM - 4 * 7.3) / PHOTO_TIME)


def test_clips_get_the_time_that_photos_do_not_need():
    assert len(choose(photos(10), clips(50))) == 10 + int((ROOM - 10 * PHOTO_TIME) / 7.3)


def test_every_clip_gets_one_piece_before_any_gets_two():
    chosen = [item for item in choose(photos(200), clips(12)) if item.source.startswith("c")]
    assert len({item.source for item in chosen}) == 12
    assert len(chosen) > 12
    # The only piece of a clip is its sharpest one
    single = [item for item in chosen if [other.source for other in chosen].count(item.source) == 1]
    assert all(item.sharpness == 51 for item in single)


def test_the_choice_is_sharp_and_covers_the_whole_event():
    many = photos(200)
    for item in many[::10]:
        item.sharpness = 90
    chosen = choose(many, [])
    numbers = [int(item.source[1:4]) for item in chosen]
    assert set(range(0, 200, 10)) <= set(numbers)  # all the sharpest ones
    assert max(later - earlier for earlier, later in zip([0, *numbers], [*numbers, 199], strict=True)) <= 10  # no hole


def test_spare_pieces_are_only_used_if_the_video_would_be_too_short():
    # 8 clips fill the 2 minutes with 2 pieces each, 5 clips can't
    assert len(choose([], clips(8, pieces=4))) == 16
    few = choose([], clips(5, pieces=4))
    assert len(few) == 16  # 16 x 7.3 s are just enough
    assert len([item for item in few if item.sharpness >= 52]) == 10  # the two sharpest of every clip are in it
    # Photos fill the time first
    assert len(choose(photos(9), clips(3, pieces=4))) == 9 + 6


def test_nothing_in_nothing_out():
    assert choose([], []) == []


def test_the_planner_accepts_every_choice():
    """300 random events. The planner must never say "too much", and the video must last 2 to 5 minutes."""
    dice = random.Random(8)
    events = []
    for _ in range(300):
        many_photos, many_clips = dice.choice([5, 40, 200]), dice.choice([0, 10, 50])
        good = photos(dice.randint(0, many_photos)), []
        for i in range(dice.randint(0, many_clips)):
            for piece in range(dice.randint(1, 4)):
                length = dice.randint(90, 240) / 30
                good[1].append(Item(f"c{i}", Path(f"c{i}-{piece}.mp4"), dice.random(), length - 0.7))
        items = []
        for item in choose(*good):
            width, height = dice.choice([(1920, 1080), (1080, 1920), (1600, 1200), (1200, 1600), (1000, 1000)])
            shape = {"width": width, "height": height}
            is_photo = item.source.startswith("p")
            items.append(
                {"type": "photo"} | shape if is_photo else {"type": "clip", "duration": item.time + 0.7} | shape
            )
        dice.shuffle(items)
        events.append(items)

    script = f"""
        import {{ planVideo }} from {json.dumps(PLAN.as_uri())};
        import {{ readFileSync }} from "node:fs";
        const plan = (items) => {{
            try {{ return planVideo(items).total; }} catch (error) {{ return error.message; }}
        }};
        console.log(JSON.stringify(JSON.parse(readFileSync(0, "utf8")).map(plan)));
    """
    command = ["node", "--input-type=module", "-e", script]
    done = subprocess.run(command, input=json.dumps(events), capture_output=True, encoding="utf-8", check=True)
    results = json.loads(done.stdout)

    made = [result for result in results if not isinstance(result, str)]
    assert len(made) > 150  # the others are tiny events
    assert all(120 <= length <= 300 for length in made)
    for items, result in zip(events, results, strict=True):
        if isinstance(result, str):
            most = sum(8 if item["type"] == "photo" else item["duration"] - 0.7 for item in items)
            assert "too little media" in result and most < 111  # really too little
