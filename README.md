# Trikalay

A home for daily sadhana in three paths: Gyan, Yog and Charya. Each has Abhyas, Customise, Track and Browse. Made to live at trikalay.com.

One Node.js app: an Express server (`server/`) that gives the API under `/api` and serves the built React site (`client/`). Logic that both sides need, such as the three prahars, breath timing and scores, is in `shared/`.

## Run it

```sh
npm install
npm run build
npm start            # http://localhost:3000
```

While working: `npm run dev` for the server and `npm run dev:client` for the site with live reload. `npm test` runs the tests. Those that need a database run only when one is given, and use their own database that is deleted afterwards: `TEST_MONGODB_URI=mongodb://localhost:27017 npm test`.

## Keys

Keys live only in environment variables, never in this repository. `.env.example` lists their names. Copy it to `.env` for local work; on the live site they are set in Hostinger. If Hostinger's page will not save them, put them in a file named `trikalay.env` in the hosting account's home folder (outside `public_html`) and restart the app.

## Hostinger settings

| Setting | Value |
| --- | --- |
| Framework | Express |
| Node version | 22 |
| Build script | `build` |
| Entry file | `server/index.js` |
| Output directory | leave empty |

`/api/health` shows whether the site and its database are up.

## Accounts

People sign in with Firebase (email or Google). The server checks each sign-in against Google's public keys, so no Firebase service-account key is needed.

1. In the [Firebase console](https://console.firebase.google.com), create a project and add a Web app to it.
2. Authentication > Sign-in method: turn on Email/Password and Google.
3. Authentication > Settings > Authorized domains: add `trikalay.com` and `www.trikalay.com`.
4. Set `FIREBASE_PROJECT_ID`, `FIREBASE_API_KEY` and `MONGODB_URI` in Hostinger. Until the two Firebase values are set, signing in stays closed.

Deleting an account removes it from Firebase and from our database (`deleteUser` in `server/users.js`). Any new collection that holds personal data must be removed there too.

## Content and admins

Everything in Browse is written on the site itself, in Browse: audio with slides, readings, practices and sets of rules. An admin turns on Admin mode under You, and each shelf can then be added to, changed, put in order, hidden or deleted. A practice has the same settings a person has for their own, can be tried before it is posted, and can wait as a draft that only admins see. What people already added to their day stays as it was. Something deleted is kept for 30 days on the server. Each item is open to everyone or only to S-Turn Samayans. Others see a Samayan item's name with a lock, and nothing of what is inside. They ask to upgrade with their name, S-Turn email and batch, and an admin approves them under Admin > Requests.

- `ADMIN_EMAILS` names the first admins, separated by commas. The email has to be confirmed. They can add other admins on the site.
- `MAIL_USER` and `MAIL_PASSWORD` (a Gmail address and its app password) let the site email the admins when someone asks to upgrade. `MAIL_TO` sends it somewhere other than `ADMIN_EMAILS`. Without them the requests only wait in Admin.
- Uploads are kept in `MEDIA_DIR`, by default `~/trikalay-media`, outside the deployed folder so that a new deploy never removes them. Links to them are signed and expire.
- A person's own recordings and music are kept there too, up to 500 MB each. Only that person can list, play or delete them, and they go when the account goes.
- A small first library is added once, to an empty database.
- Guru Poojan, Shakti Darshan, Udaya Dhyan, Bhootshuddhi and Matrika Nyas are worlds of their own: sound, figures and voice are played from one score. Those files are for S-Turn Samayans, so they are not in this repository. They are kept in `MEDIA_DIR/journeys`, and `server/journeys.json` holds the SHA-256 of each. While one is missing, `PUT /api/journeys/<sha256>` takes in exactly that file and nothing else; when all are there, the practices are added to Browse once. The last two have a folder of their own, `bodies/`, so new files for them never close the others. Where there is a voice it guides from the start, and a person's choice of the sound alone is remembered.
- Private text, such as the rules of Samay, never goes in this repository. It is brought in through Charya > Browse > Add rules > Fill from a file, with Admin mode on.

## Phases

1. Skeleton live
2. Account: email and Google sign-in, switch and delete account
3. The whole website: Home, Gyan, Yog, Charya, You, Admin
4. Android app, with alarms
5. Desktop app

## Sound that stays clean on a weak phone

A phone cannot always mix many sounds at the very moment they are heard. So nothing heavy is mixed while it is heard, and every new practice goes the same way:

- A dharana (`shared/journeys.js`) is heard as a finished recording that comes in while it plays (`client/src/lib/journey.js`). The recordings are made outside of this repository. `node tools/recordings.mjs mark <folder>` writes their marks in `server/recorded.json`, and once that is live, `node tools/recordings.mjs send <folder> <site>` sends them. Make one for each length that `nearest` in `shared/journeys.js` gives.
- A counted or fast breath (Nadi Shodhan, Matra-baddha, Even breath, Kapalbhati, Bhastrika, Pranoday) is a finished recording too, for any number of breaths and sets. Of each count there is one stretch of sixteen breaths, and the rests and the ending are stretches of their own. The server joins them at `/media/breath/<name>` (`shared/joined.js`, `serveBreath` in `server/journeys.js`), just before a breath in, where it is almost silent. The stretches are mp3 at a steady 160 kbit, so joining is only putting frames in a row: never encode them again. Their names are in `TRACKS` in `shared/joined.js`, and they are marked and sent like the dharanas.
- Naag Swas with another speed or rest is a whole finished recording of its own (`naag-<in>-<out>-<reps>-<rounds>-<rest>-<voice>`).
- Everything else, and a count or length that has no recording yet, is mixed ahead of time on the phone (`client/src/lib/ahead.js`). A new design needs nothing for that.
