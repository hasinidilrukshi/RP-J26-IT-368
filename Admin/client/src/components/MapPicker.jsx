import { useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Circle, useMap, useMapEvents } from 'react-leaflet';
import Icon from './Icon';
import { pinIcon } from './mapPins';
import { DEFAULT_CENTER, DEFAULT_ZOOM, TILE_ATTR, TILE_URL } from '../constants';

const NOMINATIM = 'https://nominatim.openstreetmap.org';

function ClickHandler({ onPick }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

function Controller({ target }) {
  const map = useMap();
  useEffect(() => {
    // drawer slides in – make sure Leaflet measures the final size
    const t = setTimeout(() => map.invalidateSize(), 420);
    return () => clearTimeout(t);
  }, [map]);
  useEffect(() => {
    if (target) map.flyTo(target, Math.max(map.getZoom(), 13), { duration: 0.8 });
  }, [target, map]);
  return null;
}

async function reverseGeocode(lat, lng) {
  try {
    const r = await fetch(`${NOMINATIM}/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16`);
    const j = await r.json();
    return j.display_name || '';
  } catch {
    return '';
  }
}

/**
 * Click / drag / search to choose a location.
 * value: { lat, lng } | null
 */
export default function MapPicker({ value, onChange, onAddress, radius, color = '#107a5c', icon = 'pin' }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [target, setTarget] = useState(null);
  const debounce = useRef();

  const pick = async (lat, lng, label) => {
    const p = { lat: +lat.toFixed(6), lng: +lng.toFixed(6) };
    onChange(p);
    if (onAddress) onAddress(label || (await reverseGeocode(p.lat, p.lng)));
  };

  useEffect(() => {
    clearTimeout(debounce.current);
    if (q.trim().length < 3) {
      setResults([]);
      return;
    }
    debounce.current = setTimeout(async () => {
      setSearching(true);
      try {
        const r = await fetch(`${NOMINATIM}/search?format=json&limit=6&q=${encodeURIComponent(q)}`);
        setResults(await r.json());
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 450);
  }, [q]);

  const choose = (r) => {
    const lat = parseFloat(r.lat);
    const lng = parseFloat(r.lon);
    setTarget([lat, lng]);
    pick(lat, lng, r.display_name);
    setResults([]);
    setQ('');
  };

  const locateMe = () => {
    navigator.geolocation?.getCurrentPosition((pos) => {
      setTarget([pos.coords.latitude, pos.coords.longitude]);
      pick(pos.coords.latitude, pos.coords.longitude);
    });
  };

  const center = value ? [value.lat, value.lng] : DEFAULT_CENTER;

  return (
    <div className="map-picker">
      <div className="map-picker__search">
        <div className="search">
          <Icon name="search" />
          <input
            id="map-search"
            placeholder="Search a place, city or address…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
          />
          {searching && <span className="spinner" style={{ width: 14, height: 14, color: '#107a5c' }} />}
        </div>
        {results.length > 0 && (
          <div className="map-picker__results">
            {results.map((r) => (
              <button type="button" key={r.place_id} onClick={() => choose(r)}>
                <Icon name="pin" />
                <span>{r.display_name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <MapContainer center={center} zoom={value ? 13 : DEFAULT_ZOOM} className="map-picker__map" scrollWheelZoom>
        <TileLayer url={TILE_URL} attribution={TILE_ATTR} />
        <ClickHandler onPick={(lat, lng) => pick(lat, lng)} />
        <Controller target={target} />
        {value && (
          <>
            {radius > 0 && (
              <Circle
                center={[value.lat, value.lng]}
                radius={radius}
                pathOptions={{ color, fillColor: color, fillOpacity: 0.15, weight: 2, dashArray: '6 6' }}
              />
            )}
            <Marker
              position={[value.lat, value.lng]}
              icon={pinIcon(icon, color)}
              draggable
              eventHandlers={{ dragend: (e) => pick(e.target.getLatLng().lat, e.target.getLatLng().lng) }}
            />
          </>
        )}
      </MapContainer>

      {!value && <div className="map-hint">Click on the map to drop a pin</div>}

      <div className="map-picker__bar">
        <Icon name="target" size={16} />
        {value ? (
          <>
            <span className="coord">{value.lat.toFixed(5)}</span>
            <span className="coord">{value.lng.toFixed(5)}</span>
            <span>Drag the pin to fine-tune</span>
          </>
        ) : (
          <span>No location selected</span>
        )}
        <button type="button" className="btn btn--ghost btn--sm" onClick={locateMe} id="map-locate">
          <Icon name="target" /> My location
        </button>
      </div>
    </div>
  );
}
