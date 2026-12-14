# Postbox: Bulk Email Studio

A React (Vite) frontend with an Express (Node.js) backend. Sign in with your own Gmail, Outlook, Yahoo or any SMTP mailbox
(email address plus **app password**). Pick a ready-made template or build your own in the drag-and-drop editor, add recipients
by pasting them or uploading Excel, CSV or PDF files, and send bulk email within a daily limit.

## Features

| Feature | Details |
| --- | --- |
| Login | Email address plus app password. The server verifies the SMTP connection at login. The password is kept in server memory only and is never written to disk. |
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

## Deploy: frontend on Vercel, backend on Render

The backend cannot run on Vercel. Login sessions and the SMTP connection are held in server memory, campaigns are sent
in the background over several minutes, and usage counters and uploaded images are written to disk. Vercel functions
are short-lived and stateless, so the Express server goes to Render (a long-running Node process) and only the React
app goes to Vercel.

No `.env` file is committed or needed for deployment. Each host gets its values in its own dashboard.

### 1. Backend on Render

1. Push this repository to GitHub.
2. In Render, choose **New > Blueprint** and select the repository. Render reads [`render.yaml`](render.yaml) and creates
   the `postbox-api` web service from the `server` folder. `JWT_SECRET` is generated automatically.
3. When Render asks for `CLIENT_ORIGIN`, enter your Vercel URL (for example `https://postbox.vercel.app`). If you do not
   know it yet, enter a placeholder and change it after step 2 below.
4. Wait for the deploy, then open `https://<your-service>.onrender.com/api/health`. It should return `{"ok":true}`.

To set it up by hand instead of using the Blueprint: **New > Web Service**, Root Directory `server`, Build Command
`npm ci`, Start Command `npm start`, and the environment variables `NODE_ENV=production`, `TRUST_PROXY=1`,
`JWT_SECRET=<long random string>` and `CLIENT_ORIGIN=<your Vercel URL>`.

### 2. Frontend on Vercel

1. In Vercel, choose **Add New > Project** and import the repository.
2. Set **Root Directory** to `client`. Vercel detects Vite, and [`client/vercel.json`](client/vercel.json) sends every
   route to `index.html` so page refreshes work.
3. Add the environment variable `VITE_API_URL` with your Render URL, for example `https://postbox-api.onrender.com`
   (no trailing slash needed).
4. Deploy. If you change `VITE_API_URL` later, redeploy, because Vite bakes it into the build.

### 3. Connect the two

On Render, set `CLIENT_ORIGIN` to the exact Vercel URL the app is opened from. The API only accepts browser requests from
that origin. To allow more than one (for example a custom domain), separate them with commas.

### Limits of the Render free plan

- The service sleeps after 15 minutes without traffic. The first request after that takes about a minute while it starts.
- After a restart or sleep, everyone has to log in again (sessions live in memory).
- The free plan has no persistent disk, so usage counters, saved templates and uploaded images are reset on every
  restart or redeploy. On a paid plan, enable the disk block in `render.yaml` to keep them.
- Keep the browser tab open during a large send. With no traffic for 15 minutes, the service can go to sleep and stop
  the send.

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

These are commonly documented values and providers can change them. The counter is stored in `server/data/usage.json` and the
dashboard data in `server/data/stats.json`.

## Security

- **HTML sanitising:** an allow-list sanitiser cleans editor HTML and the custom HTML block. Links may only use http, https, mailto or tel. Covered by XSS test vectors.
- **SSRF protection:** custom SMTP hosts on private or internal addresses, localhost and unusual ports are blocked. Set `ALLOW_PRIVATE_SMTP=1` only if you really need this.
- **Brute-force protection:** 5 wrong attempts lock the account for 15 minutes. Login is rate limited, and test, send and upload actions have per-session limits.
- **Sessions:** the app password lives in memory only and is never written to disk or logs. One session per email address, an idle timeout (`SESSION_IDLE_MINUTES`, default 60), JWT pinned to HS256, and the token kept in sessionStorage.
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
│       └── lib/                  # api.js, blockSpecs.js, blockIcons.js, renderEmail.js
└── server/                       # Express API
    ├── templates/                # 8 folders x 6 = 48 ready-made templates (JSON)
    ├── scripts/                  # generateTemplates.js, syncRenderer.js
    ├── test/                     # node --test (render, recipients, limit, security)
    ├── data/                     # runtime: usage, stats, custom templates, uploaded images
    └── src/
        ├── config/               # environment and SMTP provider presets
        ├── routes/               # one router file with all endpoints
        ├── controllers/          # auth, dashboard, mail, template, recipient, upload
        ├── services/             # session, login guard, mailer, job queue, limit, stats, recipients, templates
        ├── middlewares/          # auth, validation (zod), upload (multer), error handling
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
| POST | `/uploads/image` | Upload an editor image (attached inline to the email) |
| GET | `/mail/usage` | Limit, used and remaining |
| POST | `/mail/send`, `/mail/test` | Start a campaign, or send a test email |
| GET / POST | `/mail/jobs/:id`, `/mail/jobs/:id/cancel`, `/mail/jobs/:id/report` | Progress, stop, CSV report |

## Tests

```bash
cd server && npm test
```

## Good to know

- Sending runs inside the server process. If the server restarts, a running send stops (the counter is kept).
- Sessions are held in memory, so you must log in again after a server restart.
- For hosted deployments, use HTTPS, set `JWT_SECRET`, and set `TRUST_PROXY=1` when behind a reverse proxy.
- In the editor, images can be uploaded from your computer or linked from a public URL. Uploaded images are attached inside
  the email itself, so recipients see them even when you run on localhost.