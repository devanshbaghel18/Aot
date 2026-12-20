# Hosting AOT: WALL CITY Co-Op Free in the Cloud

So you don't need to keep your PC and `ngrok` running whenever friends want to play!

## 1. Host the WebSocket Relay (`server/relay.mjs`) — Free Tier
Deploy the `server/` relay as a small Node Web Service on **Render**, **Railway**, or **Fly.io**:
- **Start command:** `node server/relay.mjs`
- **Health check path:** `/health`
- **Port:** Automatically reads `process.env.PORT` or `MP_PORT` (default `8787`).
- Result URL looks like: `wss://aot-relay.onrender.com`

## 2. Host the Frontend (`dist/`) — Free Tier
Deploy the repo root to **Vercel**, **Netlify**, or **Cloudflare Pages**:
- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Environment variable:**
  - `VITE_MP_WS_URL=wss://aot-relay.onrender.com`

## 3. Optional TURN Server for Strict 4G/5G Mobile Voice Chat
Public Google STUN works on most Wi-Fi networks and many mobile carriers. If a phone friend joins the mic but hears silence on strict symmetric 4G/5G NAT, set a free TURN credential (e.g. Metered / Cloudflare Calls TURN):
- `VITE_TURN_URL=turns:your-turn-host:443`
- `VITE_TURN_USER=your-user`
- `VITE_TURN_PASS=your-pass`

Gameplay WebSocket sync always works even without TURN.
