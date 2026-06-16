import express from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const pdf = require("pdf-parse");

dotenv.config();

const app = express();
const PORT = 3000;

// Set up bodies with higher limits for novels and big documents
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Shared Gemini & Groq client configs
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const GROQ_API_KEY = process.env.GROQ_API_KEY || "";

const ai = new GoogleGenAI({
  apiKey: GEMINI_API_KEY || "dummy",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// In-memory store for loaded documents
interface UploadedDocument {
  id: string;
  name: string;
  author?: string;
  size: number; // in bytes
  type: "pdf" | "text";
  data: string; // base64 payload for PDF or raw string for Text
  parsedText?: string;
  uploadedAt: string;
}

const documentCollection = new Map<string, UploadedDocument>();

// Predefined classic sample library
const SAMPLE_CLASSICS = [
  {
    id: "sample-time-machine",
    name: "The Time Machine (Novel Book)",
    author: "H.G. Wells",
    type: "text" as const,
    sourceUrl: "https://www.gutenberg.org/ebooks/35.txt.utf-8",
    fallbackText: "The Time Traveller (for so it will be convenient to speak of him) was expounding a recondite matter to us. His grey eyes shone and twinkled, and his usually pale face was flushed and animated...",
  },
  {
    id: "sample-transformer",
    name: "Attention Is All You Need (Paper Digest)",
    author: "Vaswani et al. Summary",
    type: "text" as const,
    sourceUrl: "https://raw.githubusercontent.com/singopotamus/attention-is-all-you-need-summary/main/README.md",
    fallbackText: "The dominant sequence transduction models are based on complex recurrent or convolutional neural networks that include an encoder and a decoder. The best performing models also connect the encoder and decoder through an attention mechanism. We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely...",
  },
  {
    id: "sample-appliance-manual",
    name: "Technical Device Manual (Guidebook)",
    author: "OEM Support Systems",
    type: "text" as const,
    sourceUrl: "https://www.w3.org/WAI/WCAG21/working-of-manuals.txt",
    fallbackText: "TECHNICAL SUPPORT REFERENCE MANUAL & USER OPERATIONS GUIDE.\nSection 1: Initial Ignition and Diagnostic Power Setup.\nEnsure the grounding line is fully stabilized before connecting power conduits. Red indicators represent standby telemetry, while solid white signs represent healthy operational runtime context. To restore defaults, press physical button marked RESET for 10 seconds...",
  },
];

// Seed library with descriptions
const defaultDocMetadata = Array.from(SAMPLE_CLASSICS).map(item => ({
  id: imgId(item.id),
  name: item.name,
  author: item.author,
  size: 0, 
  type: "text",
  uploadedAt: new Date().toISOString(),
  isSample: true,
}));

function imgId(id: string) {
  return id;
}

// ----------------------------------------------------
// API ROUTES
// ----------------------------------------------------

// Simple local logging to debug errors
function writeDebugLog(message: string, error?: any) {
  try {
    const timestamp = new Date().toISOString();
    const errorMessage = error ? `\nError Stack: ${error.stack || error}\nJson: ${JSON.stringify(error)}` : "";
    fs.appendFileSync(
      path.join(process.cwd(), "debug.log"),
      `[${timestamp}] ${message}${errorMessage}\n---\n`
    );
  } catch (err) {
    console.error("Failed to write local debug log:", err);
  }
}

// Health Check
app.get("/api/health", (req, res) => {
  writeDebugLog("Health check requested.");
  res.json({ status: "healthy", apiKeyConfigured: !!GROQ_API_KEY });
});

// 1. Get documents list (uploaded + samples)
app.get("/api/documents", (req, res) => {
  try {
    const customDocs = Array.from(documentCollection.values())
      .filter(doc => !doc.id.startsWith("sample-"))
      .map(doc => ({
        id: doc.id,
        name: doc.name,
        author: doc.author || "User Upload",
        size: doc.size,
        type: doc.type,
        uploadedAt: doc.uploadedAt,
        isSample: false,
      }));

    const sampleDocs = SAMPLE_CLASSICS.map(item => {
      const isLoaded = documentCollection.has(item.id);
      return {
        id: item.id,
        name: item.name,
        author: item.author,
        size: isLoaded ? documentCollection.get(item.id)!.size : 350000,
        type: item.type,
        uploadedAt: new Date().toISOString(),
        isSample: true,
        isLoaded,
      };
    });

    res.json({ documents: [...customDocs, ...sampleDocs] });
  } catch (err: any) {
    writeDebugLog("Error inside /api/documents GET endpoint", err);
    res.status(500).json({ error: err.message || "Failed to retrieve documents." });
  }
});

// Helper count function
function parseCleanBookText(text: string) {
  // Strip Gutenberg header/footer if possible (simple heuristic)
  const startIdx = text.indexOf("*** START OF THE PROJECT GUTENBERG ");
  const endIdx = text.indexOf("*** END OF THE PROJECT GUTENBERG ");
  
  let cleaned = text;
  if (startIdx !== -1) {
    const nextLineIdx = text.indexOf("\n", startIdx);
    if (nextLineIdx !== -1) {
      cleaned = text.substring(nextLineIdx);
    }
  }
  if (endIdx !== -1) {
    cleaned = cleaned.substring(0, cleaned.indexOf("*** END OF THE PROJECT GUTENBERG "));
  }
  return cleaned.trim();
}

// 2. Load classic sample on demand
app.post("/api/documents/load-sample/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const sample = SAMPLE_CLASSICS.find(item => item.id === id);
    if (!sample) {
      res.status(404).json({ error: "Sample not found" });
      return;
    }

    // If already loaded, return immediately
    if (documentCollection.has(id)) {
      res.json({ success: true, message: `Sample "${sample.name}" is already active.` });
      return;
    }

    console.log(`Fetching sample from: ${sample.sourceUrl}...`);
    // Attempt download with timeout
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    
    let rawText = "";
    try {
      const response = await fetch(sample.sourceUrl, { signal: controller.signal });
      clearTimeout(timeout);
      if (response.ok) {
        rawText = await response.text();
        rawText = parseCleanBookText(rawText);
        console.log(`Success! Fetched ${rawText.length} bytes from Gutenberg.`);
      } else {
        throw new Error("Gutenberg response failed");
      }
    } catch (fetchErr: any) {
      clearTimeout(timeout);
      console.warn("Failed fetching from Gutenberg. Falling back to local styled excerpt.", fetchErr);
      rawText = `[Excerpt / Sample Mode]\n\n${sample.fallbackText}\n\n[This is Chapter 1 / introductory summary, served reliably offline. Send other custom files to analyze them fully.]`;
    }

    const doc: UploadedDocument = {
      id: sample.id,
      name: sample.name,
      author: sample.author,
      size: rawText.length,
      type: "text",
      data: rawText,
      uploadedAt: new Date().toISOString(),
    };

    documentCollection.set(sample.id, doc);
    res.json({ success: true, message: `"${sample.name}" loaded successfully into context Shelf!` });
  } catch (err: any) {
    writeDebugLog("Error inside /api/documents/load-sample/:id endpoint", err);
    res.status(500).json({ error: err.message || "Failed to load book" });
  }
});

