import { askRouter } from "./ask.js";
import { commentary, warmCommentary } from "./commentary.js";
import net from "node:net";
net.setDefaultAutoSelectFamilyAttemptTimeout(5000);
import dns from "node:dns";
dns.setServers(["8.8.8.8", "1.1.1.1"]);
import "dotenv/config";
import http from "http";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { WebSocketServer, WebSocket } from "ws";
import { authRouter, requireAuth, requireAdmin } from "./auth.js";
import { predictionRouter, scoreOver } from "./predictions.js";
import { chatRouter } from "./chat.js";
import { saveBall, getBalls, loadRecent } from "./ballStore.js";
const app = express();
app.use(cors());
app.use(express.json());
app.use("/api/auth", authRouter);
app.use("/api/matches", predictionRouter(nextOver));
app.use("/api/matches", chatRouter(broadcast));
app.use("/api/matches", askRouter(() => balls));
// Balls abhi memory me hain; baad me MongoDB
const balls = []; // ab tak ki saari balls (replay ke liye)
let seq = 0;      // hamesha badhta hai, match loop hone pe bhi

// ---------- Simulator ----------
let game = 1;
let state;

function newInnings(innings, target = null) {
  return {
    innings, target,
    runs: 0, wickets: 0, legalBalls: 0,
    striker: 1, nonStriker: 2, nextBatter: 3,
  };
}
state = newInnings(1);

function swapStrike() {
  [state.striker, state.nonStriker] = [state.nonStriker, state.striker];
}

function randomOutcome() {
  const r = Math.random();
  if (r < 0.04) return { runs: 0, extraType: "wide" };
  if (r < 0.06) return { runs: 0, extraType: "noball" };
  if (r < 0.11) return { runs: 0, wicket: true };
  const options = [0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 4, 4, 6];
  return { runs: options[Math.floor(Math.random() * options.length)] };
}
const runId = Date.now(); // restart pe purani predictions se clash na ho

function nextOver() {
  const over = Math.floor(state.legalBalls / 6);
  const last = balls.at(-1);
  const started = last && last.game === game && last.innings === state.innings && last.over === over;
  return { game: `${runId}-${game}`, innings: state.innings, over: started ? over + 1 : over };
}
function bowlBall() {
  const { runs, extraType = null, wicket = false } = randomOutcome();
  const extras = extraType ? 1 : 0;
  const over = Math.floor(state.legalBalls / 6);
  const batter = `Batter ${state.striker}`;

  state.runs += runs + extras;
  if (!extraType) state.legalBalls++; // wide/no-ball count nahi hote
  if (wicket) {
    state.wickets++;
    state.striker = state.nextBatter++;
  }
  if (runs % 2 === 1) swapStrike();
  if (!extraType && state.legalBalls % 6 === 0) swapStrike(); // over khatam

  const ball = {
    type: "ball",
    seq: ++seq,
    matchId: "demo",
    game,
    innings: state.innings,
    over, // 0 se shuru
    batter,
    bowler: `Bowler ${(over % 5) + 1}`,
    runs, extras, extraType, wicket,
    score: {
      runs: state.runs,
      wickets: state.wickets,
      overs: `${Math.floor(state.legalBalls / 6)}.${state.legalBalls % 6}`,
      runRate: state.legalBalls
        ? Number(((state.runs * 6) / state.legalBalls).toFixed(2))
        : 0,
      target: state.target,
    },
  };
  ball.commentary = commentary(ball);
  balls.push(ball);
  saveBall(ball);
  if (balls.length > 2000) balls.shift();
  broadcast(ball);
const overDone = (!extraType && state.legalBalls % 6 === 0) || state.wickets === 10 ||
    state.legalBalls === 120 || (state.target !== null && state.runs >= state.target);
  if (overDone) {
    const total = balls
      .filter((b) => b.game === game && b.innings === state.innings && b.over === over)
      .reduce((sum, b) => sum + b.runs + b.extras, 0);
    scoreOver(`${runId}-${game}`, state.innings, over, total).catch(console.error);
  }
  const chased = state.target !== null && state.runs >= state.target;
  if (chased || state.wickets === 10 || state.legalBalls === 120) {
    if (state.innings === 1) {
      state = newInnings(2, state.runs + 1);
    } else {
      game++;
      state = newInnings(1);
    }
  }
}

