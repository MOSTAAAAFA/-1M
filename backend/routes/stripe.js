const express = require("express");
const router = express.Router();

const Order = require("../models/Order");
const Activity = require("../models/Activity");
const authMiddleware = require("../middleware/authMiddleware");
const softAuth = require("../middleware/softAuth");
const { asyncHandler } = require("../middleware/errorHandler");
const { awardOrderPoints } = require("../services/loyaltyService");
const logger = require("../utils/logger");

const CURRENCY = "usd";
const TAX_RATE = 0.0875;
// Stripe refuses charges below this; checking first gives a readable error
// instead of a raw API error from the dashboard configuration.
const MIN_CHARGE_CENTS = 50;

/* ─────────────────────────────────────────────────────────────────────────
   Stripe client
   Lazily created so that mounting this router never crashes the API when the
   keys have not been configured yet (require("stripe")(undefined) throws).
   ───────────────────────────────────────────────────────────────────────── */
let stripeClient = null;
let stripeResolved = false;

function getStripe() {
  if (stripeResolved) return stripeClient;
  stripeResolved = true;

  const key = String(process.env.STRIPE_SECRET_KEY || "").trim();
  if (!key) return null;

  try {
    stripeClient = require("stripe")(key);
  } catch (error) {
    logger.error("Stripe client initialisation failed:", error.message);
    stripeClient = null;
  }

  return stripeClient;
}

function requireStripe(req, res, next) {
  const stripe = getStripe();
  if (!stripe) {
    return res.status(503).json({
      success: false,
      code: "stripe_not_configured",
      message: "Online card payment is not configured on this server yet.",
    });
  }
  req.stripe = stripe;
  next();
}

const round2 = (value) => Math.round(Number(value) * 100) / 100;

/* Normalise the cart exactly the way the server should: prices and quantities
   come from the request, but the totals are computed here — never trusted from
   the browser. */
function normaliseItems(items) {
  if (!Array.isArray(items) || items.length === 0) return null;

  const normalised = [];
  for (const raw of items) {
    const price = Number(raw?.price);
    const rawQty = Number(raw?.qty ?? raw?.quantity ?? 1);
    const quantity = Number.isFinite(rawQty) ? Math.max(1, Math.min(20, Math.trunc(rawQty))) : 1;

    if (!Number.isFinite(price) || price <= 0) return null;

    normalised.push({
      product: raw?.id || raw?._id || raw?.product || undefined,
      name: String(raw?.name || "Vehicle"),
      brand: raw?.brand ? String(raw.brand) : undefined,
      price: round2(price),
      quantity,
      image: raw?.image ? String(raw.image) : undefined,
    });
  }

  return normalised;
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

/* ─────────────────────────────────────────────────────────────────────────
   Configuration probe — lets the storefront load Stripe with the backend's
   publishable key, so a deploy only has to configure secrets in one place.
   ───────────────────────────────────────────────────────────────────────── */
router.get("/config", (req, res) => {
  const publishableKey = String(process.env.STRIPE_PUBLISHABLE_KEY || "").trim();
  res.json({
    success: true,
    configured: Boolean(getStripe() && publishableKey),
    publishableKey: publishableKey || null,
  });
});

/* ─────────────────────────────────────────────────────────────────────────
   POST /create-payment-intent
   Creates a pending order and a PaymentIntent for exactly the server-computed
   amount. Guest friendly: a signed-in buyer gets the order attached to their
   account, a guest still gets a valid order and receipt email.
   ───────────────────────────────────────────────────────────────────────── */
router.post(
  "/create-payment-intent",
  softAuth,
  requireStripe,
  asyncHandler(async (req, res) => {
    const items = normaliseItems(req.body?.items);
    if (!items) {
      return res.status(400).json({
        success: false,
        message: "Your cart is empty or contains an invalid price.",
      });
    }

    const customer = req.body?.customer || {};
    const email = String(customer.email || req.body?.email || "").trim();
    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: "A valid email address is required for the payment receipt.",
      });
    }

    const subtotal = round2(items.reduce((sum, item) => sum + item.price * item.quantity, 0));
    const tax = round2(subtotal * TAX_RATE);
    const total = round2(subtotal + tax);
    const amount = Math.round(total * 100);

    if (amount < MIN_CHARGE_CENTS) {
      return res.status(400).json({
        success: false,
        message: "This order total is below the minimum amount Stripe can charge.",
      });
    }

    const customerName =
      `${customer.firstName || ""} ${customer.lastName || ""}`.trim() ||
      String(customer.name || "").trim() ||
      undefined;

    const order = await Order.create({
      user: req.user?.id || undefined,
      items,
      subtotal,
      tax,
      total: round2(amount / 100),
      currency: CURRENCY,
      status: "pending",
      paymentStatus: "unpaid",
      customer: {
        name: customerName,
        email,
        phone: customer.phone ? String(customer.phone) : undefined,
      },
    });

    let paymentIntent;
    try {
      paymentIntent = await req.stripe.paymentIntents.create({
        amount,
        currency: CURRENCY,
        // Cards only: this is a six-figure vehicle purchase, so the extra
        // "save my details" wallets (Link, Cash App, Amazon Pay) add friction
        // without helping. Apple Pay and Google Pay still ride on the card
        // method type and appear automatically on supported devices.
        payment_method_types: ["card"],
        receipt_email: email,
        description: `1M Motors order ${order._id}`,
        metadata: {
          orderId: String(order._id),
          customerName: customerName || "",
          customerEmail: email,
          userId: req.user?.id ? String(req.user.id) : "",
        },
      });
    } catch (error) {
      // Don't leave an order behind that can never be paid.
      await Order.findByIdAndDelete(order._id).catch(() => {});
      throw error;
    }

    order.paymentIntentId = paymentIntent.id;
    await order.save();

    logger.info(`Stripe PaymentIntent ${paymentIntent.id} created for order ${order._id}`);

    return res.status(201).json({
      success: true,
      orderId: order._id,
      paymentIntentId: paymentIntent.id,
      clientSecret: paymentIntent.client_secret,
      amount,
      currency: CURRENCY,
      subtotal,
      tax,
      total: order.total,
    });
  })
);

