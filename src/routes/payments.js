import { Router } from "express";
import Stripe from "stripe";
import { env } from "../config/env.js";
import { col } from "../config/db.js";
import { verifyToken } from "../middleware/auth.js";
import { asyncHandler } from "../utils/helpers.js";

const router = Router();

// Do not crash the whole server on startup if the key is missing
const stripe = env.STRIPE_SECRET_KEY ? new Stripe(env.STRIPE_SECRET_KEY) : null;

const PLANS = {
  tutor: { name: "Pro Tutor Plan", amount: 15 },
  student: { name: "Pro Student Plan", amount: 10 },
};

// Idempotent: used by BOTH webhook and verify endpoint
async function fulfill(session) {
  if (session.payment_status !== "paid") return null;
  const existing = await col.payments().findOne({ stripeSessionId: session.id });
  if (existing) return existing;

  const m = session.metadata || {};
  const doc = {
    userEmail: m.userEmail,
    userName: m.userName,
    userRole: m.userRole,
    planName: m.planName,
    amount: session.amount_total / 100,
    currency: session.currency,
    transactionId: session.payment_intent,
    stripeSessionId: session.id,
    paymentStatus: "paid",
    paidAt: new Date(),
  };
  try {
    await col.payments().insertOne(doc);
  } catch (e) {
    if (e.code !== 11000) throw e; // already inserted by the other path
  }
  await col.users().updateOne({ email: m.userEmail }, { $set: { plan: "pro" } });
  return doc;
}

// Clear error if Stripe is not configured
const requireStripe = (req, res, next) =>
  stripe ? next() : res.status(500).json({ message: "Stripe is not configured on the server" });

router.post("/create-checkout-session", verifyToken, requireStripe, asyncHandler(async (req, res) => {
  const plan = PLANS[req.user.role];
  if (!plan) return res.status(403).json({ message: "Only students and tutors can buy a plan" });
  if (req.user.plan === "pro") return res.status(400).json({ message: "You are already on the Pro plan" });

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: req.user.email,
    line_items: [{
      quantity: 1,
      price_data: { currency: "usd", unit_amount: plan.amount * 100, product_data: { name: plan.name } },
    }],
    metadata: { userEmail: req.user.email, userName: req.user.name, userRole: req.user.role, planName: plan.name },
    success_url: `${env.CLIENT_URL}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.CLIENT_URL}/payment/cancel`,
  });
  res.json({ url: session.url });
}));

// Session verification (works even without webhook)
router.get("/verify", verifyToken, requireStripe, asyncHandler(async (req, res) => {
  const session = await stripe.checkout.sessions.retrieve(req.query.session_id);
  if (session.metadata?.userEmail !== req.user.email)
    return res.status(403).json({ message: "This session does not belong to you" });
  const payment = await fulfill(session);
  if (!payment) return res.status(400).json({ message: "Payment not completed" });
  res.json({ success: true, payment });
}));

// Webhook handler (mounted with express.raw in index.js)
export async function stripeWebhook(req, res) {
  if (!stripe || !env.STRIPE_WEBHOOK_SECRET)
    return res.status(500).send("Stripe webhook is not configured");

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, req.headers["stripe-signature"], env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }
  if (event.type === "checkout.session.completed") await fulfill(event.data.object);
  res.json({ received: true });
}

export default router;