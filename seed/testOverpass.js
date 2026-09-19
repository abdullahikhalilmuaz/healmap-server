const fetchWithTimeout = async (url, options, timeoutMs = 60000) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
};

const run = async () => {
  // 1. How are Nigerian states named in OSM?
  const nameQuery = `
[out:json][timeout:60];
area["boundary"="administrative"]["admin_level"="4"]["ISO3166-2"~"^NG-"];
out tags;
  `.trim();

  console.log("🔍 Querying Nigerian states in OSM...");
  const url = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(nameQuery)}`;
  const res = await fetchWithTimeout(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "HealMap-FYP/1.0",
    },
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); }
  catch { console.log("Bad JSON:", text.slice(0, 300)); return; }

  const elements = json.elements || [];
  console.log(`Found ${elements.length} Nigerian states. Showing first 20:\n`);
  elements.slice(0, 20).forEach((el) => {
    console.log(`  name="${el.tags?.name}" | name:en="${el.tags?.["name:en"]}" | ISO="${el.tags?.ISO3166_2 || el.tags?.["ISO3166-2"]}"`);
  });

  // 2. Try a Katsina hospital search using a bbox instead of area
  console.log("\n🔍 Testing bbox query for Katsina center...");
  const bboxQuery = `
[out:json][timeout:60];
(
  node["amenity"="hospital"](12.94,7.55,13.04,7.66);
  way["amenity"="hospital"](12.94,7.55,13.04,7.66);
);
out center tags;
  `.trim();

  const url2 = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(bboxQuery)}`;
  const res2 = await fetchWithTimeout(url2, {
    headers: { Accept: "application/json", "User-Agent": "HealMap-FYP/1.0" },
  });
  const json2 = await res2.json();
  console.log(`Bbox query returned ${json2.elements?.length || 0} elements.`);
  (json2.elements || []).slice(0, 5).forEach((el) => {
    console.log(`  ${el.tags?.name || "(unnamed)"} @ ${el.lat || el.center?.lat}, ${el.lon || el.center?.lon}`);
  });
};

run().catch((e) => console.error("Error:", e.message));