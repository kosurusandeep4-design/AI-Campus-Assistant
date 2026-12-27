const path = require("node:path");
const express = require("express");
const dotenv = require("dotenv");
const { GoogleGenAI } = require("@google/genai");

dotenv.config();

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const MAX_QUESTION_LENGTH = 2000;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 12;

function createGeminiClient() {
    if (!process.env.GEMINI_API_KEY) {
        return null;
    }

    return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
}

function createApp({ aiClient = createGeminiClient() } = {}) {
    const app = express();
    const requestCounts = new Map();
    let rateLimitSweepCounter = 0;

    app.disable("x-powered-by");
    app.set("trust proxy", 1);

    app.use((req, res, next) => {
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("X-Frame-Options", "DENY");
        res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
        res.setHeader("Permissions-Policy", "microphone=(self), camera=(), geolocation=()");
        res.setHeader(
            "Content-Security-Policy",
            "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
        );
        next();
    });

    app.use(express.json({ limit: "12kb" }));
    app.use("/api", (req, res, next) => {
        res.setHeader("Cache-Control", "no-store");
        next();
    });
    app.use(express.static(path.join(__dirname, "public")));

    app.get("/health", (req, res) => {
        res.setHeader("Cache-Control", "no-store");
        res.status(200).json({
            status: "ok",
            service: "AI Campus Assistant"
        });
    });

    app.post("/api/chat", async (req, res) => {
        const question = req.body?.question;

        if (typeof question !== "string" || !question.trim()) {
            return res.status(400).json({
                error: "Please enter a valid question."
            });
        }

        const cleanQuestion = question.trim();

        if (cleanQuestion.length > MAX_QUESTION_LENGTH) {
            return res.status(400).json({
                error: `Please keep your question under ${MAX_QUESTION_LENGTH} characters.`
            });
        }

        if (!aiClient) {
            return res.status(503).json({
                error: "The AI service is not configured yet. Please try again later."
            });
        }

        const now = Date.now();
        rateLimitSweepCounter += 1;
        if (rateLimitSweepCounter % 100 === 0) {
            for (const [key, entry] of requestCounts) {
                if (now - entry.startedAt >= RATE_LIMIT_WINDOW_MS) {
                    requestCounts.delete(key);
                }
            }
        }
        const clientKey = req.ip || req.socket.remoteAddress || "unknown";
        const previous = requestCounts.get(clientKey);

        if (!previous || now - previous.startedAt >= RATE_LIMIT_WINDOW_MS) {
            requestCounts.set(clientKey, { startedAt: now, count: 1 });
        } else if (previous.count >= RATE_LIMIT_MAX_REQUESTS) {
            const retryAfterSeconds = Math.ceil(
                (RATE_LIMIT_WINDOW_MS - (now - previous.startedAt)) / 1000
            );
            res.setHeader("Retry-After", String(retryAfterSeconds));
            return res.status(429).json({
                error: "You have sent too many questions. Please wait a moment and try again."
            });
        } else {
            previous.count += 1;
        }

        try {
            const response = await aiClient.interactions.create({
                model: process.env.GEMINI_MODEL || DEFAULT_MODEL,
                system_instruction: [
                    "You are AI Campus Assistant, a friendly and reliable companion for college students.",
                    "Help with study planning, academic concepts, campus life, exams, and general student questions.",
                    "Do not invent college-specific notices, dates, policies, contacts, or facilities.",
                    "If a question requires information about a particular college that has not been provided, say what information is missing and ask the student to check an official college source.",
                    "Use clear, practical language and organize longer answers with short headings or bullet points."
                ].join(" "),
                input: cleanQuestion,
                store: false,
                generation_config: {
                    max_output_tokens: 800,
                    thinking_level: "low"
                }
            });

            const answer = response.output_text?.trim();

            if (!answer) {
                throw new Error("The AI provider returned an empty response.");
            }

            return res.status(200).json({ answer });
        } catch (error) {
            // Never log the student's question, API key, or raw provider response.
            console.error("Gemini request failed:", {
                name: error?.name || "Error",
                status: error?.status || error?.code || "unknown"
            });

            if (Number(error?.status || error?.code) === 429) {
                return res.status(503).json({
                    error: "The AI service is temporarily busy. Please try again shortly."
                });
            }

            return res.status(502).json({
                error: "The AI assistant is temporarily unavailable. Please try again."
            });
        }
    });

    app.use("/api", (req, res) => {
        res.status(404).json({ error: "API endpoint not found." });
    });

    app.use((error, req, res, next) => {
        if (res.headersSent) {
            return next(error);
        }

        if (error?.type === "entity.too.large") {
            return res.status(413).json({
                error: "Request is too large. Please shorten your message."
            });
        }

        if (error instanceof SyntaxError && error.status === 400) {
            return res.status(400).json({
                error: "The request body must contain valid JSON."
            });
        }

        console.error("Request handling failed:", error?.name || "Error");
        return res.status(500).json({
            error: "An unexpected server error occurred."
        });
    });

    return app;
}

if (require.main === module) {
    const app = createApp();
    const port = Number(process.env.PORT) || 3000;

    app.listen(port, "0.0.0.0", () => {
        console.log(`AI Campus Assistant is listening on port ${port}.`);
    });
}

module.exports = { createApp };