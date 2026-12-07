import "dotenv/config";

const required = ["MONGODB_URI", "BETTER_AUTH_SECRET", "BETTER_AUTH_URL", "CLIENT_URL"];
for (const k of required) if (!process.env[k]) console.warn(`⚠️  Missing env: ${k}`);

export const env = {
  PORT: process.env.PORT || 5000,
  MONGODB_URI: process.env.MONGODB_URI,
  DB_NAME: process.env.DB_NAME || "mentorlagbe",
  AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
  AUTH_URL: process.env.BETTER_AUTH_URL,
  CLIENT_URL: process.env.CLIENT_URL,
  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
  STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
  IMGBB_API_KEY: process.env.IMGBB_API_KEY,
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
};