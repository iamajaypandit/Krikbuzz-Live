let lines = {
  0: ["{bowler} keeps it tight, no run for {batter}."],
  1: ["{batter} nudges it for a single."],
  2: ["{batter} places it well and comes back for two."],
  3: ["Good running, {batter} picks up three."],
  4: ["{batter} finds the boundary for four!"],
  6: ["{batter} sends {bowler} over the rope for six!"],
  wicket: ["{bowler} strikes, {batter} has to go!"],
  wide: ["Wide from {bowler}."],
  noball: ["No ball from {bowler}."],
};

export async function warmCommentary() {
  try {
    const res = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          contents: [{ parts: [{ text:
            `Write 6 short cricket commentary lines for each outcome: ${Object.keys(lines).join(", ")} (numbers mean runs off the bat). Use {batter} and {bowler} as placeholders. No digits, names, scores or statistics. Return JSON: outcome -> array of strings.` }] }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      }
    );
    if (!res.ok) throw new Error(`Gemini ${res.status}`);
    const data = await res.json();
    const ai = JSON.parse(data.candidates[0].content.parts[0].text);
    for (const key of Object.keys(lines)) {
      const good = (ai[key] || []).filter((l) => typeof l === "string" && !/\d/.test(l));
      if (good.length) lines[key] = good;
    }
    console.log("AI commentary ready");
  } catch (err) {
    console.error("Commentary:", err.message); // fallback lines chalti rahengi
  }
}

export function commentary(ball) {
  const key = ball.wicket ? "wicket" : ball.extraType || ball.runs;
  const list = lines[key];
  return list[ball.seq % list.length]
    .replaceAll("{batter}", ball.batter)
    .replaceAll("{bowler}", ball.bowler);
}