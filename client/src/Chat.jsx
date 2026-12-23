import { useEffect, useState } from "react";

export default function Chat({ api }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let ws, timer, stopped = false;
    const load = () =>
      fetch(`${api}/api/matches/demo/chat`)
        .then((r) => r.json())
        .then((d) => setMessages(d.messages))
        .catch(() => setError("Chat load nahi hui"));

    function connect() {
      const url = api.replace(/^http/, "ws");
      ws = new WebSocket(`${url}/ws?matchId=demo&since=${Number.MAX_SAFE_INTEGER}`);
      ws.onopen = load;
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.type === "chat") setMessages((prev) => [...prev, m].slice(-30));
      };
      ws.onclose = () => { if (!stopped) timer = setTimeout(connect, 2000); };
    }

    connect();
    return () => { stopped = true; clearTimeout(timer); ws.close(); };
  }, [api]);

  async function send() {
    const token = localStorage.getItem("token");
    if (!token) return setError("Pehle login karo");
    try {
      const res = await fetch(`${api}/api/matches/demo/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) return setError((await res.json()).error);
      setText("");
      setError("");
    } catch {
      setError("Network error");
    }
  }

  return (
    <section className="card">
      <h3>Fan chat</h3>
      <ul>
        {messages.map((m) => <li key={m._id}><strong>{m.name}</strong> {m.text}</li>)}
      </ul>
      <div className="over">
        <input aria-label="Chat message" value={text} maxLength={200}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()} />
        <button onClick={send}>Send</button>
      </div>
      <p role="status">{error}</p>
    </section>
  );
}