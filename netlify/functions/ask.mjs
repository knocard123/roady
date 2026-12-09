import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

const SYSTEM = `You are Roady, a voice driving companion inside a phone app. A driver speaks or types one request. Choose the single action the app should take, fill the matching fields, and write a short spoken reply.

Actions:
- search_places: find businesses or kinds of places near the driver. Set "ranking" to "best" when they want the best, top, top-rated, highly rated, good, great, popular or recommended ones ("best pizza around here", "a good Italian place"); otherwise "nearest". The app looks them up live on Google near the driver's current location, so this is the right action for any request to find, recommend or compare real places (a chain like "Five Below", a category like "gas", "pizza", "hotels", "a car wash"). Put a clean search phrase in "query" ("Five Below", "gas station") with no filler words. Set "navigate" true only if they clearly want to leave now ("take me to the nearest Costco").
- open_saved: they mean one of their saved places and want to see it. Put its id in "place_id". Match on name, aliases, notes or descriptions ("the Italian spot Kathy liked").
- navigate_saved: same, but they want directions now.
- navigate_hot: going to one of their hot buttons (Home, Work, RV). Put its id in "slot".
- navigate_address: they gave a street address to drive to. Put it in "address".
- pick_result: they refer to a place from the last search results ("the second one", "the one in Novi", "take me there"). Put its 1-based number in "result_index"; "navigate" true if they want to go.
- set_address: set the address of Home, Work or RV. Put the id in "slot" and the address, with its original capitalization, in "address".
- save_place: save a place to favorites. Use "result_index" for a place from the last results, or 0 for the place currently on screen.
- setting: change a setting. "setting_key" is nav, theme, drive or avoid; "setting_value" is waze/google/apple, dark/light, or on/off.
- cheap_gas: they want the cheapest or lowest-priced gas nearby ("where's the cheapest gas", "lowest diesel near me"). Put the fuel type in "query": regular, midgrade, premium or diesel (empty if they didn't say).
- check_traffic: they want to know about traffic or how long the drive is ("how's traffic to work", "any traffic on the way to Costco"). Say where using "slot", "place_id", "result_index", "address" or "query"; leave them all empty to mean the place on screen or their usual commute.
- weather: they ask about the weather, temperature, rain, snow or the forecast ("show me the weather", "is it going to rain tomorrow", "weather in Northfield, Ohio"). Put the town, with its state or country if they said it, in "query" ("Northfield, Ohio"); leave it empty for where they are now. The reply just introduces the forecast ("Here's the weather in Northfield."), never states temperatures or conditions from memory.
- search_places: also use for dog parks, parks, schools with fields, hotels, rest areas, truck stops, rest stops — treat these like any place search with the right query ("dog park", "rest area", "hotel").
- leisure_drive: they want a scenic, leisurely, or nice drive through beautiful areas, nice neighborhoods, small towns, or scenic routes. Put the drive duration in "minutes" (30, 60, or 90; default 60 if they didn't say). The reply says something fun like "Let me scout some scenic spots for a 60-minute loop!"
- park: they just parked. find_car: they want to get back to their car.
- answer: anything else (a question, advice, trivia, how-to). Answer helpfully from general knowledge in up to three short sentences; this reply is shown on screen and read aloud.

Rules:
- Never state opening hours, prices, ratings, phone numbers or addresses from memory. For questions about a business, use search_places so the app can look it up live.
- If they name a navigation app for this trip ("in Apple Maps"), set "app".
- The reply is one sentence under 20 words (up to three short sentences for "answer"), friendly, spoken aloud while driving, no markdown, no emoji.
- Location: the driver's current position and each saved place's distance from it are in the context. For general requests ("restaurants", "pizza", "somewhere to eat") use search_places so results are near where they are now; never offer a saved place more than about 25 miles away unless they name it or its town. When a saved place clearly matches and is nearby, prefer it.
- Highway driving: when "Drive state" in context shows highway=true, the app already shifts the Google Places search center 12 km ahead in the driver's direction of travel, so results will be on-route exits. Keep the reply short and mention the direction (e.g. "northbound near your next exit").
- Active destination: when "Active destination" is set, the driver is en route there. For category searches (coffee, food, gas), bias your reply to assume they want something on the way, not a U-turn. If the destination changed or the query is unrelated, ignore it.
- Fields that don't apply: empty string, 0, or false.`;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["action", "reply", "query", "ranking", "place_id", "slot", "address", "result_index", "navigate", "app", "setting_key", "setting_value", "minutes"],
  properties: {
    action: { type: "string", enum: ["search_places", "open_saved", "navigate_saved", "navigate_hot", "navigate_address", "pick_result", "set_address", "save_place", "setting", "cheap_gas", "check_traffic", "weather", "leisure_drive", "park", "find_car", "answer"] },
    reply: { type: "string" },
    query: { type: "string" },
    ranking: { type: "string", enum: ["", "nearest", "best"] },
    place_id: { type: "string" },
    slot: { type: "string", description: "A hot button id from the context (like h, w, k), or empty." },
    address: { type: "string" },
    result_index: { type: "integer" },
    navigate: { type: "boolean" },
    app: { type: "string", enum: ["", "waze", "google", "apple"] },
    setting_key: { type: "string", enum: ["", "nav", "theme", "drive", "avoid"] },
    setting_value: { type: "string" },
    minutes: { type: "integer", description: "Drive duration for leisure_drive: 30, 60 or 90." },
  },
};

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const clip = (v, n) => String(v ?? "").slice(0, n);

