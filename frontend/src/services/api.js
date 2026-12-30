import { track } from './loading';

// Set VITE_API_URL if the backend is on another address. A deployed site uses /api on its own domain.
export const API = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8080/api' : '/api');
export const API_ORIGIN = API.replace(/\/api\/?$/, '');

export function getAuthHeaders() {
  const username = sessionStorage.getItem('estate_username');
  const password = sessionStorage.getItem('estate_password');
  return username && password
    ? { Authorization: `Basic ${btoa(`${username}:${password}`)}` }
    : {};
}

// Pass silent: true for background refreshes that should not show the loader
export function request(path, { silent = false, ...options } = {}) {
  const result = send(path, options);
  return silent ? result : track(result, (options.method || 'GET') !== 'GET');
}

async function send(path, options) {
  const res = await fetch(API + path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders(), ...(options.headers || {}) }
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
}

export const money = (n) =>
  `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
export const today = () => new Date().toISOString().slice(0, 10);
export const ask = (msg) => window.confirm(msg);
export const say = (msg) => window.alert(msg);
