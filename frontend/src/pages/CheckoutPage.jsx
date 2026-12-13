import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { useApp } from '../context/AppContext';
import API_BASE from '../utils/api';
import { getStripe, STRIPE_APPEARANCE } from '../utils/stripe';

const fmt = (n) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
const TAX_RATE = 0.0875;

/* ─────────────────────────────────────────────
   STEP DEFINITIONS
───────────────────────────────────────────── */
const STEPS = [
  { id: 1, code: 'INFO',    label: 'Personal Info',  icon: '◈' },
  { id: 2, code: 'PAYMENT', label: 'Payment',         icon: '◉' },
  { id: 3, code: 'REVIEW',  label: 'Review & Confirm',icon: '◆' },
];

/* ─────────────────────────────────────────────
   MAIN PAGE
───────────────────────────────────────────── */
export default function CheckoutPage() {
  const { cart, cartTotal, clearCart } = useApp();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [animating, setAnimating] = useState(false);
  const [receipt, setReceipt] = useState(null);

  const [info, setInfo] = useState({
    firstName: '', lastName: '', email: '', phone: '',
    address: '', city: '', state: '', zip: '', country: 'US',
  });

  // undefined while Stripe.js resolves, null when card payment is not configured.
  const [stripe, setStripe] = useState(undefined);
  const [intent, setIntent] = useState({
    state: 'idle', clientSecret: null, orderId: null, paymentIntentId: null,
    subtotal: null, tax: null, total: null, error: null,
  });
  const intentRequestRef = useRef(false);

  // Coming back from a 3-D Secure redirect? The cart is gone after a full page
  // load, so the payment is resolved from the server and shown on its own screen.
  const [returnInfo, setReturnInfo] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('payment_intent')
        ? { state: 'loading' }
        : null;
    } catch (err) {
      return null;
    }
  });

  // Server-computed amounts win once the PaymentIntent exists, so what the card
  // is charged and what the page shows can never drift apart.
  const subtotal = intent.subtotal != null ? intent.subtotal : cartTotal;
  const tax = intent.tax != null ? intent.tax : cartTotal * TAX_RATE;
  const grandTotal = intent.total != null ? intent.total : cartTotal + tax;
  const stripeMode = Boolean(stripe && intent.state === 'ready' && intent.clientSecret);

  useEffect(() => {
    let alive = true;
    getStripe()
      .then((instance) => { if (alive) setStripe(instance || null); })
      .catch(() => { if (alive) setStripe(null); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (returnInfo?.state !== 'loading') return;

    const params = new URLSearchParams(window.location.search);
    const paymentIntentId = params.get('payment_intent');
    if (!paymentIntentId) { setReturnInfo(null); return; }

    let alive = true;

    fetch(`${API_BASE}/stripe/payment-intent/${encodeURIComponent(paymentIntentId)}`, { credentials: 'include' })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || 'We could not verify this payment.');
        return data;
      })
      .then((data) => {
        if (!alive) return;
        setReturnInfo({
          state: data.status === 'succeeded' ? 'paid' : data.status === 'processing' ? 'processing' : 'failed',
          total: data.amount / 100,
          orderId: data.order?.id,
          card: data.card || null,
        });
        clearCart();
        window.history.replaceState({}, '', window.location.pathname);
      })
      .catch((error) => {
        if (!alive) return;
        setReturnInfo({ state: 'error', message: error.message });
        window.history.replaceState({}, '', window.location.pathname);
      });

    return () => { alive = false; };
  }, [returnInfo?.state, clearCart]);

  // If cart empty, go back — but never while we are showing a completed order
  // or the result of a redirect-based payment, where the cart is cleared on
  // purpose.
  useEffect(() => {
    if (receipt || returnInfo) return;
    if (cart.length === 0) navigate('/');
  }, [cart, receipt, returnInfo, navigate]);

  const goTo = (next) => {
    setAnimating(true);
    setTimeout(() => { setStep(next); setAnimating(false); }, 300);
  };

  const createIntent = async () => {
    if (!stripe || intentRequestRef.current) return;
    intentRequestRef.current = true;
    setIntent((prev) => ({ ...prev, state: 'creating', error: null }));

    try {
      const res = await fetch(`${API_BASE}/stripe/create-payment-intent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          items: cart.map((item) => ({
            id: item.id,
            name: item.name,
            brand: item.brand,
            price: item.price,
            qty: item.qty,
            image: item.image,
          })),
          customer: { ...info, name: `${info.firstName} ${info.lastName}`.trim() },
          email: info.email,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.clientSecret) {
        throw new Error(data.message || 'We could not start the secure payment session.');
      }

      setIntent({
        state: 'ready',
        clientSecret: data.clientSecret,
        orderId: data.orderId,
        paymentIntentId: data.paymentIntentId,
        subtotal: data.subtotal,
        tax: data.tax,
        total: data.total,
        error: null,
      });
    } catch (error) {
      intentRequestRef.current = false;
      setIntent((prev) => ({ ...prev, state: 'error', error: error.message }));
    }
  };

  useEffect(() => {
    if (stripe && step >= 2 && cart.length > 0 && intent.state === 'idle') createIntent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stripe, step, cart.length, intent.state]);

  const retryIntent = () => {
    intentRequestRef.current = false;
    setIntent((prev) => ({ ...prev, state: 'idle', error: null }));
  };

  const handlePaid = (data) => {
    setReceipt({ ...data, paid: data.paid !== false });
    clearCart();
    setAnimating(false);
  };

  // Card payment is unavailable: still let the customer reserve the car and
  // settle with the concierge instead of losing the order.
  const placeOfflineOrder = async () => {
    setAnimating(true);
    try {
      const res = await fetch(`${API_BASE}/orders/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          items: cart,
          total: Math.round(grandTotal * 100) / 100,
          status: 'pending',
          paymentMethod: 'on_delivery',
          customer: {
            name: `${info.firstName} ${info.lastName}`.trim() || undefined,
            email: info.email || undefined,
            phone: info.phone || undefined,
          },
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'We could not place your order. Please try again.');
      }

      const data = await res.json().catch(() => ({}));
      setReceipt({ paid: false, method: 'on_delivery', total: grandTotal, orderId: data?.order?._id });
      clearCart();
    } catch (error) {
      alert(error.message || 'Connection error while placing your order. Please try again.');
      setAnimating(false);
    }
  };

  const elementsOptions = useMemo(
    () => (intent.clientSecret ? { clientSecret: intent.clientSecret, appearance: STRIPE_APPEARANCE } : undefined),
    [intent.clientSecret]
  );

  if (returnInfo) {
    return (
      <PaymentReturnScreen
        info={returnInfo}
        onHome={() => navigate('/')}
        onRetry={() => navigate('/checkout')}
      />
    );
  }

  if (receipt) {
    return <SuccessScreen onHome={() => navigate('/')} {...receipt} />;
  }

  const infoStep = step === 1 ? (
    <PersonalInfoStep
      data={info}
      onChange={setInfo}
      onNext={() => goTo(2)}
    />
  ) : null;

  const paymentStep = step >= 2 ? (
    <PaymentStep
      intent={intent}
      info={info}
      stripeMode={stripeMode}
      stripeLoading={stripe === undefined}
      onRetry={retryIntent}
      onNext={() => goTo(3)}
      onBack={() => goTo(1)}
    />
  ) : null;

  const reviewStep = step === 3 ? (
    <ReviewStep
      info={info}
      cart={cart}
      subtotal={subtotal}
      tax={tax}
      grandTotal={grandTotal}
      stripeMode={stripeMode}
      onBack={() => goTo(2)}
      onConfirm={placeOfflineOrder}
      confirmSlot={stripeMode ? ({ agreed }) => (
        <StripeConfirmButton
          agreed={agreed}
          clientSecret={intent.clientSecret}
          orderId={intent.orderId}
          info={info}
          amount={grandTotal}
          onSuccess={handlePaid}
        />
      ) : null}
    />
  ) : null;

  /* The Payment Element is mounted on step 2 and again — hidden, not
     unmounted — on step 3. stripe.confirmPayment() requires a mounted Payment
     Element, and unmounting it would also throw away the card the customer
     just entered. */
  const stepContent = stripeMode ? (
    <>
      {infoStep}
      <div style={{ display: step === 2 ? 'block' : 'none' }} aria-hidden={step !== 2}>
        {paymentStep}
      </div>
      {reviewStep}
    </>
  ) : (
    <>
      {infoStep}
      {paymentStep}
      {reviewStep}
    </>
  );

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--black, #08080b)',
      position: 'relative',
      overflowX: 'hidden',
    }}>

      {/* ── Background ambience ── */}
      <div style={{
        position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0,
        background: `
          radial-gradient(ellipse 60% 50% at 20% 0%, rgba(201,168,76,0.07) 0%, transparent 60%),
          radial-gradient(ellipse 50% 40% at 80% 100%, rgba(201,168,76,0.05) 0%, transparent 60%)
        `,
      }} />

      {/* Decorative grid lines */}
      <div style={{
        position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0,
        backgroundImage: `
          linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px),
          linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px)
        `,
        backgroundSize: '80px 80px',
      }} />

      {/* ── Header ── */}
      <header
        role="banner"
        aria-label="Checkout header"
        style={{
        position: 'relative', zIndex: 10,
        borderBottom: '1px solid rgba(255,255,255,0.06)',
        background: 'rgba(8,8,11,0.9)',
        backdropFilter: 'blur(20px)',
      }}>
        <div className="checkout-header-inner" style={{
          maxWidth: 1280, margin: '0 auto',
          padding: '20px 40px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          gap: 16,
        }}>
          {/* Back */}
          <button
            onClick={() => navigate(-1)}
            aria-label="Go back to previous page"
            style={{
              display: 'flex', alignItems: 'center', gap: 10,
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'rgba(255,255,255,0.4)', fontSize: 13,
              fontFamily: 'var(--font-ui)', letterSpacing: '1px',
              transition: 'color 0.2s',
            }}
            onMouseEnter={e => e.currentTarget.style.color = 'var(--gold)'}
            onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.4)'}
          >
            <span style={{ fontSize: 18 }}>←</span> Back
          </button>

          {/* Logo / Title */}
          <div style={{ textAlign: 'center' }}>
            <p style={{
              fontFamily: 'var(--font-ui)', fontSize: 9, letterSpacing: '4px',
              textTransform: 'uppercase', color: 'var(--gold)',
            }}>Secure Checkout</p>
            <h1 style={{
              fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 600,
              color: 'rgba(255,255,255,0.95)', marginTop: 3,
            }}>Complete Your Acquisition</h1>
          </div>

          {/* Lock badge */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '8px 16px',
            background: 'rgba(201,168,76,0.07)',
            border: '1px solid rgba(201,168,76,0.2)',
            borderRadius: 40,
          }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <span style={{ fontFamily: 'var(--font-ui)', fontSize: 10, letterSpacing: '1.5px', color: 'var(--gold)' }}>
              SSL SECURED
            </span>
          </div>
        </div>
      </header>

      {/* ── Progress Bar ── */}
      <div
        role="navigation"
        aria-label="Checkout progress"
        className="checkout-progress"
        style={{
        position: 'relative', zIndex: 10,
        maxWidth: 1280, margin: '0 auto',
        padding: '36px 40px 0',
      }}>
        <StepProgress currentStep={step} />
      </div>

      {/* ── Main Content ── */}
      <main className="checkout-main" style={{
        position: 'relative', zIndex: 10,
        maxWidth: 1280, margin: '0 auto',
        padding: '40px 40px 80px',
        display: 'grid',
        gridTemplateColumns: '1fr 380px',
        gap: 40,
        alignItems: 'start',
      }}>

        {/* Left — Step Panel */}
        <div style={{
          opacity: animating ? 0 : 1,
          transform: animating ? 'translateY(12px)' : 'translateY(0)',
          transition: 'opacity 0.3s, transform 0.3s',
        }}>
          {/* Elements stays mounted between steps 2 and 3 on purpose: the card
              data entered in the Payment Element lives in this context, so
              unmounting it would empty the form before confirmation. */}
          {stripeMode ? (
            <Elements stripe={stripe} options={elementsOptions}>
              {stepContent}
            </Elements>
          ) : (
            stepContent
          )}
        </div>

        {/* Right — Order Summary */}
        <OrderSummary cart={cart} cartTotal={subtotal} tax={tax} grandTotal={grandTotal} />
      </main>

      <style>{`
        @media (max-width: 980px) {
          .checkout-header-inner {
            flex-wrap: wrap !important;
            justify-content: center !important;
            padding: 16px 20px !important;
          }
          .checkout-progress {
            padding: 24px 20px 0 !important;
          }
          .checkout-main {
            grid-template-columns: 1fr !important;
            padding: 24px 20px 56px !important;
            gap: 24px !important;
          }
          .checkout-summary {
            position: static !important;
            top: auto !important;
          }
        }
        @media (max-width: 720px) {
          .checkout-form-grid {
            grid-template-columns: 1fr !important;
          }
          .checkout-form-grid > * {
            grid-column: span 1 !important;
          }
          .checkout-step-footer {
            flex-wrap: wrap !important;
          }
          .checkout-step-footer > * {
            flex: 1 1 100% !important;
            width: 100%;
          }
          .checkout-step-progress {
            gap: 4px;
          }
        }
        @media (max-width: 520px) {
          .checkout-header-inner > div:nth-child(2) h1 {
            font-size: 18px !important;
          }
          .checkout-step-progress p {
            font-size: 9px !important;
            letter-spacing: 1px !important;
            white-space: normal !important;
            text-align: center;
          }
        }
      `}</style>
    </div>
  );
}

