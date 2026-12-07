
import "dotenv/config";
import express from "express";
import mongoose from "mongoose";
import Profile from "./models/Profile.js";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();

app.use(express.json({ limit: "10kb" }));

// Serve the Common Ground frontend
const root = path.dirname(fileURLToPath(import.meta.url));
app.use(express.static(path.join(root, "public")));

// MongoDB Atlas connection
const mongoUri = process.env.MONGODB_URI;
let connectionPromise = null;

async function ensureDatabase() {
  if (
    !mongoUri ||
    mongoUri.includes("<db_password>") ||
    mongoUri.includes("YOUR_")
  ) {
    throw new Error("MONGODB_URI is missing or invalid.");
  }

  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (!connectionPromise) {
    connectionPromise = mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000
    }).catch(err => {
      connectionPromise = null;
      throw err;
    });
  }

  await connectionPromise;
}

// Connect to MongoDB when a profile API request arrives
app.use("/api/profiles", async (req, res, next) => {
  try {
    await ensureDatabase();
    next();
  } catch (err) {
    next(err);
  }
});

// Validate profile information
const allowedEmojis = new Set([
  "🍜", "🍕", "🌮", "🍣",
  "🥟", "🍛", "🧋", "🍩"
]);

const normalized = s =>
  s.normalize("NFKC").trim().toLocaleLowerCase();

function validateProfile(body) {
  const { browserId, name, emoji, foods } = body || {};

  if (
    typeof browserId !== "string" ||
    !/^[a-zA-Z0-9-]{20,80}$/.test(browserId)
  ) {
    return null;
  }

  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 30
  ) {
    return null;
  }

  if (!allowedEmojis.has(emoji)) {
    return null;
  }

  if (
    !Array.isArray(foods) ||
    foods.length !== 3 ||
    !foods.every(
      f =>
        typeof f === "string" &&
        f.trim() &&
        f.trim().length <= 40
    ) ||
    new Set(foods.map(normalized)).size !== 3
  ) {
    return null;
  }

  return {
    browserId,
    name: name.trim(),
    emoji,
    foods: foods.map(f => f.trim())
  };
}

// CREATE: Save a new profile
app.post("/api/profiles", async (req, res) => {
  const data = validateProfile(req.body);

  if (!data) {
    return res.status(400).json({
      error: "Enter a name, avatar and three different foods."
    });
  }

  if (await Profile.exists({ browserId: data.browserId })) {
    return res.status(409).json({
      error: "This profile exists. Update it instead."
    });
  }

  const doc = await Profile.create(data);
  res.status(201).json(doc);
});

// READ: Load saved profiles
app.get("/api/profiles", async (req, res) => {
  const docs = await Profile.find(
    {},
    "browserId name emoji foods"
  )
    .sort({ createdAt: 1 })
    .lean();

  res.json(docs);
});

// UPDATE: Edit an existing profile
app.put("/api/profiles/:browserId", async (req, res) => {
  const data = validateProfile(req.body);

  if (!data || data.browserId !== req.params.browserId) {
    return res.status(400).json({
      error: "Invalid profile information."
    });
  }

  const doc = await Profile.findOneAndUpdate(
    { browserId: data.browserId },
    data,
    { new: true, runValidators: true }
  );

  if (!doc) {
    return res.status(404).json({
      error: "Profile not found. Try creating it."
    });
  }

  res.json(doc);
});

// DELETE: Remove a profile
app.delete("/api/profiles/:browserId", async (req, res) => {
  const doc = await Profile.findOneAndDelete({
    browserId: req.params.browserId
  });

  if (!doc) {
    return res.status(404).json({
      error: "Profile not found."
    });
  }

  res.json({ deleted: true });
});

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    database:
      mongoose.connection.readyState === 1
        ? "connected"
        : "disconnected"
  });
});

// API error handling
app.use((err, req, res, next) => {
  console.error("Common Ground API error:", err.message);

  res.status(503).json({
    error: "Database unavailable. Check MongoDB Atlas and Vercel configuration."
  });
});

// Required for Vercel Express deployment
export default app;

// Start the server normally when running locally
if (!process.env.VERCEL) {
  const port = Number(process.env.PORT) || 3000;

  app.listen(port, "127.0.0.1", () => {
    console.log(
      `Common Ground running at http://127.0.0.1:${port}`
    );
  });
}