// 3. Post (upload) custom user document (base64 pdf)
app.post("/api/documents", async (req, res) => {
  try {
    const { name, data, type } = req.body;
    if (!name || !data) {
      res.status(400).json({ error: "Missing document name or content data." });
      return;
    }

    const id = "doc-" + Math.random().toString(36).substring(2, 11);
    const isPdf = name.toLowerCase().endsWith(".pdf") || type === "pdf";

    const cleanData = data.includes("base64,") ? data.split("base64,")[1] : data;

    let parsedText: string | undefined = undefined;
    if (isPdf) {
      try {
        const pdfBuffer = Buffer.from(cleanData, "base64");
        const parsed = await pdf(pdfBuffer);
        parsedText = parsed.text || "";
        console.log(`Successfully parsed PDF document text of length: ${parsedText.length}`);
        writeDebugLog(`PDF Parsed successfully on upload - text length: ${parsedText.length}`);
      } catch (pdfErr: any) {
        console.error("PDF text extraction error:", pdfErr);
        writeDebugLog("PDF text extraction error", pdfErr);
      }
    }

    const doc: UploadedDocument = {
      id,
      name: name,
      author: "Uploaded File",
      size: Math.round((cleanData.length * 3) / 4), // Approximate base64 Decoded size
      type: isPdf ? "pdf" : "text",
      data: cleanData,
      parsedText,
      uploadedAt: new Date().toISOString(),
    };

    documentCollection.set(id, doc);
    console.log(`Active Shelf Uploaded: ${doc.name} (${doc.size} bytes, type=${doc.type})`);
    res.json({ success: true, document: { id, name: doc.name, size: doc.size, type: doc.type } });
  } catch (err: any) {
    writeDebugLog("Error inside /api/documents POST endpoint", err);
    res.status(500).json({ error: err.message || "Failed to process document upload." });
  }
});

// 4. Delete document
app.delete("/api/documents/:id", (req, res) => {
  try {
    const { id } = req.params;
    if (documentCollection.has(id)) {
      const doc = documentCollection.get(id);
      documentCollection.delete(id);
      res.json({ success: true, message: `Removed "${doc?.name}" from context.` });
    } else {
      res.status(404).json({ error: "Document not found on active shelf." });
    }
  } catch (err: any) {
    writeDebugLog("Error inside /api/documents DELETE endpoint", err);
    res.status(500).json({ error: err.message || "Failed to delete document." });
  }
});

