import { useEffect, useState } from "react";

export default function Predict({ api, latest, token, setToken }) {
  //const [token, setToken] = useState(localStorage.getItem("token"));
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [message, setMessage] = useState("");
  const [board, setBoard] = useState([]);

  const done = Number(latest.score.overs.split(".")[0]);
  const nextOver = latest.over === done ? done + 1 : done;

  useEffect(() => {
    const load = () =>
      fetch(`${api}/api/matches/demo/leaderboard`)
        .then((r) => r.json())
        .then((d) => setBoard(d.leaderboard))
        .catch(() => {});
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, [api]);

  async function post(path, body) {
    try {
      const res = await fetch(api + path, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      return { status: res.status, data: await res.json() };
    } catch {
      return { status: 0, data: { error: "Network error" } };
    }
  }

  async function auth(type) {
    const { data } = await post(`/api/auth/${type}`, form);
    if (!data.token) return setMessage(data.error);
    localStorage.setItem("token", data.token);
    setToken(data.token);
    setMessage("");
  }

  async function predict(bucket) {
    const { status } = await post("/api/matches/demo/predictions", {
      innings: latest.innings, over: nextOver, bucket,
    });
    if (status === 401) {
      localStorage.removeItem("token");
      return setToken(null);
    }
    const text = status === 201 ? `Saved: ${bucket} for over ${nextOver + 1}`
      : status === 409 ? "Already predicted or over locked" : "Could not save";
    setMessage(text);
  }

  return (
    <section className="card">
      <h3>Predict over {nextOver + 1}</h3>
      {token ? (
        <div className="over">
          {["0-5", "6-10", "11+"].map((b) => (
            <button key={b} onClick={() => predict(b)}>{b} runs</button>
          ))}
        </div>
      ) : (
        <div className="auth">
          {["name", "email", "password"].map((f) => (
            <input key={f} aria-label={f} placeholder={f}
              type={f === "name" ? "text" : f} value={form[f]}
              onChange={(e) => setForm({ ...form, [f]: e.target.value })} />
          ))}
          <button onClick={() => auth("signup")}>Sign up</button>
          <button onClick={() => auth("login")}>Log in</button>
        </div>
      )}
      <p role="status">{message}</p>
      {/* {token && (
  <button onClick={() => {
    localStorage.removeItem("token");
    setToken(null);
    setMessage("");
  }}>
    Log out
  </button>
)} */}

      <h3>Leaderboard</h3>
      {board.length === 0 && <p>No predictions yet</p>}
      <ol>
        {board.map((u, i) => <li key={i}>{u.name}: {u.points} pts</li>)}
      </ol>
    </section>
  );
}