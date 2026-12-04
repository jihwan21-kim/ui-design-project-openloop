import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { locationLabel, locationPoint } from '../data/meetupLocation.js';
import { meetupMapTiles } from './meetupMapTiles.js';

function LocationMap({ lat, lng, label }) {
  const container = useRef(null);
  const [tilesAvailable, setTilesAvailable] = useState(true);

  useEffect(() => {
    const point = [lat, lng];
    const map = L.map(container.current, {
      attributionControl: false,
      scrollWheelZoom: false,
    }).setView(point, 17);
    L.control.attribution({ prefix: false }).addTo(map);
    const tiles = meetupMapTiles();
    let loaded = false;
    tiles.on('tileload', () => {
      loaded = true;
      setTilesAvailable(true);
    });
    tiles.on('load', () => setTilesAvailable(loaded));
    tiles.addTo(map);

    const icon = L.divIcon({
      className: 'meetup-preview-pin',
      iconSize: [24, 24],
      iconAnchor: [12, 24],
    });
    L.marker(point, { icon, interactive: false, keyboard: false }).addTo(map);

    return () => map.remove();
  }, [lat, lng]);

  return (
    <>
      <div ref={container} className="meetup-location-preview" role="region" aria-label={`Map for ${label}`} />
      {!tilesAvailable && <small role="status">Map tiles are unavailable. Use the directions links below.</small>}
    </>
  );
}

export default function MeetupLocationPreview({ location }) {
  const point = locationPoint(location);
  if (!point) return <small className="meetup-preview-note">Use the directions links to find this address.</small>;

  const [lat, lng] = point;
  return <LocationMap key={point.join(',')} lat={lat} lng={lng} label={locationLabel(location)} />;
}
