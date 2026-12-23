import express from "express";
import mongoose from "mongoose";
import { requireAuth } from "./auth.js";

const BUCKETS = ["0-5", "6-10", "11+"];

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  game: String,
  innings: Number,
  over: Number,
  bucket: String,
  points: { type: Number, default: 0 },
});
// ek fan, ek over, ek hi prediction
schema.index({ userId: 1, game: 1, innings: 1, over: 1 }, { unique: true });
const Prediction = mongoose.model("Prediction", schema);

export async function scoreOver(game, innings, over, runs) {
  const actual = runs <= 5 ? 0 : runs <= 10 ? 1 : 2;
  for (const [i, bucket] of BUCKETS.entries()) {
    const gap = Math.abs(i - actual);
    const points = gap === 0 ? 10 : gap === 1 ? 3 : 0;
    await Prediction.updateMany({ game, innings, over, bucket }, { points });
  }
}

export function predictionRouter(getNextOver) {
  const router = express.Router();

  router.post("/:id/predictions", requireAuth, async (req, res) => {
    if (req.params.id !== "demo") return res.status(404).json({ error: "Match not found" });
    const { innings, over, bucket } = req.body || {};
    if (!BUCKETS.includes(bucket)) return res.status(400).json({ error: "Invalid bucket" });

    const next = getNextOver();
    if (innings !== next.innings || over !== next.over || over > 19) {
      return res.status(409).json({ error: "Over is locked or not open yet" });
    }
    try {
      await Prediction.create({ userId: req.user.id, ...next, bucket });
      res.status(201).json({ ok: true });
    } catch (err) {
      if (err.code === 11000) return res.status(409).json({ error: "Already predicted" });
      throw err;
    }
  });

  router.get("/:id/leaderboard", async (req, res) => {
    if (req.params.id !== "demo") return res.status(404).json({ error: "Match not found" });
    const leaderboard = await Prediction.aggregate([
      { $group: { _id: "$userId", points: { $sum: "$points" } } },
      { $sort: { points: -1 } },
      { $limit: 10 },
      { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "user" } },
      { $project: { _id: 0, points: 1, name: { $first: "$user.name" } } },
    ]);
    res.json({ leaderboard });
  });

  return router;
}