/* ─────────────────────────────────────────────────────────────────────────
   GET /payment-intent/:id
   Used when the customer comes back from a 3-D Secure redirect, and right
   after an in-page confirmation. Also reconciles the order when the webhook
   has not been delivered (common in local development).
   ───────────────────────────────────────────────────────────────────────── */
router.get(
  "/payment-intent/:id",
  asyncHandler(async (req, res) => {
    const stripe = getStripe();
    if (!stripe) {
      return res.status(503).json({
        success: false,
        code: "stripe_not_configured",
        message: "Online card payment is not configured on this server yet.",
      });
    }

    const paymentIntentId = String(req.params.id || "");
    if (!/^pi_[A-Za-z0-9]+$/.test(paymentIntentId)) {
      return res.status(400).json({ success: false, message: "Invalid payment reference." });
    }

    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId, {
      expand: ["payment_method"],
    });

    let order = await Order.findOne({ paymentIntentId: paymentIntent.id });

    if (!order && paymentIntent.metadata?.orderId) {
      try {
        order = await Order.findById(paymentIntent.metadata.orderId);
        if (order) {
          order.paymentIntentId = paymentIntent.id;
          await order.save();
        }
      } catch (error) {
        order = null;
      }
    }

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found for this payment." });
    }

    if (paymentIntent.status === "succeeded" && order.paymentStatus !== "paid") {
      await markOrderPaid(order, paymentIntent);
      order = (await Order.findById(order._id)) || order;
    }

    const card = paymentIntent.payment_method?.card;

    return res.json({
      success: true,
      paymentIntentId: paymentIntent.id,
      status: paymentIntent.status,
      amount: paymentIntent.amount,
      currency: paymentIntent.currency,
      card: card ? { brand: card.brand || "card", last4: card.last4 || null } : null,
      order: {
        id: order._id,
        status: order.status,
        paymentStatus: order.paymentStatus,
        total: order.total,
        paidAt: order.paidAt,
        items: order.items,
      },
    });
  })
);

/* ─────────────────────────────────────────────────────────────────────────
   Order state helpers
   ───────────────────────────────────────────────────────────────────────── */

/* Atomic transition to paid so the webhook and the reconciliation fetch can
   never both award loyalty points for the same payment. */
async function markOrderPaid(order, paymentIntent) {
  const patch = {
    paymentStatus: "paid",
    paidAt: order.paidAt || new Date(),
  };

  if (!order.paymentMethod && paymentIntent?.payment_method_types?.length) {
    patch.paymentMethod = paymentIntent.payment_method_types[0];
  }
  if (order.status === "pending") {
    patch.status = "processing";
  }

  const updated = await Order.findOneAndUpdate(
    { _id: order._id, paymentStatus: { $ne: "paid" } },
    { $set: patch },
    { new: true }
  );

  if (!updated) return null;

  if (updated.user) {
    try {
      await Activity.create({
        user: updated.user,
        type: "order",
        carName: updated.items?.[0]?.name,
        brand: updated.items?.[0]?.brand,
        price: updated.total,
      });
      await awardOrderPoints(updated.user, updated, updated.total);
    } catch (error) {
      logger.error("Loyalty award after Stripe payment failed:", error.message);
    }
  }

  logger.info(`Order ${updated._id} marked paid (${paymentIntent?.id || "webhook"})`);
  return updated;
}

