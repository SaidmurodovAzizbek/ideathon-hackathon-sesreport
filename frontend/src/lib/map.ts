import L from 'leaflet';
import type { Store } from '../api';
import { gradeColor, gradeOf } from './util';

// Bukhara city centre
export const CITY_CENTER: [number, number] = [39.7676, 64.4231];
export const CITY_NAME = 'Buxoro';
export const TILE = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

export const pinIcon = (s: Store, active = false) => {
  const g = gradeOf(s.trust);
  return L.divIcon({
    className: '',
    iconSize: [44, 52],
    iconAnchor: [22, 50],
    popupAnchor: [0, -46],
    html: `<div class="pin pin--${g.toLowerCase()} ${active ? 'pin--active' : ''}"><div class="pin__b" style="background:${gradeColor[g]}"><span>${g}</span></div></div>`,
  });
};

export const meIcon = L.divIcon({ className: '', iconSize: [20, 20], iconAnchor: [10, 10], html: '<div class="me-dot"></div>' });
