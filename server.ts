import express from "express";
import path from "path";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Initialize Gemini API client safely
let ai: GoogleGenAI | null = null;
try {
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey && apiKey !== "MY_GEMINI_API_KEY") {
    ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
    console.log("Gemini API Client successfully initialized.");
  } else {
    console.warn("GEMINI_API_KEY environment variable is not set correctly. AI features will fallback to offline mock responses.");
  }
} catch (error) {
  console.error("Failed to initialize Gemini API Client:", error);
}

// Host city coordinates and stadium information for the World Cup
const hostCities = [
  { name: "New York/New Jersey", venue: "MetLife Stadium", capacity: "82,500", matchCount: 8, isFinal: true },
  { name: "Mexico City", venue: "Estadio Azteca", capacity: "87,523", matchCount: 5, isOpener: true },
  { name: "Los Angeles", venue: "SoFi Stadium", capacity: "70,240", matchCount: 8 },
  { name: "Miami", venue: "Hard Rock Stadium", capacity: "64,767", matchCount: 7 },
  { name: "Vancouver", venue: "BC Place", capacity: "54,500", matchCount: 7 },
  { name: "Toronto", venue: "BMO Field", capacity: "45,736", matchCount: 6 },
  { name: "Dallas", venue: "AT&T Stadium", capacity: "80,000", matchCount: 9 },
  { name: "Atlanta", venue: "Mercedes-Benz Stadium", capacity: "71,000", matchCount: 8 },
  { name: "Seattle", venue: "Lumen Field", capacity: "69,000", matchCount: 6 },
  { name: "Guadalajara", venue: "Estadio Akron", capacity: "48,071", matchCount: 4 },
  { name: "Monterrey", venue: "Estadio BBVA", capacity: "53,500", matchCount: 4 }
];

// Offline fallback responses in case the API key is missing or fails
const getOfflineResponse = (userPrompt: string): string => {
  const promptLower = userPrompt.toLowerCase();
  
  if (promptLower.includes("stadium") || promptLower.includes("venue") || promptLower.includes("where")) {
    return "⚽ **STADIUM DATA SYNCED!** MetLife Stadium in New York/New Jersey will host the grand final of the 2026 FIFA World Cup on July 19, 2026! Estadio Azteca in Mexico City will hold the iconic opening match. Other futuristic stadiums include SoFi Stadium (LA), AT&T Stadium (Dallas), and BC Place (Vancouver). Which stadium would you like telemetry details on?";
  }
  if (promptLower.includes("final") || promptLower.includes("july 19")) {
    return "🏆 **THE BIG STAGE!** The FIFA World Cup 2026 Final will kick off at **MetLife Stadium** in East Rutherford, New Jersey, on July 19, 2026. Capacity: 82,500 seats! Get ready for a high-octane battle of titans. Tap the **Logistics** tab to check transport options to MetLife Stadium!";
  }
  if (promptLower.includes("ar") || promptLower.includes("camera") || promptLower.includes("view")) {
    return "⚡ **AR HUB SYNC IN PROGRESS!** Goal-ie telemetry is online. You can select different camera positions (Spidercam, Tactical HUD, VIP Box, Goalmouth) on the **AR Hub** tab. Live tracking metrics are streaming at 85% signal strength. Give it a spin!";
  }
  if (promptLower.includes("quest") || promptLower.includes("trophy") || promptLower.includes("hunt")) {
    return "🗺️ **FAN QUEST LOADED!** Solve historical soccer riddles in the **Fan Quest** tab. Each clue solved unlocks a hidden trophy somewhere in our digital host cities. Currently, Level 01 is active: 'Trophy Hunt'. Find the first clue at Estadio Azteca to climb the leaderboard!";
  }
  if (promptLower.includes("ticket") || promptLower.includes("logistics") || promptLower.includes("how to get")) {
    return "🚇 **PITCH-PERFECT ROUTING!** All metro lines, shuttle buses, and high-speed rail lines to the stadiums are live. Simply tap the **Logistics** tab above to check current schedules, real-time weather conditions, and transport status!";
  }
  
  return "👋 **KICK-OFF!** I'm **Goal-ie**, your 2026 FIFA World Cup AI Companion! 🤖 Let's talk about match schedules, host cities, logistics, AR HUD feeds, or the Fan Quest! What soccer Intel are we scanning today? ⚽🔥";
};

// API Endpoint for Goal-ie AI Chat
app.post("/api/chat", async (req, res) => {
  const { messages } = req.body;
  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "Invalid messages array provided." });
  }

  const latestUserMessage = messages[messages.length - 1].text;

  // If Gemini API is available, use it!
  if (ai) {
    try {
      // Build conversation history format for Gemini SDK
      // Note: we can use a custom prompt with systemInstruction in generateContent
      const systemInstruction = `
You are "Goal-ie", a highly energetic, futuristic, and helpful AI assistant for the FIFA World Cup 2026.
You speak with infectious soccer enthusiasm and stadium hype.
Use soccer terminology and fun metaphors (e.g., "Gooal!", "Yellow card!", "Screamer!", "Into the top corner!", "A clinical finish!").
Provide extremely useful, objective details regarding:
1. Match Day & Schedules (USA vs Mexico, Canada vs Spain, Argentina vs France, etc.).
2. Transportation and Logistics for the host cities (New York/New Jersey MetLife, Mexico City Estadio Azteca, Vancouver BC Place, SoFi Stadium in LA, Dallas AT&T Stadium).
3. The AR Hub features, which display live player telemetry (like speed, distance run, heatmaps, passing maps, camera selections).
4. The Fan Quest digital trophy hunt (where fans solve riddles to locate virtual trophy artifacts).

Maintain a sleek, cybernetic, friendly persona. Keep answers structured, highly readable, and formatted in markdown.
Do not use technical system variables, port numbers (like Port 3000), container files, or mention that you are a Node.js process. Keep it strictly centered on the World Cup fan experience!
`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: latestUserMessage,
        config: {
          systemInstruction,
          temperature: 0.7,
        },
      });

      const reply = response.text || getOfflineResponse(latestUserMessage);
      return res.json({ text: reply });

    } catch (error) {
      console.error("Gemini API error, falling back to offline handler:", error);
      const reply = getOfflineResponse(latestUserMessage);
      return res.json({ text: reply });
    }
  } else {
    // Return mock responses when GEMINI_API_KEY is not configured
    const reply = getOfflineResponse(latestUserMessage);
    return res.json({ text: reply });
  }
});

// Endpoint to fetch host cities static data
app.get("/api/cities", (req, res) => {
  res.json(hostCities);
});

// Configure Vite or Serve Static Files
async function configureServer() {
  if (process.env.NODE_ENV !== "production") {
    // Dynamic import to avoid loading vite in production
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite dev middleware mounted.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Static files served from dist directory.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`FIFA 2026 Hub Server running on http://localhost:${PORT} in ${process.env.NODE_ENV || "development"} mode.`);
  });
}

configureServer().catch((err) => {
  console.error("Error setting up server:", err);
});
