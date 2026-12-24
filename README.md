# Trikalay

Gyan, Yog and Charya: follow, customise and track your sadhana. Made to live at trikalay.com.

One Node.js app: an Express server (`server/`) that gives the API under `/api` and serves the built React site (`client/`).

## Run it

```sh
npm install
npm run build
npm start            # http://localhost:3000
```

While working: `npm run dev` for the server and `npm run dev:client` for the site with live reload. `npm test` runs the server tests.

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

## Phases

1. Skeleton live
2. Account: email and Google sign-in, switch and delete account
3. Gyan, Yog and Charya
4. Onboarding and You
5. Admin: verification requests, uploads, import from Tri
6. Polish, then Android
