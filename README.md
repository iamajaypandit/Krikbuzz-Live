# 🏏 Krikbuzz Live

A real-time cricket match centre with AI, built for AccioJob's India AI Open (Round 2).

- **Live app:** https://krikbuzz-live-nu-lyart.vercel.app
- **Repository:** https://github.com/iamajaypandit/Krikbuzz-Live

## Features
- Always-live `demo` match: a ball every 2.5 seconds, stored with an increasing `seq`
- WebSocket fan-out, with replay of missed balls on reconnect
- Signup/login (JWT), `fan` and `admin` roles checked on the server
- Over predictions (`0-5`, `6-10`, `11+`), 10/3 point scoring and a leaderboard
- Fan chat with a 5 messages / 10 s limit and AI moderation (HTTP 422)
- Super Chat with wallet and pinned banner, live emoji reactions
- Ball commentary and "Ask the match", with voice input
- Wicket notifications, commentary filters, dark/light theme

## Tech stack
React (Vite), Node.js, Express, `ws`, MongoDB Atlas, Gemini API, Vercel, Render

## Local setup
```bash
git clone https://github.com/iamajaypandit/Krikbuzz-Live.git
cd Krikbuzz-Live

cd server
npm install
npm start          # http://localhost:3000

# second terminal, from the project root
cd client
npm install
npm run dev        # http://localhost:5173
```

## .env.example
`server/.env`
```env
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>/krikbuzz
JWT_SECRET=<long-random-string>
GEMINI_API_KEY=<your-key>
PORT=3000
```
`client/.env`
```env
VITE_API_URL=http://localhost:3000
```

## Test logins
| Role | Email | Password |
|---|---|---|
| Fan | fan@test.com | Test@1234 |
| Admin | admin@test.com | Test@1234 |

## API
- `GET /api/health`
- `POST /api/auth/signup`, `POST /api/auth/login`
- `GET /api/matches`, `GET /api/matches/:id/balls?since=<seq>`
- `WS /ws?matchId=<id>&since=<seq>`
- `POST /api/matches/:id/predictions`, `GET /api/matches/:id/leaderboard`
- `GET|POST /api/matches/:id/chat`, `POST /api/matches/:id/react`
- `POST /api/matches/:id/ask`
- `POST /api/matches/:id/simulate` (admin only)

## How the AI works
- **Commentary:** one Gemini call at server start creates lines per outcome. Each ball picks one, so the live feed never waits. Built-in lines are the fallback.
- **Ask the match:** Gemini only classifies the question. All numbers are calculated in code, and unsupported questions are refused.
- **Moderation:** a word list plus Gemini. If Gemini is down, only the word list applies.

## Known limitations
- No automated tests yet
- 50-client load test not yet run
- Single server instance (no Redis pub/sub)
- Balls are deleted after 3 days
- Free hosting can be slow on the first request

## AI usage log
| Tool | Used for |
|---|---|
| Claude | Project setup, backend, realtime, auth, predictions, chat, AI features, deployment debugging, README |
| Gemini | UI redesign, Super Chat and wallet, reactions, notifications, filters |


## API Contract Testing

This project includes automated API contract tests built with Node.js's built-in test runner (`node --test`).

### Run tests against local backend
1. Start the backend server:
   ```bash
   cd server
   node index.js