Unofficial Aston Villa fan site for a non-technical owner who mostly uses a phone.
- After each match, add it to the top of `MATCHES` in `public/data.js` (goals, stats, links to the official gallery) and take it out of `FIX`. The feed fills in goals, stats and who played by itself within an hour or so; `men` (shirt numbers) is only needed if it doesn't.
- A new signing from a new country needs a flag in `public/flags.js`.
- Never copy photos from other sites. Link to them, or let them show through the site's own embed (`public/embed.js` lists the sites allowed).
- Posting needs an account. Passwords are stretched in the browser and only the result is sent: keep it that way.
- Edit `public/data.js` for squad stats, fixtures and past matches; `PH`, `START`, `LM` in `public/app.js` and `#v-match` in `public/index.html` for the tactics page.
- Use sourced facts only. Say when positions are sketched. No club badge or player photos.
- Escape or use textContent for anything fans or the data feed supply.
- Run `npm test` before pushing. Pushing to the main branch puts it live.
- Never commit keys or passwords.