/* ─────────────────────────────────────────────
   STEP PROGRESS
───────────────────────────────────────────── */
function StepProgress({ currentStep }) {
  return (
    <div className="checkout-step-progress" style={{ display: 'flex', alignItems: 'center', marginBottom: 4 }}>
      {STEPS.map((s, idx) => (
        <React.Fragment key={s.id}>
          {/* Step node */}
          <div
            role="listitem"
            aria-current={currentStep === s.id ? 'step' : undefined}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative' }}
          >
            <div style={{
              width: 44, height: 44, borderRadius: '50%',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontFamily: 'var(--font-ui)', fontSize: 13, fontWeight: 700,
              transition: 'all 0.4s',
              ...(currentStep > s.id ? {
                background: 'linear-gradient(135deg, var(--gold), #e8c84a)',
                color: '#080808',
                boxShadow: '0 0 20px rgba(201,168,76,0.4)',
                border: 'none',
              } : currentStep === s.id ? {
                background: 'rgba(201,168,76,0.1)',
                border: '2px solid var(--gold)',
                color: 'var(--gold)',
                boxShadow: '0 0 30px rgba(201,168,76,0.2)',
              } : {
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.1)',
                color: 'rgba(255,255,255,0.35)',
              }),
            }}>
              {currentStep > s.id ? '✓' : s.icon}
            </div>
            <p style={{
              marginTop: 10, fontSize: 10, letterSpacing: '1.5px',
              textTransform: 'uppercase', fontFamily: 'var(--font-ui)',
              color: currentStep >= s.id ? 'var(--gold)' : 'rgba(255,255,255,0.55)',
              transition: 'color 0.4s', whiteSpace: 'nowrap',
            }}>{s.label}</p>
          </div>

          {/* Connector */}
          {idx < STEPS.length - 1 && (
            <div style={{
              flex: 1, height: 1, margin: '0 12px', marginBottom: 20,
              background: currentStep > s.id
                ? 'linear-gradient(90deg, var(--gold), rgba(201,168,76,0.4))'
                : 'rgba(255,255,255,0.08)',
              transition: 'background 0.5s',
            }} />
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

/* ─────────────────────────────────────────────
   ORDER SUMMARY SIDEBAR
───────────────────────────────────────────── */
function OrderSummary({ cart, cartTotal, tax, grandTotal }) {
  return (
    <div className="checkout-summary" style={{
      background: 'rgba(255,255,255,0.025)',
      border: '1px solid rgba(255,255,255,0.08)',
      borderRadius: 20,
      overflow: 'hidden',
      position: 'sticky',
      top: 120,
    }}>
      <div style={{
        padding: '24px 28px',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
      }}>
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: 9, letterSpacing: '3px', color: 'var(--gold)', marginBottom: 4 }}>
          ORDER SUMMARY
        </p>
        <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 600, color: 'rgba(255,255,255,0.9)' }}>
          {cart.length} {cart.length === 1 ? 'Vehicle' : 'Vehicles'}
        </h3>
      </div>

      {/* Items */}
      <div style={{ maxHeight: 280, overflowY: 'auto' }}>
        {cart.map(item => (
          <div key={item.id} style={{
            display: 'flex', gap: 14,
            padding: '16px 28px',
            borderBottom: '1px solid rgba(255,255,255,0.04)',
          }}>
            <div style={{
              width: 64, height: 44, borderRadius: 8, overflow: 'hidden',
              flexShrink: 0, border: '1px solid rgba(255,255,255,0.06)',
            }}>
              <img src={item.image} alt={item.name} onError={(e) => { e.currentTarget.src = `https://placehold.co/128x88/111117/C9A84C?text=${encodeURIComponent(item.brand || item.name)}`; }} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: 9, letterSpacing: '2px', color: 'var(--gold)', fontFamily: 'var(--font-ui)' }}>{item.brand}</p>
              <p style={{
                fontSize: 13, fontWeight: 600, color: 'rgba(255,255,255,0.85)',
                fontFamily: 'var(--font-display)',
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>{item.name}</p>
              <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', marginTop: 2 }}>Qty: {item.qty}</p>
            </div>
            <p style={{
              fontSize: 14, fontWeight: 600, flexShrink: 0,
              fontFamily: 'var(--font-display)',
              background: 'linear-gradient(135deg, var(--gold), #e8c84a)',
              WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
            }}>{fmt(item.price * item.qty)}</p>
          </div>
        ))}
      </div>

      {/* Totals */}
      <div style={{ padding: '20px 28px 24px' }}>
        {[
          { label: 'Subtotal', value: fmt(cartTotal) },
          { label: `Tax (${(TAX_RATE * 100).toFixed(2)}%)`, value: fmt(tax) },
          { label: 'Delivery', value: 'Included' },
        ].map(({ label, value }) => (
          <div key={label} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontFamily: 'var(--font-ui)' }}>{label}</span>
            <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)', fontFamily: 'var(--font-ui)' }}>{value}</span>
          </div>
        ))}

        <div style={{ height: 1, background: 'rgba(255,255,255,0.06)', margin: '16px 0' }} />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 600, color: 'rgba(255,255,255,0.9)' }}>
            Grand Total
          </span>
          <span style={{
            fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700,
            background: 'linear-gradient(135deg, var(--gold), #e8c84a)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
          }}>{fmt(grandTotal)}</span>
        </div>

        {/* Trust badges */}
        <div style={{
          marginTop: 24,
          display: 'flex', flexDirection: 'column', gap: 10,
        }}>
          {[
            { icon: 'shield', text: 'Buyer Protection Guarantee' },
            { icon: 'delivery', text: 'White-Glove Delivery' },
            { icon: 'return', text: '7-Day Return Policy' },
          ].map(({ icon, text }) => (
            <div key={text} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ display: 'flex', color: 'var(--gold)' }}><CheckoutInfoIcon name={icon} /></span>
              <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', fontFamily: 'var(--font-ui)', letterSpacing: '0.5px' }}>{text}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   STEP 1 — PERSONAL INFO
───────────────────────────────────────────── */
function PersonalInfoStep({ data, onChange, onNext }) {
  const set = (k) => (e) => onChange(prev => ({ ...prev, [k]: e.target.value }));

  const isValid = data.firstName && data.lastName && data.email && data.phone
    && data.address && data.city && data.state && data.zip;

  return (
    <div>
      <SectionHeader icon="◈" title="Personal Information" subtitle="Your details for registration & delivery" />

      <div className="checkout-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
        <Field label="First Name" value={data.firstName} onChange={set('firstName')} placeholder="John" />
        <Field label="Last Name" value={data.lastName} onChange={set('lastName')} placeholder="Doe" />
        <Field label="Email Address" value={data.email} onChange={set('email')} placeholder="john@example.com" type="email" span={2} />
        <Field label="Phone Number" value={data.phone} onChange={set('phone')} placeholder="+1 (555) 000-0000" type="tel" />
        <Field label="Country" value={data.country} onChange={set('country')} tag="select" options={['US', 'UK', 'UAE', 'DE', 'FR', 'CA']} />
      </div>

      <SectionHeader icon="◈" title="Delivery Address" subtitle="Where we deliver your vehicle" small />

      <div className="checkout-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <Field label="Street Address" value={data.address} onChange={set('address')} placeholder="123 Luxury Ave" span={2} />
        <Field label="City" value={data.city} onChange={set('city')} placeholder="Los Angeles" />
        <Field label="State" value={data.state} onChange={set('state')} placeholder="CA" />
        <Field label="ZIP / Postal Code" value={data.zip} onChange={set('zip')} placeholder="90210" />
      </div>

      <StepFooter>
        <NextButton onClick={onNext} disabled={!isValid}>
          Continue to Payment →
        </NextButton>
      </StepFooter>
    </div>
  );
}

/* ─────────────────────────────────────────────
   STEP 2 — PAYMENT
───────────────────────────────────────────── */
function PaymentStep({ intent, info, stripeMode, stripeLoading, onRetry, onNext, onBack }) {
  const ready = stripeMode && intent.state === 'ready';
  const creating = intent.state === 'creating' || intent.state === 'idle';
  const errored = stripeMode && intent.state === 'error';
  const busy = stripeLoading || (stripeMode && creating);

  return (
    <div>
      <SectionHeader icon="◉" title="Payment Details" subtitle="Encrypted and processed by Stripe. Card details never reach our servers." />

      {ready && (
        <>
          <div style={{
            padding: '22px 24px',
            background: 'rgba(255,255,255,0.025)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 16,
            marginBottom: 16,
          }}>
            <PaymentElement
              options={{
                layout: 'tabs',
                // Prefill the element from step 1 so the card form does not ask
                // for the same country/postcode again. The authoritative billing
                // details are still sent at confirmation time.
                defaultValues: {
                  billingDetails: {
                    name: `${info.firstName} ${info.lastName}`.trim(),
                    email: info.email,
                    phone: info.phone,
                    address: {
                      line1: info.address,
                      city: info.city,
                      state: info.state,
                      postal_code: info.zip,
                      country: info.country || 'US',
                    },
                  },
                },
              }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 28 }}>
            <span style={{ color: 'var(--gold)', marginTop: 1 }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </span>
            <p style={{ fontSize: 12, lineHeight: 1.7, color: 'rgba(255,255,255,0.4)', margin: 0 }}>
              Nothing is charged yet. You confirm the {fmt(intent.total || 0)} total on the next step,
              and the charge appears on your statement as 1M MOTORS.
            </p>
          </div>
        </>
      )}

      {busy && !ready && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 12,
          padding: '24px 0 28px',
          color: 'rgba(255,255,255,0.45)', fontSize: 13,
        }}>
          <LoadingSpinner light />
          Preparing the secure payment session...
        </div>
      )}

      {errored && (
        <div style={{
          padding: '20px 24px',
          background: 'rgba(239,68,68,0.06)',
          border: '1px solid rgba(239,68,68,0.3)',
          borderRadius: 14,
          marginBottom: 24,
        }}>
          <p style={{
            fontFamily: 'var(--font-ui)', fontSize: 11, letterSpacing: '1.5px',
            textTransform: 'uppercase', color: '#ef4444', marginBottom: 8,
          }}>
            Payment unavailable
          </p>
          <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.55)', lineHeight: 1.7, marginBottom: 14 }}>
            {intent.error || 'We could not reach the payment service.'}
          </p>
          <button
            type="button"
            onClick={onRetry}
            style={{
              padding: '10px 20px',
              background: 'rgba(201,168,76,0.12)',
              border: '1px solid rgba(201,168,76,0.35)',
              borderRadius: 10,
              color: 'var(--gold)',
              fontFamily: 'var(--font-ui)',
              fontSize: 11, fontWeight: 700, letterSpacing: '1px',
              cursor: 'pointer',
            }}
          >
            TRY AGAIN
          </button>
        </div>
      )}

      {!stripeMode && !stripeLoading && intent.state !== 'creating' && (
        <div style={{
          padding: '22px 24px',
          background: 'rgba(201,168,76,0.05)',
          border: '1px solid rgba(201,168,76,0.2)',
          borderRadius: 14,
          marginBottom: 24,
        }}>
          <p style={{
            fontFamily: 'var(--font-ui)', fontSize: 11, letterSpacing: '1.5px',
            textTransform: 'uppercase', color: 'var(--gold)', marginBottom: 8,
          }}>
            Pay on delivery
          </p>
          <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.55)', lineHeight: 1.8, margin: 0 }}>
            Card payment is not available right now. Continue to reserve this vehicle and our concierge
            team will contact you to arrange payment and delivery. No charge is made now.
          </p>
        </div>
      )}

      <StepFooter>
        <BackButton onClick={onBack} />
        <NextButton onClick={onNext} disabled={busy || errored}>
          Review Order
        </NextButton>
      </StepFooter>
    </div>
  );
}

