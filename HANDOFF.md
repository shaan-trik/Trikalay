# Handoff: breathing practices as finished recordings (29 December 2026)

Goal: a weak phone only plays a finished file and mixes nothing. The sound, the ball animation and all choices stay as they are.
Shaan tried Nadi Shodhan on a phone and said it is good (22:07 UTC). The others are made the same way.
**Nothing goes live (merge, deploy, sending files) without Shaan's own word.** This branch is not merged and has no pull request.

## Done
- `shared/joined.js`: the names (`TRACKS`, `trackOf`, `readTrack`) and the joining, for Nadi Shodhan, Matra-baddha, Even breath, Kapalbhati, Bhastrika and Pranoday. Tests: `shared/test/joined.test.js`.
- `server/journeys.js`: `serveBreath`, at `/media/breath/<name>`, joins the stretches from any byte on. It answers 404 if a stretch is missing, and then the phone mixes the sound as before.
- `client/src/lib/journey.js` (`breathTrack`), `lib/sitting.js` (`tracks`), `yog/Sit.jsx`, `yog/warm.js`: the player uses them.
- `tools/recordings.mjs` also takes names with half seconds, for Naag Swas.
- All 33 recordings of Nadi Shodhan are made (counts 4 to 20, 15 rests, the ending). Checked in the real player: words, ball, sets, pause, slow internet, missing recording.
- Tried by measure, no click where they join: Kapalbhati (3 rounds of 30) and Even breath (4 and 4, two sets of 12).

## Done on 29-30 December (the trikalay channel)
- Every breath recording is made, 426 in all, and marked in `server/recorded.json`: Nadi Shodhan 33 (remade with the same maker, since its first zip could not be fetched), Matra-baddha 33, Kapalbhati, Bhastrika, Pranoday and Even breath 252, Naag Swas 108 more speeds and rests.
- Joins measured with `clicks.py`: no click. Every name in `TRACKS` has all its stretches.
- Checked in the real player on two try pages (Matra-baddha, and the fast breaths with Even breath).
- The exact files are in the trikalay channel's project files, folder `breath recordings`, as zips. The 42 older ones are in the Trikalay project's `other breaths so far, exact files.zip`. Mark and send from one local folder that holds all of them.

## Left
1. Shaan's ear on the try pages, and his "go live".
2. Check the hosting's free space (about 1.9 GB of new recordings), then go live as below.
3. Later: own unusual numbers, made once on the phone and kept there.

## Making and joining
Everything lies in the project files, folder `Breath recordings 29 Dec` (makers in `maker/`, finished files in the zips). The paths in the scripts are `/home/user/br`, `/home/user/nag` and `/home/user/trikalay`. They need Chrome, Playwright and ffmpeg.
- `rend.cjs` makes Nadi Shodhan and Matra-baddha, `rend2.cjs` the others. One job a line: `xargs -a mjobs -d '\n' -P 3 -I{} bash one2.sh "{}"`, and `fjobs` with `one3.sh`. A file that is there already is skipped. Not more than 3 or 4 at once.
- 160 kbit steady rate, so each frame is 480 bytes, and joining is putting frames in a row. Never encode them again.
- `node jn.mjs even-4x4-30-12.12 out.mp3` joins one as the server does and prints where the joins are. `python3 clicks.py out.mp3 <times>` measures them.
- Unpack the zips to a local folder and mark and send from there: the shared folder changes loose mp3 files.

## Going live, only after Shaan's yes
1. Build from the newest `main` and check that the live site is that same `main`, so nothing unapproved goes out.
2. Merge, then start a Node.js build of the new `main` on the hosting (Node 22, `npm run build`, entry `server/index.js`).
3. At once send the new recordings. `tools/recordings.mjs send` needs every marked recording in one local folder, old ones too. Otherwise send only the new pieces, by `PUT /api/journeys/<sha256 of the piece>`, 3 MB each. A 404 means the site has it already.
4. Check the hosting has room: Nadi Shodhan alone is about 470 MB.

The other work (board, ideas, what waits for Shaan's try) is in the project memory and on the Trikalay board.
