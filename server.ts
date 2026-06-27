import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return null;
    }
    aiClient = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API endpoint for translating
  app.post("/api/translate", async (req, res) => {
    const { text, sourceLang } = req.body;
    
    if (!text || !text.trim()) {
      return res.json({ translatedText: "" });
    }

    try {
      const ai = getGeminiClient();
      if (!ai) {
        // Fallback translation if API key is missing or we are in mock mode
        console.warn("No GEMINI_API_KEY found, returning fallback translation.");
        return res.json({ 
          translatedText: `[Übersetzung] ${text}`,
          fallback: true
        });
      }

      const systemInstruction = `You are a professional, high-fidelity simultaneous translator specializing in Islamic and moral sermons (Khutbah, Vaz, Sohbet). 
Your task is to translate the incoming transcription dynamically from the selected language (such as Turkish or Arabic) into elegant, grammatically perfect, and deeply respectful German.

Key translation instructions:
1. Translate contextually, keeping the spiritual and philosophical quality of the sermon. Let the translation sound natural, deep, and appropriate for a mosque screen visible to a large audience.
2. Honor and translate Islamic honorifics beautifully into standard, dignified German notation in brackets or seamlessly, such as:
   - "Hz." or "Hazreti" as "Hazrat" or "der geehrte [Name]"
   - Blessings like "Sallallahu Alayhi wa Sallam" as "(Friede sei mit ihm)"
   - "Subhanahu wa Ta'ala" as "(der Erhabene)"
   - "Inshallah" as "so Gott will" or "Inschallah"
   - "Mashallah" as "wie Gott will" or "Maschallah"
   - Quranic quotes should be translated or set off in elegant quotation marks.
   - Core concepts like "Akhlaq" as "Charakter", "Iman" as "Glaube", "Tafsir" as "Exegese" should be translated gracefully, keeping the original in brackets if helpful, e.g., "Glaube (Imān)".
3. Keep the German output highly legible and formatted nicely. Since this is displayed on a huge TV screen in a mosque, make it clean and punchy.
4. Output ONLY the translated German text. Do NOT add any notes, conversational filler, commentary, or introduction like "Here is the translation:"`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `Translate the following text from source language code "${sourceLang}" to German:\n\n"${text}"`,
        config: {
          systemInstruction,
          temperature: 0.3,
        }
      });

      const translatedText = response.text?.trim() || "";
      res.json({ translatedText });
    } catch (error: any) {
      console.error("Gemini Translation Error:", error);
      res.status(500).json({ error: error.message || "Translation error" });
    }
  });

  // Health check endpoint
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
