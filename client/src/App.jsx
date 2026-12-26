import Ask from "./Ask";
import ThemeToggle from "./ThemeToggle";
import { useEffect, useState } from "react";
import "./App.css";
import Predict from "./Predict";
import Chat from "./Chat";
const API = import.meta.env.VITE_API_URL || "http://localhost:3000";

function label(b) {
  if (b.wicket) return "W";
  if (b.extraType === "wide") return "Wd";
  if (b.extraType === "noball") return "Nb";
  return b.runs;
}

function Ball({ b }) {
  let type = "";
  if (b.wicket) type = "wicket";
  else if (b.extraType) type = "extra";
  else if (b.runs === 4) type = "four";
  else if (b.runs === 6) type = "six";
  return <span className={`ball ${type}`}>{label(b)}</span>;
}

export default function App() {
  const [balls, setBalls] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("krikbuzz_last_balls")) || [];
    } catch {
      return [];
    }
  });
  const [status, setStatus] = useState("Connecting...");
const [token, setToken] = useState(localStorage.getItem("token"));
const [alertsOn, setAlertsOn] = useState(
    () => typeof Notification !== "undefined" && Notification.permission === "granted"
  );
  const [filter, setFilter] = useState("all");
  const [toast, setToast] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(false);

  async function loadSummary() {
    setLoadingSummary(true);
    try {
      const inn = latest?.innings || 1;
      const res = await fetch(`${API}/api/matches/demo/summary?innings=${inn}`);
      const data = await res.json();
      setSummary(data.highlights || []);
    } catch {
      setSummary(["Summary load nahi ho paayi. Dobara try karo."]);
    } finally {
      setLoadingSummary(false);
    }
  }
function logout() {
  localStorage.removeItem("token");
  setToken(null);
}
async function toggleAlerts() {
    if (typeof Notification === "undefined") {
      alert("Is browser mein notifications supported nahi hain.");
      return;
    }
    if (alertsOn) {
      setAlertsOn(false);
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      setAlertsOn(true);
      new Notification("Krikbuzz Live Alerts ON", {
        body: "Ab har wicket pe aapko instant alert milega!",
      });
    }
  }
  useEffect(() => {
    let ws, timer;
    let lastSeq = 0;
    let stopped = false;

    function connect() {
      const url = API.replace(/^http/, "ws");
      ws = new WebSocket(`${url}/ws?matchId=demo&since=${lastSeq}`);
      ws.onopen = () => setStatus("Live");
      ws.onmessage = (e) => {
        const ball = JSON.parse(e.data);
        if (ball.type !== "ball" || ball.seq <= lastSeq) return;
        lastSeq = ball.seq;
       setBalls((prev) => {
        const updated = [ball, ...prev].slice(0, 30);
        localStorage.setItem("krikbuzz_last_balls", JSON.stringify(updated));
        return updated;
      });
      if (ball.wicket) {
        setToast({ text: "WICKET!", type: "wicket" });
        setTimeout(() => setToast(null), 2500);
      } else if (ball.runs === 6) {
        setToast({ text: "SIX!", type: "six" });
        setTimeout(() => setToast(null), 2500);
      } else if (ball.runs === 4) {
        setToast({ text: "FOUR!", type: "four" });
        setTimeout(() => setToast(null), 2500);
      }
        if (
          ball.wicket &&
          typeof Notification !== "undefined" &&
          Notification.permission === "granted"
        ) {
          new Notification("WICKET! Krikbuzz Live", {
            body: `Over ${ball.over + 1} · ${ball.bowler} to ${ball.batter}: ${ball.commentary || "Out!"}`,
            tag: `wicket-${ball.seq}`,
          });
        }
      };
      ws.onclose = () => {
        if (stopped) return;
        setStatus("Reconnecting...");
        timer = setTimeout(connect, 2000);
      };
    }

    connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      ws.close();
    };
  }, []);

  const latest = balls[0];
  const thisOver = latest
    ? balls
        .filter((b) => b.game === latest.game && b.innings === latest.innings && b.over === latest.over)
        .reverse()
    : [];
  const need = latest?.score.target
    ? Math.max(latest.score.target - latest.score.runs, 0)
    : null;
