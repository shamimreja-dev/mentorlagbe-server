import "dotenv/config";
import express from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";
import { env } from "./config/env.js";
import { auth } from "./lib/auth.js";
import { stripeWebhook } from "./routes/payments.js";
import paymentRoutes from "./routes/payments.js";
import tuitionRoutes from "./routes/tuitions.js";
import applicationRoutes from "./routes/applications.js";
import userRoutes from "./routes/users.js";
import adminRoutes from "./routes/admin.js";
import uploadRoutes from "./routes/upload.js";

const app = express();

// Render / Vercel run behind a proxy
app.set("trust proxy", 1);

// CLIENT_URL is already cleaned in env.js (no trailing "/")
app.use(
  cors({
    origin: [
      env.CLIENT_URL,
      "https://mentorlagbe-client-woad.vercel.app",
      "http://localhost:3000",
    ].filter(Boolean),
    credentials: true,
  })
);

// Stripe webhook needs the RAW body → before express.json()
app.post("/api/payments/webhook", express.raw({ type: "application/json" }), stripeWebhook);

// BetterAuth handler → before express.json()
app.all("/api/auth/*splat", toNodeHandler(auth));

app.use(express.json());

app.get("/", (req, res) => res.json({ message: "MentorLagbe API running 🚀" }));
app.get("/health", (req, res) => res.json({ status: "ok" }));

app.use("/api/tuitions", tuitionRoutes);
app.use("/api/applications", applicationRoutes);
app.use("/api/users", userRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/upload", uploadRoutes);

app.use((req, res) => res.status(404).json({ message: "Route not found" }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ message: err.message || "Internal server error" });
});

// Local + Render: start the server. (Skipped only on Vercel serverless.)
if (!process.env.VERCEL) {
  app.listen(env.PORT, "0.0.0.0", () => console.log(`🚀 Server running on port ${env.PORT}`));
}

export default app;