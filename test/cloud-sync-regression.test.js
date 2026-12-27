const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const script = fs.readFileSync(path.join(__dirname, "../public/script.js"), "utf8");

test("cloud sync writes conversation and message rows with the active owner ID", () => {
    const start = script.indexOf("async function syncCloudConversations()");
    const end = script.indexOf("\nasync function deleteCloudConversation", start);
    assert.notEqual(start, -1);
    const sync = script.slice(start, end);
    assert.match(sync, /const userId = supabaseSession\.user\.id/);
    assert.match(sync, /user_id:\s*userId/);
    assert.match(sync, /from\("conversations"\)\.upsert/);
    assert.match(sync, /from\("messages"\)\.upsert/);
    assert.match(sync, /cloudSyncQueue = cloudSyncQueue\.then/);
});

test("cloud history restores conversations and messages before merging local data", () => {
    const start = script.indexOf("async function loadCloudConversations()");
    const end = script.indexOf("\nasync function openSharedConversation", start);
    assert.notEqual(start, -1);
    const load = script.slice(start, end);
    assert.match(load, /from\("conversations"\)\.select/);
    assert.match(load, /from\("messages"\)\.select/);
    assert.match(load, /const merged = new Map\(cloud\.map/);
    assert.match(load, /for \(const local of conversations\)/);
    assert.match(load, /saveConversations\(\)/);
});

test("local chat storage is isolated by authenticated user ID", () => {
    const start = script.indexOf("function activateAccountStorage(userId)");
    const end = script.indexOf("\nconst MAX_CONVERSATIONS", start);
    assert.notEqual(start, -1);
    const storage = script.slice(start, end);
    assert.match(storage, /LEGACY_STORAGE_KEY \+ "\." \+ userId/);
    assert.match(storage, /activeStorageUserId = userId/);
    assert.match(storage, /conversations = loadConversations\(\)/);
});

test("local changes schedule a debounced cloud sync for signed-in and guest sessions", () => {
    const start = script.indexOf("function saveConversations()");
    const end = script.indexOf("\nfunction activeConversation", start);
    assert.notEqual(start, -1);
    const save = script.slice(start, end);
    assert.match(save, /supabaseSession\?\.user\?\.id && !sharedView/);
    assert.match(save, /window\.clearTimeout\(cloudSyncTimer\)/);
    assert.match(save, /window\.setTimeout\([\s\S]*?syncCloudConversations\(\)/);
});


test("queued cloud uploads and deletes stop when the active account changes", () => {
    const syncStart = script.indexOf("async function syncCloudConversations()");
    const deleteStart = script.indexOf("\nasync function deleteCloudConversation", syncStart);
    const deleteEnd = script.indexOf("\nasync function loadCloudConversations", deleteStart);
    const sync = script.slice(syncStart, deleteStart);
    const remove = script.slice(deleteStart, deleteEnd);
    assert.match(sync, /if \(supabaseSession\?\.user\?\.id !== userId\) return/);
    assert.match(sync, /if \(supabaseSession\?\.user\?\.id === userId\)\s*\{\s*savedIndicator\.textContent = "Synced to your account"/);
    assert.match(remove, /if \(supabaseSession\?\.user\?\.id !== userId\) return/);
    assert.match(remove, /if \(supabaseSession\?\.user\?\.id === userId\)\s*\{/);
});

test("delayed cloud history reads cannot replace another account's local chats", () => {
    const start = script.indexOf("async function loadCloudConversations()");
    const end = script.indexOf("\nasync function openSharedConversation", start);
    const load = script.slice(start, end);
    assert.match(load, /const userId = supabaseSession\?\.user\?\.id/);
    assert.equal((load.match(/supabaseSession\?\.user\?\.id !== userId/g) || []).length, 2);
});


test("cross-tab sign-in switches account storage before displaying chat history", () => {
    const start = script.indexOf("let authAccountTransition = 0;");
    const end = script.indexOf("\nfunction cleanTextForSpeech", start);
    const listener = script.slice(start, end);
    assert.match(listener, /const previousUserId = supabaseSession\?\.user\?\.id/);
    assert.match(listener, /const nextUserId = session\?\.user\?\.id/);
    assert.match(listener, /event === "SIGNED_IN"[\s\S]*?event === "SIGNED_OUT"/);
    assert.ok(listener.indexOf("showAuthScreen(true)") < listener.indexOf("activateAccountStorage(nextUserId)"));
    assert.match(listener, /activateAccountStorage\(nextUserId\)/);
    assert.match(listener, /loadCloudConversations\(\)/);
    assert.match(listener, /STORAGE_KEY = LEGACY_STORAGE_KEY/);
    assert.match(listener, /conversations = \[\]/);
    assert.match(listener, /activeConversationId = null/);
});

test("cross-tab auth transitions cancel pending cloud sync timers", () => {
    const start = script.indexOf("let authAccountTransition = 0;");
    const end = script.indexOf("\nfunction cleanTextForSpeech", start);
    const listener = script.slice(start, end);
    assert.match(listener, /if \(cloudSyncTimer !== null\)/);
    assert.match(listener, /window\.clearTimeout\(cloudSyncTimer\)/);
    assert.match(listener, /transition !== authAccountTransition/);
});

test("account-local chats stay available while cloud history restores in background", () => {
    const start = script.indexOf("let authAccountTransition = 0;");
    const end = script.indexOf("\nfunction cleanTextForSpeech", start);
    const listener = script.slice(start, end);
    const activate = listener.indexOf("activateAccountStorage(nextUserId)");
    const render = listener.indexOf("renderChat()", activate);
    const show = listener.indexOf("showAuthScreen(false)", render);
    const load = listener.indexOf("loadCloudConversations()", show);
    assert.ok(activate < render && render < show && show < load);
    assert.match(listener, /Cloud history unavailable/);
});
