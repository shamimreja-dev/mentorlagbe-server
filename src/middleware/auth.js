import { createRemoteJWKSet, jwtVerify } from "jose";
import { env } from "../config/env.js";
import { col } from "../config/db.js";

const JWKS = createRemoteJWKSet(new URL(`${env.AUTH_URL}/api/auth/jwks`));

// 1) Verify the BetterAuth JWT, then load the fresh user (role/plan) from DB
export const verifyToken = async (req, res, next) => {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: "Unauthorized: token missing" });

    const { payload } = await jwtVerify(token, JWKS);
    const user = await col.users().findOne({ email: payload.email });
    if (!user) return res.status(401).json({ message: "Unauthorized: user not found" });

    req.user = {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      plan: user.plan || "free",
    };
    next();
  } catch (err) {
    return res.status(401).json({ message: "Unauthorized: invalid or expired token" });
  }
};

const requireRole = (role) => (req, res, next) =>
  req.user?.role === role
    ? next()
    : res.status(403).json({ message: `Forbidden: ${role} access only` });

// Use AFTER verifyToken
export const verifyStudent = requireRole("student");
export const verifyTutor = requireRole("tutor");
export const verifyAdmin = requireRole("admin");