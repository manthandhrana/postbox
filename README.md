# Postbox: Bulk Email Studio

A React (Vite) frontend with an Express (Node.js) backend. Sign in with your own Gmail, Outlook, Yahoo or any SMTP mailbox
(email address plus **app password**). Pick a ready-made template or build your own in the drag-and-drop editor, add recipients
by pasting them or uploading Excel, CSV or PDF files, and send bulk email within a daily limit.

## Features

| Feature | Details |
| --- | --- |
| Login | Email address plus app password. The server verifies the SMTP connection at login. The password is never stored on the server: it travels encrypted inside the login token. |
| 48 ready-made templates | Stored in 8 folders under `server/templates/*`, 6 templates each: Business, Marketing, Newsletter, Ecommerce, Events, Festivals, Education and Welcome. |
| Dashboard | Emails sent in the last 24 hours and 7 days, a 14-day chart, success rate, recent campaigns, a limit meter and quick actions. |
| Account and test | **Check app password** (sends nothing) and **send a test email to any recipient**. You can also send an optional test email while signing in. |
| Drag-and-drop editor | 22 blocks: header, hero, heading, text, image, icon, button, card, columns, steps, stats, testimonial, list, coupon, quote, table, signature, social, divider, spacer, footer and HTML. Undo and redo, plus live desktop and phone preview. |
| Icon library | In any image or icon field, click **Icon library** to choose from Feather, Lucide, Font Awesome, Material, Bootstrap and Remix (via react-icons). The chosen icon is converted to a coloured PNG and attached inline, so it shows in every email app. |
| Your own templates | Design an email in the editor and click **Save template**. It appears under "My templates" (separate for each account). |
| Recipients | Paste addresses or upload `.xlsx`, `.csv`, `.tsv`, `.txt`, `.pdf` or `.json` files. Duplicate and invalid addresses are removed automatically. |
| Personalisation | If your file has a header row (Name, Email, Company and so on), every column becomes a variable: `{{name}}`, `{{company}}`, or `{{name\|there}}` with a fallback. Works in the subject line too. |
| Limit check | A rolling 24-hour counter, checked before sending. If the list is larger than your remaining limit, the send is blocked, or you can choose to send only the first N. |
| Safe sending | Adjustable delay between emails (0.5 to 8 seconds), a Stop button at any time, automatic stop after 5 consecutive failures or a provider quota error, and a downloadable CSV report. |

## Getting started

Requirement: **Node.js 20.12 or newer** (check with `node -v`).

```bash
# 1) Install packages for both sides (once, after unzipping)
npm run install:all

# 2) Development mode: backend on :5000 and frontend on :5173 together
npm run dev
```

Open **http://localhost:5173** in your browser.

To run the two parts in separate terminals:

```bash
npm run dev:server    # terminal 1
npm run dev:client    # terminal 2
```

`server/.env` is optional. To configure the server, copy `server/.env.example` to `server/.env` and edit it.

### Production (one server for everything)

```bash
npm run build                 # builds the React app into client/dist
cd server
cp .env.example .env          # set NODE_ENV=production and a strong JWT_SECRET
npm start                     # Express also serves the React app
```

## Deploy on Vercel (frontend and backend)

Both parts deploy to Vercel as two projects from the same repository. The API is built for serverless hosting:

- **No memory between requests.** The login token carries the SMTP settings and app password, encrypted with AES-256-GCM
  (key derived from `JWT_SECRET`). The server decrypts them for the request that talks to the mail server.
- **Sending runs from the browser tab.** The app sends the recipient list to the API in small batches (each request
  stays well under a minute), so no background job is needed. Keep the tab open while a campaign is sending.
- **Storage in Upstash Redis.** Usage counters, dashboard stats, saved templates, uploaded images, session records and
  login lockouts live in Redis. Without it, these are kept in `/tmp` on Vercel and are lost.

Vercel allows outbound SMTP on ports 465 and 587, which Gmail, Outlook and Yahoo use.

No `.env` file is committed or needed. Each project gets its values under **Settings > Environment Variables**.

### 1. Backend project (API)

1. In Vercel, choose **Add New > Project**, import the repository and set **Root Directory** to `server`. Vercel detects
   Express and uses `src/app.js`. Leave the build settings empty.
