export const THREAT_TYPES = {
  landslide: { label: 'Landslide', color: '#b8692e', bg: '#f8ece2' },
  flood: { label: 'Flood', color: '#2f7fd8', bg: '#e5f0fc' },
  wildlife: { label: 'Wildlife', color: '#6a9b2d', bg: '#eef5e3' },
  road_block: { label: 'Road Block', color: '#e0761f', bg: '#fdeedf' },
  protest: { label: 'Protest', color: '#8c56d6', bg: '#f1eafb' },
  accident: { label: 'Accident', color: '#e5484d', bg: '#fde8e8' },
  weather: { label: 'Severe Weather', color: '#4a5bd6', bg: '#e9ebfb' },
  crime: { label: 'Crime / Safety', color: '#444f4b', bg: '#eceeed' },
  other: { label: 'Other', color: '#6b7470', bg: '#eff1f0' },
};

export const SEVERITIES = {
  low: { label: 'Low', color: '#22a06b' },
  medium: { label: 'Medium', color: '#f0a020' },
  high: { label: 'High', color: '#f2702f' },
  critical: { label: 'Critical', color: '#e5484d' },
};

export const AMENITIES = {
  wifi: 'Free Wi-Fi',
  parking: 'Parking',
  pool: 'Swimming Pool',
  restaurant: 'Restaurant',
  ac: 'Air Conditioning',
  gym: 'Gym',
  spa: 'Spa',
  bar: 'Bar',
  room_service: 'Room Service',
  laundry: 'Laundry',
  airport_shuttle: 'Airport Shuttle',
  pet_friendly: 'Pet Friendly',
  breakfast: 'Breakfast',
  ev_charging: 'EV Charging',
  family_rooms: 'Family Rooms',
  wheelchair_access: 'Wheelchair Access',
};

export const CURRENCIES = ['LKR', 'USD', 'EUR', 'INR', 'GBP'];

// Sri Lanka centre as a sensible default for the map
export const DEFAULT_CENTER = [7.8731, 80.7718];
export const DEFAULT_ZOOM = 7;

export const getPoint = (item) => {
  if (!item) return null;
  const lat = item.lat ?? item.location?.coordinates?.[1];
  const lng = item.lng ?? item.location?.coordinates?.[0];
  if (lat !== undefined && lng !== undefined && !isNaN(Number(lat)) && !isNaN(Number(lng))) {
    return [Number(lat), Number(lng)];
  }
  return null;
};

export const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_ATTR =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export const isExpired = (t) => t.expiresAt && new Date(t.expiresAt) < new Date();

export const threatState = (t) => (t.status === 'resolved' ? 'resolved' : isExpired(t) ? 'expired' : 'active');

export function timeAgo(date) {
  const s = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(date).toLocaleDateString();
}

export const fmtRadius = (m) => (m >= 1000 ? `${(m / 1000).toFixed(m % 1000 ? 1 : 0)} km` : `${m} m`);

export const fmtMoney = (n, cur = 'LKR') =>
  `${cur} ${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

export const shortPlace = (s = '') => s.split(',').slice(0, 2).join(',').trim();
