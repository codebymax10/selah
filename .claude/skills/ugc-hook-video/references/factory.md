# The factory — batch-producing videos from asset pools

`scripts/factory.py` turns a folder of CSVs into finished videos. It exists so an account can
post daily without a human assembling each video by hand.

```bash
python3 scripts/factory.py <factory-dir> --count 2 [--dry-run]
```

Always `--dry-run` first. It prints the combinations it would pick without spending anything.

## The layout

```
factory/
  clips.csv        hook footage, one row per clip
  recordings.csv   screen recordings, with cut points and a privacy gate
  lines.csv        hook captions, each belonging to a recording
  log.csv          what got built, and later what it did
  queue/<date>/    output, for review before posting
```

Assets live in `../hooks/<character>/` relative to the factory dir; `clips.csv` paths are
relative to that.

## Why lines belong to recordings

The one rule that shapes the whole design: **a hook line and a screen recording are semantically
coupled.** The hook is a promise and the demo is the payment, so `"the thing i was too embarrassed
to ask my pastor…"` only works over a recording where something embarrassing gets typed. Put it
over a "how do I start reading the Bible" demo and it bounces.

The **clip is free** — hook footage is empty by design, so one clip fits any line. This is why the
combinatorics are generous: 10 recordings × 4 lines each × 18 clips is ~720 videos before anything
repeats.

`lines.csv` therefore has a `recording_id`. Clips are chosen at build time.

## Selection rules

- **Privacy gate.** A recording whose `privacy` column is not exactly `OK` is never built from.
  This is the one thing a human must clear, and it is per-recording, not per-video — clear ten
  recordings once and the daily job runs clean for months.
- **Lines are single-use.** `used_on` gets stamped after a successful build. Never reused.
- **Recording cooldown**, 7 days. Stops the same demo footage appearing twice in a week.
- **Character rotation**, last 2 runs. Prevents three hoodie-girl videos in a row.
- **Register matching.** A `heavy` line will not be put under a warm, smiling clip, and vice
  versa. The map is in the script; `neutral` is the permissive middle.

Assets are only marked spent *after* a successful build, so a crash mid-run doesn't burn a line.

## Column reference

**clips.csv** — `id, file, character, register, notes`
`register` is one of `warm`, `neutral`, `heavy`. It cannot be auto-detected; set it when you add
the clip. Keep one or two `heavy` clips per character for grief and doubt lines.

**recordings.csv** — `id, file, topic, category, submit_s, answer_s, end_s, privacy, notes`
`submit_s` is when the query is sent, `answer_s` when the response finishes rendering. These get
measured once on intake and reused — the build speed-ramps 9× between them. `privacy` is `OK` or
anything else (use the cell to describe the leak).

**lines.csv** — `id, recording_id, mechanic, register, line1, line2, used_on`
`mechanic` is `shame`, `revelation`, `objection` or `incumbent` — see `hook-mechanics.md`. Logged
per build so you can eventually tell which mechanic your audience responds to.

**log.csv** — `date, output, clip_id, line_id, recording_id, character, mechanic, posted, views`
Fill `views` in by hand after posting. Once there's a few weeks of it, the mechanic and character
columns tell you what's working, and selection can be weighted toward winners instead of random.

## Adding assets

**A new recording** needs intake, not just a row: measure the submit and answer timestamps, and
run a privacy sweep (OCR the frames — see `assembly.md`). Then write the row with `privacy=OK` or
a description of what leaked. Then write 3–5 lines against what that demo actually shows, all
matched to its emotional category.

**New clips** just need a row. Use `hook-clips-from-image` to batch them.

## What it deliberately does not do

**Post.** Output lands in `queue/<date>/` for review. An AI-generated creator posting unattended
to a real account means a bad clip or a missed privacy leak goes public before anyone sees it.
Flip this on only once the output has been reliably good for a couple of weeks.

**Write hook lines.** Selection is mechanical; writing is not. Lines have to be written against a
specific demo by someone who has seen it.
