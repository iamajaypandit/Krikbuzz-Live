import { useState } from "react";

const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;

export default function Ask({ api }) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");

  async function ask(text) {
    if (!text.trim()) return;
    setAnswer("Thinking...");
    try {
      const res = await fetch(`${api}/api/matches/demo/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text }),
      });
      const data = await res.json();
      setAnswer(data.answer || data.error);
    } catch {
      setAnswer("Network error");
    }
  }

//   function listen() {
//     const mic = new Speech();
//     mic.lang = "en-IN";
//     mic.onresult = (e) => {
//       const text = e.results[0][0].transcript;
//       setQuestion(text);
//       ask(text);
//     };
//     mic.onerror = () => setAnswer("Mic did not work, please type.");
//     mic.start();
//   }
function listen() {
  if (!Speech) {
    setAnswer("Voice not supported in this browser, please type.");
    return;
  }
  const mic = new Speech();
  mic.lang = "en-IN";
  mic.interimResults = false;
  mic.maxAlternatives = 1;

  mic.onstart = () => setAnswer("Listening... speak now");

  mic.onresult = (e) => {
    const text = e.results[0][0].transcript;
    setQuestion(text);
    ask(text);
  };

  mic.onerror = (e) => {
    if (e.error === "not-allowed") {
      setAnswer("Mic permission blocked. Allow mic in browser settings.");
    } else if (e.error === "no-speech") {
      setAnswer("No speech detected. Try again or type.");
    } else if (e.error === "network") {
      setAnswer("Voice service network error, please type.");
    } else {
      setAnswer(`Mic error (${e.error}), please type.`);
    }
  };

  try {
    mic.start();
  } catch {
    setAnswer("Mic already active, please wait.");
  }
}
  return (
    <section className="card">
      <h3>Ask the match</h3>
      <div className="over">
        <input aria-label="Question" placeholder="Who is the top scorer?" maxLength={200}
          value={question} onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && ask(question)} />
        <button onClick={() => ask(question)}>Ask</button>
        {Speech && <button aria-label="Ask by voice" onClick={listen}>🎤</button>}
      </div>
      <p role="status">{answer}</p>
    </section>
  );
}