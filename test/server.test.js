const test = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../server");

async function withServer(app, run) {
    const server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));

    const address = server.address();
    const baseUrl = `http://127.0.0.1:${address.port}`;

    try {
        await run(baseUrl);
    } finally {
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
    }
}

test("health endpoint returns a healthy JSON response", async () => {
    await withServer(createApp({ aiClient: null }), async (baseUrl) => {
        const response = await fetch(`${baseUrl}/health`);
        const body = await response.json();

        assert.equal(response.status, 200);
        assert.equal(body.status, "ok");
        assert.equal(body.service, "AI Campus Assistant");
        assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    });
});

test("homepage is served from the public directory", async () => {
    await withServer(createApp({ aiClient: null }), async (baseUrl) => {
        const response = await fetch(baseUrl);
        const html = await response.text();

        assert.equal(response.status, 200);
        assert.match(html, /AI Campus Assistant/);
    });
});

test("chat rejects an empty question", async () => {
    await withServer(createApp({ aiClient: null }), async (baseUrl) => {
        const response = await fetch(`${baseUrl}/api/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ question: "   " })
        });

        assert.equal(response.status, 400);
        assert.match((await response.json()).error, /valid question/i);
    });
});

test("chat rejects questions that exceed the length limit", async () => {
    await withServer(createApp({ aiClient: null }), async (baseUrl) => {
        const response = await fetch(`${baseUrl}/api/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ question: "a".repeat(2001) })
        });

        assert.equal(response.status, 400);
        assert.match((await response.json()).error, /2000 characters/i);
    });
});

test("chat reports missing AI configuration without crashing the server", async () => {
    await withServer(createApp({ aiClient: null }), async (baseUrl) => {
        const response = await fetch(`${baseUrl}/api/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ question: "How can I prepare for exams?" })
        });

        assert.equal(response.status, 503);
        assert.match((await response.json()).error, /not configured/i);
    });
});

test("chat returns the generated answer from the AI client", async () => {
    const fakeClient = {
        interactions: {
            create: async () => ({ output_text: "Create a realistic study timetable." })
        }
    };

    await withServer(createApp({ aiClient: fakeClient }), async (baseUrl) => {
        const response = await fetch(`${baseUrl}/api/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ question: "How should I prepare for exams?" })
        });

        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), {
            answer: "Create a realistic study timetable."
        });
    });
});