# Ribbon

Gift planning for Emeka, Dube and Chioma: wish lists, surprises the recipient can't see, budgets, who owes whom, and reminders.

- **App:** https://thatdudedube.github.io/ribbon/
- **Try it without an account:** add `?demo` to the address. It runs on made-up data in the browser and saves nothing.
- **What changed in the redesign, with before and after screenshots:** [docs/redesign](docs/redesign/README.md)

## What's here

| Folder | What it is |
|---|---|
| `web/` | The app. Plain HTML, CSS and ES modules with no build step, deployed to GitHub Pages. |
| `web/js/logic.js` | The rules: who can see what, budgets, carry-over, who owes whom. No screen code, so it is unit tested. |
| `web/js/questions.js` | Quick questions about taste: the question bank, who is asked what and when, and who sees an answer. Also unit tested. |
| `web/demo.js` | The stand-in backend and sample data used by `?demo`. |
| `functions/` | Firebase Cloud Functions: sign-up check, gift ideas from Claude, link previews, reminders, access keys, the extension's API and the MCP server. |
| `extension/` | The Chrome extension for adding a product from any shop. See [its README](extension/README.md). |
| `tests/` | Unit tests (`node --test`). |
| `dev/` | Local tools: a static server, browser checks, and the screenshot scripts. |
| `firestore.rules`, `storage.rules` | Only the three members can read or change anything. |

## Run it

```
npm start            # serves web/ at http://localhost:4173  (open /?demo)
npm run before       # the app as it was before the redesign, at http://localhost:4174/?demo
npm test             # unit tests
npm run e2e          # browser checks on the demo data (needs Playwright and Chromium)
npm run e2e:extension
npm run a11y         # WCAG 2.1 AA audit of the main screens, light and dark
npm run shots        # screenshots of every screen → docs/redesign/after
```

## Deploy

Every push to `main` runs `.github/workflows/deploy.yml`: tests, then the backend (rules and functions) and the site.

Secrets (Settings → Secrets and variables → Actions): `FIREBASE_SERVICE_ACCOUNT`, `ANTHROPIC_API_KEY`, `ALLOWED_EMAILS` (`email:Name,email:Name,email:Name`).

## Claude and the Chrome extension

Both connect with a personal key, created in the app under **You → Connect**. A key acts as the person who made it and sees only what they see in the app, so it cannot reveal their own surprises. Only a hash of each key is stored, and a key can be revoked from the same page.

- **Claude (MCP).** Add the address the app gives you as a custom connector in Claude, or in Claude Code: `claude mcp add --transport http ribbon <address>`. Tools: `list_people`, `get_gift_brief`, `search_gifts`, `add_gift_idea`. The server is `functions/mcp.js` (Streamable HTTP, stateless).
- **Chrome extension.** Load `extension/` as an unpacked extension and paste a key into it.