function StripeConfirmButton({ agreed, clientSecret, orderId, info, amount, onSuccess }) {
  const stripe = useStripe();
  const elements = useElements();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleClick = async () => {
    if (!stripe || !elements || !clientSecret || loading) return;

    setLoading(true);
    setError(null);

    // Validate the Payment Element before charging; this is what surfaces an
    // incomplete card number as a field-level error instead of a failed intent.
    const { error: submitError } = await elements.submit();
    if (submitError) {
      setError(submitError.message || 'Please complete your payment details.');
      setLoading(false);
      return;
    }

    const { error: confirmError, paymentIntent } = await stripe.confirmPayment({
      elements,
      clientSecret,
      confirmParams: {
        // Required for payment methods that need a redirect (3-D Secure, banks).
        return_url: `${window.location.origin}/checkout`,
        receipt_email: info.email || undefined,
        payment_method_data: {
          billing_details: {
            name: `${info.firstName} ${info.lastName}`.trim() || undefined,
            email: info.email || undefined,
            phone: info.phone || undefined,
            address: {
              line1: info.address || undefined,
              city: info.city || undefined,
              state: info.state || undefined,
              postal_code: info.zip || undefined,
              country: info.country || 'US',
            },
          },
        },
      },
      redirect: 'if_required',
    });

    if (confirmError) {
      setError(confirmError.message || 'Your payment could not be confirmed.');
      setLoading(false);
      return;
    }

    if (!paymentIntent) {
      setError('Your payment is still being processed. Please check your email in a moment.');
      setLoading(false);
      return;
    }

    // Reconcile with our own records. This also marks the order paid when the
    // webhook has not been configured (for example in local development).
    try {
      const res = await fetch(`${API_BASE}/stripe/payment-intent/${paymentIntent.id}`, { credentials: 'include' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Receipt unavailable.');

      onSuccess({
        orderId: data.order?.id || orderId,
        total: data.amount / 100,
        card: data.card || null,
        paid: data.status === 'succeeded' || data.status === 'processing',
        processing: data.status === 'processing',
      });
    } catch (err) {
      // The card was charged even if our receipt lookup failed.
      onSuccess({ orderId, total: amount, card: null, paid: true });
    }
  };

  return (
    <div style={{ flex: 1 }}>
      <button
        type="button"
        onClick={handleClick}
        disabled={!agreed || loading || !stripe}
        aria-label={`Confirm purchase of ${fmt(amount)}`}
        style={{
          width: '100%',
          padding: '16px 32px',
          background: agreed && !loading
            ? 'linear-gradient(135deg, #c9a84c, #e8c84a)'
            : 'rgba(255,255,255,0.06)',
          border: 'none', borderRadius: 12,
          color: agreed && !loading ? '#080808' : 'rgba(255,255,255,0.2)',
          fontFamily: 'var(--font-ui)', fontSize: 12, fontWeight: 700,
          letterSpacing: '2px', textTransform: 'uppercase',
          cursor: agreed && !loading ? 'pointer' : 'not-allowed',
          transition: 'all 0.3s',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
          boxShadow: agreed && !loading ? '0 0 40px rgba(201,168,76,0.3)' : 'none',
        }}
      >
        {loading ? (
          <>
            <LoadingSpinner />
            Confirming payment...
          </>
        ) : (
          `Confirm Purchase - ${fmt(amount)}`
        )}
      </button>
      {error && (
        <p role="alert" style={{
          margin: '10px 0 0', fontSize: 12, lineHeight: 1.6,
          color: '#ff8a8a', textAlign: 'center',
        }}>
          {error}
        </p>
      )}
    </div>
  );
}

function PaymentReturnScreen({ info, onHome, onRetry }) {
  const state = info?.state || 'loading';

  const copy = {
    loading: {
      eyebrow: 'Verifying payment',
      title: 'Checking with your bank',
      body: 'This takes a few seconds. Please keep this page open.',
      tone: 'var(--gold)',
    },
    paid: {
      eyebrow: 'Payment received',
      title: 'Your Vehicle is Reserved',
      body: 'Your payment was confirmed and a receipt has been emailed to you. Our concierge team will be in touch within 24 hours.',
      tone: 'var(--gold)',
    },
    processing: {
      eyebrow: 'Payment processing',
      title: 'Almost There',
      body: 'Your bank is still clearing the payment. We will email you as soon as it settles.',
      tone: 'var(--gold)',
    },
    failed: {
      eyebrow: 'Payment not completed',
      title: 'No Charge Was Made',
      body: 'The payment did not go through. You can try again with another card or payment method.',
      tone: '#ef4444',
    },
    error: {
      eyebrow: 'Payment status unknown',
      title: 'We Could Not Verify It',
      body: info?.message || 'Please check your email or contact our concierge team before trying again.',
      tone: '#ef4444',
    },
  }[state] || {
    eyebrow: 'Payment status unknown',
    title: 'We Could Not Verify It',
    body: 'Please contact our concierge team.',
    tone: '#ef4444',
  };

  const succeeded = state === 'paid' || state === 'processing';

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--black, #08080b)',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      textAlign: 'center', padding: '40px',
      position: 'relative', overflow: 'hidden',
    }}>
      <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        background: 'radial-gradient(ellipse 60% 60% at 50% 50%, rgba(201,168,76,0.08) 0%, transparent 70%)',
      }} />

      <div style={{ position: 'relative', zIndex: 10, maxWidth: 520 }}>
        <div style={{
          width: 88, height: 88, borderRadius: '50%', margin: '0 auto 28px',
          background: 'linear-gradient(135deg, rgba(201,168,76,0.16), rgba(201,168,76,0.04))',
          border: `2px solid ${state === 'failed' || state === 'error' ? 'rgba(239,68,68,0.5)' : 'rgba(201,168,76,0.4)'}`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 0 60px rgba(201,168,76,0.16)',
        }}>
          {state === 'loading' ? (
            <span style={{ display: 'flex', color: 'var(--gold)' }}><LoadingSpinner light /></span>
          ) : succeeded ? (
            <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 6 9 17l-5-5" />
            </svg>
          ) : (
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 6 6 18" /><path d="m6 6 12 12" />
            </svg>
          )}
        </div>

        <p style={{
          fontFamily: 'var(--font-ui)', fontSize: 10, letterSpacing: '4px',
          textTransform: 'uppercase', color: copy.tone, marginBottom: 14,
        }}>
          {copy.eyebrow}
        </p>

        <h1 style={{
          fontFamily: 'var(--font-display)', fontSize: 38, fontWeight: 700,
          color: 'rgba(255,255,255,0.95)', lineHeight: 1.15, marginBottom: 16,
        }}>
          {copy.title}
        </h1>

        <p style={{ fontSize: 15, color: 'rgba(255,255,255,0.45)', lineHeight: 1.8, marginBottom: 20 }}>
          {copy.body}
        </p>

        {info?.total != null && (
          <p style={{
            fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700, marginBottom: 8,
            background: 'linear-gradient(135deg, var(--gold), #e8c84a)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
          }}>
            {fmt(info.total)} {succeeded ? 'Paid' : 'Not Charged'}
          </p>
        )}

        {info?.orderId && (
          <p style={{ fontFamily: 'var(--font-ui)', fontSize: 11, letterSpacing: '2px', color: 'rgba(255,255,255,0.3)', marginBottom: 8 }}>
            ORDER #{String(info.orderId).slice(-8).toUpperCase()}
          </p>
        )}

        {info?.card?.last4 && (
          <p style={{ fontFamily: 'var(--font-ui)', fontSize: 11, letterSpacing: '1.5px', color: 'rgba(255,255,255,0.3)', marginBottom: 8, textTransform: 'uppercase' }}>
            {info.card.brand} ending {info.card.last4}
          </p>
        )}

        {state !== 'loading' && (
          <div style={{ marginTop: 32, display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            {!succeeded && (
              <button
                onClick={onRetry}
                style={{
                  padding: '15px 36px',
                  background: 'linear-gradient(135deg, #c9a84c, #e8c84a)',
                  border: 'none', borderRadius: 12,
                  color: '#080808', fontFamily: 'var(--font-ui)',
                  fontSize: 12, fontWeight: 700, letterSpacing: '2px', textTransform: 'uppercase',
                  cursor: 'pointer',
                }}
              >
                Try Again
              </button>
            )}
            <button
              onClick={onHome}
              style={{
                padding: '15px 36px',
                background: succeeded ? 'linear-gradient(135deg, #c9a84c, #e8c84a)' : 'transparent',
                border: succeeded ? 'none' : '1px solid rgba(255,255,255,0.15)',
                borderRadius: 12,
                color: succeeded ? '#080808' : 'rgba(255,255,255,0.6)',
                fontFamily: 'var(--font-ui)',
                fontSize: 12, fontWeight: 700, letterSpacing: '2px', textTransform: 'uppercase',
                cursor: 'pointer',
              }}
            >
              Explore Vehicles
            </button>
          </div>
        )}
      </div>
    </div>
  );
}


