import { campusPlaces } from './meetupLocation.js';
import { campusBuildingName } from './campusBuildings.js';

const cityStreets = 'https://www.locationservice.nyc/locationserviceapi/api/ReverseGeocoder';
const stateAddresses = 'https://gisservices.its.ny.gov/arcgis/rest/services/Locators/Street_and_Address_Composite/GeocodeServer/reverseGeocode';
const cityBuildings = 'https://services2.arcgis.com/IsDCghZ73NgoYoz5/ArcGIS/rest/services/NYC_Building_Footprint/FeatureServer/0/query';

function distanceMeters(lat, lng, y, x) {
  return 111_195 * Math.hypot(lat - y, (lng - x) * Math.cos(lat * Math.PI / 180));
}

function streetName(value) {
  if (!value || /^(CONNECTOR|DEAD END|UNNAMED)/i.test(value)) return '';
  return value.toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
    .replace(/^West /, 'W ').replace(/^East /, 'E ')
    .replace(/\b(\d+) Street\b/, (_, number) => {
      const n = Number(number);
      const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th');
      return number + suffix + ' St';
    })
    .replace(/ Street$/, ' St').replace(/ Avenue$/, ' Ave');
}

export function nearbyIntersection(segments, lat, lng) {
  const nodes = new Map();
  for (const segment of segments) {
    const street = streetName(segment.OnStreet);
    const points = segment.GeomWebMercator?.match(/-?\d+(?:\.\d+)?\s+-?\d+(?:\.\d+)?/g);
    if (!street || !points?.length) continue;
    for (const endpoint of [points[0], points.at(-1)]) {
      const [x, y] = endpoint.split(/\s+/).map(Number);
      const distance = distanceMeters(lat, lng, y, x);
      if (distance > 28) continue;
      const key = x.toFixed(5) + ',' + y.toFixed(5);
      if (!nodes.has(key)) nodes.set(key, { distance, streets: new Set() });
      nodes.get(key).streets.add(street);
    }
  }
  const closest = [...nodes.values()].filter((node) => node.streets.size >= 2)
    .sort((a, b) => a.distance - b.distance)[0];
  return closest ? [...closest.streets].slice(0, 2).sort((a, b) => {
    return Number(!/^[WE] \d/.test(a)) - Number(!/^[WE] \d/.test(b));
  }).join(' & ') : '';
}

async function getJson(endpoint, params, signal) {
  const url = new URL(endpoint);
  url.search = new URLSearchParams(params);
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]) });
  if (!response.ok) throw new Error('Location lookup failed');
  return response.json();
}

export async function lookupCampusLocation(lat, lng, signal) {
  const exactBuilding = campusBuildingName(lat, lng);
  if (exactBuilding) return exactBuilding;

  const [building, streets, address] = await Promise.allSettled([
    getJson(cityBuildings, {
      f: 'json', where: 'NAME IS NOT NULL', geometry: `${lng},${lat}`,
      geometryType: 'esriGeometryPoint', inSR: '4326',
      spatialRel: 'esriSpatialRelIntersects', outFields: 'NAME', returnGeometry: 'false',
    }, signal),
    getJson(cityStreets, { CoordinateType: 'LatLong', Latitude: lat, Longitude: lng }, signal),
    getJson(stateAddresses, {
      f: 'json', distance: '55',
      location: JSON.stringify({ x: lng, y: lat, spatialReference: { wkid: 4326 } }),
    }, signal),
  ]);
  const cityBuilding = building.value?.features?.map((item) => item.attributes?.NAME?.trim()).find(Boolean);
  if (cityBuilding) return cityBuilding;
  const segments = Array.isArray(streets.value) ? streets.value : [];
  const crossing = nearbyIntersection(segments, lat, lng);
  if (crossing) return crossing;
  const streetAddress = address.value?.address?.Street?.trim();
  if (streetAddress) return streetAddress;
  const nearStreet = segments.find((segment) => Number(segment.Distance) <= 100 && streetName(segment.OnStreet));
  if (nearStreet) return 'Near ' + streetName(nearStreet.OnStreet);
  const landmark = campusPlaces.find(({ point: [y, x] }) => distanceMeters(lat, lng, y, x) <= 35);
  return landmark ? 'Near ' + landmark.name : '';
}
