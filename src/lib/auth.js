import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { jwt } from "better-auth/plugins";
import { connectDB } from "../config/db.js";
import { env } from "../config/env.js";

const { db } = await connectDB();

export const auth = betterAuth({
  database: mongodbAdapter(db),

  secret: env.BETTER_AUTH_SECRET,

  // Render Backend URL
  baseURL: env.BETTER_AUTH_URL,

  // Must match Express Better Auth route
  basePath: "/api/auth",

  // Frontend allowed origins
  trustedOrigins: [
    env.CLIENT_URL,
    "https://mentorlagbe-client-woad.vercel.app",
    "http://localhost:3000",
  ].filter(Boolean),

  advanced: {
    defaultCookieAttributes: {
      sameSite: "none",
      secure: true,
    },
  },

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
  },

  // Google OAuth
  ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
    ? {
        socialProviders: {
          google: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,

            // Google callback goes to Render Backend
            redirectURI: `${env.BETTER_AUTH_URL}/api/auth/callback/google`,
          },
        },
      }
    : {}),

  user: {
    modelName: "users",

    additionalFields: {
      role: {
        type: "string",
        defaultValue: "student",
        input: true,
      },

      phone: {
        type: "string",
        required: false,
        input: true,
      },

      bio: {
        type: "string",
        required: false,
        input: true,
      },

      plan: {
        type: "string",
        defaultValue: "free",
        input: false,
      },
    },
  },

  databaseHooks: {
    user: {
      create: {
        before: async (user) => ({
          data: {
            ...user,
            role: user.role === "tutor" ? "tutor" : "student",
            plan: "free",
          },
        }),
      },
    },
  },

  plugins: [
    jwt({
      jwt: {
        expirationTime: "1d",
      },
    }),
  ],
});