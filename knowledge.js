const data = require("./data/college-knowledge.json");

const STOP_WORDS = new Set([
    "the", "and", "for", "are", "was", "were", "with", "from", "that", "this",
    "what", "which", "when", "where", "who", "how", "does", "do", "did", "is",
    "are", "at", "in", "on", "of", "to", "my", "me", "your", "our", "a", "an",
    "please", "tell", "about", "available", "provide", "provides", "college"
]);

function normalizeToken(token) {
    const aliases = {
        facilities: "facility",
        hostels: "hostel",
        buses: "bus",
        routes: "route",
        classrooms: "classroom",
        laboratories: "laboratory",
        labs: "lab",
        programmes: "programme",
        programs: "program",
        departments: "department",
        courses: "course",
        computers: "computer"
    };
    return aliases[token] || token;
}

function tokenize(value) {
    return String(value || "")
        .toLowerCase()
        .match(/[a-z0-9]+/g) || [];
}

function retrieveCampusKnowledge(question, limit = 6) {
    const tokens = [...new Set(tokenize(question)
        .map(normalizeToken)
        .filter((token) => token.length > 2 && !STOP_WORDS.has(token)))];

    if (!tokens.length) return [];

    const scored = data.entries.map((entry) => {
        const keywords = new Set(tokenize(entry.keywords.join(" ")).map(normalizeToken));
        const titleTokens = new Set(tokenize(entry.title).map(normalizeToken));
        const contentTokens = new Set(tokenize(entry.content).map(normalizeToken));
        let score = 0;

        for (const token of tokens) {
            if (keywords.has(token)) score += 4;
            if (titleTokens.has(token)) score += 2;
            if (contentTokens.has(token)) score += 1;
        }

        return { entry, score };
    });

    const bestScore = Math.max(0, ...scored.map((item) => item.score));
    const minimumScore = Math.max(4, Math.ceil(bestScore * 0.65));

    return scored
        .filter((item) => item.score >= minimumScore)
        .sort((a, b) => b.score - a.score || a.entry.id.localeCompare(b.entry.id))
        .slice(0, limit)
        .map(({ entry }) => ({
            title: entry.title,
            content: entry.content,
            url: entry.url
        }));
}

function formatCampusAnswer(results) {
    if (!results.length) return null;

    const bullets = results.map((item) => `• ${item.title}: ${item.content}`);
    return [
        `Here is what Vignan's Institute of Information Technology (VIIT) publishes on its official website:`,
        ...bullets,
        `Knowledge snapshot last reviewed: ${data.reviewedOn}. Confirm changing details with the relevant college office or official page.`
    ].join("\n\n");
}

module.exports = { retrieveCampusKnowledge, formatCampusAnswer, reviewedOn: data.reviewedOn };
