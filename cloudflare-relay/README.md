# VoyageScript Cloudflare WebSocket Relay (Free Tier)

This folder contains a lightweight, zero-cost **Cloudflare Workers + SQLite Durable Objects** WebSocket relay for VoyageScript co-op rooms. Because it uses outbound `wss://` on port `443` with Cloudflare's WebSocket Hibernation API, it bypasses mobile CGNAT, iPadOS mDNS privacy restrictions, and strict routers with **no TURN server and no API keys for players**.

## 1. Deploy (takes ~2 minutes, Free Plan)

Make sure you have a free [Cloudflare](https://dash.cloudflare.com) account, then run from this folder:

```bash
cd cloudflare-relay
npx wrangler login
npx wrangler deploy
```

Wrangler will print your live relay URL, for example:
`https://voyagescript-relay.<your-subdomain>.workers.dev`

You can verify it's live by opening `https://voyagescript-relay.<your-subdomain>.workers.dev/health` (it should return `{"ok":true,"service":"voyagescript-relay","protocol":"ws-room-v1"}`).

## 2. Connect VoyageScript to your Relay

Choose **either** option:

### Option A — Bake it into GitHub Pages (Recommended: players enter nothing)
1. In your GitHub repository, open **Settings → Secrets and variables → Actions → Variables**.
2. Add a new repository variable:
   - **Name:** `VITE_CF_RELAY_URL`
   - **Value:** `https://voyagescript-relay.<your-subdomain>.workers.dev`
3. Re-run or push to `vdev-1` / `main`. Every player on your site will automatically use your Cloudflare relay with zero setup.

### Option B — Paste it in the in-app Connection Settings
Open **Connection Settings → Configure Relay / TURN** in the Co-op Lobby or Join dialog and paste your `https://...workers.dev` URL.
