import L from 'leaflet';
import { renderToStaticMarkup } from 'react-dom/server';
import Icon from './Icon';
import { SEVERITIES } from '../constants';

const cache = new Map();

/** Teardrop pin as a Leaflet divIcon (avoids broken default marker images in bundlers) */
export function pinIcon(iconName, color = '#107a5c') {
  const key = `${iconName}-${color}`;
  if (!cache.has(key)) {
    const svg = renderToStaticMarkup(<Icon name={iconName} strokeWidth={2.2} />);
    cache.set(
      key,
      L.divIcon({
        className: '',
        html: `<div class="pin" style="--c:${color}">${svg}</div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 34],
        popupAnchor: [0, -32],
      })
    );
  }
  return cache.get(key);
}

export const threatPin = (t) => pinIcon(t.type, SEVERITIES[t.severity]?.color);
export const hotelPin = () => pinIcon('hotel', '#107a5c');
