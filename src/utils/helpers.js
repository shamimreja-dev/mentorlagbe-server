import { ObjectId } from "mongodb";

export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export const toObjectId = (id) => (ObjectId.isValid(id) ? new ObjectId(id) : null);

export const escapeRegex = (s = "") => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const missingFields = (obj, keys) =>
  keys.filter((k) => obj[k] === undefined || obj[k] === null || String(obj[k]).trim() === "");