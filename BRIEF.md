# Roady — Enhanced Product, UI & Implementation Brief (v2)

## Instructions to ChatGPT
You are designing **Roady**, a mobile web app (a mobile webpage, not a native app). Using this brief, produce **one high-fidelity mockup for every screen in section 5** at iPhone size (**390×844**, portrait).

Create screens sequentially, starting with screen 01; obtain approval before proceeding. Match the visual system in section 4 **exactly**: colors, fonts, corner radii, shadows, spacing and icon style. Present each screen as its own image or frame and label it with its screen number and name.

Use realistic sample content (included below). **Do not use any Waze, Google, Google Maps, Apple or Apple Maps logos, brand colors or brand shapes.** Use only the custom glyphs described here. There must be **no purple** anywhere.

Once all the screens are done, list any requirement you couldn't show visually.

---

## 1. Product summary
Roady is a personal driving companion that runs in the phone's browser. You speak or type naturally, resolve destinations using personal memory, obtain live information, and launch the preferred navigation app directly when intent is clear. Roady is a personal travel and local concierge, not a turn-by-turn navigation engine or business CRM. It remembers your favorite places with notes, briefs you before a trip, finds stops along the way, remembers where you parked, and can book a table, including having an AI place the phone call for you.

**User:** Rob Pickering, Rochester Hills, Michigan. Use "Rob" in the greetings.

---

## 2. Platform and technical rules
1. **Mobile webpage, not a native app.** It's designed for phone browsers, works one-handed, and can be added to the home screen (PWA).
2. **AI backend is Claude only.** There's **no Grok/Claude toggle** anywhere in the interface. Claude handles search, answers, briefings, paste parsing and favorites recall.
3. **Grok API is used only for outbound phone calls** (the voice agent, section 3.10). It runs on prepaid Grok credit with a budget of about **$10–15 a month**. Calls go out through **Twilio**, which places the call and streams the audio to Roady's server, and the server connects it to Grok's voice API. Results come back to the user as spoken audio and as a card.
4. **Navigation is handed off with deep links.** Roady never turns its own route directions into turn-by-turn guidance; it opens the driver's chosen nav app.
5. **Data:** Supabase (database plus pgvector for meaning-based favorites search).

---

## 3. Feature requirements

### 3.1 Voice search bar
- It sits at the top of the dashboard and is the main action, styled as a bright blue gradient card.
- It has a mic button and also takes typed text.
- Tapping the mic opens the listening state, which shows the transcript as it's heard.
- Example questions: "Is Carrie Cerino's open tonight?", "Gas near me", "Take me to work".

### 3.2 Hot buttons
- **Home 🏠, Work 💼, Kids 🎒.** The user can have **3, or 4 at most**.
- One tap launches navigation to the saved destination in the default nav app.
- Each shows the current drive time when available ("14 min"); never invent a time.
- They can be edited by long-press or from Settings: set the name, address and emoji.

### 3.3 Favorites (one list)
- Maintain one canonical favorites collection in Supabase, presented through customizable iPhone-style My Places folders and individual destination icons. Folders are organizational views, not duplicate destination records. Tap a folder to expand; tap a saved destination to navigate. Support add, rename, reorder, move and remove shortcuts; retain a searchable all-favorites view.
- Each favorite has a name, address, category emoji, **personal note** ("Ask for the booth by the window") and **date saved or last visited**.
- **Recall by meaning:** the user can say or type "that ice cream place in Ohio" or "the Italian spot Kathy liked." Claude turns the request into filters plus a search phrase, and pgvector ranks the matches. Results show why they matched ("Ice cream · Ohio · saved Aug 2026").
- Actions on each favorite: Go, Edit note, Delete.

### 3.4 Paste detection
- When the user pastes text (from a text message, an email or a website), Roady finds the address and **removes the text around it**, so it's left with a clean address.
- It shows a confirmation chip with the original text faded above it: "📍 8922 Ridge Rd, North Royalton, OH 44133 — Use this address?" The choices are Go, Save to favorites, and Edit.
- If the paste has more than one address, Roady lists them so the user can pick one.

### 3.5 Nav app buttons (deep links)
Three choices use **custom glyphs**, with no trademarks. The app name appears in plain text only:

| Glyph | Label | Avoid-highways badge |
|---|---|---|
| 🛞 Steering wheel | Waze | Gray "Partial" badge |
| 🧭 Compass rose | Google Maps | Orange "Avoids highways" badge |
| 🗺️ Folded map | Apple Maps | Gray "Partial" badge |