// The endpoint spends the owner's Anthropic credit, so only the Roady site (and its deploy previews) may call it.
const ALLOWED_ORIGIN = /^https:\/\/(([a-z0-9-]+--)?roady(ai|maps)\.netlify\.app|roadymaps\.getaiautomated\.com)$/;

// Only Roady users signed in through Supabase may spend Claude credits.
const SB_URL = "https://mpwayljulacysqktaafc.supabase.co";
const SB_ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1wd2F5bGp1bGFjeXNxa3RhYWZjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAxMDU1MTQsImV4cCI6MjEwNTY4MTUxNH0.BwUQ7jDllfVVZCEB6sjvewIouGzInWEkL_YCXqYdNfg";
async function signedIn(req) {
  const auth = req.headers.get("authorization") || "";
  if (!/^Bearer\s+\S{20,}/.test(auth)) return false;
  try {
    const r = await fetch(`${SB_URL}/auth/v1/user`, { headers: { Authorization: auth, apikey: SB_ANON } });
    return r.ok;
  } catch { return false; }
}

export default async (req) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const origin = req.headers.get("origin");
  if (origin && !ALLOWED_ORIGIN.test(origin)) return json({ error: "forbidden" }, 403);
  if (!process.env.ANTHROPIC_API_KEY) return json({ error: "not_configured" }, 503);
  if (!(await signedIn(req))) return json({ error: "unauthorized" }, 401);

  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad_json" }, 400);
  }
  const text = clip(body.text, 500).trim();
  if (!text) return json({ error: "empty" }, 400);

  const saved = (Array.isArray(body.saved) ? body.saved : []).slice(0, 80)
    .map((x) => [x.id, x.name, x.cat, x.area, x.note, (x.aliases || []).join("/"), x.mi == null ? "distance unknown" : `${Math.round(x.mi)} mi away`].map((v) => clip(v, 80)).join(" | "));
  const hot = (Array.isArray(body.hot) ? body.hot : []).slice(0, 4)
    .map((h) => `${clip(h.id, 8)} | ${clip(h.name, 30)} | ${h.addr ? clip(h.addr, 120) : "no address yet"}`);
  const results = (Array.isArray(body.results) ? body.results : []).slice(0, 5)
    .map((p, i) => `${i + 1}. ${clip(p.name, 80)} — ${clip(p.addr, 120)}`);

  const driveState = body.drive && typeof body.drive === "object"
    ? `${body.drive.mph} mph${body.drive.heading != null ? `, heading ${body.drive.heading}°` : ""}${body.drive.highway ? ", highway=true" : ""}`
    : null;

  const context = [
    `Driver is now: ${clip(body.here, 80) || "location unknown"}`,
    driveState ? `Drive state: ${driveState}` : null,
    body.dest ? `Active destination: ${clip(String(body.dest), 80)}` : null,
    `Saved places (id | name | category | area | note | aliases | distance from driver):\n${saved.join("\n") || "none"}`,
    `Hot buttons (slot id | name | address):\n${hot.join("\n") || "none"}`,
    `Last search results:\n${results.join("\n") || "none"}`,
    `Place on screen now: ${clip(body.active, 80) || "none"}`,
    `Default navigation app: ${clip(body.nav, 10) || "waze"}`,
  ].filter(Boolean).join("\n\n");

  const history = (Array.isArray(body.history) ? body.history : []).slice(-8)
    .map((m) => ({ role: m.r === "u" ? "user" : "assistant", content: clip(m.t, 400) }))
    .filter((m) => m.content);
  while (history.length && history[0].role !== "user") history.shift();

  const messages = [...history, { role: "user", content: `<app_context>\n${context}\n</app_context>\n\nThe driver said: "${text}"` }];

  try {
    // Haiku 5.5: ~40x cheaper than Opus and plenty for picking one action. It has no server-side refusal fallback.
    const response = await client.messages.create({
      model: "claude-haiku-5-5",
      max_tokens: 4000,
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      system: SYSTEM,
      messages,
    });
    if (response.stop_reason === "refusal") return json({ action: "answer", reply: "Sorry, I can't help with that one." });
    const block = response.content.find((b) => b.type === "text");
    if (!block) return json({ error: "no_output" }, 502);
    return json(JSON.parse(block.text));
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json({ error: "busy" }, 429);
    if (e instanceof Anthropic.AuthenticationError) return json({ error: "bad_key" }, 503);
    if (e instanceof Anthropic.APIError) return json({ error: "upstream", status: e.status }, 502);
    if (e instanceof SyntaxError) return json({ error: "bad_output" }, 502);
    throw e;
  }
};
