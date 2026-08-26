# Tide Line — SIH25039

Pastel GenZ redesign. No build step. No WebGL — pure CSS animated background, zero render-loop lag.

## Deploy
Push to GitHub → import at vercel.com → Deploy. Check `api/` folder (news.js, reddit.js, subscribe.js) uploaded correctly if using GitHub's drag-and-drop.

## Files
- index.html / styles.css / script.js — full site
- api/news.js, api/reddit.js — live feed sources
- api/subscribe.js — alert signup (capture only, needs a DB + Twilio/SendGrid to fully dispatch)

## Customize
- Colors: styles.css `:root`
- Team: index.html `#squad`
- Hotspots: script.js `HOTSPOTS`
- Resource links: index.html `#resources`
