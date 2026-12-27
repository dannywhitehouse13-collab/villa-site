# Claret and Blue Corner

Unofficial Aston Villa fan site. It runs on Cloudflare Workers with a D1 database, and needs no build step.

## Put it online

1. Put these files in a GitHub repository.
2. In Cloudflare, go to Workers & Pages, create an application, and import the repository. Leave the build command empty and use `npx wrangler deploy` as the deploy command. The database is created on the first deploy.
3. Open the new Worker's settings and add these under Variables and Secrets, as **secrets**:
   - `ADMIN_KEY`: your owner password, at least 12 characters. Use one you don't use anywhere else.
   - `APISPORTS_KEY`: your API-Sports (API-Football) key. Leave it out until you have one. Live matches need a paid plan, as the free one only covers old seasons.
4. Open the site, choose **Owner sign-in** at the bottom, and sign in. **Check now** tells you whether the API-Sports key works and covers this season.

Every change pushed to the main branch goes live by itself.

## Where things are

| File | What it's for |
|---|---|
| `public/data.js` | Squad and stats, fixtures, past matches and their picture links |
| `public/embed.js` | Which sites people can share links from |
| `public/index.html` | Page layout, news, styles, tactics text |
| `public/app.js` | How the pages work, tactics phases (`PH`) |
| `public/social.js` | Villa chat: the feed, fan pages, hashtags, following, alerts |
| `src/mod.js`, `public/mod.js` | Moderation tools and the owner's profile |
| `src/worker.js` | Accounts, Villa chat, match chat, pictures, predictions, owner tools |
| `public/style.css` | Colours, sizes and layout |
| `src/fans.js` | Prediction league scoring and the player of the match vote |
| `public/manifest.json`, `public/sw.js` | Lets phones install the site as an app. Add new files to `FILES` in `sw.js` |
| `public/theme.js` | Remembers light or dark mode |
| `public/flags.js` | Squad list flags |
| `src/feed.js` | API-Sports live data |
| `wrangler.jsonc` | Cloudflare settings, and `BOARD_MODE` (`approve` or `open`) |

Run the tests with `npm test` (Node 22.5 or later).

## Good to know

- Never put a password or key in these files.
- The site works without API-Sports. The owner can then update the score by hand on the Live page. The ball is always moved by hand.
- The API-Sports code is tested with made-up data. Use **Check now** and watch one real match before relying on it.
- API-Sports sometimes answers "Too many requests" because Cloudflare's addresses are shared with other sites. The site tries again up to three times. `feedok` and `feedbusy` in the `kv` table count answers and refusals. If refusals are common, send these requests through a server with its own fixed address.
- Fixtures and results refresh hourly from API-Sports. Player stats, news and tactics are edited by hand.