// ---------- REST API ----------
app.get("/api/health", (req, res) => res.json({ status: "ok" }));

app.get("/api/matches", (req, res) =>
  res.json({ matches: [{ id: "demo", name: "Demo Match", status: "live" }] })
);

app.get("/api/matches/:id/balls", async (req, res) => {
  if (req.params.id !== "demo") {
    return res.status(404).json({ error: "Match not found" });
  }
  const since = Number(req.query.since) || 0;
  res.json({ balls: await getBalls("demo", since) });
});
app.get("/api/matches/:id/summary", (req, res) => {
  try {
    const matchId = req.params.id;
    const innings = Number(req.query.innings) || 1;
    const inningsBalls = balls.filter(
      (b) => b.matchId === matchId && b.innings === innings
    );

    if (inningsBalls.length === 0) {
      return res.json({ highlights: ["Abhi is innings ka data available nahi hai."] });
    }

    const batterRuns = {};
    const overRuns = {};
    const overWickets = {};
    let maxWicketOver = null;
    let wicketsInMaxOver = 0;

    for (const b of inningsBalls) {
      const runs = b.runs || 0;
      batterRuns[b.batter] = (batterRuns[b.batter] || 0) + runs;
      overRuns[b.over] = (overRuns[b.over] || 0) + runs;
      if (b.wicket) {
        overWickets[b.over] = (overWickets[b.over] || 0) + 1;
        if (overWickets[b.over] > wicketsInMaxOver) {
          wicketsInMaxOver = overWickets[b.over];
          maxWicketOver = b.over;
        }
      }
    }

    const topBatter = Object.entries(batterRuns).sort((a, b) => b[1] - a[1])[0];
    const bestOver = Object.entries(overRuns).sort((a, b) => b[1] - a[1])[0];

    const highlights = [
      `Top Scorer: ${topBatter ? `${topBatter[0]} scored ${topBatter[1]} runs` : "N/A"}`,
      `Best Over: Over ${bestOver ? Number(bestOver[0]) + 1 : 1} yielded ${bestOver ? bestOver[1] : 0} runs`,
      `Turning Point: ${maxWicketOver !== null ? `Over ${Number(maxWicketOver) + 1} saw ${wicketsInMaxOver} wicket(s)` : "No major collapse in this innings"}`,
    ];

    res.json({ innings, highlights });
  } catch (err) {
    res.status(500).json({ error: "Summary generate nahi ho paayi." });
  }
});
app.post("/api/matches/:id/simulate", requireAuth, requireAdmin, (req, res) => {
  if (req.params.id !== "demo") {
    return res.status(404).json({ error: "Match not found" });
  }
  bowlBall();
  res.json({ ok: true });
});

// ---------- WebSocket ----------
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: "/ws" });

wss.on("connection", (ws, req) => {
  const { searchParams } = new URL(req.url, "http://localhost");
  ws.matchId = searchParams.get("matchId");
  const since = Number(searchParams.get("since")) || 0;

  // Pehle missed balls, order me, phir live
  for (const ball of balls) {
    if (ball.matchId === ws.matchId && ball.seq > since) {
      ws.send(JSON.stringify(ball));
    }
  }
});

function broadcast(ball) {
  const message = JSON.stringify(ball);
  for (const ws of wss.clients) {
    if (ws.readyState === WebSocket.OPEN && ws.matchId === ball.matchId) {
      ws.send(message);
    }
  }
}

await mongoose.connect(process.env.MONGO_URI, { family: 4 });
console.log("MongoDB connected");

balls.push(...(await loadRecent()));
const last = balls.at(-1);
if (last) {
  seq = last.seq;
  game = last.game + 1; // restart pe naya match, seq aage badhega
}
warmCommentary(); 
setInterval(bowlBall, 2500); // har 3 sec ke andar ek ball

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));