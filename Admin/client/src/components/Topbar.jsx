import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from './Icon';
import { useData } from '../context/DataContext';
import { THREAT_TYPES, timeAgo } from '../constants';

const kindStyle = {
  threat: { background: '#fde8e8', color: '#e5484d' },
  hotel: { background: '#e3f3ec', color: '#107a5c' },
  delete: { background: '#eef0ef', color: '#6b7470' },
};

export default function Topbar() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [params, setParams] = useSearchParams();
  const { connected, liveClients, notifications, unread, markRead, clearNotifications } = useData();
  const [open, setOpen] = useState(false);
  const ref = useRef();

  const onListPage = pathname.startsWith('/threats') || pathname.startsWith('/hotels');
  const q = onListPage ? params.get('q') || '' : '';
  const [draft, setDraft] = useState(q);
  useEffect(() => setDraft(q), [q, pathname]);

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const onSearch = (value) => {
    setDraft(value);
    if (onListPage) {
      const next = new URLSearchParams(params);
      value ? next.set('q', value) : next.delete('q');
      setParams(next, { replace: true });
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (!onListPage && draft.trim()) navigate(`/threats?q=${encodeURIComponent(draft.trim())}`);
  };

  const placeholder = pathname.startsWith('/hotels') ? 'Search hotels, cities…' : 'Search threats, places…';
  // non-admin clients ≈ mobile app users currently connected
  const appUsers = Math.max(liveClients - 1, 0);

  return (
    <header className="topbar">
      <div className="topbar__nav">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="Back" id="topbar-back">
          <Icon name="chevronLeft" />
        </button>
        <button className="icon-btn" onClick={() => navigate(1)} aria-label="Forward" id="topbar-forward">
          <Icon name="chevronRight" />
        </button>
      </div>

      <form className="search" onSubmit={submit} role="search">
        <Icon name="search" />
        <input id="global-search" placeholder={placeholder} value={draft} onChange={(e) => onSearch(e.target.value)} />
      </form>

      <div className="topbar__right">
        <div style={{ position: 'relative' }} ref={ref}>
          <button
            className="icon-btn icon-btn--white"
            aria-label="Notifications"
            id="topbar-notifications"
            onClick={() => {
              setOpen((o) => !o);
              markRead();
            }}
          >
            <Icon name="bell" />
            {unread > 0 && <span className="icon-btn__dot pulse" />}
          </button>

          {open && (
            <div className="notif">
              <div className="notif__head">
                <span>Live activity</span>
                {notifications.length > 0 && <button onClick={clearNotifications}>Clear all</button>}
              </div>
              <div className="notif__list">
                {notifications.length === 0 && (
                  <div className="notif__empty">
                    No activity yet.
                    <br />
                    Changes pushed to the mobile app appear here.
                  </div>
                )}
                {notifications.map((n) => (
                  <div className="notif__item" key={n.id}>
                    <span
                      className="notif__icon"
                      style={
                        n.kind === 'threat' && THREAT_TYPES[n.icon]
                          ? { background: THREAT_TYPES[n.icon].bg, color: THREAT_TYPES[n.icon].color }
                          : kindStyle[n.kind]
                      }
                    >
                      <Icon name={n.icon} />
                    </span>
                    <div>
                      <b>{n.title}</b>
                      {n.text}
                      <br />
                      <small>{timeAgo(n.at)}</small>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