/* ─────────────────────────────────────────────
   STEP 3 — REVIEW
───────────────────────────────────────────── */
function ReviewStep({ info, cart, subtotal, tax, grandTotal, stripeMode, onBack, onConfirm, confirmSlot }) {
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleConfirm = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await onConfirm();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <SectionHeader icon="◆" title="Review Your Order" subtitle="Everything looks correct? Confirm your purchase." />

      {/* Info Summary */}
      <ReviewCard title="Delivery Information">
        <ReviewRow label="Name" value={`${info.firstName} ${info.lastName}`} />
        <ReviewRow label="Email" value={info.email} />
        <ReviewRow label="Phone" value={info.phone} />
        <ReviewRow label="Address" value={`${info.address}, ${info.city}, ${info.state} ${info.zip}, ${info.country}`} />
      </ReviewCard>

      {/* Payment Summary */}
      <ReviewCard title="Payment Method">
        <ReviewRow label="Method" value={stripeMode ? 'Card / Bank - secured by Stripe' : 'Pay on Delivery'} />
        <ReviewRow label="Billing Email" value={info.email} />
        {!stripeMode && (
          <ReviewRow label="Notice" value="No charge is made now; payment is arranged on delivery." />
        )}
      </ReviewCard>

      {/* Total */}
      <div style={{
        padding: '20px 24px',
        background: 'rgba(201,168,76,0.05)',
        border: '1px solid rgba(201,168,76,0.2)',
        borderRadius: 12,
        marginBottom: 24,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', fontFamily: 'var(--font-ui)' }}>Subtotal</span>
          <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)' }}>{fmt(subtotal)}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
          <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', fontFamily: 'var(--font-ui)' }}>Tax</span>
          <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)' }}>{fmt(tax)}</span>
        </div>
        <div style={{ height: 1, background: 'rgba(255,255,255,0.06)', marginBottom: 12 }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 600, color: 'rgba(255,255,255,0.9)' }}>Total</span>
          <span style={{
            fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 700,
            background: 'linear-gradient(135deg, var(--gold), #e8c84a)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
          }}>{fmt(grandTotal)}</span>
        </div>
      </div>

      {/* Agreement */}
      <label
        htmlFor="terms-agreement"
        style={{
        display: 'flex', alignItems: 'flex-start', gap: 14,
        marginBottom: 28, cursor: 'pointer',
      }}>
        <input
          type="checkbox"
          id="terms-agreement"
          checked={agreed}
          onChange={() => setAgreed(v => !v)}
          style={{
            position: 'absolute',
            opacity: 0,
            width: 0,
            height: 0,
          }}
        />
        <div
          aria-hidden="true"
          style={{
            width: 20, height: 20, borderRadius: 6, flexShrink: 0, marginTop: 2,
            border: `2px solid ${agreed ? 'var(--gold)' : 'rgba(255,255,255,0.15)'}`,
            background: agreed ? 'var(--gold)' : 'transparent',
            transition: 'all 0.2s',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          {agreed && <span style={{ fontSize: 11, color: '#080808', fontWeight: 700 }}>✓</span>}
        </div>
        <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', lineHeight: 1.7 }}>
          I agree to the <span style={{ color: 'var(--gold)', textDecoration: 'underline', cursor: 'pointer' }}>Terms of Sale</span>,{' '}
          <span style={{ color: 'var(--gold)', textDecoration: 'underline', cursor: 'pointer' }}>Privacy Policy</span>, and understand
          this is a legally binding purchase agreement.
        </span>
      </label>

      <StepFooter>
        <BackButton onClick={onBack} />
        {confirmSlot ? confirmSlot({ agreed, loading }) : (
          <button
            onClick={handleConfirm}
            disabled={!agreed || loading}
            aria-label={`Confirm purchase of ${fmt(grandTotal)}`}
            style={{
              flex: 1, padding: '16px 32px',
              background: agreed && !loading
                ? 'linear-gradient(135deg, #c9a84c, #e8c84a)'
                : 'rgba(255,255,255,0.06)',
              border: 'none', borderRadius: 12,
              color: agreed && !loading ? '#080808' : 'rgba(255,255,255,0.2)',
              fontFamily: 'var(--font-ui)', fontSize: 12, fontWeight: 700,
              letterSpacing: '2px', textTransform: 'uppercase',
              cursor: agreed && !loading ? 'pointer' : 'not-allowed',
              transition: 'all 0.3s',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
              boxShadow: agreed && !loading ? '0 0 40px rgba(201,168,76,0.3)' : 'none',
            }}
          >
            {loading ? (
              <>
                <LoadingSpinner />
                Processing...
              </>
            ) : (
              `Place Order - ${fmt(grandTotal)}`
            )}
          </button>
        )}
      </StepFooter>
    </div>
  );
}

