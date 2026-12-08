# Roady — Claude Code Handoff
**Date:** December 8, 2026  
**Owner:** Rob Pickering, ThirdShift Technologies  
**Artifact (live preview):** https://claude.ai/artifact/UP31vcjeLhn2Jo7BL8AVyT  
**Live site:** https://roadymaps.getaiautomated.com (Netlify project roadymaps in QR Team; old copy: https://roadyai.netlify.app)  
**Netlify dashboard:** https://app.netlify.com/projects/roadyai  

---

## What This Is

Roady is a mobile-first PWA driving companion app. Single HTML file, vanilla JS, no framework, no build step beyond `python3 build.py`. The full 30-screen app is complete and working. Backend is stubbed/simulated — real data connections are Phase 2.

**Design brief location:** See `BRIEF.md` in this zip (also at `/mnt/user-data/uploads/097995a9-roady-enhanced-design-brief-v2.md` in the original Claude chat session).

---

## Immediate Tasks for Claude Code

### 1. Deploy to Netlify (Priority 1)
```bash
# One-time setup
npm install -g netlify-cli
netlify login

# Deploy the single-file app
netlify deploy --dir=. --site=63252182-d340-483d-92b1-10ce22bf3d99 --prod
```
Target URL: **https://roady.getaiautomated.com** (also https://roadyai.netlify.app)  
Site ID: `63252182-d340-483d-92b1-10ce22bf3d99`

Site is live and auto-deploys on every push to main via GitHub Actions.

### 2. Connect Custom Domain (when ready)
Rob will provide domain. Set up in Netlify → Domain settings.

### 3. Integrate the 12 Higgsfield Icons (Priority 2)
12 AI-generated 3D icons were created in Higgsfield. Rob needs to download them from his Higgsfield gallery and drop them into `assets/`. The job IDs:
- home: `c3896ab2-e2cf-4018-9022-94acb4dc9209`
- work: `4a42396c-3aed-47df-87de-392c8eb8c573`  
- kids: `4ce04d0f-51d8-4055-b821-a07828675d85`
- fork & knife (food): `25291faf-6f66-4095-a0af-707884351794`
- coffee: `5262396e-131f-49b9-8df7-8b9c1842ae3b`
- cart (shopping): `2060003f-80e1-42f6-ae21-49bd0c3330c8`
- ice cream: `ca2ce2bb-aef9-4dce-b102-11b3bcc7f2f6`
- pizza: `f285e6d8-d504-47ed-af06-4384f412d43a`
- tree (parks): `3c1c2fa0-4016-4e59-bbd4-ef7905971aac`
- car (auto): `34e883ea-b2be-4f47-9957-01afc67e5f94`
- spaghetti: `59cd59a2-bae6-4857-8195-608b03592f39`
- shawarma: `cd564629-1c7b-423d-976e-e8da560faf70`

Once PNGs are in `assets/`, add them to `build.py` base64-encoding and map them in `IMG3D` in `src/js1.js`, replacing the emoji: 🍽️ ☕ 🛒 🍦 🍕 🌲 🚗 🍝 🥙

Then: `python3 build.py` → redeploy.

### 4. Make 30 Screen Screenshots (Priority 3)
Install Playwright and run the screenshot script. Screenshots are needed for the App Store / marketing sheet.

```bash
npm install playwright
npx playwright install chromium
# Then ask Claude Code to write and run the Playwright script
# Target: 390×844px viewport, capture each screen at all 30 routes
```

### 5. Phase 1 Backend (Priority 4)
See backend section below.

---

## File Structure