- The badges show only when the user has turned on **Avoid highways** in Settings. Google Maps supports avoiding highways fully through the deep link. For Waze and Apple Maps it's only partial, and the driver may have to set it in that app.
- The user's default app gets a blue outline. The hamburger drawer and dashboard navigation indicator provide a quick default-app picker. A spoken app choice overrides the default for that trip unless the user explicitly asks to change the default.

### 3.6 Result card
- This bottom sheet opens after a search.
- It shows the name, rating, category, address, an open or closed status chip (hours are loaded live and never guessed), a one-line AI answer, and drive time, distance and traffic.
- Actions: **Directions, Call, Book, Save**.
- Tapping Directions launches the selected/default app when destination is clear; expose the three nav choices via the preference indicator or an explicit request to change apps. Add Order when supported.

### 3.7 Pre-trip briefing
- Offer the briefing on request or for planned trips; do not force a briefing or confirmation before an unambiguous quick-navigation command. Important verified warnings may be spoken briefly.
- It covers **weather along the route** (not just at the destination), **traffic**, and a **recommended departure time** ("Leave by 6:15 PM to arrive at 7:00").
- It's shown in **two forms: a spoken summary and a card**.
- Any row with a warning gets an orange highlight.
- Buttons: "Hear it" and "Start trip."

### 3.8 Mid-route stop search
- While driving, the user says "Find a Tim Hortons near me."
- Roady uses the **current GPS location** and what highway they're on, then lists the nearest matches that are **ahead on the route**, showing how far off the highway each one is ("Exit 168 · 0.4 mi off I-75 · adds 6 min").
- Nav apps can't add a stop to a route that's already running, so tapping one **relaunches navigation with that stop as a fresh trip**.
- After the stop, a **"Resume to [original destination]"** button relaunches the original trip.

### 3.9 Park-and-pin
- **"I parked here"** saves the car's exact GPS coordinates, plus an optional note or photo ("Level 3, row F") and the time.
- **"Take me back to my car"**, said aloud or tapped, launches navigation (walking mode where the app supports it) to those exact coordinates.
- A small parked-car card shows on the dashboard until it's cleared.

### 3.10 Booking modal
- Fields: **party size, date and time**. All three can be filled **by voice** ("Table for 4 tomorrow at 7").
- There are **two booking paths**:
  1. **Direct booking online** through OpenTable or Resy where the restaurant supports it. This shows live open times.
  2. **AI phone call:** when there's no online booking, Grok's voice agent calls the restaurant through Twilio. It introduces itself as an AI calling on Rob's behalf, asks for the table, and reports back.
- **The call is never placed without the user's tap on "Start call."**
- A live call status card shows each step: Dialing, Talking to host, then Result.
- The result is spoken aloud and shown as a card: "Booked: 7:00 PM, party of 4, under Rob" or "No 7:00 available. They offered 7:45. Accept?"

### 3.11 Dashboard layout (top to bottom)
1. 3D city header with hamburger menu at upper left and a "GO" pill at upper right (quick-launch the last trip)
2. Greeting with avatar
3. **Voice search bar**
4. **Hot buttons row**
5. Parked-car card (only when a car is parked)
6. **My Places** app-style folders and individual shortcuts, with Edit and Add controls
7. **Recent** list with GO buttons; a compact preferred navigation indicator near the voice card
8. Bottom tab bar

---

## 4. Visual system (match exactly; the Roady design language)

### 4.1 Overall feel
The look is airy, friendly and built for one thumb. It uses a soft blue-gray background, **white rounded cards**, and **one bright blue gradient action card** per screen. Fonts are **bold and rounded**, icons are **colorful emoji-style**, and headers carry a **3D isometric city illustration**. It should feel clean, with nothing busy and no stock "AI" look.

### 4.2 Colors

| Token | Hex | Use |
|---|---|---|
| bg-app | #EEF2F8 | Background |
| surface | #FFFFFF | Cards, sheets, tiles |
| surface-tint | #E6EEFB | Inputs, selected chips, answer boxes |
| blue-500 | #3B82F6 | Gradient start, primary |
| blue-400 | #4DA3FF | Gradient end |
| blue-600 | #2563EB | Pressed state, links |
| sky-500 | #0EA5E9 | Secondary numbers, info |
| navy-900 | #0F1B3D | Headings, the tab bar's Search tile |
| slate-600 | #475569 | Body text |
| slate-400 | #94A3B8 | Captions, timestamps |
| divider | #E2E8F0 | Hairlines |
| orange-500 | #F28C28 | Warnings, avoids-highways badge |
| green-500 | #22A55B | Open now, good conditions, Home tab |
| teal-500 | #14B8A6 | Favorites tab |
| red-pin | #EF4444 | Pins, recording dot |
| amber-star | #F59E0B | Star ratings only |

