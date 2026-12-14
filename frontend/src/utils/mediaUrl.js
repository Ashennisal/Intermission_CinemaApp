import api from '../api/axios';

/** Resolve backend-hosted artwork against the API host selected for this device. */
export function mediaUrl(value) {
  if (typeof value !== 'string' || !value.startsWith('/assets/')) return value;
  const apiRoot = String(api.defaults.baseURL || '').replace(/\/api\/?$/, '');
  return `${apiRoot}${value}`;
}
