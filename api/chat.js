// Save in GitHub as: api/chat.js (replace the old code)
// Tries each model in order. If one is busy, retries, then moves to the next.
const MODELS = ["gemini-3.8-flash", "gemini-flash-latest"];
const SYSTEM = "You are Apna AI, a friendly and helpful assistant. Reply in the same language the user writes in (Hinglish, Urdu or English). Keep answers short, clear and simple.";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function ask(model, body) {
  const r = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY
      },
      body: JSON.stringify(body)
    }
  );
  const j = await r.json();
  return { ok: r.ok, status: r.status, j: j };
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ reply: "POST only" });
  try {
    const messages = (req.body && req.body.messages) || [];
    const contents = messages.slice(-12).map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: String(m.content).slice(0, 2000) }]
    }));
    const body = {
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: contents,
      generationConfig: { maxOutputTokens: 600 }
    };

    let lastError = "Unknown error";
    for (const model of MODELS) {
      for (let attempt = 0; attempt < 2; attempt++) {
        const out = await ask(model, body);
        if (out.ok) {
          const parts = (out.j.candidates && out.j.candidates[0] && out.j.candidates[0].content && out.j.candidates[0].content.parts) || [];
          const text = parts.map((p) => p.text || "").join("") || "Koi jawab nahi aaya, dobara try karo.";
          return res.status(200).json({ reply: text });
        }
        lastError = (out.j.error && out.j.error.message) || String(out.status);
        // busy (503) or rate limit (429): wait a moment and retry
        if (out.status === 503 || out.status === 429) {
          await sleep(1200);
          continue;
        }
        break; // other errors: try the next model
      }
    }
    return res.status(500).json({ reply: "Error: " + lastError });
  } catch (e) {
    return res.status(500).json({ reply: "Error: " + e.message });
  }
};
