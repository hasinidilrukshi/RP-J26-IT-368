import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Circle, Popup } from 'react-leaflet';
import Icon from '../components/Icon';
import { Empty, SeverityChip, Stars, TypeBadge } from '../components/ui';
import { threatPin, hotelPin } from '../components/mapPins';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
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
  timeAgo,
} from '../constants';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function Dashboard() {
  const { threats, hotels, loading } = useData();
  const { admin } = useAuth();
  const navigate = useNavigate();

  const live = useMemo(() => threats.filter((t) => threatState(t) === 'active'), [threats]);
  const critical = live.filter((t) => t.severity === 'critical' || t.severity === 'high').length;
  const recentHotels = hotels.slice(0, 3);

  const stats = [
    { label: 'Live threats', value: live.length, icon: 'alert', bg: '#fde8e8', color: '#e5484d' },
    { label: 'High / critical', value: critical, icon: 'radio', bg: '#fff0e3', color: '#f2832f' },
    { label: 'Hotels listed', value: hotels.length, icon: 'hotel', bg: '#e3f3ec', color: '#107a5c' },
    { label: 'Resolved threats', value: threats.filter((t) => t.status === 'resolved').length, icon: 'shield', bg: '#fff5d6', color: '#c99406' },
  ];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>
            {greeting()}, {admin?.name?.split(' ')[0]}
          </h1>
          <p>Here’s what travellers see on the Travel Buddy app right now.</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn--ghost" onClick={() => navigate('/hotels?new=1')} id="dash-add-hotel">
            <Icon name="plus" /> Add Hotel
          </button>
          <button className="btn btn--yellow" onClick={() => navigate('/threats?new=1')} id="dash-add-threat">
            <Icon name="alert" /> Add Threat
          </button>
        </div>
      </div>

      <section className="stats">
        {stats.map((s, i) => (
          <div className="stat" key={s.label} style={{ animationDelay: `${i * 60}ms` }}>
            <span className="stat__icon" style={{ background: s.bg, color: s.color }}>
              <Icon name={s.icon} />
            </span>
            <div>
              <b>{loading ? '–' : s.value}</b>
              <small>{s.label}</small>
            </div>
          </div>
        ))}
      </section>

      {/* Recently added stays – mirrors the destination cards in the design */}
      <section className="dest-grid">
        {loading &&
          [0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 250, borderRadius: 18 }} />)}
        {!loading &&
          recentHotels.map((h, i) => (
            <article
              className="dest"
              key={h._id}
              style={{ animationDelay: `${i * 80}ms` }}
              onClick={() => navigate(`/hotels?edit=${h._id}`)}
            >
              <div className="dest__img">
                {h.photos?.[0] ? (
                  <img src={assetUrl(h.photos[0])} alt={h.name} loading="lazy" />
                ) : (
                  <div className="ph">
                    <Icon name="hotel" />
                  </div>
                )}
                {h.pricePerNight > 0 && <span className="dest__price">{fmtMoney(h.pricePerNight, h.currency)}</span>}
              </div>
              <h4>{h.name}</h4>
              <div className="dest__meta">
                <div className="loc" style={{ flex: 1 }}>
                  <Icon name="pin" />
                  <span>{h.city || shortPlace(h.address) || 'Unknown'}</span>
                </div>
                <Stars value={h.stars} size={11} />
              </div>
            </article>
          ))}
        {!loading && recentHotels.length === 0 && (
          <div className="card" style={{ gridColumn: '1 / -1' }}>
            <Empty
              icon="hotel"
              title="No hotels yet"
              text="Add stays so the route planner can suggest them to travellers."
              action={
                <button className="btn btn--yellow" onClick={() => navigate('/hotels?new=1')}>
                  <Icon name="plus" /> Add first hotel
                </button>
              }
            />
          </div>
        )}
      </section>

      <section className="dash-row">
        <div className="card">
          <div className="card__head">
            <h3>Active Threats</h3>
            <small>{live.length} live on the app</small>
          </div>
          {live.slice(0, 6).map((t) => (
            <div className="threat-row" key={t._id}>
              <span style={{ '--dot': SEVERITIES[t.severity].color }}>
                <TypeBadge type={t.type} />
              </span>
              <div className="threat-row__body">
                <b>{t.title}</b>
                <small>
                  {THREAT_TYPES[t.type]?.label} · {fmtRadius(t.radius)} · {timeAgo(t.createdAt)}
                </small>
              </div>
              <button className="btn btn--yellow btn--sm" onClick={() => navigate(`/threats?edit=${t._id}`)}>
                Manage
              </button>
            </div>
          ))}
          {!loading && live.length === 0 && (
            <Empty icon="shield" title="All clear!" text="There are no active threats right now." />
          )}
          {live.length > 6 && (
            <button className="btn btn--ghost btn--block" style={{ marginTop: 10 }} onClick={() => navigate('/threats')}>
              View all {live.length} threats <Icon name="arrowRight" />
            </button>
          )}
        </div>

        <div className="card map-card">
          <div className="card__head">
            <h3>Quick Location</h3>
            <button className="icon-btn" onClick={() => navigate('/live-map')} aria-label="Open live map" id="dash-open-map">
              <Icon name="info" />
            </button>
          </div>
          <div className="mini-map">
            <MapContainer center={DEFAULT_CENTER} zoom={DEFAULT_ZOOM - 0.5} style={{ height: '100%', minHeight: 250 }} zoomControl={false}>
              <TileLayer url={TILE_URL} attribution={TILE_ATTR} />
              {live.map((t) => {
                const pt = getPoint(t);
                if (!pt) return null;
                return (
                  <Circle
                    key={`c${t._id}`}
                    center={pt}
                    radius={t.radius || 500}
                    pathOptions={{ color: SEVERITIES[t.severity]?.color || '#f2702f', fillOpacity: 0.2, weight: 1 }}
                  />
                );
              })}
              {live.map((t) => {
                const pt = getPoint(t);
                if (!pt) return null;
                return (
                  <Marker key={t._id} position={pt} icon={threatPin(t)}>
                    <Popup>
                      <div className="map-pop">
                        <b>{t.title}</b>
                        <SeverityChip severity={t.severity} />
                      </div>
                    </Popup>
                  </Marker>
                );
              })}
              {hotels.map((h) => {
                const pt = getPoint(h);
                if (!pt) return null;
                return (
                  <Marker key={h._id} position={pt} icon={hotelPin()}>
                    <Popup>
                      <div className="map-pop">
                        <b>{h.name}</b>
                        <Stars value={h.stars} size={11} />
                      </div>
                    </Popup>
                  </Marker>
                );
              })}
            </MapContainer>
          </div>
        </div>
      </section>
    </>
  );
}
