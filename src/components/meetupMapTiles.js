import L from 'leaflet';

export function meetupMapTiles() {
  return L.tileLayer(
    import.meta.env.VITE_OSM_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
      noWrap: true,
      referrerPolicy: 'strict-origin-when-cross-origin',
    },
  );
}
