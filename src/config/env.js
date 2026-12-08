import "dotenv/config";

const required = [
  "MONGODB_URI",
  "BETTER_AUTH_SECRET",
  "BETTER_AUTH_URL",
  "CLIENT_URL",
  "STRIPE_SECRET_KEY",
];

for (const key of required) {
  if (!process.env[key]) {
    console.warn(`⚠️  Missing required environment variable: ${key}`);
  }
}

// Remove trailing "/" from URLs so CORS / redirects always match
const clean = (url) => (url || "").replace(/\/$/, "");

export const env = {
  NODE_ENV: process.env.NODE_ENV || "development",
  PORT: Number(process.env.PORT) || 5000,

  MONGODB_URI: process.env.MONGODB_URI,
  DB_NAME: process.env.DB_NAME || "mentorlagbe",

  // New names (used in lib/auth.js)
  BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
  BETTER_AUTH_URL: clean(process.env.BETTER_AUTH_URL),

  // Old names kept so middleware/auth.js (env.AUTH_URL) still works
  AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
  AUTH_URL: clean(process.env.BETTER_AUTH_URL),

  CLIENT_URL: clean(process.env.CLIENT_URL),

  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
  STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,

  IMGBB_API_KEY: process.env.IMGBB_API_KEY,

  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
};