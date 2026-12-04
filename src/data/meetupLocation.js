export const campusCenter = [40.8085, -73.9626];

export const campusPlaces = [
  { name: 'Butler Library', point: [40.8064, -73.9631] },
  { name: 'Low Memorial Library', point: [40.80833, -73.96194] },
  {
    name: 'The Diana Center',
    aliases: ['Diana Center', 'Diana Center Cafe'],
    point: [40.80986, -73.96297],
  },
];

// Preserve the existing string field so older events and Firestore rules still work.
const pinSuffix = /(?:^| · )Map pin \((-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)\)$/;

export function pinLocation(lat, lng, label = '') {
  const point = `Map pin (${lat.toFixed(6)}, ${lng.toFixed(6)})`;
  const name = label.replace(/\s+/g, ' ').trim().slice(0, 75);
  return name ? `${name} · ${point}` : point;
}

export function locationLabel(location) {
  if (!location) return '';
  const pin = pinSuffix.exec(location.trim());
  return pin ? location.trim().slice(0, pin.index).trim() || 'Pinned location' : location;
}

export function locationPoint(location) {
  const name = location.trim();
  const normalized = name.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const preset = campusPlaces.find((place) =>
    [place.name, ...(place.aliases || [])].some((label) => label.toLowerCase() === normalized)
  );
  if (preset) return preset.point;

  const match = pinSuffix.exec(name) || /^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/.exec(name);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? [lat, lng] : null;
}

export function directionsLinks(location) {
  const destination = locationPoint(location)?.join(',') ?? location.trim();
  const google = new URL('https://www.google.com/maps/dir/');
  google.search = new URLSearchParams({ api: '1', destination, travelmode: 'walking' });
  const apple = new URL('https://maps.apple.com/directions');
  apple.search = new URLSearchParams({ destination, mode: 'walking' });
  return { google: google.href, apple: apple.href };
}
