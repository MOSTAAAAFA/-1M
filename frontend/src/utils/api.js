/**
 * Central API configuration.
 *  - Dev:        http://localhost:5000/api/v1  (backend runs locally)
 *  - Production: https://velocitas-api.vercel.app/api/v1
 *  - Override:   set REACT_APP_API_URL in .env (e.g. https://my-api.vercel.app)
 */
const rawBase = (process.env.REACT_APP_API_URL || '').trim().replace(/\/+$/, '');

export const API_ORIGIN = rawBase
  ? rawBase
  : process.env.NODE_ENV === 'production'
    ? 'https://velocitas-api.vercel.app'
    : 'http://localhost:5000';

export const API_BASE = `${API_ORIGIN}/api/v1`;

export default API_BASE;
