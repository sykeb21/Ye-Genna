# Ye-Genna Zaf (የገና ዛፍ) — 3D Edition

An interactive 3D bilingual (English & Amharic) Habesha Genna tree gifting web app built with Three.js and Node.js 24 (`node:sqlite`).

## Features
- **360° Interactive 3D Ceramic Tree**: Drag to spin the turntable, zoom, and customize the tree glaze color, 3D topper (Star, Heart, Meskel Cross, Jebena), spiral string lights, and hanging ornaments with live 3D preview.
- **Customizable 3D Gift Boxes**: Visitors customize a live 3D gift box (Square, Tall, Wide, Round hatbox; wrap color, pattern including Polka Dots, Stripes & Habesha Tibeb, and ribbon color) before dropping it straight under the tree.
- **Sealed Wishes & Access Code**: Wishes stay locked until **Genna (Jan 7 / Tahsas 29)**, **Dec 25**, or **Open Now**, with a creator access code to preview/manage gifts and local browser tokens for `"Delete my gift"`.
- **Telegram & Story Ready**: Escaped Open Graph previews on `/t/:slug`, 1-click Telegram share, and downloadable 1080×1920 vertical Story card PNGs.
- **"Buy me a Buna ☕" Creator Tip Drawer**: Optional support via **Telebirr** and **Ethiopian bank accounts** (`50 / 150 / 500 ETB` tiers). Visitors can copy a complete transfer note with the selected amount, payment channel, account number, and account holder, then send through their own payment app. Payments are manual and are not automatically processed or verified.

## Quick Start

1. Copy `.env.example` to `.env` and fill in your real Telebirr & bank details:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Start the server (Node.js 22.5+ / 24+, zero `npm install` required since Three.js is vendored in `src/public/vendor/three`):
   ```powershell
   npm start
   ```
3. Open `http://localhost:3080` (or try the pre-seeded unlocked 3D demo at `http://localhost:3080/t/addis-demo`).

## Tests

```powershell
npm test
```


## Step 7 — Tree customization polish

- Replaced the dark spiral cable with a warm luminous string that appears as the bulbs travel from the lower branches upward during the opening animation.
- Added brighter tree glaze choices: emerald, ruby, sapphire, candy pink, mint, lavender, and rose.
- Added selectable candy-cane, cotton-snow, and full-festive decoration styles.
- Extended server-side validation and English/Amharic labels for the new customization choices.

## Step 18 — Snow, baubles, snowflakes, no rebuild on gifts

- **Snow you can see from the front**: every tier now carries a thick snow mantle with a scalloped hem, a bumpy rolled rim and small drips (instanced meshes, so it stays light on phones). The stage has snow drifts under the tree and a snow bank around the edge.
- **Falling snowflakes**: ~650 flakes (dots + six-armed crystals with a soft outline so they read on the light background). Fewer on small screens.
- **More baubles**: 64 instead of 20, in four sizes and two hanging heights, sharing materials/geometry. Each bauble is its own group so it pops in place during the opening animation.
- **Placing a gift no longer re-assembles the tree**: the opening animation only plays when a tree link is opened. The scene now updates in place: unchanged tree styling is not rebuilt, existing gifts stay put, and only the new gift drops in. "Skip animation" also releases waiting gifts immediately.
- Creator details (Telebirr + CBE) live in the private `.env`.

## Deploying for free (testing)

`render.yaml` is included for Render. On the free plan the disk is wiped on every restart/deploy, so SQLite data (trees, gifts) does not survive: fine for a demo, not for real use.
Set these environment variables on the host (never commit `.env`):
`APP_URL`, `CREATOR_NAME`, `CREATOR_ROLE`, `TELEBIRR_NUMBER`, `TELEBIRR_ACCOUNT_NAME`, `BANK_ACCOUNTS`.

## Step 19 — Permissions

| Feature | Public visitor | Owner with PIN |
|---|---|---|
| View tree / see gift boxes | Yes | Yes |
| Read gift messages | No (never sent by the API) | Yes |
| Customize tree | No | Yes |
| Delete gifts | No | Yes |
| Leave a gift | Yes | Yes |

Enforced in `src/db.js` (messages only returned to a verified owner, delete is PIN-only) and `src/server.js` (PATCH/DELETE return 403 without the PIN).

## Step 20 — Look, lights, link, and permanent data

- Snow, candy canes and baubles are now three separate options; snow is lighter.
- Lights follow the visible surface of the tiers, glow brighter, and have patterns: Mixed, Twinkle, Fade, Chase, Steady.
- The opening page shows a fully decorated sample tree with gifts around it.
- "Copy tree link" is on the tree page, in the code-saved popup, and on the home page (copies your own tree).
- **Free permanent database (Turso).** Create a free DB at turso.tech, then in Render → Environment add
  `TURSO_DATABASE_URL` (looks like `libsql://name-you.turso.io`) and `TURSO_AUTH_TOKEN`
  (`turso db tokens create <name>`). On boot the app rebuilds its local SQLite from Turso and mirrors every
  change back, so redeploys and restarts no longer wipe trees. Without these variables it behaves as before.

## Step 28 — explicit owner PIN on every visit

- Every `/t/:slug` navigation fetches the public tree representation first.
- Previously persisted owner PINs from older versions are removed from browser storage.
- Owner PINs are retained only in the current page's JavaScript memory after the owner explicitly submits the PIN.
- The tree customization control is visible only when the server response is owner-unlocked.
- Public visitors can still view the tree and submit gifts; owner-only message access and style updates remain PIN-protected by the API.
- Refreshing or reopening a tree link returns to visitor mode and requires the PIN again.