/* ─────────────────────────────────────────────
   SUCCESS SCREEN
───────────────────────────────────────────── */
function SuccessScreen({ onHome, total, paid = true, processing = false, orderId, card }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => { setTimeout(() => setVisible(true), 100); }, []);

  const eyebrow = paid ? (processing ? 'Payment Processing' : 'Payment Received') : 'Order Placed';
  const body = paid
    ? 'Thank you for your purchase. A receipt has been emailed to you and our concierge team will contact you within 24 hours to coordinate delivery.'
    : 'Your vehicle is reserved. No payment has been taken - our concierge team will contact you within 24 hours to arrange payment and delivery.';
  const amountLabel = paid ? (processing ? 'Clearing' : 'Paid') : 'Due on Delivery';

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--black, #08080b)',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      textAlign: 'center', padding: '40px',
      position: 'relative', overflow: 'hidden',
    }}>
      {/* BG glow */}
      <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        background: 'radial-gradient(ellipse 60% 60% at 50% 50%, rgba(201,168,76,0.08) 0%, transparent 70%)',
      }} />

      <div style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'scale(1) translateY(0)' : 'scale(0.8) translateY(30px)',
        transition: 'all 0.8s cubic-bezier(0.34, 1.56, 0.64, 1)',
        position: 'relative', zIndex: 10,
        maxWidth: 560,
      }}>
        {/* Icon */}
        <div style={{
          width: 100, height: 100, borderRadius: '50%', margin: '0 auto 32px',
          background: 'linear-gradient(135deg, rgba(201,168,76,0.2), rgba(201,168,76,0.05))',
          border: '2px solid rgba(201,168,76,0.4)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 0 60px rgba(201,168,76,0.2)',
        }}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </div>

        <p style={{
          fontFamily: 'var(--font-ui)', fontSize: 10, letterSpacing: '4px',
          textTransform: 'uppercase', color: 'var(--gold)', marginBottom: 16,
        }}>{eyebrow}</p>

        <h1 style={{
          fontFamily: 'var(--font-display)', fontSize: 44, fontWeight: 700,
          color: 'rgba(255,255,255,0.95)', lineHeight: 1.1, marginBottom: 16,
        }}>
          Your Vehicle<br />is Reserved
        </h1>

        <p style={{
          fontSize: 15, color: 'rgba(255,255,255,0.4)', lineHeight: 1.8, marginBottom: 12,
        }}>
          {body}
        </p>

        <p style={{
          fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 700,
          marginBottom: 12,
          background: 'linear-gradient(135deg, var(--gold), #e8c84a)',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
        }}>{fmt(total)} {amountLabel}</p>

        {orderId && (
          <p style={{
            fontFamily: 'var(--font-ui)', fontSize: 11, letterSpacing: '2px',
            color: 'rgba(255,255,255,0.3)', marginBottom: 6,
          }}>
            ORDER #{String(orderId).slice(-8).toUpperCase()}
          </p>
        )}

        {card?.last4 && (
          <p style={{
            fontFamily: 'var(--font-ui)', fontSize: 11, letterSpacing: '1.5px',
            color: 'rgba(255,255,255,0.3)', marginBottom: 6, textTransform: 'uppercase',
          }}>
            {card.brand} ending {card.last4}
          </p>
        )}

        <button
          onClick={onHome}
          style={{
            marginTop: 28,
            padding: '16px 48px',
            background: 'linear-gradient(135deg, #c9a84c, #e8c84a)',
            border: 'none', borderRadius: 12,
            color: '#080808', fontFamily: 'var(--font-ui)',
            fontSize: 12, fontWeight: 700, letterSpacing: '2px', textTransform: 'uppercase',
            cursor: 'pointer', transition: 'all 0.3s',
            boxShadow: '0 0 40px rgba(201,168,76,0.3)',
          }}
          onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
          onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
        >
          Explore More Vehicles
        </button>
      </div>
    </div>
  );
}


