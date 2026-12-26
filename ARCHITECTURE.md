# Architecture

## Diagram
```mermaid
flowchart LR
  U[React client - Vercel] -->|REST| A[Express API - Render]
  U <-->|WebSocket /ws| H[WebSocket hub]
  S[Ball simulator] --> M[(Memory: recent balls)]
  S --> D[(MongoDB Atlas)]
  S --> H
  A --> D
  A --> G[Gemini API]
  M --> H
```

## Data model
| Collection | Main fields |
|---|---|
| users | name, email (unique), password (bcrypt hash), role |
| balls | matchId, seq (unique), game, innings, over, batter, bowler, runs, extras, wicket, score, commentary; expires in 3 days |
| predictions | userId, game, innings, over, bucket, points; unique per user per over |
| messages | matchId, name, text, createdAt |

## Key flows
- **Reconnect:** the client sends its last `seq`. The server sends every later ball from memory in order, then live ones. The client ignores duplicates.
- **Restart:** recent balls are loaded from MongoDB, `seq` continues and a new game starts.
- **Predictions:** an over is locked once its first ball is bowled. Points are given when the over ends.
- **Grounded AI:** Gemini only picks the question type. Code calculates every number from ball data.

## Trade-offs
- Recent balls in memory give fast fan-out, but only one server instance works.
- Commentary lines are generated once at startup: cheap and non-blocking, but less varied.
- If Gemini moderation fails, chat stays open with only a word list.
- Chat rate limit is in memory and resets on restart.

## What breaks first at scale
The single Node process doing WebSocket fan-out. Next step: several instances with Redis pub/sub and a shared rate limit.

## Testing & Reliability
- **API Contract Tests (`server/tests/api.test.js`):** Validates core health, matches, summary, authentication, and authorization endpoints using Node.js's built-in test runner (`node --test`).
- **Environment Flexibility:** Uses `TEST_BASE_URL` so the same test suite can run against both a local server (`http://localhost:3000`) and the live Render deployment (`https://krikbuzz-live-z3uq.onrender.com`).
- **Database Connectivity:** Connects to MongoDB Atlas via Mongoose with `{ family: 4 }` to force IPv4 DNS resolution and avoid IPv6 timeout issues on restricted networks.