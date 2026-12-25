import express from "express";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
const User = mongoose.model("User", new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true }, // sirf hash
  role: { type: String, enum: ["fan", "admin"], default: "fan" },
  walletBalance: { type: Number, default: 100 },
}));

function sendToken(res, user) {
  const { _id: id, name, email, role } = user;
  const token = jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: "7d" });
  res.json({ token, user: { id, name, email, role } });
}

export const authRouter = express.Router();

authRouter.post("/signup", async (req, res) => {
  const { name, email, password } = req.body || {};
  if (![name, email, password].every((v) => typeof v === "string" && v) || password.length < 6) {
    return res.status(400).json({ error: "Name, email, 6+ char password required" });
  }
  try {
    const hash = await bcrypt.hash(password, 10);
    sendToken(res, await User.create({ name, email, password: hash }));
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: "Email already used" });
    throw err;
  }
});

authRouter.post("/login", async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({ error: "Email and password required" });
  }
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ error: "Wrong email or password" });
  }
  sendToken(res, user);
});

export function requireAuth(req, res, next) {
  try {
    const token = req.headers.authorization?.split(" ")[1];
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Login required" });
  }
}

export function requireAdmin(req, res, next) {
  if (req.user.role !== "admin") return res.status(403).json({ error: "Admin only" });
  next();
}