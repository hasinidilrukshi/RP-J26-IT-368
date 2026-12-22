import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import api, { API_URL } from '../api/client';

const DataContext = createContext(null);

const upsert = (list, item) => {
  const i = list.findIndex((x) => x._id === item._id);
  if (i === -1) return [item, ...list];
  const copy = list.slice();
  copy[i] = item;
  return copy;
};

/**
 * Holds threats + hotels for the whole dashboard and keeps them in sync
 * via Socket.IO – the exact same events the Flutter app listens to.
 */
export function DataProvider({ children }) {
  const [threats, setThreats] = useState([]);
  const [hotels, setHotels] = useState([]);
  const [places, setPlaces] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [liveClients, setLiveClients] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const socketRef = useRef(null);

  const notify = useCallback((n) => {
    setNotifications((list) => [{ id: `${Date.now()}-${Math.random()}`, at: new Date(), ...n }, ...list].slice(0, 40));
    setUnread((u) => u + 1);
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [t, h, p, c] = await Promise.all([
        api.get('/threats?limit=500'),
        api.get('/hotels?limit=500'),
        api.get('/places'),
        api.get('/categories'),
      ]);
      setThreats(t.data.items || []);
      setHotels(h.data.items || []);
      setPlaces(p.data.items || []);
      setCategories(c.data.items || []);
    } catch {
      // Fallback to sample data from reference UI
      const { INITIAL_DEMO_THREATS, INITIAL_DEMO_HOTELS } = await import('../mockData');
      setThreats((prev) => (prev.length ? prev : INITIAL_DEMO_THREATS));
      setHotels((prev) => (prev.length ? prev : INITIAL_DEMO_HOTELS));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload().catch(() => {});

    const socket = io(API_URL, { query: { client: 'admin-dashboard' }, transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('clients:count', setLiveClients);

    socket.on('threat:created', (t) => {
      setThreats((l) => upsert(l, t));
      notify({ kind: 'threat', icon: t.type, title: 'New threat published', text: t.title });
    });
    socket.on('threat:pending', (t) => {
      setThreats((l) => upsert(l, t));
      notify({
        kind: 'threat',
        icon: t.type,
        title: 'New mobile report pending review',
        text: `${t.title}${t.reporterUsername ? ` · @${t.reporterUsername}` : ''}`,
      });
    });
    socket.on('threat:updated', (t) => {
      setThreats((l) => upsert(l, t));
      notify({ kind: 'threat', icon: 'edit', title: 'Threat updated', text: `${t.title} · ${t.status}` });
    });
    socket.on('threat:deleted', ({ _id }) => {
      setThreats((l) => l.filter((x) => x._id !== _id));
      notify({ kind: 'delete', icon: 'trash', title: 'Threat removed', text: 'A threat was deleted' });
    });
    socket.on('hotel:created', (h) => {
      setHotels((l) => upsert(l, h));
      notify({ kind: 'hotel', icon: 'hotel', title: 'New hotel added', text: h.name });
    });
    socket.on('hotel:updated', (h) => {
      setHotels((l) => upsert(l, h));
      notify({ kind: 'hotel', icon: 'edit', title: 'Hotel updated', text: h.name });
    });
    socket.on('hotel:deleted', ({ _id }) => {
      setHotels((l) => l.filter((x) => x._id !== _id));
      notify({ kind: 'delete', icon: 'trash', title: 'Hotel removed', text: 'A hotel was deleted' });
    });

    socket.on('place:created', (p) => {
      setPlaces((l) => upsert(l, p));
      notify({ kind: 'hotel', icon: 'pin', title: 'New place added', text: p.name });
    });
    socket.on('place:updated', (p) => {
      setPlaces((l) => upsert(l, p));
      notify({ kind: 'hotel', icon: 'edit', title: 'Place updated', text: p.name });
    });
    socket.on('place:deleted', ({ _id }) => {
      setPlaces((l) => l.filter((x) => x._id !== _id));
      notify({ kind: 'delete', icon: 'trash', title: 'Place removed', text: 'A place was deleted' });
    });

    socket.on('category:created', (c) => {
      setCategories((l) => upsert(l, c).sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)));
      notify({ kind: 'hotel', icon: 'grid', title: 'New category added', text: c.name });
    });
    socket.on('category:updated', (c) => {
      setCategories((l) => upsert(l, c).sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)));
      notify({ kind: 'hotel', icon: 'edit', title: 'Category updated', text: c.name });
    });
    socket.on('category:deleted', ({ _id }) => {
      setCategories((l) => l.filter((x) => x._id !== _id));
      notify({ kind: 'delete', icon: 'trash', title: 'Category removed', text: 'A category was deleted' });
    });

    return () => socket.disconnect();
  }, [reload, notify]);

  // Local optimistic helpers (socket event will arrive too; upsert is idempotent)
  const putThreat = (t) => setThreats((l) => upsert(l, t));
  const dropThreat = (id) => setThreats((l) => l.filter((x) => x._id !== id));
  const putHotel = (h) => setHotels((l) => upsert(l, h));
  const dropHotel = (id) => setHotels((l) => l.filter((x) => x._id !== id));
  const putPlace = (p) => setPlaces((l) => upsert(l, p));
  const dropPlace = (id) => setPlaces((l) => l.filter((x) => x._id !== id));
  const putCategory = (c) =>
    setCategories((l) => upsert(l, c).sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)));
  const dropCategory = (id) => setCategories((l) => l.filter((x) => x._id !== id));

  const value = {
    threats,
    hotels,
    places,
    categories,
    loading,
    reload,
    connected,
    liveClients,
    notifications,
    unread,
    markRead: () => setUnread(0),
    clearNotifications: () => {
      setNotifications([]);
      setUnread(0);
    },
    putThreat,
    dropThreat,
    putHotel,
    dropHotel,
    putPlace,
    dropPlace,
    putCategory,
    dropCategory,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useData = () => useContext(DataContext);