async function findOrderForIntent(paymentIntent) {
  let order = await Order.findOne({ paymentIntentId: paymentIntent.id });
  if (order) return order;

  const orderId = paymentIntent.metadata?.orderId;
  if (!orderId) return null;

  try {
    order = await Order.findById(orderId);
  } catch (error) {
    return null;
  }

  if (order && !order.paymentIntentId) {
    order.paymentIntentId = paymentIntent.id;
    await order.save();
  }

  return order;
}

/* ─────────────────────────────────────────────────────────────────────────
   POST /webhook — mounted with express.raw() BEFORE the JSON parser in
   server.js, because the signature is computed over the untouched body.
   ───────────────────────────────────────────────────────────────────────── */
async function webhookHandler(req, res) {
  const stripe = getStripe();
  if (!stripe) {
    return res.status(503).json({ received: false, message: "Stripe is not configured." });
  }

  const webhookSecret = String(process.env.STRIPE_WEBHOOK_SECRET || "").trim();
  if (!webhookSecret) {
    logger.error("Stripe webhook received but STRIPE_WEBHOOK_SECRET is not set.");
    return res.status(503).json({ received: false, message: "Webhook secret is not configured." });
  }

  const signatureHeader = req.headers["stripe-signature"];
  const signature = Array.isArray(signatureHeader) ? signatureHeader[0] : signatureHeader;

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, signature, webhookSecret);
  } catch (error) {
    logger.error("Stripe webhook signature verification failed:", error.message);
    return res.status(400).send(`Webhook Error: ${error.message}`);
  }

  try {
    switch (event.type) {
      case "payment_intent.succeeded": {
        const paymentIntent = event.data.object;
        const order = await findOrderForIntent(paymentIntent);
        if (order) {
          await markOrderPaid(order, paymentIntent);
        } else {
          logger.error("Stripe webhook: no order for PaymentIntent", paymentIntent.id);
        }
        break;
      }

      case "payment_intent.payment_failed":
      case "payment_intent.canceled": {
        const paymentIntent = event.data.object;
        const order = await findOrderForIntent(paymentIntent);
        if (order && order.paymentStatus !== "paid") {
          order.paymentStatus = "failed";
          await order.save();
          logger.warn(`Payment failed for order ${order._id} (${paymentIntent.id})`);
        }
        break;
      }

      case "charge.refunded": {
        const charge = event.data.object;
        const order = await Order.findOne({ paymentIntentId: charge.payment_intent });
        if (order) {
          order.paymentStatus = "refunded";
          order.refundedAt = new Date();
          await order.save();
          logger.info(`Refund recorded for order ${order._id}`);
        }
        break;
      }

      default:
        logger.info(`Stripe webhook: unhandled event ${event.type}`);
    }
  } catch (error) {
    logger.error("Stripe webhook processing failed:", error.message);
    return res.status(500).json({ received: false });
  }

  return res.json({ received: true });
}

router.post("/webhook", express.raw({ type: "application/json" }), webhookHandler);

/* ─────────────────────────────────────────────────────────────────────────
   POST /refund — owner or admin, only for a paid order with a real intent.
   ───────────────────────────────────────────────────────────────────────── */
router.post(
  "/refund",
  authMiddleware,
  requireStripe,
  asyncHandler(async (req, res) => {
    const { orderId, reason } = req.body || {};

    if (!orderId) {
      return res.status(400).json({ success: false, message: "Order id is required." });
    }

    const order = await Order.findById(orderId).catch(() => null);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    if (String(order.user || "") !== String(req.user.id) && !req.user.isAdmin) {
      return res.status(403).json({ success: false, message: "Not authorized" });
    }

    if (order.paymentStatus === "refunded") {
      return res.status(400).json({ success: false, message: "Order already refunded" });
    }

    if (order.paymentStatus !== "paid" || !order.paymentIntentId) {
      return res.status(400).json({
        success: false,
        message: "Only a paid order with a card payment can be refunded.",
      });
    }

    const refund = await req.stripe.refunds.create({
      payment_intent: order.paymentIntentId,
      reason: reason || "requested_by_customer",
    });

    order.paymentStatus = "refunded";
    order.refundedAt = new Date();
    await order.save();

    return res.json({
      success: true,
      message: "Refund processed successfully",
      refundId: refund.id,
      amount: refund.amount,
    });
  })
);

/* ─────────────────────────────────────────────────────────────────────────
   GET /payment-history — the signed-in buyer's payments.
   ───────────────────────────────────────────────────────────────────────── */
router.get(
  "/payment-history",
  authMiddleware,
  asyncHandler(async (req, res) => {
    const orders = await Order.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .select("items total status paymentStatus paymentMethod paidAt createdAt paymentIntentId");

    return res.json({ success: true, orders });
  })
);

module.exports = { router, webhookHandler, getStripe };
