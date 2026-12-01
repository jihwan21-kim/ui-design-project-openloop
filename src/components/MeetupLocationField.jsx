import { useEffect, useId, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { campusCenter, campusPlaces, locationPoint, pinLocation } from '../data/meetupLocation.js';

function CampusMap({ value, onChange, descriptionId }) {
  const container = useRef(null);
  const map = useRef(null);
  const selected = useRef(null);
  const change = useRef(onChange);
  const [tilesUnavailable, setTilesUnavailable] = useState(false);

  useEffect(() => {
    change.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const instance = L.map(container.current, {
      scrollWheelZoom: false,
      minZoom: 13,
      maxZoom: 19,
      maxBounds: [[40.79, -73.985], [40.828, -73.938]],
      maxBoundsViscosity: 1,
      attributionControl: false,
    }).setView(campusCenter, 16);
    map.current = instance;
    L.control.attribution({ prefix: false }).addTo(instance);
    const tiles = L.tileLayer(
      import.meta.env.VITE_OSM_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
        noWrap: true,
        referrerPolicy: 'strict-origin-when-cross-origin',
      }
    ).addTo(instance);
    tiles.on('tileerror', () => setTilesUnavailable(true));
    tiles.on('tileload', () => setTilesUnavailable(false));
    instance.on('click', ({ latlng }) => {
      change.current(pinLocation(latlng.lat, latlng.lng));
    });
    const icon = L.divIcon({
      className: 'meetup-campus-marker',
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });
    for (const place of campusPlaces) {
      const marker = L.marker(place.point, {
        icon, title: place.name, autoPanOnFocus: false,
      }).addTo(instance);
      marker.getElement()?.setAttribute('aria-label', place.name);
      marker.bindTooltip(place.name);
      marker.on('click', () => change.current(place.name));
    }
    return () => {
      instance.remove();
      map.current = null;
      selected.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    selected.current?.remove();
    selected.current = null;
    const point = locationPoint(value);
    if (point) {
      selected.current = L.circleMarker(point, {
        radius: 17, color: '#0a5786', fillColor: '#95d5ff', fillOpacity: 0.35,
        weight: 3, interactive: false,
      }).addTo(instance);
      if (!instance.getBounds().contains(point) && instance.options.maxBounds &&
          L.latLngBounds(instance.options.maxBounds).contains(point)) instance.panTo(point);
    }
  }, [value]);

  return (
    <>
      <div ref={container} className="meetup-campus-map" role="region"
        aria-label="Columbia and Barnard campus map" aria-describedby={descriptionId} />
      {tilesUnavailable && <small role="status">Map tiles are unavailable. You can still use a campus shortcut or type your location.</small>}
    </>
  );
}

export default function MeetupLocationField({ value, onChange, onBlur, error }) {
  const id = useId();
  return (
    <fieldset className="form-section meetup-location-field">
      <legend>Location (required)</legend>
      <p id={id + '-help'}>Choose a campus marker, drop a pin, or type a place name or address.</p>
      <CampusMap value={value} onChange={onChange} descriptionId={id + '-help'} />
      <div className="choice-group" role="group" aria-label="Campus locations">
        {campusPlaces.map(({ name }) => (
          <button type="button" key={name} aria-pressed={value === name} onClick={() => onChange(name)}>
            {name}
          </button>
        ))}
      </div>
      <label className="form-field">
        Place name or address
        <input
          required
          placeholder="e.g. 3015 Broadway, New York, NY"
          value={value}
          onBlur={onBlur}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? id + '-error' : undefined}
        />
      </label>
      {error && <small id={id + '-error'} className="error">{error}</small>}
    </fieldset>
  );
}