/* ─────────────────────────────────────────────
   SHARED HELPERS
───────────────────────────────────────────── */
function SectionHeader({ icon, title, subtitle, small }) {
  return (
    <div style={{ marginBottom: small ? 20 : 28, marginTop: small ? 28 : 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6 }}>
        <span style={{ color: 'var(--gold)', fontSize: small ? 14 : 18 }}>{icon}</span>
        <h2 style={{
          fontFamily: 'var(--font-display)',
          fontSize: small ? 18 : 26, fontWeight: 600,
          color: 'rgba(255,255,255,0.9)',
        }}>{title}</h2>
      </div>
      <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.3)', paddingLeft: small ? 26 : 30 }}>{subtitle}</p>
    </div>
  );
}

function Field({ label, value, onChange, placeholder, type = 'text', span, tag, options }) {
  const [focused, setFocused] = useState(false);
  const inputId = `field-${label.replace(/\s+/g, '-').toLowerCase()}`;

  const sharedStyle = {
    width: '100%', padding: '14px 16px',
    background: focused ? 'rgba(201,168,76,0.05)' : 'rgba(255,255,255,0.04)',
    border: `1px solid ${focused ? 'rgba(201,168,76,0.5)' : 'rgba(255,255,255,0.08)'}`,
    borderRadius: 20, color: 'rgba(255,255,255,0.85)',
    fontFamily: 'var(--font-ui)', fontSize: 14,
    transition: 'all 0.2s', outline: 'none', boxSizing: 'border-box',
    boxShadow: focused ? '0 0 0 3px rgba(201,168,76,0.08)' : 'none',
  };

  return (
    <div style={{ gridColumn: span === 2 ? 'span 2' : 'span 1' }}>
      <label
        htmlFor={inputId}
        style={{
        display: 'block', marginBottom: 8,
        fontSize: 10, letterSpacing: '1.5px', textTransform: 'uppercase',
        fontFamily: 'var(--font-ui)', color: 'var(--text-secondary)',
      }}>{label}</label>
      {tag === 'select' ? (
        <select
          id={inputId}
          value={value} onChange={onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={{ ...sharedStyle, cursor: 'pointer' }}
        >
          {options.map(o => <option key={o} value={o} style={{ background: '#0f0f14' }}>{o}</option>)}
        </select>
      ) : (
        <input
          id={inputId}
          type={type} value={value} onChange={onChange}
          placeholder={placeholder}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={sharedStyle}
        />
      )}
    </div>
  );
}

function ReviewCard({ title, children }) {
  return (
    <div style={{
      background: 'rgba(255,255,255,0.025)',
      border: '1px solid rgba(255,255,255,0.07)',
      borderRadius: 14, padding: '20px 24px', marginBottom: 16,
    }}>
      <p style={{
        fontFamily: 'var(--font-ui)', fontSize: 9, letterSpacing: '2.5px',
        textTransform: 'uppercase', color: 'var(--gold)', marginBottom: 16,
      }}>{title}</p>
      {children}
    </div>
  );
}

function ReviewRow({ label, value }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10, gap: 20 }}>
      <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.3)', fontFamily: 'var(--font-ui)', flexShrink: 0 }}>{label}</span>
      <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)', textAlign: 'right' }}>{value}</span>
    </div>
  );
}