**Primary gradient:** linear-gradient(135deg, #3B82F6, #4DA3FF). **No purple anywhere.**

### 4.3 Typography
The font is **Space Grotesk**.

| Style | Size / line height | Weight |
|---|---|---|
| Display | 34/40 | 700 |
| H1 | 28/34 | 700 |
| H2 | 24/30 | 700 |
| H3 | 18/24 | 600 |
| Body | 16/22 | 400 |
| Stat | 32/36 | 700 |
| Caption | 13/18 | 400 |
| Button | 16/20 | 600 |

### 4.4 Shapes, shadows and spacing
- **Corner radii:** cards 22px, gradient cards 24px, sheets 28px (top corners), buttons 16px, chips and pills fully rounded.
- **Card shadow:** 0 4px 16px rgba(15,27,61,0.06). **Gradient card shadow:** 0 10px 24px rgba(59,130,246,0.28). Cards have no borders.
- **Spacing:** 24px side margins, 12px between cards, 24px between sections, 20px card padding, tap targets at least 48px.

### 4.5 Components
- **Gradient action card:** a 64px translucent white icon tile on the left, a white H2 title, and a subtitle at 85% white.
- **Stat strip:** a white card with three cells separated by hairlines, each with a number on top and a caption below.
- **Tiles:** white cards in a two-column grid, each with an emoji icon and a bold label.
- **List rows:** 64px tall, with a 40px tinted icon circle, a title and subtitle, and a "GO" pill on the right.
- **Buttons:**
  - Primary: gradient, 52px tall.
  - Secondary: white with a hairline border and blue text.
  - Pill: blue, fully rounded (like "GO").
  - Icon circle: 56px white circle with a soft shadow.
  - Mic button: a gradient circle with a soft blue ring.

### 4.6 Icons
- **Feature icons:** full-color emoji style (🏠 💼 🎒 ⭐ 🕑 🍽️ 📞 📅 🔖 🌦️ 🚦 🚧 ⛽ 🚗 📍 ☕).
- **Utility icons:** rounded line icons with a 2px stroke.
- **Nav glyphs:** a steering wheel, a compass rose and a folded map, drawn as line icons on blue tiles. None of them may look like the real app logos.

### 4.7 Header
- The header is a full-width **3D isometric city illustration**, about 240px tall, in daylight colors: pale buildings, green trees, light-blue water.
- A **glowing blue route ribbon** runs from a white nav arrow to a **red pin**.
- In the center are the Roady app icon (a road and a red pin), the Display title **"Roady"** in white, and the tagline "Your companion for the road."
- A **"GO" pill** sits in the top-right corner.
- The art fades into the background at the bottom. Secondary screens use a compact 120px crop of the same art.

### 4.8 Tab bar
- A white bar with five **colored rounded-square icons** above small captions:
  - Home (green)
  - Favorites (teal)
  - Search (**navy**, never purple)
  - Trips (orange)
  - Me (avatar)
- The active tab has a blue caption and a soft glow.

---

### 4.9 Modes and templates (new)
- Standard light mode retains all original tokens. Follow the approved Field Pal-inspired Roady reference: centered logo and tagline over a pale 3D city map, blue route ribbon, soft blue-gray canvas, white rounded cards and colorful emoji-style icons. Avoid oversized typography or excessive shadows. No Day Route card on Home.
- Dark mode: proposed tokens #101827 background, #1C293D surfaces, #F1F5F9 text, #A9B8CC secondary text; retain the blue gradient and semantic colors with accessible contrast. Adapt header brightness without changing brand identity.
- Drive Mode is an independent toggle compatible with either theme and all templates. Prioritize voice, large readable text, 64px+ targets (proposed), Home/Work/Kids and My Places; suppress editing, dense lists and complex transactions while driving. Do not rely on automatic driving detection being available in a browser.
- Templates (proposed initial choices): Classic, App Grid, Minimal. Same functionality and data; layout only changes. Persist preference.
- Hamburger drawer: preferred navigation (Waze, Google Maps, Apple Maps), Drive Mode, Dark Mode, template selector, link to advanced settings. Dashboard also displays a tappable “Using Waze” style indicator. Use custom glyphs, not third-party logos.

## 5. Screens to design (one mockup each)

| # | Screen | Required content |
|---|---|---|
| 01 | Dashboard Home — revised | Approved city header, hamburger, GO, greeting, voice card, nav preference, Home/Work/Kids, My Places folders, recent list, tabs. No Day Route. |
| 02 | Dashboard with parked car | Parked 2:14 PM · Level 3, row F; Take me back. |
| 03 | Quick settings drawer | Nav app, Drive Mode, Dark Mode, template. |
| 04 | Drive Mode dashboard | Oversized mic and shortcuts, minimal distraction. |
| 05 | Dark Mode dashboard | Same approved layout in dark palette. |
| 06 | Template selector | Classic, App Grid, Minimal previews. |
| 07 | Expanded My Places folder | Restaurants folder with individual destination icons and close control. |
| 08 | Customize My Places | Add, rename, reorder, move and remove icons/folders. |
| 09 | Voice listening | Pulsing mic, live transcript, Cancel. |
| 10 | Roady conversation | Contextual voice/text conversation, follow-up hours question. |
| 11 | Multiple destination matches | Costco Northville vs Commerce Township; select and launch. |
| 12 | Business result | Carrie Cerino’s example; rating, address, verified hours, drive stats, Directions, Call, Book, Order, Save. |
| 13 | Navigation chooser | Custom glyphs, selected default, conditional avoid-highways badges, Start trip. |
| 14 | Navigation handoff | Opening Waze, destination, fallback Open Waze button. |
| 15 | Pre-trip briefing | Route weather, traffic, departure, Hear it, Start trip. |
| 16 | Paste detection | Faded original message, clean address, Go/Save/Edit; multiple address variant. |
| 17 | Favorites recall | Meaning-based query, match reasons, notes and dates. |
| 18 | Destination profile | Name, address, emoji, notes, aliases, visit history, usual order, Go/Edit/Delete. |
| 19 | Trips dashboard | Current, previous and planned trips; resume action. |
| 20 | Multi-stop planner | Add/reorder stops; launch each leg as supported. |
| 21 | Mid-route stop search | Tim Hortons ahead on I-75, exit, detour, Stop here. |
| 22 | Resume original trip | Navigating to stop; Resume to Carrie Cerino’s. |
| 23 | Restaurant actions | La Marsa: Directions, Reserve, Order online, Call. |
| 24 | Online reservation | Party size, date, time, voice fill, verified availability or external booking link. |
| 25 | Food ordering | Usual order or new items, quantities, modifiers, pickup details, review. |
| 26 | AI call confirmation | AI disclosure, restaurant, request summary, estimated cost if available, Start call. |
| 27 | Live call status | Dialing, Talking to host, Result, live captions. |
| 28 | Call result | Confirmed booking/order or alternate offer; accept/decline, calendar, directions. |
| 29 | Me and advanced settings | Default nav, avoid highways, hot buttons editor, voice, call budget, memory/privacy controls. |
| 30 | First-run onboarding | Set Home, Work, Kids and preferred navigation. |

All business details, hours, travel times, orders and history in mockups are illustrative, not live verified facts. Use scrolling where content exceeds 390×844; keep bottom navigation fixed where appropriate.

## 6. Do and don't
- **Do:** use one gradient card per screen, white cards on blue-gray, emoji icons, generous spacing and realistic content.
- **Don't:**
  - Use any purple, any third-party logos, or a Grok/Claude toggle.
  - Use busy backgrounds, stock "AI" art or tiny text. Dark mode is an explicitly supported alternative theme; no purple in either theme.
  - Make captions disappear in under 2–3 seconds in any motion notes.

---

## 7. Logo
Design a logo for **Roady**. Base it on a **small road mark**: a short stretch of road, drawn simply enough to read clearly at app-icon size. It should be friendly and modern and fit the visual system in section 4. Make **three concept directions**, and show each as the app icon (1024×1024 rounded square), the horizontal logo (mark plus wordmark), and a 32px favicon.

### Concept 1: Minimal road line plus wordmark
- A single curved road line with a dashed center stripe that sweeps up and to the right, ending in a small **red pin** (#EF4444).
- Next to it is the word **"Roady"** in **Space Grotesk Bold** (700), navy #0F1B3D, with -0.01em letter spacing.
- On the app icon, the road line is white on the blue gradient.

### Concept 2: Road path forming the letter R
- The bowl and leg of a capital **R** are drawn as a road: a solid outline with a dashed white center stripe. The leg of the R curves off like a road heading toward the horizon.
- A small white nav arrow sits on the road, or a red pin sits at the end of the leg.
- It works alone as the app icon. Its wordmark is the same Space Grotesk Bold.

### Concept 3: Small 3D road segment
- A small **isometric 3D road tile** in the same style as the header's 3D city illustration: a soft-lit curved road segment with a dashed center line, a little green grass, and a red pin standing on it.
- It has soft shadows and daylight colors, like a piece cut from the header scene.
- On the app icon, the tile floats on the blue gradient.

### Color guidance
- **Background / app icon fill:** the primary gradient, linear-gradient(135deg, #3B82F6, #4DA3FF). The alternate light version uses the soft blue-gray #EEF2F8.
- **Road:** white (#FFFFFF) on the gradient, or blue #3B82F6 on light backgrounds. Center dashes are white.
- **Accent:** red pin #EF4444, used once and small.
- **Wordmark:** navy #0F1B3D on light backgrounds, white on the gradient.
- Use **no purple**, no more than three colors per version, and no third-party map logos or look-alikes.
- Deliver full-color, single-color navy and single-color white versions of each concept.

## 8. Conversational intelligence and action rules (new)

- Claude resolves destinations against saved places, aliases, explicit visit history and semantic notes before external place search. Do not assume a visit merely from a search or navigation launch; distinguish confirmed visits, saved places and requested trips. Ask permission for location access and history collection.
- “Let's go to Costco”: if two familiar locations match, show Northville and Commerce Township with clear labels; selecting one authorizes navigation immediately. Do not guess the branch.
- “Take me to that pizza place in Birmingham”: infer Brooklyn Pizza from memory when supported; ask if uncertain. “What time do they close?” retains the active place and retrieves current hours.
- “Take me there using Waze”: resolve destination, announce the handoff, open Waze via supported deep link. Explicit directions intent plus an unambiguous destination needs no extra confirmation. Information-only questions must not trigger navigation.
- “Make Waze my default”, “Turn on Drive Mode”, “Switch to dark mode”, “Use the App Grid template”: apply and persist the requested setting, acknowledge it; one-trip nav overrides do not change defaults.
- La Marsa example: resolve branch; distinguish directions, online ordering, reservations and AI phone ordering. Ask whether to use a previously saved usual order, collect changes and quantities, then present the full order for explicit approval. Do not invent a usual order. Confirm pickup name/time, relevant price or uncertainty, and any substitutions before commitments.
- Outbound phone calls use the original Grok voice + Twilio architecture, subject to integration validation. Disclose AI identity, obtain Start call tap, relay confirmed results, never claim an order or reservation succeeded without confirmation. If a restaurant offers a material change, seek approval before accepting. Online orders/reservations require supported provider integration or external handoff; no fabricated availability or success.
- Use live place data for hours, location and phone; live route/weather data for travel estimates. If unavailable, label unknown rather than guess.

## 9. Implementation handoff for Claude (new)

- Preserve the original mobile PWA, Claude-only conversational backend, Supabase + pgvector, Grok outbound voice via Twilio, and proposed $10–15 monthly call budget. Provider capabilities, prices and credentials must be validated before implementation.
- Suggested data entities: users/preferences, places (canonical provider ID and coordinates), aliases, folders/folder items, shortcuts, visit events, saved orders/order items, conversations, trips/trip stops, parking pins, action approvals, call jobs/results. Apply per-user row-level security; keep API secrets server-side. Allow viewing, editing and deleting personal memory.
- Suggested navigation links: Waze HTTPS deep link with destination coordinates and navigate=yes; Google Maps directions URL with api=1 and destination; Apple Maps directions URL with daddr. Validate on iOS/Android and installed/uninstalled app cases. Browser user-activation restrictions can prevent automatic external launches after asynchronous voice processing; offer a prominent user-tappable Open [app] fallback. Do not claim launch success without evidence.
- Browser microphone, speech playback and GPS require permissions and platform testing. Background location and wake-word listening are not guaranteed for a PWA. Route-aware stop search requires a separate route corridor estimate; Roady cannot assume access to live Waze route state.
- Keep navigation and information queries separate from transactional actions. Use explicit approval records and idempotency to prevent duplicate calls/orders. Provide pending, failed, cancelled and unknown states.
- Acceptance checks: one-tap saved destination; ambiguous Costco choice; conversational pizza recall and hours follow-up; spoken Waze override; persistent default; voice-controlled theme/mode/template; expandable folders; approved order/call; external-app fallback; no Day Route on Home; no purple or third-party logos.
- Design deliverables: approve screen 01 first, then generate individual numbered mockups in sequence. Keep approved screenshots as visual references for Claude. Logo concepts remain as specified in section 7.

## 10. Revision decisions

User updates supersede the original no-folders/no-dark-mode rules and mandatory navigation chooser/briefing. Day Route moves to Trips. Classic/App Grid/Minimal names, dark palette, 64px Drive Mode targets, data model and 30-screen grouping are proposed design/implementation defaults, not final user approvals. Original sample user location and other source examples are retained; verify actual location dynamically when needed. This brief is a specification, not a working implementation or verified integration.
