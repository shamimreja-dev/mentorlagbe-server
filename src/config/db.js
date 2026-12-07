import { MongoClient } from "mongodb";
import { env } from "./env.js";

let client;
let database;

export async function connectDB() {
  if (database) return { client, db: database };
  client = new MongoClient(env.MONGODB_URI);
  await client.connect();
  database = client.db(env.DB_NAME);

  // Prevent duplicates (duplicate applications / duplicate payment records)
  await database.collection("applications").createIndex({ tuitionId: 1, studentEmail: 1 }, { unique: true });
  await database.collection("payments").createIndex({ stripeSessionId: 1 }, { unique: true });
  console.log("✅ MongoDB connected");
  return { client, db: database };
}

export const col = {
  users: () => database.collection("users"),
  tuitions: () => database.collection("tuitions"),
  applications: () => database.collection("applications"),
  payments: () => database.collection("payments"),
};