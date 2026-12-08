const mongoose = require("mongoose");
const dotenv = require("dotenv");
const path = require("path");
dotenv.config({ path: path.join(__dirname, "..", ".env") });

const connectDB = require("../config/db");
const Hospital = require("../models/Hospital");
const Department = require("../models/Department");
const User = require("../models/User");

// ============================================================
// FAST SETTINGS
// ============================================================
const STATES = [
  { name: "Kano", iso: "NG-KN" },
  { name: "Katsina", iso: "NG-KT" },
  { name: "Kaduna", iso: "NG-KD" },
];

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.osm.ch/api/interpreter",
];

const SLEEP_BETWEEN_STATES_MS = 1500; // ← 1.5s instead of 15s

// ============================================================
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clean = (v) =>
  typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

const buildQuery = (iso) =>
  `
[out:json][timeout:120];
area["ISO3166-2"="${iso}"][admin_level=4]->.a;
(
  node["amenity"="hospital"](area.a);
  way["amenity"="hospital"](area.a);
  relation["amenity"="hospital"](area.a);
  node["amenity"="clinic"](area.a);
  way["amenity"="clinic"](area.a);
  relation["amenity"="clinic"](area.a);
);
out center tags;
`.trim();

const fetchOverpass = async (query) => {
  let lastErr = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const url = `${endpoint}?data=${encodeURIComponent(query)}`;
      const res = await fetch(url, {
        method: "GET",
        headers: {
          Accept: "application/json",
          "User-Agent": "HealMap-FYP/1.0",
        },
      });
      if (res.status === 429) {
        await sleep(10000);
        throw new Error("HTTP 429");
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      return JSON.parse(text);
    } catch (err) {
      console.warn(`  ⚠️  ${endpoint}: ${err.message}`);
      lastErr = err;
      await sleep(1000);
    }
  }
  throw lastErr || new Error("All endpoints failed");
};

const extractPhone = (t) =>
  clean(t.phone) || clean(t["contact:phone"]) || clean(t.mobile) || "";

const extractAddress = (t) => {
  const parts = [
    clean(t["addr:street"]),
    clean(t["addr:suburb"]),
    clean(t["addr:city"]),
    clean(t["addr:state"]),
  ].filter(Boolean);
  return parts.join(", ");
};

const extractType = (t) => {
  if (clean(t.amenity) === "clinic") return "clinic";
  if (t.healthcare === "specialist" || t.speciality) return "specialist";
  return "hospital";
};

const extractDepartments = (t) => {
  const set = new Set();
  if (t.healthcare && t.healthcare !== "hospital" && t.healthcare !== "clinic")
    set.add(cap(clean(t.healthcare)));
  if (t.speciality)
    String(t.speciality)
      .split(";")
      .forEach((s) => clean(s) && set.add(cap(clean(s))));
  if (t["healthcare:speciality"])
    String(t["healthcare:speciality"])
      .split(";")
      .forEach((s) => clean(s) && set.add(cap(clean(s))));
  return Array.from(set);
};

const hasEmergency = (t) => {
  if (t.emergency === "yes") return true;
  if (t["emergency:phone"]) return true;
  if (t.opening_hours && /24\/7/i.test(t.opening_hours)) return true;
  return false;
};

const parseElement = (el, stateName) => {
  const tags = el.tags || {};
  const name = clean(tags.name) || clean(tags["name:en"]);
  if (!name) return null;

  let lat, lng;
  if (el.type === "node") {
    lat = el.lat;
    lng = el.lon;
  } else if (el.center) {
    lat = el.center.lat;
    lng = el.center.lon;
  } else return null;

  if (typeof lat !== "number" || typeof lng !== "number") return null;

  const type = extractType(tags);
  const phone = extractPhone(tags);
  const address = extractAddress(tags) || `${stateName} State, Nigeria`;

  return {
    name,
    address,
    city: clean(tags["addr:city"]) || "",
    state: stateName,
    phone: phone || "Not available",
    emergencyContact: phone || "",
    email: clean(tags.email) || clean(tags["contact:email"]) || "",
    website: clean(tags.website) || clean(tags["contact:website"]) || "",
    description:
      clean(tags.description) ||
      `${type === "clinic" ? "Clinic" : "Hospital"} in ${stateName} State.`,
    location: { type: "Point", coordinates: [lng, lat] },
    type,
    departments: extractDepartments(tags),
    services: [],
    openingHours: clean(tags.opening_hours) || "Not specified",
    hasEmergency: hasEmergency(tags),
    hasParking: tags.parking === "yes",
    acceptsInsurance: tags.insurance === "yes",
    images: [],
    verified: true,
    rating: 0,
    reviewCount: 0,
    osmId: `${el.type}/${el.id}`,
  };
};

