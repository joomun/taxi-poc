# Syena Winds Company Ltd

Website and price manager for **Syena Winds Company Ltd**: airport transfers and island tours in Mauritius. Transport & Tour Coordinator: Adish.

- **Public site:** airport transfer prices, island tours, and a booking form that sends the request to Adish on WhatsApp with an estimated price.
- **Admin page** (`/admin`): log in with a password to edit transfer prices, tours, day packages, extras and contact details. Changes go live as soon as you save.
- **Backend:** a small Node.js API with no dependencies. It stores prices in a JSON file and keeps a backup of every change.

> Status: proof of concept. Tours and prices come from the 2026 sightseeing brochure. **Transfer prices and extras are sample data**: confirm them with Adish and update them in the admin page.

## Structure

```
frontend/              Static site, deployed on Vercel
  index.html           Public site
  app.js               Loads prices, renders transfers and tours, builds the WhatsApp booking message
  admin.html, admin.js Price editor
  styles.css           Shared styles
  scenes.js            Illustrations for each tour, shown until real photos are added
  images/              Tour photos (see images/README.txt)
  config.js            API address (API_BASE)
  data/catalog.json    Fallback prices, used if the API can't be reached
  vercel.json          Clean URLs (/admin instead of /admin.html)
backend/               API, runs on your own server
  server.js            Node.js 18+, no npm install needed
  data/seed.json       Starting prices, copied to data/db.json on first run
  .env.example         Settings to copy into .env
  Dockerfile           Optional, for Docker or Coolify
```

## Run locally

```bash
cd backend
cp .env.example .env      # then set ADMIN_PASSWORD
node server.js
```

Open http://localhost:8787 for the site and http://localhost:8787/admin for the admin page. With `SERVE_FRONTEND=1` (the default) the backend serves the frontend too, so `API_BASE` can stay empty.

## API

| Method | Path | Access | What it does |
|---|---|---|---|
| GET | `/api/health` | Public | Health check |
| GET | `/api/catalog` | Public | Contact details, transfers, extras and active tours |
| POST | `/api/admin/login` | Public | `{ "password": "..." }` → `{ "token": "..." }`, valid for 12 hours |
| GET | `/api/admin/catalog` | Admin | Everything, including hidden tours |
| PUT | `/api/admin/catalog` | Admin | Validate and save the full catalog |

Admin requests send `Authorization: Bearer <token>`. Login is limited to 5 failed attempts per IP every 15 minutes. Each save copies the previous version to `backend/data/backups/` (the last 30 are kept).

## Deploy

### Backend (your server)

1. Copy the `backend/` folder to the server and create `.env`:
   ```
   PORT=8787
   ADMIN_PASSWORD=<long password>
   TOKEN_SECRET=<output of: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))">
   ALLOWED_ORIGINS=https://<your-project>.vercel.app,https://<custom domain>
   SERVE_FRONTEND=0
   ```
2. Run it with a process manager so it restarts on reboot, for example `pm2 start server.js --name adish-api`, or build the Dockerfile in Coolify with a volume on `/app/data`.
3. Put it behind HTTPS on a subdomain, for example `api.<domain>`. With Caddy:
   ```
   api.example.com {
     reverse_proxy localhost:8787
   }
   ```
   Or use a Cloudflare Tunnel to `http://localhost:8787`.
4. Back up `backend/data/` regularly. It holds the live prices.

### Frontend (Vercel)

1. Import this repo in Vercel. The root `vercel.json` publishes only the `frontend/` folder, so no settings are needed (setting **Root Directory** to `frontend` works too).
2. In `frontend/config.js`, set `API_BASE` to the backend address, e.g. `https://api.example.com`, then push.
3. Add the Vercel URL to `ALLOWED_ORIGINS` on the backend and restart it.

If the backend is down, the public site still works using `frontend/data/catalog.json`. Saving prices needs the backend.

## Photos

Tour, hero and transfer photos are from [Unsplash](https://unsplash.com) and free to use under the [Unsplash License](https://unsplash.com/license) (commercial use allowed, no permission needed). They load directly from Unsplash, and photographers are credited on the site.

| Where | Photo | Photographer |
|---|---|---|
| Hero | Le Morne Brabant ([dcovteh2ti4](https://unsplash.com/photos/dcovteh2ti4)) | Xavier Coiffic |
| Transfers | Palm-lined road ([H899yvbPSUQ](https://unsplash.com/photos/H899yvbPSUQ)) | Jeremy Ducray |
| North Tour | Cap Malheureux church ([h2DBBDaFBbg](https://unsplash.com/photos/h2DBBDaFBbg)) | Stephan van de Schootbrugge |
| South Tour | Seven Coloured Earth ([veIHi-fXbig](https://unsplash.com/photos/veIHi-fXbig)) | Frank Eiffert |
| Port Louis | Champ de Mars ([R1Dfnqiajqo](https://unsplash.com/photos/R1Dfnqiajqo)) | Oosman Exptal. |
| Île aux Cerfs | Boat in the lagoon ([k_1ert7DFUY](https://unsplash.com/photos/k_1ert7DFUY)) | Miguel Alcântara |
| Dolphin Trip | Dolphins, Flic en Flac ([wAgVenPLKfM](https://unsplash.com/photos/wAgVenPLKfM)) | Jeremy Wermeille |
| Catamaran | Catamaran ([D2TkKhuy6qQ](https://unsplash.com/photos/D2TkKhuy6qQ)) | Hongbin |

Tour photos can be changed in the admin page. If a photo fails to load, the tour shows its illustration instead.

## Next steps

- [ ] Confirm the real transfer prices and extras with Adish
- [ ] Add Adish's own photos (car, driver, happy customers) next to the Unsplash ones
- [ ] Choose the domain and add a logo
- [ ] Confirm the "Why travel with us" points (bilingual team, hotel pickup everywhere)
- [ ] French version of the site
- [ ] Hotel partner logins to book for guests, and a bookings dashboard
- [ ] Booking confirmations by email

## Contact

Client: Syena Winds Company Ltd · Adish, Transport & Tour Coordinator · +230 5257 8477 · adish.seebaruth@gmail.com

Built by [Noor Web Studio](https://www.noorwebstudio.africa) · Noor Joomun · +230 5756 8744
