// Approximate visitor location from Netlify's edge (based on the connection, no GPS needed),
// so the weather banner can fill in the moment the app opens.
export default async (req, context) => {
  const g = context.geo || {};
  const body = {
    lat: g.latitude ?? null,
    lng: g.longitude ?? null,
    city: g.city || "",
    region: (g.subdivision && g.subdivision.code) || "",
    country: (g.country && g.country.code) || "",
  };
  return new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
};
