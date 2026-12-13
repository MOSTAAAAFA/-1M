import { loadStripe } from '@stripe/stripe-js';
import API_BASE from './api';

let stripePromise = null;

/**
 * Resolve Stripe.js once for the whole app.
 *
 * The publishable key normally comes from REACT_APP_STRIPE_KEY at build time.
 * If it is missing we ask the API for the key from its own environment, so a
 * deployment can be configured in one place (the backend) and the storefront
 * picks it up without a rebuild.
 *
 * Resolves to null when Stripe is not configured — checkout then falls back to
 * a pay-on-delivery order instead of blocking the customer.
 */
export function getStripe() {
  if (stripePromise) return stripePromise;

  stripePromise = (async () => {
    let key = String(process.env.REACT_APP_STRIPE_KEY || '').trim();

    if (!key) {
      try {
        const res = await fetch(`${API_BASE}/stripe/config`);
        if (res.ok) {
          const data = await res.json();
          key = String(data.publishableKey || '').trim();
        }
      } catch (err) {
        // API unreachable: fall through to the demo path.
      }
    }

    if (!key) return null;

    try {
      return await loadStripe(key);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('Stripe.js failed to load:', err);
      return null;
    }
  })();

  return stripePromise;
}

/* Payment Element theme matched to the site's navy/gold checkout. */
export const STRIPE_APPEARANCE = {
  theme: 'night',
  variables: {
    colorPrimary: '#c9a84c',
    colorBackground: '#101016',
    colorText: '#e9e9ef',
    colorDanger: '#ff6b6b',
    fontFamily: 'Inter, "Segoe UI", system-ui, sans-serif',
    fontSizeBase: '14px',
    borderRadius: '12px',
  },
  rules: {
    '.Input': {
      border: '1px solid rgba(255,255,255,0.08)',
      backgroundColor: 'rgba(255,255,255,0.04)',
      boxShadow: 'none',
      color: '#e9e9ef',
    },
    '.Input:focus': {
      border: '1px solid rgba(201,168,76,0.5)',
      boxShadow: '0 0 0 3px rgba(201,168,76,0.08)',
    },
    '.Label': {
      color: 'rgba(255,255,255,0.55)',
      fontSize: '12px',
      letterSpacing: '0.4px',
    },
    '.Tab': {
      backgroundColor: 'rgba(255,255,255,0.04)',
      border: '1px solid rgba(255,255,255,0.08)',
    },
    '.Tab--selected': {
      backgroundColor: 'rgba(201,168,76,0.14)',
      border: '1px solid rgba(201,168,76,0.4)',
    },
  },
};

export default getStripe;
