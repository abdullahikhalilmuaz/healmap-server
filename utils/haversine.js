// Haversine distance in km — used when we want to compute distance
// without relying on MongoDB $geoNear (e.g. for already-fetched lists).
const haversineKm = (lat1, lon1, lat2, lon2) => {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

// Rough ETA estimate assuming average 40 km/h in city traffic
const estimateEtaMinutes = (distanceKm) => {
  const avgSpeed = 40; // km/h
  return Math.max(1, Math.round((distanceKm / avgSpeed) * 60));
};

module.exports = { haversineKm, estimateEtaMinutes };
