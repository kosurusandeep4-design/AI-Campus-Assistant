const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const script = fs.readFileSync(path.join(__dirname, "../public/script.js"), "utf8");

test("shared conversation lookup uses a token-scoped RPC, not table-wide public SELECT", () => {
    const start = script.indexOf("async function openSharedConversation(token)");
    const end = script.indexOf("\nasync function initializeAuth()", start);
    assert.notEqual(start, -1, "shared conversation loader exists");
    assert.notEqual(end, -1, "auth initializer follows the share loader");
    const loader = script.slice(start, end);
    assert.match(loader, /supabaseClient\.rpc\("get_shared_conversation"/);
    assert.match(loader, /p_share_token:\s*token/);
    assert.doesNotMatch(loader, /from\("shared_conversations"\)/);
    assert.match(loader, /const snapshot = data;/);
    assert.match(loader, /Array\.isArray\(snapshot\.messages\)/);
});

test("shared conversation UI remains read-only and hides account actions", () => {
    const start = script.indexOf("async function openSharedConversation(token)");
    const end = script.indexOf("\nasync function initializeAuth()", start);
    const loader = script.slice(start, end);
    assert.match(loader, /sharedView = true/);
    assert.match(loader, /shared-chat-banner/);
    assert.match(loader, /composer-area"\)\.hidden = true/);
    assert.match(loader, /shareChatBtn\.hidden = true/);
    assert.match(loader, /signOutBtn\.hidden = true/);
});
