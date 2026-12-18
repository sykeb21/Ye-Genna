# Ye-Genna Zaf (የገና ዛፍ) — 3D Edition

An interactive 3D bilingual (English & Amharic) Habesha Genna tree gifting web app built with Three.js and Node.js 24 (`node:sqlite`).

## Features
- **360° Interactive 3D Ceramic Tree**: Drag to spin the turntable, zoom, and customize the tree glaze color, 3D topper (Star, Heart, Meskel Cross, Jebena), spiral string lights, and hanging ornaments with live 3D preview.
- **Customizable 3D Gift Boxes**: Visitors customize a live 3D gift box (Square, Tall, Wide, Round hatbox; wrap color, pattern including Polka Dots, Stripes & Habesha Tibeb, and ribbon color) before dropping it straight under the tree.
- **PIN-Protected Owner Access**: Every tree link opens in visitor mode. The owner must explicitly enter the PIN to customize the tree, read private messages, manage gifts, or enable notifications.
- **Telegram & Story Ready**: Escaped Open Graph previews on `/t/:slug`, 1-click Telegram share, and downloadable 1080×1920 vertical Story card PNGs.
- **Optional Creator Support**: Visitors can voluntarily support the app through Telebirr or CBE. They choose any amount in their own payment app; payments are not automatically processed or verified.
- **Phone Gift Notifications**: Owners can opt in to Web Push alerts when a visitor leaves a gift. Notifications never include private gift message text.
- **Installable Web App**: Home Screen app icon, manifest, and service worker for supported Android browsers and iPhone/iPad Home Screen web apps.

## Quick Start

1. Copy `.env.example` to `.env` and fill in your real Telebirr & bank details:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Install the Web Push server dependency and start the server (Node.js 22.5+ / 24+):
   ```powershell
   npm install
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


## Phone gift notifications (Web Push)

The app now includes optional Web Push notifications. Owners must explicitly unlock their tree with its PIN before enabling notifications. Push payloads contain only a generic new-gift alert; gift message text is never sent in a notification.

### Configure VAPID keys in Render

Generate a VAPID key pair locally (after running `npm install`):

```bash
npx web-push generate-vapid-keys
```

Add these values in Render → your service → Environment:

- `WEB_PUSH_PUBLIC_KEY`: generated public key
- `WEB_PUSH_PRIVATE_KEY`: generated private key (keep it secret)
- `WEB_PUSH_SUBJECT`: your real contact URI, such as `mailto:you@yourdomain.com`

Redeploy after adding the variables. The app hides the notification control until both keys are configured. Do not commit the private key to GitHub.

### Owner setup

Open the tree, choose **Open with code**, enter the owner PIN, then choose **Enable gift notifications** and allow notifications. On iPhone, first add Ye-Genna to the Home Screen from Safari, open it from the new icon, unlock the tree, and enable notifications. iPhone Web Push requires iOS/iPadOS 16.4 or later. Android users can enable notifications in a supported browser.

Subscriptions are stored against the tree and mirrored to Turso when configured. Owners can turn notifications off from the same tree controls.