function StepFooter({ children }) {
  return (
    <div className="checkout-step-footer" style={{ display: 'flex', gap: 12, marginTop: 32, alignItems: 'center' }}>
      {children}
    </div>
  );
}

function NextButton({ onClick, disabled, children }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        flex: 1, padding: '16px 32px',
        background: disabled
          ? 'rgba(255,255,255,0.06)'
          : 'linear-gradient(135deg, #c9a84c, #e8c84a)',
        border: 'none', borderRadius: 12,
        color: disabled ? 'rgba(255,255,255,0.2)' : '#080808',
        fontFamily: 'var(--font-ui)', fontSize: 12, fontWeight: 700,
        letterSpacing: '2px', textTransform: 'uppercase',
        cursor: disabled ? 'not-allowed' : 'pointer',
        transition: 'all 0.3s',
        boxShadow: disabled ? 'none' : '0 0 30px rgba(201,168,76,0.25)',
      }}
      onMouseEnter={e => { if (!disabled) e.currentTarget.style.transform = 'translateY(-1px)'; }}
      onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; }}
    >{children}</button>
  );
}

function BackButton({ onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '16px 24px',
        background: 'transparent',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: 12,
        color: 'rgba(255,255,255,0.3)',
        fontFamily: 'var(--font-ui)', fontSize: 12, fontWeight: 600,
        letterSpacing: '1.5px', textTransform: 'uppercase',
        cursor: 'pointer', transition: 'all 0.25s',
      }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.2)'; e.currentTarget.style.color = 'rgba(255,255,255,0.6)'; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; e.currentTarget.style.color = 'rgba(255,255,255,0.3)'; }}
    >← Back</button>
  );
}

function LoadingSpinner({ light = false }) {
  return (
    <div style={{
      width: 16, height: 16, borderRadius: '50%',
      border: `2px solid ${light ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.2)'}`,
      borderTopColor: light ? 'var(--gold)' : '#080808',
      animation: 'spin 0.7s linear infinite',
    }} />
  );
}

function CheckoutInfoIcon({ name }) {
  const common = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' };
  switch (name) {
    case 'shield': return (
      <svg {...common}>
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
    );
    case 'delivery': return (
      <svg {...common}>
        <path d="M10 17h4V5H2v12h3" />
        <path d="M20 17h2v-3.34a4 4 0 0 0-1.17-2.83L19 9h-5v8h1" />
        <circle cx="7.5" cy="17.5" r="2.5" />
        <circle cx="17.5" cy="17.5" r="2.5" />
      </svg>
    );
    case 'return': return (
      <svg {...common}>
        <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
        <line x1="1" y1="10" x2="23" y2="10" />
      </svg>
    );
    default: return null;
  }
}