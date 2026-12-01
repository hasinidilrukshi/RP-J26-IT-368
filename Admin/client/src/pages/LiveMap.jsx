import { useState } from 'react';
import { MapContainer, TileLayer, Marker, Circle, Popup } from 'react-leaflet';
import Icon from '../components/Icon';
import { Stars, SeverityChip, StateChip } from '../components/ui';
import { threatPin, hotelPin } from '../components/mapPins';
import { useData } from '../context/DataContext';
import { assetUrl } from '../api/client';
import {
  DEFAULT_CENTER,
  DEFAULT_ZOOM,
  SEVERITIES,
  THREAT_TYPES,
  TILE_ATTR,
  TILE_URL,
  fmtMoney,
  fmtRadius,
  getPoint,
  shortPlace,
  threatState,
} from '../constants';

export default function LiveMap() {
  const { threats, hotels } = useData();
  const [showThreats, setShowThreats] = useState(true);
  const [showHotels, setShowHotels] = useState(true);
  const [showRadius, setShowRadius] = useState(true);
  const [activeOnly, setActiveOnly] = useState(true);

  const filteredThreats = threats.filter((t) => {
    if (!showThreats) return false;
    if (activeOnly) return threatState(t) === 'active';
    return true;
  });

  const filteredHotels = hotels.filter((h) => {
    if (!showHotels) return false;
    if (activeOnly) return h.isActive;
    return true;
  });

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Live Geospatial Overview</h1>
          <p>
            Real-time visual map of all threat detector hazards &amp; route planner hotels.
          </p>
        </div>
      </div>

      <div className="toolbar">
        <label className="toggle">
          <input
            type="checkbox"
            checked={showThreats}
            onChange={(e) => setShowThreats(e.target.checked)}
            id="map-toggle-threats"
          />
          <span className="toggle__track" />
          Threats ({filteredThreats.length})
        </label>

        <label className="toggle">
          <input
            type="checkbox"
            checked={showHotels}
            onChange={(e) => setShowHotels(e.target.checked)}
            id="map-toggle-hotels"
          />
          <span className="toggle__track" />
          Hotels ({filteredHotels.length})
        </label>

        <label className="toggle">
          <input
            type="checkbox"
            checked={showRadius}
            onChange={(e) => setShowRadius(e.target.checked)}
            id="map-toggle-radius"
          />
          <span className="toggle__track" />
          Threat Warning Zones
        </label>

        <label className="toggle">
          <input
            type="checkbox"
            checked={activeOnly}
            onChange={(e) => setActiveOnly(e.target.checked)}
            id="map-toggle-active-only"
          />
          <span className="toggle__track" />
          Active only
        </label>

        <div className="toolbar__spacer" />
      </div>

      <div className="live-map">
        <MapContainer
          center={DEFAULT_CENTER}
          zoom={DEFAULT_ZOOM}
          style={{ width: '100%', height: '100%' }}
        >
          <TileLayer url={TILE_URL} attribution={TILE_ATTR} />

          {/* Warning Radius Circles */}
          {showRadius &&
            filteredThreats.map((t) => {
              const pt = getPoint(t);
              if (!pt) return null;
              return (
                <Circle
                  key={`c-${t._id}`}
                  center={pt}
                  radius={t.radius || 500}
                  pathOptions={{
                    color: SEVERITIES[t.severity]?.color || '#f2702f',
                    fillColor: SEVERITIES[t.severity]?.color || '#f2702f',
                    fillOpacity: 0.18,
                    weight: 2,
                    dashArray: '5 5',
                  }}
                />
              );
            })}

          {/* Threat Markers */}
          {filteredThreats.map((t) => {
            const pt = getPoint(t);
            if (!pt) return null;
            return (
              <Marker key={`t-${t._id}`} position={pt} icon={threatPin(t)}>
                <Popup>
                  <div className="map-pop" style={{ maxWidth: 220 }}>
                    {t.image && (
                      <img
                        src={assetUrl(t.image)}
                        alt=""
                        style={{ width: '100%', height: 90, objectFit: 'cover', borderRadius: 8, marginBottom: 8 }}
                      />
                    )}
                    <b>{t.title}</b>
                    <div style={{ margin: '4px 0 6px', display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      <SeverityChip severity={t.severity} />
                      <StateChip state={threatState(t)} />
                    </div>
                    <div className="loc">
                      <Icon name="pin" />
                      <span>{shortPlace(t.address)}</span>
                    </div>
                    <div className="loc" style={{ marginTop: 2 }}>
                      <Icon name="target" />
                      <span>Affected radius: {fmtRadius(t.radius)}</span>
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}

          {/* Hotel Markers */}
          {filteredHotels.map((h) => {
            const pt = getPoint(h);
            if (!pt) return null;
            return (
              <Marker key={`h-${h._id}`} position={pt} icon={hotelPin()}>
                <Popup>
                  <div className="map-pop" style={{ maxWidth: 220 }}>
                    {h.photos?.[0] && (
                      <img
                        src={assetUrl(h.photos[0])}
                        alt=""
                        style={{ width: '100%', height: 90, objectFit: 'cover', borderRadius: 8, marginBottom: 8 }}
                      />
                    )}
                    <b>{h.name}</b>
                    <div style={{ margin: '3px 0' }}>
                      <Stars value={h.stars} size={12} />
                    </div>
                    <div className="loc">
                      <Icon name="pin" />
                      <span>{h.city || shortPlace(h.address)}</span>
                    </div>
                    {h.pricePerNight > 0 && (
                      <div style={{ fontWeight: 700, color: 'var(--green-700)', marginTop: 4 }}>
                        {fmtMoney(h.pricePerNight, h.currency)} / night
                      </div>
                    )}
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>

        <div className="legend">
          <b>Map Legend</b>
          <div>
            <i style={{ '--c': '#e5484d' }} /> Critical / High Threat
          </div>
          <div>
            <i style={{ '--c': '#f0a020' }} /> Medium Threat
          </div>
          <div>
            <i style={{ '--c': '#22a06b' }} /> Low Threat
          </div>
          <div>
            <i style={{ '--c': '#107a5c' }} /> Recommended Hotel
          </div>
        </div>
      </div>
    </>
  );
}
