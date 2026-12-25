// import { useEffect, useState } from "react";

// export default function Chat({ api }) {
//   const [messages, setMessages] = useState([]);
//   const [text, setText] = useState("");
//   const [error, setError] = useState("");

//   useEffect(() => {
//     let ws, timer, stopped = false;
//     const load = () =>
//       fetch(`${api}/api/matches/demo/chat`)
//         .then((r) => r.json())
//         .then((d) => setMessages(d.messages))
//         .catch(() => setError("Chat load nahi hui"));

//     function connect() {
//       const url = api.replace(/^http/, "ws");
//       ws = new WebSocket(`${url}/ws?matchId=demo&since=${Number.MAX_SAFE_INTEGER}`);
//       ws.onopen = load;
//       ws.onmessage = (e) => {
//         const m = JSON.parse(e.data);
//         if (m.type === "chat") setMessages((prev) => [...prev, m].slice(-30));
//       };
//       ws.onclose = () => { if (!stopped) timer = setTimeout(connect, 2000); };
//     }

//     connect();
//     return () => { stopped = true; clearTimeout(timer); ws.close(); };
//   }, [api]);

//   async function send() {
//     const token = localStorage.getItem("token");
//     if (!token) return setError("Pehle login karo");
//     try {
//       const res = await fetch(`${api}/api/matches/demo/chat`, {
//         method: "POST",
//         headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
//         body: JSON.stringify({ text }),
//       });
//       if (!res.ok) return setError((await res.json()).error);
//       setText("");
//       setError("");
//     } catch {
//       setError("Network error");
//     }
//   }

//   return (
//     <section className="card">
//       <h3>Fan chat</h3>
//       <ul>
//         {messages.map((m) => <li key={m._id}><strong>{m.name}</strong> {m.text}</li>)}
//       </ul>
//       <div className="over">
//         <input aria-label="Chat message" value={text} maxLength={200}
//           onChange={(e) => setText(e.target.value)}
//           onKeyDown={(e) => e.key === "Enter" && send()} />
//         <button onClick={send}>Send</button>
//       </div>
//       <p role="status">{error}</p>
//     </section>
//   );
// }
import { useEffect, useState } from "react";

export default function Chat({ api }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [amount, setAmount] = useState(0);
  const [balance, setBalance] = useState(100);
  const [now, setNow] = useState(Date.now());

  // Har 1 second mein timer update taaki pinned banner time khatam hone pe hat jaye
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let ws, timer, stopped = false;

    const load = () => {
      fetch(`${api}/api/matches/demo/chat`)
        .then((r) => r.json())
        .then((d) => setMessages(d.messages || []))
        .catch(() => setError("Chat load nahi hui"));
    };

    function connect() {
      const url = api.replace(/^http/, "ws");
      ws = new WebSocket(`${url}/ws?matchId=demo&since=${Number.MAX_SAFE_INTEGER}`);
      ws.onopen = load;
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.type === "chat") {
          setMessages((prev) => {
            if (prev.some((x) => x._id && m._id && x._id === m._id)) return prev;
            return [...prev, m].slice(-30);
          });
        }
      };
      ws.onclose = () => {
        if (!stopped) timer = setTimeout(connect, 2000);
      };
    }

    connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      ws?.close();
    };
  }, [api]);

  // Latest active pinned message
  const pinned = [...messages]
    .reverse()
    .find((m) => m.pinnedUntil && new Date(m.pinnedUntil).getTime() > now);

  async function send() {
    if (!text.trim()) return;
    const token = localStorage.getItem("token");
    if (!token) return setError("Pehle login karo");

    try {
      const res = await fetch(`${api}/api/matches/demo/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ text, amount }),
      });

      const data = await res.json();
      if (!res.ok) return setError(data.error || "Message send nahi hua");

      if (data.walletBalance !== undefined) setBalance(data.walletBalance);
      setText("");
      setAmount(0);
      setError("");
    } catch {
      setError("Network error");
    }
  }

  return (
    <section className="card">
      <div className="chat-header">
        <h3>Fan chat</h3>
        <span className="wallet-badge">Wallet: ₹{balance}</span>
      </div>

      {/* Pinned Paid Comment Banner */}
      {pinned && (
        <div className={`pinned-banner ${pinned.amount === 50 ? "super" : "boost"}`}>
          <span className="pin-tag">
            {pinned.amount === 50 ? "🔥 SUPER FAN" : "⭐ PINNED"} · ₹{pinned.amount}
          </span>
          <p>
            <strong>{pinned.name}:</strong> {pinned.text}
          </p>
        </div>
      )}

      <ul>
        {messages.map((m, i) => (
          <li
            key={m._id || i}
            className={`chat-item ${
              m.amount === 50 ? "paid-super" : m.amount === 20 ? "paid-boost" : ""
            }`}
          >
            <strong>{m.name}</strong>
            {m.amount > 0 && <span className="paid-chip">₹{m.amount}</span>}{" "}
            {m.text}
          </li>
        ))}
      </ul>

      {/* Paid Tier Selector */}
      <div className="tier-row">
        {[
          { label: "Free", value: 0 },
          { label: "₹20 Pin (15s)", value: 20 },
          { label: "₹50 Super (30s)", value: 50 },
        ].map((t) => (
          <button
            key={t.value}
            type="button"
            className={`tier-btn ${amount === t.value ? "active" : ""}`}
            onClick={() => setAmount(t.value)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="over">
        <input
          aria-label="Chat message"
          value={text}
          maxLength={200}
          placeholder={amount > 0 ? `Send ₹${amount} highlighted message...` : "Say something..."}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
        />
        <button onClick={send}>{amount > 0 ? `Pay ₹${amount}` : "Send"}</button>
      </div>

      <p role="status">{error}</p>
    </section>
  );
}