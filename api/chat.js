// Save this file in GitHub as: api/chat.js
const MODEL = "gemini-3.8-flash";
const SYSTEM = "You are Apna AI, a friendly and helpful assistant. Reply in the same language the user writes in (Hinglish, Urdu or English). Keep answers short, clear and simple.";

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ reply: "POST only" });
  try {
    const messages = (req.body && req.body.messages) || [];
    const contents = messages.slice(-12).map(m => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: String(m.content).slice(0, 2000) }]
    }));
    const r = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" + MODEL + ":generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": process.env.GEMINI_API_KEY
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM }] },
          contents: contents,
          generationConfig: { maxOutputTokens: 600 }
        })
      }
    );
    const j = await r.json();
    if (!r.ok) {
      return res.status(500).json({ reply: "Error: " + ((j.error && j.error.message) || r.status) });
    }
    const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
    const text = parts.map(p => p.text || "").join("") || "Koi jawab nahi aaya, dobara try karo.";
    return res.status(200).json({ reply: text });
  } catch (e) {
    return res.status(500).json({ reply: "Error: " + e.message });
  }
};
