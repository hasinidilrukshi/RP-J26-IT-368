import { useNavigate } from 'react-router-dom';
import Icon from './Icon';
import { Avatar } from './ui';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { assetUrl } from '../api/client';
import { SEVERITIES, THREAT_TYPES, shortPlace, threatState, timeAgo } from '../constants';
import panelArt from '../assets/img/panel-landscape.jpg';

const sevRank = { critical: 4, high: 3, medium: 2, low: 1 };

export default function ProfilePanel() {
  const { admin } = useAuth();
  const { threats, hotels } = useData();
  const navigate = useNavigate();

  const live = threats.filter((t) => threatState(t) === 'active');
  const top = [...live].sort(
    (a, b) => sevRank[b.severity] - sevRank[a.severity] || new Date(b.createdAt) - new Date(a.createdAt)
  )[0];
  const tType = top ? THREAT_TYPES[top.type] || THREAT_TYPES.other : null;

  return (
    <aside className="panel">
      <div className="panel__art" style={{ backgroundImage: `url(${panelArt})` }} />
      <div className="panel__inner">
        <div className="panel__head">
          <h2>My Profile</h2>
        </div>

        <div className="panel__avatar">
          <Avatar src={admin?.avatar} name={admin?.name} size={84} />
        </div>
        <div className="panel__name">{admin?.name}</div>
        <div className="panel__role">
          {admin?.role === 'superadmin' ? 'Super Admin' : 'Admin'} <Icon name="crown" />
        </div>

        <div className="panel__stats">
          <div>
            <b>{live.length}</b>
            <small>Live threats</small>
          </div>
          <div>
            <b>{hotels.length}</b>
            <small>Hotels</small>
          </div>
          <div>
            <b>{threats.filter((t) => t.status === 'resolved').length}</b>
            <small>Resolved</small>
          </div>
        </div>

        {top ? (
          <div className="alert-card" role="button" onClick={() => navigate(`/threats?edit=${top._id}`)} style={{ cursor: 'pointer' }}>
            {top.image ? (
              <img className="alert-card__img" src={assetUrl(top.image)} alt="" />
            ) : (
              <span className="alert-card__img" style={{ background: tType.bg, color: tType.color }}>
                <Icon name={top.type} />
              </span>
            )}
            <div style={{ minWidth: 0, flex: 1 }}>
              <small>Top alert · {timeAgo(top.createdAt)}</small>
              <h4>{top.title}</h4>
              <div className="loc">
                <Icon name="pin" />
                <span>{shortPlace(top.address) || tType.label}</span>
                <i
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 9,
                    background: SEVERITIES[top.severity].color,
                    marginLeft: 4,
                    flexShrink: 0,
                  }}
                />
              </div>
            </div>
            <span className="alert-card__corner" style={{ color: SEVERITIES[top.severity].color }}>
              <Icon name="info" size={15} />
            </span>
          </div>
        ) : (
          <div className="alert-card">
            <span className="alert-card__img" style={{ background: '#e3f3ec', color: '#107a5c' }}>
              <Icon name="shield" />
            </span>
            <div>
              <small>All clear</small>
              <h4>No active threats</h4>
              <div className="loc">Travellers are safe 🎉</div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