// Quick helper function with fallback to send queries to Groq
async function queryGroq(messages: { role: string; content: string }[]): Promise<string> {
  const models = ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "mixtral-8x7b-32768"];
  let lastError: any = null;

  for (const model of models) {
    try {
      writeDebugLog(`Attempting Groq query with model: ${model}`);
      // Node 18+ native fetch
      const result = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${GROQ_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: model,
          messages: messages,
          temperature: 0.3,
        }),
      });

      if (!result.ok) {
        const errText = await result.text();
        throw new Error(`Groq API (${model}) returned status ${result.status}: ${errText}`);
      }

      const json = await result.json() as any;
      const reply = json?.choices?.[0]?.message?.content;
      if (reply) {
        writeDebugLog(`Groq API (${model}) responded successfully.`);
        return reply;
      }
      throw new Error(`Empty choices in response from Groq client for model ${model}`);
    } catch (err: any) {
      console.warn(`Groq request failed for model ${model}:`, err.message || err);
      writeDebugLog(`Groq model ${model} failure detail:`, err);
      lastError = err;
    }
  }

  throw lastError || new Error("All Groq models and fallbacks failed to respond.");
}

// 5. Query document or novel with custom message
app.post("/api/documents/:id/query", async (req, res) => {
  try {
    const { id } = req.params;
    const { message, chatHistory } = req.body;

    if (!message) {
      res.status(400).json({ error: "Query message is required." });
      return;
    }

    const doc = documentCollection.get(id);
    if (!doc) {
      res.status(404).json({ error: "This document is not currently on your active shelf. Please load or upload first." });
      return;
    }

    if (!GROQ_API_KEY) {
      res.status(500).json({ 
        error: "Groq API key is not configured. Please ensure your key is added in Settings > Secrets or the server environment." 
      });
      return;
    }

    writeDebugLog(`Query Request - Document: "${doc.name}", Type: "${doc.type}", Size: ${doc.size}, Query: "${message.substring(0, 100)}"`);
    
    // Convert PDF to text if not already loaded as parsed text
    let docContext = "";
    if (doc.type === "pdf") {
      if (!doc.parsedText) {
        try {
          console.log(`Starting deferred PDF parsing for: ${doc.name}...`);
          writeDebugLog(`Parsing PDF base64 text on-the-fly for: ${doc.name}`);
          const pdfBuffer = Buffer.from(doc.data, "base64");
          const parsed = await pdf(pdfBuffer);
          doc.parsedText = parsed.text || "";
          console.log(`Dynamic PDF parsing completed. Extracted length: ${doc.parsedText.length}`);
        } catch (pdfErr: any) {
          console.error("PDF on-the-fly parse error:", pdfErr);
          writeDebugLog("PDF on-the-fly parsing failed", pdfErr);
        }
      }
      docContext = doc.parsedText || "[Extracted text content is empty or unparsable. Base64 original data size: " + doc.size + " bytes]";
    } else {
      docContext = doc.data;
    }

    // Prepare system guidelines and document context
    const systemPrompt = `You are an expert, highly advanced Artificial Intelligence document analyzer and assistant powered by Groq. 
The user has loaded a document called: "${doc.name}" ${doc.author ? `authored by ${doc.author}` : ""}.

Analyze the attached document content fully to answer any technical, analytical, scientific, structural, or conceptual queries.
Please respond with a highly precise, insightful, and comprehensive explanation directly addressing the question. 
- Base your answers strictly on the actual content, data tables, themes, code snippets, claims, or sections found in the document.
- Quote directly, reference page numbers, or cite specific sections where relevant to provide accurate grounding.
- Provide a structured, elegant, visual output. Use tidy Markdown with headings, bullet points, horizontal dividers, or blockquotes to emphasize key insights.
- Keep the tone elegant, professional, highly analytical, clear, and informative.`;

    const messages = [
      { role: "system", content: systemPrompt }
    ];

    // Format chat history for context
    const parsedHistory = Array.isArray(chatHistory) ? chatHistory : [];
    parsedHistory.forEach((ch: any) => {
      let role = ch.role;
      if (role === "model") role = "assistant";
      if (role === "system") return; // skip system prompt
      messages.push({
        role: role === "assistant" ? "assistant" : "user",
        content: ch.content || ch.text || ""
      });
    });

    // Provide the final user instruction with document context
    messages.push({
      role: "user",
      content: `Document Content Context:\n---\n${docContext}\n---\n\nUser's Question: "${message}"`
    });

    const replyText = await queryGroq(messages);
    writeDebugLog(`Groq Response - Success! Reply length: ${replyText.length}`);
    res.json({ text: replyText });
  } catch (err: any) {
    writeDebugLog("Groq API Request Error", err);
    console.error("Groq context query error:", err);
    res.status(500).json({ 
      error: err.message || "Failed to query document content with Groq." 
    });
  }
});


// Global JSON error handler to keep any internal crashes/syntax errors from leaking as HTML
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  writeDebugLog("Global Middleware caught Express Error:", err);
  console.error("Global Error Handler:", err);
  res.status(err.status || err.statusCode || 500).json({
    error: err.message || "An unexpected system error occurred on the application server.",
  });
});


// ----------------------------------------------------
// VITE AND PRODUCTION BUILD INTEGRATION MIDDLEWARE
// ----------------------------------------------------

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Mounted Vite development middleware.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Serving static production sheets from style dist.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

// Only run the server listening loop if not running on Vercel
if (!process.env.VERCEL) {
  startServer();
}

export default app;
