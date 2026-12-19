const express = require("express");
const dotenv = require("dotenv");
const { GoogleGenAI } = require("@google/genai");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.static("public"));

// Check API key
if (!process.env.GEMINI_API_KEY) {
    console.error("Gemini API key is missing!");
    process.exit(1);
}

// Connect to Gemini
const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

// Test route
app.get("/health", (req, res) => {
    res.send("Server is working!");
});

// Chat API
app.post("/api/chat", async (req, res) => {

    console.log("Chat request received:", req.body.question);

    try {
        const question = req.body.question;

        if (typeof question !== "string" || !question.trim()) {
            return res.status(400).json({
                error: "Please enter a valid question."
            });
        }

        // Send question to Gemini
        const response = await ai.interactions.create({
            model: "gemini-3.5-flash-lite",
            input: question
        });

        const answer = response.output_text;

        if (!answer) {
            throw new Error("Gemini returned an empty response.");
        }

        console.log("Gemini answered successfully!");

        // Send answer to frontend
        res.json({
            answer: answer
        });

    } catch (error) {

        console.error("GEMINI ERROR:", error);

        res.status(500).json({
            error: error.message || "Something went wrong."
        });
    }
});

// Start server
app.listen(PORT, "0.0.0.0", () => {
    console.log("AI Campus Assistant is running!");
    console.log("Website: http://localhost:3000");
    console.log("Test: http://localhost:3000/health");
});