const filteredBalls = balls.filter((b) => {
    if (filter === "W") return b.wicket;
    if (filter === "6") return b.runs === 6;
    if (filter === "4") return b.runs === 4;
    return true;
  });
  return (
    <main style={{ maxWidth: "1200px", margin: "0 auto", padding: "16px" }}>
      {toast && (
        <div className={`event-toast ${toast.type}`}>{toast.text}</div>
      )}
      <header>
        <h1>🏏 Krikbuzz Live</h1>
        <span
          role="status"
          className={status === "Live" ? "status live" : "status"}
        >
          {status}
        </span>
        <ThemeToggle />
        <button type="button" onClick={toggleAlerts}>
          {alertsOn ? "Alerts: ON" : "Alerts: OFF"}
        </button>
        <button type="button" onClick={loadSummary} disabled={loadingSummary}>
          {loadingSummary ? "Loading..." : "AI Summary"}
        </button>
        {token && <button onClick={logout}>Log out</button>}
      </header>
{summary && (
        <section className="crex-card" style={{ marginBottom: "12px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <strong>✨ AI Innings Highlights</strong>
            <button type="button" onClick={() => setSummary(null)}>Close</button>
          </div>
          <ul style={{ marginTop: "8px", paddingLeft: "18px" }}>
            {summary.map((line, i) => (
              <li key={i} style={{ marginBottom: "4px" }}>{line}</li>
            ))}
          </ul>
        </section>
      )}
      {!latest ? (
        <p className="empty">Waiting for the first ball...</p>
      ) : (
        <div className="crex-layout">
          {/* LEFT COLUMN: Scoreboard + Over Strip + Commentary */}
          <div>
            <section className="crex-hero">
              <div>
                <p>Demo Match · Innings {latest.innings}</p>
                <div className="crex-score-big">
                  {latest.score.runs}/{latest.score.wickets}{" "}
                  <small style={{ fontSize: "1rem", fontWeight: 400 }}>
                    ({latest.score.overs} ov)
                  </small>
                </div>
              </div>

              <div className="crex-event-badge">{label(latest)}</div>

              <div className="crex-rates">
                <p>CRR: {latest.score.runRate}</p>
                {need !== null && (
                  <p className="need">
                    Target {latest.score.target} · Need {need}
                  </p>
                )}
              </div>
            </section>

            <div className="crex-over-strip">
              <strong style={{ marginRight: "8px", fontSize: "0.9rem" }}>
                This over:
              </strong>
              {thisOver.map((b) => (
                <Ball key={b.seq} b={b} />
              ))}
            </div>

            <section className="crex-card">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "8px",
                  marginBottom: "12px",
                }}
              >
                <h3 style={{ margin: 0 }}>Commentary</h3>
                <div style={{ display: "flex", gap: "6px" }}>
                  {["all", "W", "6", "4"].map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFilter(f)}
                      style={{
                        padding: "4px 10px",
                        fontSize: "0.8rem",
                        background:
                          filter === f ? "var(--accent-blue)" : "var(--bg-pill)",
                        color: "#fff",
                        border: "1px solid var(--border)",
                      }}
                    >
                      {f === "all" ? "All" : f === "W" ? "Wickets" : `${f}s`}
                    </button>
                  ))}
                </div>
              </div>

              <ul>
                {filteredBalls.map((b) => (
                  <li key={b.seq}>
                    <Ball b={b} />
                    <div>
                      <p>
                        <strong>
                          {b.bowler} to {b.batter}
                        </strong>
                      </p>
                      <p>{b.commentary}</p>
                      <small>Over {b.over + 1}</small>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* RIGHT SIDEBAR: Predict + Chat + Ask AI */}
          <aside>
            <div className="crex-card">
              <Predict
                api={API}
                latest={latest}
                token={token}
                setToken={setToken}
              />
            </div>
            <div className="crex-card">
              <Chat api={API} />
            </div>
            <div className="crex-card">
              <Ask api={API} />
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}