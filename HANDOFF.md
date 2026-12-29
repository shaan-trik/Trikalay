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

## Left, in this order
1. The rest of Matra-baddha: `mjobs`.
2. Kapalbhati, Bhastrika, Pranoday, Even breath: `fjobs`.
3. Naag Swas, 108 more speeds and rests: `naag swas/list.txt`. These are whole files, not joined. It needs the live pack: `Naag Swas sketch/app-pack.zip` with `engine.js` from `Sound cracking 28 Dec/engines to send/naag/`. No finished one yet.
4. Check each kind in the real player, and measure some joins with `clicks.py`.
5. Mark all recordings: `node tools/recordings.mjs mark <folder>`. No breath recording is marked in `server/recorded.json` yet, so nothing uses them.
6. Add the breaths to the README, open a pull request, and ask Shaan for "go live".
7. Later: own unusual numbers, made once on the phone and kept there.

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