// ============================================================
// SEED ONE STATE (bulk-insert)
// ============================================================
const seedState = async (state, adminId) => {
  console.log(`\n🔍 ${state.name} (${state.iso})...`);

  let data;
  try {
    data = await fetchOverpass(buildQuery(state.iso));
  } catch (err) {
    console.error(`  ❌ Failed: ${err.message}`);
    return { inserted: 0, skipped: 0 };
  }

  const elements = data.elements || [];
  console.log(`  📦 ${elements.length} raw elements`);

  // 1 DB query to preload everything
  const existing = await Hospital.find({}, "name state slug").lean();
  const existingKeys = new Set(
    existing.map(
      (h) => `${h.name.toLowerCase()}|${(h.state || "").toLowerCase()}`,
    ),
  );
  const existingSlugs = new Set(existing.map((h) => h.slug));

  const seenNames = new Set();
  const docsToInsert = [];
  let skipped = 0;

  for (const el of elements) {
    const parsed = parseElement(el, state.name);
    if (!parsed) {
      skipped++;
      continue;
    }

    const key = `${parsed.name.toLowerCase()}|${state.name.toLowerCase()}`;
    if (seenNames.has(key) || existingKeys.has(key)) {
      skipped++;
      continue;
    }
    seenNames.add(key);

    let slug = parsed.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80);
    if (existingSlugs.has(slug))
      slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;
    existingSlugs.add(slug);

    docsToInsert.push({ ...parsed, slug, createdBy: adminId });
  }

  if (!docsToInsert.length) {
    console.log(`  ✅ ${state.name}: 0 new, ${skipped} skipped`);
    return { inserted: 0, skipped };
  }

  // Bulk insert all at once
  let inserted = 0;
  try {
    const results = await Hospital.insertMany(docsToInsert, { ordered: false });
    inserted = results.length;

    // Bulk insert departments for all new hospitals
    const deptDocs = [];
    results.forEach((h) => {
      (h.departments || []).forEach((name) => {
        deptDocs.push({
          hospital: h._id,
          name,
          available24h: h.hasEmergency,
        });
      });
    });
    if (deptDocs.length) {
      await Department.insertMany(deptDocs, { ordered: false }).catch(() => {});
    }
  } catch (err) {
    // insertMany with ordered:false still inserts valid ones on error
    inserted = err.insertedDocs?.length || 0;
    console.warn(`  ⚠️  Partial insert: ${err.message}`);
  }

  console.log(`  ✅ ${state.name}: ${inserted} inserted, ${skipped} skipped`);
  return { inserted, skipped };
};

// ============================================================
// MAIN
// ============================================================
const seed = async () => {
  try {
    console.log("🔌 Connecting...");
    await connectDB();

    console.log("\n🧹 Clearing hospitals & departments...");
    // await Hospital.deleteMany({});
    await Department.deleteMany({});

    console.log("👤 Ensuring admin...");
    let admin = await User.findOne({ email: "admin@healmap.com" });
    if (!admin) {
      admin = await User.create({
        name: "Admin",
        email: "admin@healmap.com",
        password: "admin123",
        role: "admin",
      });
      console.log("   Created admin@healmap.com / admin123");
    }

    console.log(`\n🌍 Fast-seeding ${STATES.length} states\n`);

    let total = 0;
    let totalSkipped = 0;

    for (let i = 0; i < STATES.length; i++) {
      const { inserted, skipped } = await seedState(STATES[i], admin._id);
      total += inserted;
      totalSkipped += skipped;

      if (i < STATES.length - 1) {
        await sleep(SLEEP_BETWEEN_STATES_MS);
      }
    }

    console.log("\n" + "=".repeat(50));
    console.log(`🎉 DONE — ${total} hospitals inserted`);
    console.log(`   Skipped: ${totalSkipped}`);
    console.log("=".repeat(50));

    process.exit(0);
  } catch (err) {
    console.error("\n❌ Failed:", err);
    process.exit(1);
  }
};

seed();