2. Add the environment variables:

   | Name | Value |
   | --- | --- |
   | `JWT_SECRET` | a long random string: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
   | `CLIENT_ORIGIN` | the frontend URL, for example `https://postbox-mail.vercel.app` |
   | `NODE_ENV` | `production` |

3. Open the project's **Storage** tab, create an **Upstash for Redis** database (free plan) and connect it to this
   project. Vercel adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL` and
   `UPSTASH_REDIS_REST_TOKEN`) by itself. Either pair works.
4. Redeploy, then open `https://<api-project>.vercel.app/api/health`. It must show `"storage":"redis"`.

Changing `JWT_SECRET` logs everyone out.

### 2. Frontend project (React app)

1. **Add New > Project**, import the same repository and set **Root Directory** to `client`. Vercel detects Vite, and
   [`client/vercel.json`](client/vercel.json) sends every route to `index.html` so page refreshes work.
2. Add `VITE_API_URL` with the API URL, for example `https://api-postbox.vercel.app`.
3. Deploy. If you change `VITE_API_URL` later, redeploy, because Vite bakes it into the build.

The API only accepts browser requests from the origins in `CLIENT_ORIGIN`. Open the app from that exact URL; Vercel's
preview URLs are refused unless you add them (comma separated).

### Limits on Vercel

- A request body can be at most 4.5 MB, so recipient files and images must be smaller than that.
- Closing or reloading the tab stops a running send (the browser asks first). What was already sent is counted.
- The rate limiters that are not stored in Redis (requests per minute and per session) count per Vercel instance.

### Alternative: backend on Render

[`render.yaml`](render.yaml) still deploys the API as a normal Node server (**New > Blueprint** in Render). Render's free
plan blocks outbound SMTP, so sending needs a paid instance there. Without Upstash variables the API stores its data in
files under `server/data`, which the free plan does not keep across restarts.

## Creating a Gmail app password

1. In your Google Account, open **Security** and turn on **2-Step Verification**.
2. Search for **App passwords** and create a new one (any name, for example "Postbox").
3. Enter the 16-character code in the "App password" field on the login page (spaces are fine).

Your normal Gmail password will **not** work. Outlook and Yahoo also require an app password, created in a similar way.

## Daily limit (default 100)

Each account starts with a default limit of **100 emails per 24 hours** (`DEFAULT_DAILY_LIMIT`). You can change it in the app
with **Change daily limit** (maximum `MAX_DAILY_LIMIT`, default 2000). Your mail provider has its own limit, and the app shows
an approximate value for reference:

| Provider | Approximate provider limit |
| --- | --- |
| Gmail | 500 per 24 hours |
| Google Workspace | 2000 per 24 hours |
| Outlook / Hotmail | 300 per 24 hours |
| Yahoo | 500 per 24 hours |
| Custom SMTP | depends on the host |

These are commonly documented values and providers can change them. The counter and the dashboard data are kept in the
store: Upstash Redis when it is configured, otherwise files under `server/data/store/`.

## Security

- **HTML sanitising:** an allow-list sanitiser cleans editor HTML and the custom HTML block. Links may only use http, https, mailto or tel. Covered by XSS test vectors.
- **SSRF protection:** custom SMTP hosts on private or internal addresses, localhost and unusual ports are blocked. Set `ALLOW_PRIVATE_SMTP=1` only if you really need this.
- **Brute-force protection:** 5 wrong attempts lock the account for 15 minutes (counted in the shared store, so the lock holds across serverless instances). Login is rate limited, and test, send and upload actions have per-session limits.
- **Sessions:** the app password is never written to disk, a database or logs. It is encrypted (AES-256-GCM) inside the login token, which the browser keeps in sessionStorage and cannot read. One session per email address, an idle timeout (`SESSION_IDLE_MINUTES`, default 60), logout that ends the session on the server, and JWT pinned to HS256.
- **HTTP hardening:** helmet (CSP, HSTS and more), an Origin check on write requests, `Cache-Control: no-store` on the API, and sandboxed uploads.
- **Uploads:** magic-byte checks on images, a zip-bomb check for `.xlsx`, timeouts when parsing PDF and XLSX files, and CSV formula-injection escaping in reports.
- **Production:** always set a strong `JWT_SECRET` and use HTTPS.

