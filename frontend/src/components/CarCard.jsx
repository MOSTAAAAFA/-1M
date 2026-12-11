// ═══════════════════════════════════════════════════════════════════════════
// 1M MOTORS — CANONICAL CAR CARD
//
// This is the ONE card used for every car in the product: the home featured
// rail, the /cars catalogue grid, /favorites and /compare.
//
// Interaction model — the "stretched link":
//   The card is not itself a button. The title renders a real <Link> whose
//   ::after is stretched over the whole card, so the entire surface is
//   clickable and the link is properly focusable and announced as a link.
//   Nested controls (favorite, compare, add to garage) sit above it via
//   z-index. This keeps the markup valid — nesting <button> inside <a> is
//   invalid HTML and breaks keyboard/screen-reader behaviour.
//
// Motion budget — deliberately small:
//   - One quick fade/slide on mount. No perpetual animation, no stagger that
//     makes a 60-card grid ripple.
//   - Hover is a border, a soft shadow and a 3% image zoom. No tilt, no
//     spotlight, no travelling sweep: those read as a demo, not a storefront.
//   - Every hover effect is gated on a fine pointer and disabled under
//     prefers-reduced-motion (see car-card.css).
// ═══════════════════════════════════════════════════════════════════════════

import React, { memo } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import OptimizedImage from './OptimizedImage';
import { compactPrice } from '../utils/finance';

const HeartIcon = ({ filled }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'}
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
  </svg>
);

const CompareIcon = ({ active }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M10 3H5a2 2 0 0 0-2 2v5" />
    <path d="M14 21h5a2 2 0 0 0 2-2v-5" />
    <path d="M21 3l-7 7" />
    <path d="M3 21l7-7" />
    {active && <path d="M9 12l2 2 4-4" />}
  </svg>
);

// ── Shared stat pill: label above value, the way a spec sheet reads ──────────
const SpecPill = ({ label, value }) => (
  <div className="car-spec">
    <p className="car-spec-label">{label}</p>
    <p className="car-spec-value">{value}</p>
  </div>
);

function CarCard({ car, index = 0, priority = false, hideDetails = false }) {
  const { addToCart, toggleFavorite, isFavorite, addToCompare, removeFromCompare, isInCompare } = useApp();
  const fav = isFavorite(car.id);
  const inCompare = isInCompare(car.id);

  const specs = [
    { l: 'Power', v: car.specs?.horsepower || car.horsepower || '—' },
    { l: '0–60', v: car.specs?.acceleration || car.acceleration || '—' },
  ];

  return (
    <div
      className="car-card-perspective"
      style={{ '--card-delay': `${Math.min(index * 24, 144)}ms` }}
    >
      <article className="car-card">
        {/* ── Media ─────────────────────────────────────────────────── */}
        <div className="car-card-media">
          <OptimizedImage
            src={car.image}
            alt={`${car.brand} ${car.name} ${car.year}`}
            objectFit="cover"
            eager={priority}
            className="car-card-img"
          />

          {/* Rim light: a 1px bright edge along the top of the frame plus an
              inner vignette, so a flat press photo reads as studio-lit metal. */}
          <div className="car-card-rim" aria-hidden="true" />

          {/* Bottom scrim carries the badges' contrast without dimming the car */}
          <div className="car-card-scrim" aria-hidden="true" />

          {car.category && (
            <span className="car-card-badge">{car.category}</span>
          )}

          {!car.inStock && (
            <span className="car-card-badge car-card-badge--preorder">Pre-Order</span>
          )}

          <button
            className="car-card-fav"
            data-on={fav || undefined}
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleFavorite(car); }}
            aria-label={fav ? `Remove ${car.brand} ${car.name} from favorites` : `Add ${car.brand} ${car.name} to favorites`}
            aria-pressed={fav}
          >
            <HeartIcon filled={fav} />
          </button>
        </div>

        {/* ── Body ──────────────────────────────────────────────────── */}
        <div className="car-card-body">
          <p className="car-card-brand">
            {car.brand}
            <span className="car-card-year">{car.year}</span>
          </p>

          {/* The stretched link: real anchor, real focus ring, whole card hit area */}
          <h3 className="car-card-title">
            <Link to={`/car/${car.id}`} className="car-card-link">
              {car.name}
            </Link>
          </h3>

          {car.tagline && <p className="car-card-tagline">{car.tagline}</p>}

          <div className="car-specs">
            {specs.map((s) => <SpecPill key={s.l} label={s.l} value={s.v} />)}
          </div>

          <div className="car-card-foot">
            <div className="car-card-price-block">
              <p className="car-card-foot-label">From</p>
              <p className="car-card-price">{compactPrice(car.price)}</p>
            </div>
            <div className="car-card-actions">
              {/* Explicit "View Details" next to the price. The stretched link
                  already makes the whole card clickable, but the price is the
                  place people actually reach for when deciding. */}
              {!hideDetails && (
                <Link
                  to={`/car/${car.id}`}
                  className="car-card-details"
                  aria-label={`View details for ${car.brand} ${car.name} ${car.year}`}
                >
                  View Details
                </Link>
              )}
              <button
                type="button"
                className="car-card-compare-btn"
                data-on={inCompare || undefined}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (inCompare) removeFromCompare(car.id);
                  else addToCompare(car);
                }}
                aria-label={inCompare ? `Remove ${car.brand} ${car.name} from compare` : `Add ${car.brand} ${car.name} to compare`}
                aria-pressed={inCompare}
              >
                <CompareIcon active={inCompare} />
                <span>{inCompare ? 'In Compare' : 'Compare'}</span>
              </button>
              <button
                className="car-card-cta"
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); addToCart(car); }}
              >
                Add to Garage
              </button>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}

export default memo(CarCard);
