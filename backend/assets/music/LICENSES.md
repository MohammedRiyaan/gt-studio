# Music

Every track used in a video is listed here. A track goes into this public repo only if its licence allows re-sharing
the file (CC0 or CC BY).

| File | Title and artist | Source | Licence | Checked |
|---|---|---|---|---|
| `fresh-lift.mp3` | Fresh Lift © 2016 by Shane Ivers (Silverman Sound Studios) | https://www.silvermansound.com/free-music/fresh-lift | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 23 Dec 2026 |
| `carefree.mp3` | Carefree by Kevin MacLeod (incompetech.com) | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Carefree.mp3 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 26 Dec 2026 |
| `life-of-riley.mp3` | Life of Riley by Kevin MacLeod (incompetech.com) | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Life%20of%20Riley.mp3 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 26 Dec 2026 |
| `inspired.mp3` | Inspired by Kevin MacLeod (incompetech.com) | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Inspired.mp3 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 26 Dec 2026 |
| `dreamer.mp3` | Dreamer by Kevin MacLeod (incompetech.com) | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Dreamer.mp3 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 26 Dec 2026 |
| `wholesome.mp3` | Wholesome by Kevin MacLeod (incompetech.com) | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Wholesome.mp3 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 26 Dec 2026 |

**Repeating Fresh Lift in long videos.** It has 125 beats a minute, and its quiet ending starts at 215.04 s. A longer video
jumps from there back to 15.36 s, which is exactly on the beat. In a manifest: `"start": 11.8, "repeatFrom": 15.36,
"repeatTo": 215.04`.

**The other tracks** begin at 0 and also repeat exactly on the beat, a whole number of bars earlier:

| Track | Jumps from | Back to | Bars |
|---|---|---|---|
| Carefree | 154.64 s | 34.64 s | 48 |
| Life of Riley | 211.875 s | 23.64 s | 80 |
| Inspired | 193.42 s | 49.42 s | 72 |
| Dreamer | 186.1 s | 70.9 s | 48 |
| Wholesome | 326.266 s | 26.26 s | 160 |

The files are the original downloads. In the videos they are shortened, their loudness is adjusted and they fade in and
out. `frontend/public/music/` has 25 seconds of each track, changed in the same way, for listening on the website.

## Credit

**Fresh Lift.** Put this line in the description of every YouTube video and post that uses it. The artist asks for it, and
says YouTube needs it to avoid copyright claims:

> Music: Fresh Lift by Shane Ivers - https://www.silvermansound.com

**The five tracks by Kevin MacLeod.** The licence asks for the title, the artist and the licence:

> Music: "Carefree" by Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 - https://creativecommons.org/licenses/by/4.0/

The website shows the right line next to each approved video (`frontend/src/lib/render-rules.ts`). Since 27 December 2026
the videos themselves no longer name the music, so this line is the only credit: never post a video without it.