**Important:** only email people who have agreed to receive your messages. Sending many emails at once from a new or
unused account can get a Gmail account temporarily locked. Start with a small list and keep the sending speed at "Normal" or slower.

## Folder structure

```
bulk-mailer/
├── package.json                  # root scripts (install:all, dev, build)
├── client/                       # React + Vite
│   └── src/
│       ├── pages/                # Login, Dashboard, Account, Compose, Templates, Editor
│       ├── components/           # Layout, RecipientsPanel, UsageMeter, EmailPreview, PreviewModal, Modal
│       │   └── editor/           # Canvas (drag and drop), Panels, FieldControls, IconPicker
│       ├── context/              # AuthContext, CampaignContext (draft saved automatically)
│       ├── hooks/                # useTemplates, useToast
│       └── lib/                  # api.js, sender.js (batch sending), csv.js, blockSpecs.js, blockIcons.js, renderEmail.js
└── server/                       # Express API
    ├── templates/                # 8 folders x 6 = 48 ready-made templates (JSON)
    ├── scripts/                  # generateTemplates.js, syncRenderer.js
    ├── test/                     # node --test (render, recipients, limit, security, stateless)
    ├── data/                     # local storage when Upstash Redis is not configured
    └── src/
        ├── app.js                # the Express app (default export, used by Vercel)
        ├── server.js             # app.listen for local development and normal servers
        ├── config/               # environment and SMTP provider presets
        ├── routes/               # one router file with all endpoints
        ├── controllers/          # auth, dashboard, mail, template, recipient, upload
        ├── services/             # session, login guard, mailer, send (batches), limit, stats, recipients, templates
        ├── middlewares/          # auth, validation (zod), upload (multer), error handling
        ├── lib/store.js          # key-value storage: Upstash Redis or local files
        ├── lib/renderEmail.js    # blocks to email-safe HTML (single source of truth)
        └── utils/
```

## Adding your own templates

Put a `server/templates/<folder>/<name>.json` file in place (and a `_category.json` in the folder), then restart the server.
The easiest way is to design an email in the editor and click **Save template**. To regenerate the built-in set:

```bash
cd server && npm run templates:generate && npm run sync:renderer
```

> `renderEmail.js` exists on both the server and the client so the editor preview matches the real email exactly. After
> changing the server copy, run `cd server && npm run sync:renderer`.

## API

All routes are under `/api`. After login, send `Authorization: Bearer <token>`.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/auth/login` | Verify email and app password (optional `testTo` sends a test email) and return a token |
| POST | `/auth/verify`, `/auth/test-email` | Check the app password, or send a test email to any recipient |
| GET | `/dashboard` | Stats, usage and recent campaigns |
| GET | `/auth/me`, POST `/auth/logout`, PUT `/auth/limit` | Session info, logout, change the daily limit |
| GET | `/templates` | The 48 ready-made templates plus your saved ones |
| POST / PUT / DELETE | `/templates`, `/templates/:id` | Save, update or delete your templates |
| POST | `/recipients/parse` | Extract addresses from pasted text or files |
| POST | `/uploads/image` | Upload an editor image (attached inline to the email); served at `GET /uploads/:name` |
| GET | `/mail/usage` | Limit, used and remaining |
| POST | `/mail/batch` | Send one batch of a campaign (up to 50 recipients); the browser calls it until the list is done |
| POST | `/mail/campaigns` | Save a finished campaign's totals for the dashboard |
| POST | `/mail/test` | Send a test email of the current design |
| GET | `/health` | `{ ok, storage, persistent }`: shows whether Redis is in use |

## Tests

```bash
cd server && npm test
```

## Good to know

- Sending runs from the browser tab, one batch after another. You can move between pages of the app while it sends, but
  closing or reloading the tab stops it. The CSV report is built in the browser.
- Logins survive server restarts as long as `JWT_SECRET` stays the same (in development without `JWT_SECRET`, a restart logs you out).
- For hosted deployments, use HTTPS, set `JWT_SECRET`, and set `TRUST_PROXY=1` when behind a reverse proxy (automatic on Vercel).
- In the editor, images can be uploaded from your computer or linked from a public URL. Uploaded images are attached inside
  the email itself, so recipients see them even when you run on localhost.