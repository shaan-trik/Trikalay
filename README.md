# Trikalay

Gyan, Yog and Charya: follow, customise and track your sadhana. Made to live at trikalay.shaantrik.com.

One Node.js app: an Express server (`server/`) that gives the API under `/api` and serves the built React site (`client/`).

## Run it

```sh
npm install
npm run build
npm start            # http://localhost:3000
```

While working: `npm run dev` for the server and `npm run dev:client` for the site with live reload. `npm test` runs the server tests.

## Keys

Keys live only in environment variables, never in this repository. `.env.example` lists their names. Copy it to `.env` for local work; on the live site they are set in Hostinger.

## Hostinger settings

| Setting | Value |
| --- | --- |
| Framework | Express |
| Node version | 22 |
| Build script | `build` |
| Entry file | `server/index.js` |
| Output directory | leave empty |

`/api/health` shows whether the site and its database are up.

## Phases

1. Skeleton live
2. Account: email and Google sign-in, switch and delete account
3. Gyan, Yog and Charya
4. Onboarding and You
5. Admin: verification requests, uploads, import from Tri
6. Polish, then Android