```
roady/
├── index.html          ← THE APP (built by build.py, deploy this)
├── build.py            ← Assembles index.html from src/ + assets/
├── manifest.webmanifest
├── sw.js               ← Service worker (basic caching)
├── favicon.ico
├── favicon.png
├── apple-touch-icon.png
├── icon.svg            ← Road + pin logo (Concept 1, blue gradient)
├── icon-32.png
├── icon-180.png
├── icon-192.png
├── icon-512.png
├── icon-1024.png
├── src/
│   ├── head.html       ← <head> with %%ICON_URI%% placeholder
│   ├── style.css       ← All styles
│   ├── body.html       ← App shell HTML
│   ├── js1.js          ← State, seed(), icons, LOGO, HDR, IMG3D, helpers
│   ├── js2.js          ← All 30 screen render functions + router
│   └── js3.js          ← Intents, actions, events, boot()
└── assets/
    ├── header.jpg      ← Header photo (cropped from original mockup)
    ├── home.png        ← 3D home destination icon
    ├── work.png        ← 3D work destination icon
    └── kids.png        ← 3D kids destination icon
```

**To rebuild after any source change:**
```bash
python3 build.py
# Then redeploy index.html
```

---

## App Architecture

- **Single HTML file**, vanilla JS, no framework
- **Router:** `render()` function with a `TAB` + `LAYER` state machine
- **State:** Saved to `localStorage` under key `roady.v1`
- **Navigation:** Deep links to Waze, Google Maps, Apple Maps via `navUrl()`
- **30 screens** all wired and tappable:
  - Home, Drawer, Settings, Profile
  - Chat/AI assistant (simulated, labeled as AI)
  - Restaurants: Browse, Detail, Book, Order, Call (simulated)
  - Trips: Log, History, Planning
  - Places: Favorites, Folders, Edit
  - Drive Mode, Park, Parked card
  - Onboarding (now skipped by default — `onboarded:true` in seed)

**Key state variables:**
```js
S = { name, theme, nav, drive, template, favs, recents, parked, hot, ... }
TAB = 'home' | 'chat' | 'map' | 'trips' | 'me'
LAYER = '' | HTML string for drawers/modals
```

---

## Design Spec (Key Rules)
- **Font:** Space Grotesk (Google Fonts)
- **Brand color:** `#1A56DB` (blue) — NO purple
- **Accent/danger:** `#E02020` (red pin)
- **Background:** `#F8F9FB` light / `#111318` dark
- **Nav bar:** 5 tabs — Home, Chat, Map, Trips, Me
- **Header:** 256px tall, photo + gradient overlay
- **Cards:** 16px border-radius, subtle shadow
- **Typography:** h1=22px bold, h2=17px semibold, body=15px, cap=12px

---

## What's NOT Built Yet (Phase 2)

| Feature | Status | Notes |
|---|---|---|
| Supabase backend | ❌ Not started | Need: trips table, places, user prefs, pgvector for semantic search |
| Live Google Places | ❌ Stubbed | Shows sample data labeled "Sample" |
| Live traffic/hours | ❌ Shows "—" | Need Google Places API key |
| Grok voice calls | ❌ Simulated | Twilio + Grok API, outbound call to restaurant |
| Real AI assistant | ❌ Simulated | Claude API calls via Supabase Edge Functions |
| Push notifications | ❌ Not started | For trip reminders, parking alerts |
| User auth | ❌ Not started | Supabase Auth, magic link |

**Backend stack decided:**
- Database: Supabase (Postgres + pgvector)
- AI: Claude API (via Supabase Edge Functions)
- Voice calls: Twilio + Grok
- Hosting: Netlify (static) + Supabase (backend)

---

## Design Brief Summary (Full brief in BRIEF.md)

30 screens total. Key user flows:
1. **Home** → tap destination chip → nav app opens (deep link)
2. **Home** → voice button → AI chat → navigate
3. **Restaurants** → browse → book table (AI call sim) or order pickup
4. **Trips** → log a trip → view history
5. **Drive Mode** → big mic, simplified UI
6. **Parking** → "I parked here" → find my car

Target: iOS Safari + Android Chrome. PWA installable. No App Store needed initially.

---

## Higgsfield Account (for more icons/images)
Rob's Higgsfield account has 516.5 credits remaining. Use `gpt_image_2_6` model with `transparent: true` for icon generation. Medium quality = 1 credit each.

---

## Questions Pending from Rob
1. Custom domain for Roady?
2. Want to add real Google Places API key now or Phase 2?
3. Supabase project — create new or use existing org?
4. App name in stores eventually — "Roady" or "Roady — AI Driving Companion"?
