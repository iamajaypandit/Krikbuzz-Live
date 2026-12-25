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
  const [balls, setBalls] = useState([]);
  const [status, setStatus] = useState("Connecting...");
const [token, setToken] = useState(localStorage.getItem("token"));
const [alertsOn, setAlertsOn] = useState(
    () => typeof Notification !== "undefined" && Notification.permission === "granted"
  );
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
        setBalls((prev) => [ball, ...prev].slice(0, 30));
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

  return (
    <main>
      <header>
        <h1>🏏 Krikbuzz Live</h1>
        <span role="status" className={status === "Live" ? "status live" : "status"}>
          {status}
        </span>
        <ThemeToggle />
        {token && <button onClick={logout}>Log out</button>}
        <button type="button" onClick={toggleAlerts}>
          {alertsOn ? "Alerts: ON" : "Alerts: OFF"}
        </button>
      </header>

      {!latest ? (
        <p className="empty">Waiting for the first ball...</p>
      ) : (
        <>
          <section className="score">
            <p>Demo Match · Innings {latest.innings}</p>
            <h2>
              {latest.score.runs}/{latest.score.wickets}
              <small> ({latest.score.overs} ov)</small>
              
            </h2>
            <p>Run rate {latest.score.runRate}</p>
            {need !== null && <p className="need">Target {latest.score.target} · Need {need}</p>}
          </section>
        <Predict api={API} latest={latest} token={token} setToken={setToken} />
          <Chat api={API} />
          <Ask api={API} />
          <section className="card">
            <h3>This over</h3>
            <div className="over">
              {thisOver.map((b) => <Ball key={b.seq} b={b} />)}
            </div>
          </section>

          <section className="card">
            <h3>Ball by ball</h3>
            <ul>
              {balls.map((b) => (
                <li key={b.seq}>
                  <Ball b={b} />
                  <div>
                    <p>{b.bowler} to {b.batter}</p>
                    <p>{b.commentary}</p>
                    <small>Over {b.over + 1}</small>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}