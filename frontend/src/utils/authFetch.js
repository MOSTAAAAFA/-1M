/**
 * Auth token bridge.
 *
 * The storefront (velocitas-ehvt.vercel.app) and the API
 * (velocitas-api.vercel.app) live on different sites, so the auth cookie is a
 * third-party cookie — and modern browsers (Chrome, Edge, Safari) block those
 * by default. The login request can then succeed while every following request
 * is anonymous, which looks like "the checkmark appears and the login form
 * comes back".
 *
 * The API still sets the httpOnly cookie (works when third-party cookies are
 * allowed), and now also returns the JWT in the login response. This module
 * keeps that token and attaches it as a Bearer header to every API request.
 */
import { API_ORIGIN } from './api';

const TOKEN_KEY = 'authToken';

export function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch (error) {
    return '';
  }
}

export function setAuthToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch (error) {
    // Storage can be unavailable in private mode; cookie auth still applies.
  }
}

export function clearAuthToken() {
  setAuthToken(null);
}

// Patch window.fetch once so every existing API call sends the token without
// touching each page. External URLs are left completely untouched.
if (typeof window !== 'undefined' && !window.__authFetchInstalled) {
  window.__authFetchInstalled = true;
  const nativeFetch = window.fetch.bind(window);

  window.fetch = function authAwareFetch(input, init = {}) {
    let url = '';

    if (typeof input === 'string') {
      url = input;
    } else if (input && typeof input === 'object' && 'url' in input) {
      url = String(input.url);
    }

    const token = getAuthToken();

    if (!token || !url.startsWith(API_ORIGIN)) {
      return nativeFetch(input, init);
    }

    const headers = new Headers(
      init.headers || (typeof input !== 'string' ? input.headers : undefined)
    );

    if (!headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    return nativeFetch(input, {
      credentials: 'include',
      ...init,
      headers,
    });
  };
}
