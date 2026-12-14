import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

/** Uses the local API by default; override with frontend/.env when needed. */
function resolveBaseURL() {
  let url = (process.env.EXPO_PUBLIC_API_URL || '').trim();
  if (!url) {
    return 'http://localhost:5000/api';
  }
  if (!/^https?:\/\//i.test(url)) {
    url = `https://${url}`;
  }
  url = url.replace(/\/+$/, '');
  if (!url.endsWith('/api')) {
    url += '/api';
  }
  return url;
}

const baseURL = resolveBaseURL();

if (__DEV__) {
  // eslint-disable-next-line no-console
  console.log('[api] baseURL =', baseURL);
}

const api = axios.create({
  baseURL,
  timeout: 25_000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
