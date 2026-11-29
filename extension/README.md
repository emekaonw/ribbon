# Ribbon for Chrome

Adds the product you're looking at to a Ribbon gift list in one click.

Click the Ribbon button on a product page and the popup fills in the name, price and photo from the page. Choose who it's for and press **Add to Ribbon**. For a sibling it's saved as a surprise they can't see; for a parent it goes on their list; for you it goes on your own wish list.

## Install

The extension isn't in the Chrome Web Store, so it's loaded from this folder.

1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. Choose **Load unpacked** and pick this `extension` folder.
3. Pin Ribbon to the toolbar (the puzzle-piece menu, then the pin).

## Connect

1. In Ribbon, open **You**, then **Connect**, and create a key for the extension.
2. Click the Ribbon button in Chrome and paste the key.

The key acts as you and nobody else. It sees what you see in the app, so it can't reveal what the others are planning for you. Revoke it at any time from the same page in Ribbon; the extension stops working straight away.

## How it works

| File | What it does |
|---|---|
| `manifest.json` | Manifest V3. Asks for `activeTab` and `scripting` (read the page you clicked on, only when you click), `storage` (remember your key and the last person you chose) and access to Ribbon's own API. |
| `extract.js` | Reads the product from the page: schema.org `Product` data first, then Open Graph tags, then the page itself. Returns the name, price in pounds, photos and a link with tracking tags removed. |
| `popup.html`, `popup.css`, `popup.js` | The popup: connect, review, add. |
| `config.js` | The two addresses the extension talks to. |

It talks to two endpoints in `functions/index.js`: `GET /api/me` (who you are and who you can add for) and `POST /api/items` (add an idea). There is no background script and nothing runs on pages you haven't clicked the button on.

## Check it

```
node dev/extension-check.mjs
```

Runs the product reader against sample pages in the styles real shops use, walks the popup through connect, add, duplicate and revoked-key journeys, and loads the extension in Chrome to confirm it's accepted.
