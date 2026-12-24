import mongoose from "mongoose";

const schema = new mongoose.Schema(
  {
    matchId: String,
    seq: { type: Number, unique: true },
    // 3 din baad delete, taaki free 512 MB na bhare
    createdAt: { type: Date, default: Date.now, expires: "3d" },
  },
  { strict: false, versionKey: false }
);
const Ball = mongoose.model("Ball", schema);

export function saveBall(ball) {
  Ball.create({ ...ball }).catch((err) => console.error("Ball save:", err.message));
}

export function getBalls(matchId, since) {
  return Ball.find({ matchId, seq: { $gt: since } })
    .sort({ seq: 1 }).select("-_id -createdAt").lean();
}

export async function loadRecent() {
  const list = await Ball.find()
    .sort({ seq: -1 }).limit(2000).select("-_id -createdAt").lean();
  return list.reverse();
}