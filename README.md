# Claret and Blue Corner

Unofficial Aston Villa fan site. It runs on Cloudflare Workers with a D1 database, and needs no build step.

## Put it online

1. Put these files in a GitHub repository.
2. In Cloudflare, go to Workers & Pages, create an application, and import the repository. Leave the build command empty and use `npx wrangler deploy` as the deploy command. The database is created on the first deploy.
3. Open the new Worker's settings and add these under Variables and Secrets, as **secrets**:
   - `ADMIN_KEY`: your owner password, at least 12 characters. Use one you don't use anywhere else.
   - `SPORTMONKS_TOKEN`: your Sportmonks key. Leave it out until you have one.
4. Open the site, choose **Owner sign-in** at the bottom, and sign in. **Check now** tells you whether Sportmonks works and includes the ball.

Every change pushed to the main branch goes live by itself.

## Where things are

| File | What it's for |
|---|---|
| `public/data.js` | Squad and stats, fixtures, past matches and their picture links |
| `public/embed.js` | Which sites people can share links from |
| `public/index.html` | Page layout, news, styles, tactics text |
| `public/app.js` | How the pages work, tactics phases (`PH`) |
| `src/worker.js` | Accounts, board, chat, pictures, predictions, owner tools |
| `src/feed.js` | Sportmonks live data |
| `wrangler.jsonc` | Cloudflare settings, and `BOARD_MODE` (`approve` or `open`) |

Run the tests with `npm test` (Node 22.5 or later).

## Good to know

- Never put a password or key in these files.
- The site works without Sportmonks. The owner can then update the score and move the ball by hand on the Live page.
- The Sportmonks code follows their public docs and is tested with made-up data. Use **Check now** and watch one real match before relying on it.
- Fixtures and results refresh hourly from Sportmonks for the leagues in your plan. Player stats, news and tactics are edited by hand.
