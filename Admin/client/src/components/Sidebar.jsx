import { NavLink, useNavigate } from 'react-router-dom';
import Icon from './Icon';
import { useAuth } from '../context/AuthContext';
import campArt from '../assets/img/sidebar-camp.jpg';

export default function Sidebar() {
  const { logout, isSuperAdmin, can } = useAuth();
  const navigate = useNavigate();

  const links = [
    { to: '/', icon: 'home', label: 'Dashboard', end: true, show: true },
    { to: '/threats', icon: 'alert', label: 'Threats', show: can('threats', 'view') },
    { to: '/hotels', icon: 'hotel', label: 'Hotels', show: can('hotels', 'view') },
    { to: '/places', icon: 'pin', label: 'Places', show: can('hotels', 'view') },
    { to: '/categories', icon: 'grid', label: 'Categories', show: can('hotels', 'view') },
    { to: '/live-map', icon: 'map', label: 'Live Map', show: can('liveMap', 'view') },
    { to: '/users', icon: 'users', label: 'Team Users', show: isSuperAdmin || can('users', 'view') },
    { to: '/mobile-users', icon: 'phoneApp', label: 'Mobile Users', show: isSuperAdmin || can('users', 'view') },
    { to: '/profile', icon: 'user', label: 'Profile', show: true },
  ].filter((l) => l.show);

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand__name">Travel Buddy</div>
        <div className="brand__sub">Tourism Admin Console</div>
      </div>

      <nav className="nav" aria-label="Main">
        {links.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.end}
            className={({ isActive }) => `nav__link ${isActive ? 'active' : ''}`}
            id={`nav-${l.label.toLowerCase().replace(' ', '-')}`}
            title={l.label}
          >
            <Icon name={l.icon} />
            <span>{l.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="promo">
        <img src={campArt} alt="" className="promo__art" />
        <button className="promo__cta" onClick={() => navigate('/threats?new=1')} id="sidebar-report-threat">
          <div>
            <b>Report a Threat</b>
            <small>Alert travellers in real time</small>
          </div>
          <span className="promo__arrow">
            <Icon name="arrowRight" size={16} />
          </span>
        </button>
      </div>

      <button className="logout" onClick={logout} id="sidebar-logout">
        <Icon name="logout" size={19} />
        <span>Logout</span>
      </button>
    </aside>
  );
}
