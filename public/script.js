const { createClient } = window.supabase;
const normalizeSafeHttpsUrl = window.CampusAISafeUrl.normalize;

const SUPABASE_URL = "https://nrchzmaolpgghuivpuul.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_9pJnPJBxo4fNvQMMRd5UJQ_qj-hEyOf";
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
let supabaseSession = null;
let cloudSyncQueue = Promise.resolve();
let cloudSyncTimer = null;
let sharedView = false;

const input = document.getElementById("userInput");
const sendBtn = document.getElementById("sendBtn");
const chatForm = document.getElementById("chatForm");
const chat = document.getElementById("chat");
const micBtn = document.getElementById("micBtn");
const clearBtn = document.getElementById("clearBtn");
const newChatBtn = document.getElementById("newChatBtn");
const topNewChatBtn = document.getElementById("topNewChatBtn");
const menuBtn = document.getElementById("menuBtn");
const sidebar = document.getElementById("sidebar");
const mobileOverlay = document.getElementById("mobileOverlay");
const historyList = document.getElementById("historyList");
const historySearch = document.getElementById("historySearch");
const historyEmpty = document.getElementById("historyEmpty");
const historyCount = document.getElementById("historyCount");
const exportBackupBtn = document.getElementById("exportBackupBtn");
const importBackupBtn = document.getElementById("importBackupBtn");
const backupFileInput = document.getElementById("backupFileInput");
const themeToggle = document.getElementById("themeToggle");
const authScreen = document.getElementById("authScreen");
const authForm = document.getElementById("authForm");
const authEmail = document.getElementById("authEmail");
const authEmailLabel = document.getElementById("authEmailLabel");
const authPassword = document.getElementById("authPassword");
const authSubmit = document.getElementById("authSubmit");
const authModeToggle = document.getElementById("authModeToggle");
const guestSignInBtn = document.getElementById("guestSignInBtn");
const googleSignInBtn = document.getElementById("googleSignInBtn");
const forgotPasswordBtn = document.getElementById("forgotPasswordBtn");
const authMessage = document.getElementById("authMessage");
const shareChatBtn = document.getElementById("shareChatBtn");
const signOutBtn = document.getElementById("signOutBtn");
const upgradeAccountBtn = document.getElementById("upgradeAccountBtn");
let authMode = "signIn";
const THEME_KEY = "campusai.theme.v1";
const welcomeSection = document.getElementById("welcomeSection");
const suggestionsSection = document.getElementById("suggestionsSection");
const conversationHeading = document.getElementById("conversationHeading");
const savedIndicator = document.getElementById("savedIndicator");
const fileInput = document.getElementById("fileInput");
const attachmentTray = document.getElementById("attachmentTray");
const autoReadToggle = document.getElementById("autoReadToggle");
const webSearchToggle = document.getElementById("webSearchToggle");
const WEB_SEARCH_KEY = "campusai.webSearch.v1";
const AUTO_READ_KEY = "campusai.autoRead.v1";
const MAX_FILE_COUNT = 4;
const MAX_FILE_SIZE = 150 * 1024;
let selectedAttachments = [];
let autoReadEnabled = localStorage.getItem(AUTO_READ_KEY) === "true";
autoReadToggle.checked = autoReadEnabled;
webSearchToggle.checked = localStorage.getItem(WEB_SEARCH_KEY) === "true";
webSearchToggle.addEventListener("change", () => localStorage.setItem(WEB_SEARCH_KEY, String(webSearchToggle.checked)));

function applyTheme(theme) {
    const activeTheme = theme === "dark" ? "dark" : "light";
    document.documentElement.dataset.theme = activeTheme;
    const isDark = activeTheme === "dark";
    document.querySelectorAll("#themeToggle, [data-theme-toggle]").forEach((toggle) => {
        toggle.setAttribute("aria-pressed", String(isDark));
        toggle.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
        toggle.title = isDark ? "Switch to light mode" : "Switch to dark mode";
        const icon = toggle.querySelector("[aria-hidden='true']");
        const label = toggle.querySelector(".theme-label");
        if (icon) icon.textContent = isDark ? "☀" : "☾";
        if (label) label.textContent = isDark ? "Light mode" : "Dark mode";
    });
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", isDark ? "#101827" : "#f7f8fc");
}

const savedTheme = localStorage.getItem(THEME_KEY);
const preferredTheme = savedTheme || (window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light");
applyTheme(preferredTheme);
document.querySelectorAll("#themeToggle, [data-theme-toggle]").forEach((toggle) => {
    toggle.addEventListener("click", () => {
        const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        localStorage.setItem(THEME_KEY, nextTheme);
        applyTheme(nextTheme);
    });
});


let STORAGE_KEY = "campusai.conversations.v1";
const LEGACY_STORAGE_KEY = STORAGE_KEY;
const STORAGE_MIGRATION_KEY = "campusai.storage-migrated.v1";
let activeStorageUserId = null;
function activateAccountStorage(userId) {
    if (!userId || activeStorageUserId === userId) return;
    const accountKey = LEGACY_STORAGE_KEY + "." + userId;
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!localStorage.getItem(accountKey) && legacy && localStorage.getItem(STORAGE_MIGRATION_KEY) !== "true") {
        localStorage.setItem(accountKey, legacy);
        localStorage.removeItem(LEGACY_STORAGE_KEY);
        localStorage.setItem(STORAGE_MIGRATION_KEY, "true");
    }
    STORAGE_KEY = accountKey;
    activeStorageUserId = userId;
    conversations = loadConversations();
    activeConversationId = null;
}
const MAX_CONVERSATIONS = 50;
const MAX_CONTEXT_MESSAGES = 12;
let conversations = loadConversations();
let activeConversationId = null;
let isSending = false;
let activeChatRequestId = 0;
let activeChatAbortController = null;
let recognition = null;

function loadConversations() {
    try {
        const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
        if (!Array.isArray(parsed)) return [];
        return parsed.filter((item) =>
            item && typeof item.id === "string" &&
            typeof item.title === "string" &&
            Array.isArray(item.messages)
        ).slice(0, MAX_CONVERSATIONS);
    } catch {
        return [];
    }
}

function saveConversations() {
    try {
        conversations.sort((a, b) => b.updatedAt - a.updatedAt);
        conversations = conversations.slice(0, MAX_CONVERSATIONS);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
        savedIndicator.textContent = "Saved in this browser";
        savedIndicator.classList.remove("save-error");
        renderHistory();

        // Persist changes to Supabase after a short pause, coalescing rapid local saves.
        // Guest sessions are included; shared read-only views are intentionally excluded.
        if (supabaseSession?.user?.id && !sharedView) {
            if (cloudSyncTimer !== null) window.clearTimeout(cloudSyncTimer);
            cloudSyncTimer = window.setTimeout(() => {
                cloudSyncTimer = null;
                void syncCloudConversations();
            }, 500);
        }
        return true;
    } catch {
        savedIndicator.textContent = "Couldn't save chat";
        savedIndicator.classList.add("save-error");
        return false;
    }
}

function activeConversation() {
    return conversations.find((item) => item.id === activeConversationId) || null;
}

function makeId() {
    return window.crypto?.randomUUID?.() || `chat-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function createConversation() {
    const now = Date.now();
    const conversation = {
        id: makeId(),
        title: "New conversation",
        createdAt: now,
        updatedAt: now,
        messages: []
    };
    conversations.unshift(conversation);
    activeConversationId = conversation.id;
    return conversation;
}

function formatTime(timestamp) {
    if (!timestamp) return "";
    const date = new Date(timestamp);
    const today = new Date();
    if (date.toDateString() === today.toDateString()) {
        return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    }
    return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function scrollChatToBottom() {
    chat.scrollTop = chat.scrollHeight;
}

function closeMobileMenu({ restoreFocus = false } = {}) {
    sidebar.classList.remove("open");
    mobileOverlay.classList.remove("show");
    mobileOverlay.setAttribute("aria-hidden", "true");
    document.body.classList.remove("mobile-nav-open");
    menuBtn.setAttribute("aria-expanded", "false");
    menuBtn.setAttribute("aria-label", "Open navigation");
    sidebar.inert = window.matchMedia("(max-width: 820px)").matches;
    if (restoreFocus && window.matchMedia("(max-width: 820px)").matches) {
        menuBtn.focus({ preventScroll: true });
    }
}

function openMobileMenu() {
    sidebar.inert = false;
    sidebar.classList.add("open");
    mobileOverlay.classList.add("show");
    mobileOverlay.setAttribute("aria-hidden", "false");
    document.body.classList.add("mobile-nav-open");
    menuBtn.setAttribute("aria-expanded", "true");
    menuBtn.setAttribute("aria-label", "Close navigation");
    const firstFocusable = sidebar.querySelector("a[href], button:not([disabled]), input:not([disabled])");
    firstFocusable?.focus({ preventScroll: true });
}

function addSourceLinks(container, sources) {
    if (!Array.isArray(sources) || !sources.length) return;
    const sourceList = document.createElement("div");
    sourceList.className = "message-sources";
    const label = document.createElement("span");
    label.textContent = "SOURCES";
    sourceList.appendChild(label);

    sources.forEach((source) => {
        if (typeof source?.url !== "string") return;
        const safeUrl = normalizeSafeHttpsUrl(source.url);
        if (!safeUrl) return;
        const link = document.createElement("a");
        link.href = safeUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = source.title || "Official VIIT source";
        sourceList.appendChild(link);
    });

    if (sourceList.querySelector("a")) container.appendChild(sourceList);
}

function appendInlineMarkdown(parent, text) {
    const pattern = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|_[^_]+_|\x60[^\x60]+\x60|\[[^\]]+\]\(https:\/\/[^\s)]+\))/g;
    let cursor = 0;
    for (const match of text.matchAll(pattern)) {
        if (match.index > cursor) parent.appendChild(document.createTextNode(text.slice(cursor, match.index)));
        const token = match[0];
        let node;
        if (token.startsWith("**") || token.startsWith("__")) {
            node = document.createElement("strong");
            node.textContent = token.slice(2, -2);
        } else if (token.startsWith("*") || token.startsWith("_")) {
            node = document.createElement("em");
            node.textContent = token.slice(1, -1);
        } else if (token.startsWith("\x60")) {
            node = document.createElement("code");
            node.textContent = token.slice(1, -1);
        } else {
            const parts = token.match(/^\[([^\]]+)\]\((https:\/\/[^\s)]+)\)$/);
            const safeUrl = parts && normalizeSafeHttpsUrl(parts[2]);
            if (!safeUrl) {
                node = document.createTextNode(token);
            } else {
                node = document.createElement("a");
                node.textContent = parts[1];
                node.href = safeUrl;
                node.target = "_blank";
                node.rel = "noopener noreferrer";
            }
        }
        parent.appendChild(node);
        cursor = match.index + token.length;
    }
    if (cursor < text.length) parent.appendChild(document.createTextNode(text.slice(cursor)));
}

function renderFormattedContent(container, content) {
    const lines = String(content || "").replace(/\r\n?/g, "\n").split("\n");
    let paragraph = [];
    let activeList = null;
    let activeListType = "";
    let codeBlock = null;

    function flushParagraph() {
        if (!paragraph.length) return;
        const element = document.createElement("p");
        element.className = "formatted-paragraph";
        paragraph.forEach((line, index) => {
            if (index) element.appendChild(document.createElement("br"));
            appendInlineMarkdown(element, line);
        });
        container.appendChild(element);
        paragraph = [];
    }
    function flushList() { activeList = null; activeListType = ""; }
    function addListItem(type, value) {
        if (!activeList || activeListType !== type) {
            flushParagraph();
            flushList();
            activeList = document.createElement(type);
            activeListType = type;
            container.appendChild(activeList);
        }
        const item = document.createElement("li");
        appendInlineMarkdown(item, value);
        activeList.appendChild(item);
    }

    for (const line of lines) {
        if (line.trim().startsWith("\x60\x60\x60")) {
            flushParagraph();
            flushList();
            if (codeBlock) {
                container.appendChild(codeBlock);
                codeBlock = null;
            } else {
                codeBlock = document.createElement("pre");
                codeBlock.className = "formatted-code";
            }
            continue;
        }
        if (codeBlock) {
            codeBlock.textContent += (codeBlock.textContent ? "\n" : "") + line;
            continue;
        }
        const value = line.trim();
        if (!value) { flushParagraph(); flushList(); continue; }
        const heading = value.match(/^(#{1,3})\s+(.+)$/);
        if (heading) {
            flushParagraph(); flushList();
            const element = document.createElement("h" + (heading[1].length + 1));
            appendInlineMarkdown(element, heading[2]);
            container.appendChild(element);
            continue;
        }
        if (/^(-{3,}|\*{3,}|_{3,})$/.test(value)) {
            flushParagraph(); flushList();
            container.appendChild(document.createElement("hr"));
            continue;
        }
        const unordered = value.match(/^[-*•]\s+(.+)$/);
        const ordered = value.match(/^\d+[.)]\s+(.+)$/);
        if (unordered || ordered) {
            addListItem(ordered ? "ol" : "ul", (unordered || ordered)[1]);
            continue;
        }
        if (value.startsWith(">")) {
            flushParagraph(); flushList();
            const quote = document.createElement("blockquote");
            appendInlineMarkdown(quote, value.replace(/^>\s?/, ""));
            container.appendChild(quote);
            continue;
        }
        flushList();
        paragraph.push(value);
    }
    flushParagraph();
    if (codeBlock) container.appendChild(codeBlock);
}

function isEmailDraft(content) {
    return /(^|\n)\s*subject:\s*/i.test(content) &&
        /(^|\n)\s*(dear|hello|hi)\b/i.test(content);
}

function renderMessage(message) {
    const row = document.createElement("div");
    row.className = message.role === "user" ? "message-row user-row" : "message-row assistant-row";
    if (message.role !== "user") {
        const avatar = document.createElement("div");
        avatar.className = "message-avatar";
        avatar.textContent = "✳";
        avatar.setAttribute("aria-hidden", "true");
        row.appendChild(avatar);
    }

    const bubble = document.createElement("article");
    const emailDraft = message.role === "assistant" && isEmailDraft(message.content);
    bubble.className = message.role === "user" ? "message user-message" : "message assistant-message";
    if (emailDraft) bubble.classList.add("email-draft");

    const meta = document.createElement("div");
    meta.className = "message-meta";
    const author = document.createElement("strong");
    author.textContent = message.role === "user" ? "You" : "CampusAI";
    const time = document.createElement("time");
    time.textContent = formatTime(message.timestamp);
    meta.append(author, time);
    if (emailDraft) {
        const label = document.createElement("span");
        label.className = "draft-label";
        label.textContent = "EMAIL DRAFT";
        meta.appendChild(label);
    }
    bubble.appendChild(meta);

    const content = document.createElement("div");
    content.className = "message-content formatted-content";
    renderFormattedContent(content, message.content);
    bubble.appendChild(content);

    if (message.role === "assistant") {
        addSourceLinks(bubble, message.sources);
        const actions = document.createElement("div");
        actions.className = "message-actions";
        const copyButton = document.createElement("button");
        copyButton.type = "button";
        copyButton.textContent = emailDraft ? "Copy email" : "Copy";
        copyButton.setAttribute("aria-label", emailDraft ? "Copy email draft" : "Copy response");
        copyButton.addEventListener("click", async () => {
            try {
                await navigator.clipboard.writeText(message.content);
                copyButton.textContent = "Copied";
                window.setTimeout(() => { copyButton.textContent = emailDraft ? "Copy email" : "Copy"; }, 1400);
            } catch {
                copyButton.textContent = "Copy unavailable";
            }
        });
        const speakButton = document.createElement("button");
        speakButton.type = "button";
        speakButton.textContent = "Read aloud";
        speakButton.setAttribute("aria-label", "Read assistant response aloud");
        if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
            speakButton.disabled = true;
            speakButton.title = "Read aloud is not supported in this browser";
        } else {
            speakButton.addEventListener("click", () => {
                if (activeSpeechButton === speakButton && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
                    stopSpeech();
                } else {
                    speakText(message.content, speakButton);
                }
            });
        }
        actions.append(copyButton, speakButton);
        bubble.appendChild(actions);
    }
    row.appendChild(bubble);
    chat.appendChild(row);
}
function renderEmptyState() {
    const wrapper = document.createElement("div");
    wrapper.className = "empty-chat-state";
    const icon = document.createElement("div");
    icon.className = "empty-chat-icon";
    icon.textContent = "✳";
    const heading = document.createElement("h3");
    heading.textContent = "Hi there. What’s on your mind?";
    const description = document.createElement("p");
    description.textContent = "Ask a question, explore an idea or tell me what you’re working on. We can figure it out together.";
    wrapper.append(icon, heading, description);
    chat.appendChild(wrapper);
}

function renderChat() {
    const current = activeConversation();
    chat.replaceChildren();
    if (!current || current.messages.length === 0) {
        renderEmptyState();
        conversationHeading.textContent = "New conversation";
        welcomeSection.hidden = false;
        suggestionsSection.hidden = false;
    } else {
        current.messages.forEach(renderMessage);
        conversationHeading.textContent = current.title;
        welcomeSection.hidden = true;
        suggestionsSection.hidden = true;
        scrollChatToBottom();
    }
    renderHistory();
}

function renderHistory() {
    const query = historySearch.value.trim().toLowerCase();
    const filtered = conversations.filter((item) => item.title.toLowerCase().includes(query));
    historyList.replaceChildren();
    historyCount.textContent = String(conversations.length);
    historyEmpty.hidden = filtered.length > 0;
    historyEmpty.textContent = conversations.length === 0 ? "Your conversations will appear here." : "No matching conversations.";

    filtered.forEach((item) => {
        const row = document.createElement("div");
        row.className = "history-item" + (item.id === activeConversationId ? " selected" : "");
        const openButton = document.createElement("button");
        openButton.type = "button";
        openButton.className = "history-open";
        openButton.addEventListener("click", () => {
            if (isSending) return;
            activeConversationId = item.id;
            renderChat();
            closeMobileMenu({ restoreFocus: true });
        });
        const title = document.createElement("span");
        title.className = "history-title";
        title.textContent = item.title;
        const time = document.createElement("small");
        time.textContent = formatTime(item.updatedAt);
        openButton.append(title, time);

        const actions = document.createElement("div");
        actions.className = "history-actions";
        const rename = document.createElement("button");
        rename.type = "button";
        rename.textContent = "✎";
        rename.title = "Rename conversation";
        rename.setAttribute("aria-label", "Rename " + item.title);
        rename.addEventListener("click", (event) => {
            event.stopPropagation();
            const nextTitle = window.prompt("Rename conversation", item.title);
            if (nextTitle && nextTitle.trim()) {
                item.title = nextTitle.trim().slice(0, 60);
                item.updatedAt = Date.now();
                saveConversations();
                renderChat();
            }
        });
        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "×";
        remove.title = "Delete conversation";
        remove.setAttribute("aria-label", "Delete " + item.title);
        remove.addEventListener("click", (event) => {
            event.stopPropagation();
            if (!window.confirm("Delete this conversation? This cannot be undone.")) return;
            conversations = conversations.filter((chatItem) => chatItem.id !== item.id);
            deleteCloudConversation(item.id);
            if (activeConversationId === item.id) activeConversationId = null;
            saveConversations();
            renderChat();
        });
        actions.append(rename, remove);
        row.append(openButton, actions);
        historyList.appendChild(row);
    });
}

let activeSpeechButton = null;
let speechRunId = 0;


function showAuthMessage(message, kind = "") {
    authMessage.textContent = message;
    authMessage.className = "auth-message" + (kind ? " " + kind : "");
}
function showAuthScreen(show) {
    document.body.classList.toggle("auth-required", show);
    authScreen.hidden = !show;
}
function setAuthMode(mode) {
    authMode = mode;
    const signingUp = mode === "signUp";
    const recovering = mode === "recovery";
    const authTitle = document.getElementById("authTitle");
    authTitle.replaceChildren();
    authTitle.appendChild(document.createTextNode(
        recovering ? "Choose a " : (signingUp ? "Create your " : "A clearer way to")
    ));
    if (!recovering && !signingUp) authTitle.appendChild(document.createElement("br"));
    const titleAccent = document.createElement("span");
    titleAccent.textContent = recovering
        ? "new password."
        : (signingUp ? "CampusAI account." : "think, learn and create.");
    authTitle.appendChild(titleAccent);

    authSubmit.replaceChildren();
    authSubmit.appendChild(document.createTextNode(
        recovering ? "Update password " : (signingUp ? "Create account " : "Sign in ")
    ));
    const submitArrow = document.createElement("span");
    submitArrow.textContent = "→";
    authSubmit.appendChild(submitArrow);
    authModeToggle.hidden = recovering;
    googleSignInBtn.hidden = recovering;
    authEmail.hidden = recovering;
    authEmailLabel.hidden = recovering;
    authEmail.required = !recovering;
    authModeToggle.textContent = signingUp ? "Already have an account? Sign in" : "Create an account";
    forgotPasswordBtn.hidden = signingUp || recovering;
    authPassword.autocomplete = signingUp || recovering ? "new-password" : "current-password";
    showAuthMessage(recovering ? "Enter your new password below." : "Your conversations sync securely when you sign in.");
}
function setProfile(session) {
    const user = session?.user;
    const isGuest = user?.is_anonymous === true;
    document.getElementById("profileName").textContent = isGuest ? "Guest workspace" : (user?.email || "CampusAI account");
    document.getElementById("profileEmail").textContent = isGuest ? "Guest · this device/session" : "Cloud-synced account";
    document.getElementById("profileAvatar").textContent = isGuest ? "G" : (user?.email?.[0] || "U").toUpperCase();
    upgradeAccountBtn.hidden = !isGuest;
    signOutBtn.textContent = "Sign out";
    signOutBtn.title = isGuest ? "Guest chats may become inaccessible after sign out" : "Sign out of CampusAI";
}
async function syncCloudConversations() {
    if (!supabaseSession?.user?.id || sharedView) return;
    const userId = supabaseSession.user.id;
    const snapshot = conversations.slice(0, MAX_CONVERSATIONS);
    cloudSyncQueue = cloudSyncQueue.then(async () => {
        // A queued snapshot belongs only to the account that created it.
        if (supabaseSession?.user?.id !== userId) return;
        for (const conversation of snapshot) {
            if (supabaseSession?.user?.id !== userId) return;
            const { error: conversationError } = await supabaseClient.from("conversations").upsert({
                id: conversation.id, user_id: userId, title: conversation.title,
                created_at: new Date(conversation.createdAt || Date.now()).toISOString(),
                updated_at: new Date(conversation.updatedAt || Date.now()).toISOString()
            }, { onConflict: "id" });
            if (conversationError) throw conversationError;
            const rows = (conversation.messages || []).map((message) => ({
                id: message.id || makeId(), conversation_id: conversation.id, user_id: userId,
                role: message.role, content: String(message.content || ""),
                sources: Array.isArray(message.sources) ? message.sources : [],
                created_at: new Date(message.timestamp || Date.now()).toISOString()
            }));
            if (rows.length) {
                if (supabaseSession?.user?.id !== userId) return;
                const { error: messageError } = await supabaseClient.from("messages").upsert(rows, { onConflict: "id" });
                if (messageError) throw messageError;
            }
        }
        if (supabaseSession?.user?.id === userId) {
            savedIndicator.textContent = "Synced to your account";
            savedIndicator.classList.remove("save-error");
        }
    }).catch((error) => {
        console.error("Cloud sync failed:", error?.message || error);
        if (supabaseSession?.user?.id === userId) {
            savedIndicator.textContent = "Cloud sync needs attention";
            savedIndicator.classList.add("save-error");
        }
    });
    return cloudSyncQueue;
}
async function deleteCloudConversation(conversationId) {
    const userId = supabaseSession?.user?.id;
    if (!userId) return;

    // Keep deletes in the same queue as uploads so an older snapshot cannot
    // finish after a delete and recreate the conversation in cloud history.
    cloudSyncQueue = cloudSyncQueue.then(async () => {
        if (supabaseSession?.user?.id !== userId) return;
        const { error } = await supabaseClient.from("conversations")
            .delete()
            .eq("id", conversationId)
            .eq("user_id", userId);
        if (error) throw error;
    }).catch((error) => {
        console.warn("Cloud delete failed:", error?.message || error);
        if (supabaseSession?.user?.id === userId) {
            savedIndicator.textContent = "Cloud sync needs attention";
            savedIndicator.classList.add("save-error");
        }
    });

    return cloudSyncQueue;
}
async function loadCloudConversations() {
    const userId = supabaseSession?.user?.id;
    if (!userId) return;
    savedIndicator.textContent = "Loading cloud history…";
    const { data: rows, error } = await supabaseClient.from("conversations").select("id,title,created_at,updated_at").order("updated_at", { ascending: false }).limit(MAX_CONVERSATIONS);
    if (error) throw error;
    if (supabaseSession?.user?.id !== userId) return;
    const ids = (rows || []).map((row) => row.id);
    let messages = [];
    if (ids.length) {
        const result = await supabaseClient.from("messages").select("id,conversation_id,role,content,sources,created_at").in("conversation_id", ids).order("created_at", { ascending: true });
        if (result.error) throw result.error;
        if (supabaseSession?.user?.id !== userId) return;
        messages = result.data || [];
    }
    const cloud = (rows || []).map((row) => ({
        id: row.id, title: row.title, createdAt: Date.parse(row.created_at), updatedAt: Date.parse(row.updated_at),
        messages: messages.filter((message) => message.conversation_id === row.id).map((message) => ({
            id: message.id, role: message.role, content: message.content,
            timestamp: Date.parse(message.created_at), sources: message.sources || []
        }))
    }));
    const merged = new Map(cloud.map((item) => [item.id, item]));
    for (const local of conversations) {
        const remote = merged.get(local.id);
        if (!remote || (local.updatedAt || 0) > (remote.updatedAt || 0)) merged.set(local.id, local);
    }
    conversations = [...merged.values()].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_CONVERSATIONS);
    if (conversations.length) activeConversationId = conversations[0].id;
    saveConversations();
    renderChat();
    savedIndicator.textContent = "Synced to your account";
}
async function openSharedConversation(token) {
    // Resolve share tokens through a narrow RPC to prevent public share enumeration.
    const { data, error } = await supabaseClient.rpc("get_shared_conversation", {
        p_share_token: token
    });
    if (error || !data) {
        showAuthScreen(false);
        chat.replaceChildren();
        const message = document.createElement("div");
        message.className = "empty-chat-state";
        message.textContent = "This shared conversation is unavailable or its link has expired.";
        chat.appendChild(message);
        document.querySelector(".composer-area").hidden = true;
        return;
    }
    sharedView = true;
    const snapshot = data;
    if (!snapshot || !Array.isArray(snapshot.messages)) throw new Error("This shared conversation is invalid.");
    conversations = [{ ...snapshot, id: "shared-" + token }];
    activeConversationId = conversations[0].id;
    showAuthScreen(false);
    renderChat();
    const banner = document.createElement("div");
    banner.className = "shared-chat-banner";
    banner.textContent = "You’re viewing a shared, read-only CampusAI conversation.";
    document.querySelector(".chat-header").after(banner);
    document.querySelector(".composer-area").hidden = true;
    shareChatBtn.hidden = true;
    signOutBtn.hidden = true;
    upgradeAccountBtn.hidden = true;
}
async function initializeAuth() {
    const shareToken = new URLSearchParams(location.search).get("share");
    if (shareToken) {
        try { await openSharedConversation(shareToken); }
        catch { showAuthScreen(false); }
        return;
    }
    // If Supabase reports a newer sign-in/sign-out while getSession is pending,
    // let the auth-state listener own the newer identity instead of restoring stale state.
    const transitionAtStart = authAccountTransition;
    const { data, error } = await supabaseClient.auth.getSession();
    if (transitionAtStart !== authAccountTransition) return;
    if (error) console.warn("Session restore failed:", error.message);
    if (!data.session) {
        showAuthScreen(true);
        return;
    }
    supabaseSession = data.session;
    activateAccountStorage(supabaseSession.user.id);
    showAuthScreen(false);
    setProfile(supabaseSession);
    try { await loadCloudConversations(); }
    catch (error) {
        savedIndicator.textContent = "Cloud history unavailable";
        savedIndicator.classList.add("save-error");
        console.error("Cloud history load failed:", error.message);
    }
}
authForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = authEmail.value.trim();
    const password = authPassword.value;
    if (password.length < 8) return showAuthMessage("Use a password with at least 8 characters.", "error");
    authSubmit.disabled = true;
    try {
        if (authMode === "recovery") {
            const { error } = await supabaseClient.auth.updateUser({ password });
            if (error) throw error;
            showAuthScreen(false);
            showAuthMessage("Your password has been updated.", "success");
            return;
        }
        if (supabaseSession?.user?.is_anonymous && authMode === "signUp") {
            const { data, error } = await supabaseClient.auth.updateUser({ email, password });
            if (error) throw error;
            supabaseSession = (await supabaseClient.auth.getSession()).data.session;
            setProfile(supabaseSession);
            showAuthMessage("Your guest account is being upgraded. Check your email to confirm the address if prompted.", "success");
            return;
        }
        const result = authMode === "signUp"
            ? await supabaseClient.auth.signUp({ email, password, options: { emailRedirectTo: location.origin } })
            : await supabaseClient.auth.signInWithPassword({ email, password });
        if (result.error) throw result.error;
        if (!result.data.session) {
            showAuthMessage("Check your inbox to confirm your email, then sign in.", "success");
            return;
        }
        supabaseSession = result.data.session;
        activateAccountStorage(supabaseSession.user.id);
        showAuthScreen(false);
        setProfile(supabaseSession);
        await loadCloudConversations();
    } catch (error) {
        showAuthMessage(error.message || "Authentication failed. Please try again.", "error");
    } finally {
        authSubmit.disabled = false;
    }
});
authModeToggle.addEventListener("click", () => setAuthMode(authMode === "signIn" ? "signUp" : "signIn"));
googleSignInBtn.addEventListener("click", async () => {
    googleSignInBtn.disabled = true;
    showAuthMessage("Connecting to Google securely…");
    try {
        const { error } = await supabaseClient.auth.signInWithOAuth({
            provider: "google",
            options: { redirectTo: location.origin }
        });
        if (error) throw error;
    } catch (error) {
        showAuthMessage(error.message || "Google sign-in could not be started. Please try again.", "error");
        googleSignInBtn.disabled = false;
    }
});

guestSignInBtn.addEventListener("click", async () => {
    guestSignInBtn.disabled = true;
    showAuthMessage("Creating your guest workspace…");
    try {
        const { data, error } = await supabaseClient.auth.signInAnonymously();
        if (error) throw error;
        supabaseSession = data.session;
        activateAccountStorage(supabaseSession.user.id);
        showAuthScreen(false);
        setProfile(supabaseSession);
        await loadCloudConversations();
    } catch (error) {
        showAuthMessage(error.message?.toLowerCase().includes("anonymous") ?
            "Guest sign-in is not enabled yet. In Supabase, open Authentication → Sign In / Providers → Anonymous Sign-Ins and enable it, then try again." :
            (error.message || "Guest sign-in failed."), "error");
    } finally {
        guestSignInBtn.disabled = false;
    }
});
forgotPasswordBtn.addEventListener("click", async () => {
    const email = authEmail.value.trim();
    if (!email) return showAuthMessage("Enter your email address first.", "error");
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email, { redirectTo: location.origin });
    showAuthMessage(error ? error.message : "Password reset instructions have been sent if the account exists.", error ? "error" : "success");
});
upgradeAccountBtn.addEventListener("click", () => {
    showAuthScreen(true);
    setAuthMode("signUp");
    showAuthMessage("Add an email and password to keep your guest chats if you change devices.", "success");
});
signOutBtn.addEventListener("click", async () => {
    if (supabaseSession?.user?.is_anonymous && !window.confirm("Guest accounts cannot be recovered after sign out or clearing browser data. Sign out anyway?")) return;
    await supabaseClient.auth.signOut();
    supabaseSession = null;
    showAuthScreen(true);
    setAuthMode("signIn");
    showAuthMessage("You have signed out.");
});
shareChatBtn.addEventListener("click", async () => {
    const current = activeConversation();
    if (!current?.messages?.length || !supabaseSession?.user?.id) {
        savedIndicator.textContent = "Sign in and open a conversation to share";
        return;
    }
    shareChatBtn.disabled = true;
    try {
        await syncCloudConversations();
        const snapshot = {
            title: current.title,
            createdAt: current.createdAt,
            updatedAt: current.updatedAt,
            messages: current.messages.map((message) => ({
                role: message.role, content: message.content, timestamp: message.timestamp,
                ...(message.role === "assistant" && Array.isArray(message.sources) ? { sources: message.sources } : {})
            }))
        };
        const { data, error } = await supabaseClient.from("shared_conversations").insert({
            conversation_id: current.id, owner_id: supabaseSession.user.id, snapshot
        }).select("share_token").single();
        if (error) throw error;
        const shareUrl = location.origin + "/?share=" + encodeURIComponent(data.share_token);
        await navigator.clipboard.writeText(shareUrl);
        savedIndicator.textContent = "Share link copied";
    } catch (error) {
        savedIndicator.textContent = error.message || "Couldn't create share link";
        savedIndicator.classList.add("save-error");
    } finally {
        shareChatBtn.disabled = false;
    }
});
let authAccountTransition = 0;
supabaseClient.auth.onAuthStateChange((event, session) => {
    const previousUserId = supabaseSession?.user?.id || null;
    const nextUserId = session?.user?.id || null;
    supabaseSession = session;
    if (session) setProfile(session);
    if (event === "PASSWORD_RECOVERY") {
        // Keep the password form visible; recovery sessions also carry a valid session.
        showAuthScreen(true);
        setAuthMode("recovery");
        return;
    }

    // Supabase broadcasts auth changes across tabs. Switch local storage before
    // showing another account's chat history in this tab.
    // A cross-tab sign-out can arrive before initial getSession() has populated
    // supabaseSession. In that case both IDs are null, but it must still invalidate
    // the pending restore and keep the sign-in screen visible.
    if (event === "SIGNED_OUT" && !previousUserId && !nextUserId) {
        ++authAccountTransition;
        showAuthScreen(true);
        setAuthMode("signIn");
        return;
    }

    if (previousUserId !== nextUserId &&
        (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED")) {
        // Stop any in-flight chat belonging to the previous identity. Its
        // response must not be rendered or spoken in the next account's UI.
        ++activeChatRequestId;
        activeChatAbortController?.abort();
        activeChatAbortController = null;
        isSending = false;
        sendBtn.disabled = false;
        sendBtn.querySelector("span").textContent = "Send";
        const transition = ++authAccountTransition;
        showAuthScreen(true);
        window.setTimeout(() => {
            if (transition !== authAccountTransition ||
                (supabaseSession?.user?.id || null) !== nextUserId) return;
            if (cloudSyncTimer !== null) {
                window.clearTimeout(cloudSyncTimer);
                cloudSyncTimer = null;
            }
            if (nextUserId) {
                if (activeStorageUserId !== nextUserId) {
                    activateAccountStorage(nextUserId);
                    renderChat();
                    // Show this account's local history immediately; cloud restore can finish in the background.
                    showAuthScreen(false);
                    void loadCloudConversations().catch((error) => {
                        if (supabaseSession?.user?.id !== nextUserId) return;
                        savedIndicator.textContent = "Cloud history unavailable";
                        savedIndicator.classList.add("save-error");
                        console.error("Cloud history load failed:", error.message);
                    });
                } else {
                    showAuthScreen(false);
                }
            } else {
                STORAGE_KEY = LEGACY_STORAGE_KEY;
                activeStorageUserId = null;
                conversations = [];
                activeConversationId = null;
                renderChat();
                setAuthMode("signIn");
            }
        }, 0);
        return;
    }
    if (session) showAuthScreen(false);
});

function cleanTextForSpeech(value) {
    return String(value || "")
        .replace(/\x60{3}[\w-]*\n?([\s\S]*?)\x60{3}/g, "$1")
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g, "$1")
        .replace(/https?:\/\/\S+/g, "")
        .replace(/^\s{0,3}#{1,6}\s+/gm, "")
        .replace(/^\s*[-*+]\s+/gm, "")
        .replace(/^\s*\d+[.)]\s+/gm, "")
        .replace(/^\s*>\s?/gm, "")
        .replace(/\*\*(.*?)\*\*/g, "$1")
        .replace(/__(.*?)__/g, "$1")
        .replace(/\*(.*?)\*/g, "$1")
        .replace(/_(.*?)_/g, "$1")
        .replace(/\x60([^\x60]+)\x60/g, "$1")
        .replace(/\|/g, " ")
        .replace(/[\t ]+/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

function splitSpeechIntoChunks(value, maxLength = 180) {
    const sentences = value.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [value];
    const chunks = [];
    for (const sentence of sentences) {
        let remaining = sentence.trim();
        while (remaining.length > maxLength) {
            let splitAt = remaining.lastIndexOf(" ", maxLength);
            if (splitAt < Math.floor(maxLength * 0.55)) splitAt = maxLength;
            chunks.push(remaining.slice(0, splitAt).trim());
            remaining = remaining.slice(splitAt).trim();
        }
        if (remaining) chunks.push(remaining);
    }
    return chunks;
}

function stopSpeech() {
    speechRunId += 1;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    if (activeSpeechButton) {
        activeSpeechButton.textContent = "Read aloud";
        activeSpeechButton.setAttribute("aria-label", "Read assistant response aloud");
    }
    activeSpeechButton = null;
}

function speakText(text, button) {
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
        button.textContent = "Audio unavailable";
        return;
    }

    const chunks = splitSpeechIntoChunks(cleanTextForSpeech(text));
    if (!chunks.length) {
        button.textContent = "Nothing to read";
        window.setTimeout(() => { button.textContent = "Read aloud"; }, 1600);
        return;
    }

    stopSpeech();
    const runId = speechRunId;
    activeSpeechButton = button;
    button.textContent = "Stop reading";
    button.setAttribute("aria-label", "Stop reading aloud");

    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find((item) => item.lang?.toLowerCase() === "en-in") ||
        voices.find((item) => item.lang?.toLowerCase().startsWith("en-")) ||
        voices.find((item) => item.lang?.toLowerCase() === "en");

    let index = 0;
    function speakNext() {
        if (runId !== speechRunId || index >= chunks.length) {
            if (runId === speechRunId) stopSpeech();
            return;
        }
        const utterance = new SpeechSynthesisUtterance(chunks[index]);
        utterance.lang = voice?.lang || "en-IN";
        if (voice) utterance.voice = voice;
        utterance.rate = 1;
        utterance.pitch = 1;
        utterance.onend = () => {
            if (runId !== speechRunId) return;
            index += 1;
            speakNext();
        };
        utterance.onerror = (event) => {
            if (runId !== speechRunId) return;
            if (event.error !== "canceled" && event.error !== "interrupted") {
                button.textContent = "Audio unavailable";
                button.title = "Check your device volume and browser sound settings.";
                window.setTimeout(() => {
                    if (activeSpeechButton === button) stopSpeech();
                    button.textContent = "Read aloud";
                }, 2200);
            } else {
                stopSpeech();
            }
        };
        window.speechSynthesis.speak(utterance);
    }

    // A short delay after cancel() avoids a Chrome speech queue race.
    window.setTimeout(() => {
        if (runId === speechRunId) speakNext();
    }, 100);
}

function renderAttachmentTray() {
    attachmentTray.replaceChildren();
    attachmentTray.hidden = selectedAttachments.length === 0;
    selectedAttachments.forEach((file, index) => {
        const chip = document.createElement("span");
        chip.className = "attachment-chip";
        const name = document.createElement("span");
        name.textContent = file.name;
        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "×";
        remove.setAttribute("aria-label", "Remove " + file.name);
        remove.addEventListener("click", () => {
            selectedAttachments.splice(index, 1);
            renderAttachmentTray();
        });
        chip.append(name, remove);
        attachmentTray.appendChild(chip);
    });
}

fileInput.addEventListener("change", async () => {
    const incoming = Array.from(fileInput.files || []);
    fileInput.value = "";
    if (selectedAttachments.length + incoming.length > MAX_FILE_COUNT) {
        savedIndicator.textContent = "Attach up to 4 files at once";
        return;
    }
    for (const file of incoming) {
        if (file.size > MAX_FILE_SIZE) {
            savedIndicator.textContent = file.name + " is larger than 150 KB";
            continue;
        }
        if (!/\.(txt|md|csv|json|js|ts|py|html|css|xml|log)$/i.test(file.name)) {
            savedIndicator.textContent = "Use text, code, CSV or JSON files";
            continue;
        }
        try {
            const content = await file.text();
            selectedAttachments.push({ name: file.name, content: content.slice(0, 12000) });
        } catch {
            savedIndicator.textContent = "Couldn't read " + file.name;
        }
    }
    renderAttachmentTray();
    input.focus();
});

autoReadToggle.addEventListener("change", () => {
    autoReadEnabled = autoReadToggle.checked;
    localStorage.setItem(AUTO_READ_KEY, String(autoReadEnabled));
    if (!autoReadEnabled) stopSpeech();
    savedIndicator.textContent = autoReadEnabled ? "Auto-read is on" : "Auto-read is off";
});

function resizeInput() {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 140) + "px";
}

async function sendMessage(prefilledQuestion) {
    if (isSending) return;
    const typedQuestion = (typeof prefilledQuestion === "string" ? prefilledQuestion : input.value).trim();
    if (!typedQuestion && !selectedAttachments.length) { input.focus(); return; }
    const attachmentContext = selectedAttachments.map((file) =>
        "\n\n[Attached file: " + file.name + "]\n" + file.content
    ).join("");
    const question = (typedQuestion || "Please review the attached file(s).") + attachmentContext;
    if (question.length > 17000) {
        savedIndicator.textContent = "Please use smaller files or less text";
        savedIndicator.classList.add("save-error");
        return;
    }

    isSending = true;
    const requestId = ++activeChatRequestId;
    const requestUserId = supabaseSession?.user?.id || null;
    const abortController = new AbortController();
    activeChatAbortController = abortController;
    input.value = "";
    selectedAttachments = [];
    renderAttachmentTray();
    resizeInput();
    sendBtn.disabled = true;
    sendBtn.querySelector("span").textContent = "Sending";
    let current = activeConversation() || createConversation();
    const userMessage = { id: makeId(), role: "user", content: question, timestamp: Date.now() };
    current.messages.push(userMessage);
    current.updatedAt = Date.now();
    if (current.title === "New conversation") current.title = question.replace(/\s+/g, " ").slice(0, 46) + (question.length > 46 ? "…" : "");
    saveConversations();
    renderChat();

    const loadingRow = document.createElement("div");
    loadingRow.className = "message-row assistant-row";
    const loadingAvatar = document.createElement("div");
    loadingAvatar.className = "message-avatar";
    loadingAvatar.textContent = "✳";
    const loadingBubble = document.createElement("div");
    loadingBubble.className = "message assistant-message";
    const loadingText = document.createElement("p");
    loadingText.className = "loading-dots";
    loadingText.textContent = "CampusAI is thinking…";
    loadingBubble.appendChild(loadingText);
    loadingRow.append(loadingAvatar, loadingBubble);
    chat.appendChild(loadingRow);
    scrollChatToBottom();

    try {
        const history = current.messages.slice(0, -1).slice(-MAX_CONTEXT_MESSAGES);
        const accessToken = supabaseSession?.access_token;
        if (!accessToken) throw new Error("Your session has expired. Please sign in again.");
        const response = await fetch("/api/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${accessToken}`
            },
            body: JSON.stringify({ question, history, webSearch: webSearchToggle.checked }),
            signal: abortController.signal
        });
        if (requestId !== activeChatRequestId || (supabaseSession?.user?.id || null) !== requestUserId) return;
        let data;
        try { data = await response.json(); }
        catch { throw new Error("The server returned an unreadable response. Please try again."); }
        if (requestId !== activeChatRequestId || (supabaseSession?.user?.id || null) !== requestUserId) return;
        if (!response.ok) throw new Error(data.error || "CampusAI couldn't answer. Please try again.");
        if (typeof data.answer !== "string" || !data.answer.trim()) throw new Error("CampusAI returned an empty answer. Please try again.");

        const assistantMessage = {
            id: makeId(),
            role: "assistant",
            content: data.answer,
            timestamp: Date.now(),
            source: data.source || "ai-generated",
            sources: Array.isArray(data.sources) ? data.sources : []
        };
        current.messages.push(assistantMessage);
        current.updatedAt = Date.now();
        saveConversations();
        loadingRow.remove();
        renderChat();
        if (autoReadEnabled) {
            const speechButtons = chat.querySelectorAll(".assistant-message .message-actions button:last-child");
            const latestAssistant = speechButtons[speechButtons.length - 1];
            if (latestAssistant) speakText(assistantMessage.content, latestAssistant);
        }
    } catch (error) {
        loadingRow.remove();
        if (requestId !== activeChatRequestId || (supabaseSession?.user?.id || null) !== requestUserId) return;
        const errorMessage = {
            id: makeId(),
            role: "assistant",
            content: error.message || "Something went wrong. Please try again.",
            timestamp: Date.now()
        };
        current.messages.push(errorMessage);
        current.updatedAt = Date.now();
        saveConversations();
        renderChat();
    } finally {
        // A previous account's request must never reset controls belonging to
        // a newer request started after an account switch.
        if (requestId === activeChatRequestId) {
            activeChatAbortController = null;
            isSending = false;
            sendBtn.disabled = false;
            sendBtn.querySelector("span").textContent = "Send";
            input.focus();
        }
    }
}

function startNewChat() {
    if (isSending) return;
    activeConversationId = null;
    input.value = "";
    resizeInput();
    stopSpeech();
    renderChat();
    closeMobileMenu();
    input.focus();
}

chatForm.addEventListener("submit", (event) => {
    event.preventDefault();
    sendMessage();
});
input.addEventListener("input", resizeInput);
input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendMessage();
    }
});

document.querySelectorAll("[data-prompt]").forEach((button) => {
    button.addEventListener("click", () => {
        closeMobileMenu();
        sendMessage(button.dataset.prompt || "");
    });
});

[newChatBtn, topNewChatBtn, clearBtn].forEach((button) => button.addEventListener("click", startNewChat));
historySearch.addEventListener("input", renderHistory);
// Keep the off-canvas navigation out of the mobile tab order while closed.
if (window.matchMedia("(max-width: 820px)").matches) sidebar.inert = true;

menuBtn.addEventListener("click", () => sidebar.classList.contains("open")
    ? closeMobileMenu({ restoreFocus: true })
    : openMobileMenu());
mobileOverlay.addEventListener("click", () => closeMobileMenu({ restoreFocus: true }));
window.addEventListener("resize", () => {
    if (window.matchMedia("(max-width: 820px)").matches) {
        sidebar.inert = !sidebar.classList.contains("open");
    } else {
        closeMobileMenu();
        sidebar.inert = false;
    }
});
document.addEventListener("keydown", (event) => {
    const mobileNavOpen = sidebar.classList.contains("open") && window.matchMedia("(max-width: 820px)").matches;
    if (mobileNavOpen && event.key === "Escape") {
        event.preventDefault();
        closeMobileMenu({ restoreFocus: true });
        return;
    }
    if (mobileNavOpen && event.key === "Tab") {
        const focusable = [...sidebar.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')]
            .filter((element) => !element.closest("[hidden]") && element.getClientRects().length > 0);
        if (focusable.length) {
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && (document.activeElement === first || !sidebar.contains(document.activeElement))) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && (document.activeElement === last || !sidebar.contains(document.activeElement))) {
                event.preventDefault();
                first.focus();
            }
        }
        return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        startNewChat();
    }
});

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;
    micBtn.addEventListener("click", () => {
        try {
            recognition.start();
            micBtn.classList.add("listening");
            micBtn.setAttribute("aria-label", "Listening");
            micBtn.title = "Listening…";
        } catch { /* Recognition may already be active. */ }
    });
    recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) { input.value = transcript; resizeInput(); sendMessage(); }
    };
    recognition.onend = () => {
        micBtn.classList.remove("listening");
        micBtn.setAttribute("aria-label", "Use voice input");
        micBtn.title = "Voice input";
    };
    recognition.onerror = (event) => {
        micBtn.classList.remove("listening");
        if (event.error !== "no-speech" && event.error !== "aborted") {
            savedIndicator.textContent = "Microphone unavailable";
        }
    };
} else {
    micBtn.disabled = true;
    micBtn.title = "Voice input is not supported in this browser";
    micBtn.setAttribute("aria-label", "Voice input not supported");
}

function exportConversationBackup() {
    const backup = { app: "CampusAI", formatVersion: 1, exportedAt: new Date().toISOString(), conversations };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "campusai-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    savedIndicator.textContent = "Backup exported";
}

function normalizeImportedConversations(value) {
    if (!value || value.app !== "CampusAI" || value.formatVersion !== 1 || !Array.isArray(value.conversations)) {
        throw new Error("This is not a supported CampusAI backup file.");
    }
    return value.conversations.slice(0, 100).flatMap((item) => {
        if (!item || typeof item.id !== "string" || typeof item.title !== "string" || !Array.isArray(item.messages)) return [];
        const messages = item.messages.slice(0, 500).filter((message) =>
            message && (message.role === "user" || message.role === "assistant") && typeof message.content === "string"
        ).map((message) => ({
            id: message.id || makeId(), role: message.role, content: message.content.slice(0, 18000),
            timestamp: Number.isFinite(message.timestamp) ? message.timestamp : Date.now(),
            ...(message.role === "assistant" && typeof message.source === "string" ? { source: message.source.slice(0, 80) } : {}),
            ...(message.role === "assistant" && Array.isArray(message.sources) ? {
                sources: message.sources.slice(0, 10).flatMap((source) => {
                    if (!source || typeof source.title !== "string") return [];
                    const safeUrl = normalizeSafeHttpsUrl(source.url);
                    return safeUrl ? [{ title: source.title.slice(0, 200), url: safeUrl }] : [];
                })
            } : {})
        }));
        if (!messages.length) return [];
        return [{
            id: item.id.slice(0, 100), title: item.title.trim().slice(0, 60) || "Imported conversation",
            createdAt: Number.isFinite(item.createdAt) ? item.createdAt : Date.now(),
            updatedAt: Number.isFinite(item.updatedAt) ? item.updatedAt : Date.now(), messages
        }];
    });
}

async function importConversationBackup(file) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
        savedIndicator.textContent = "Backup must be smaller than 2 MB";
        return;
    }
    try {
        const imported = normalizeImportedConversations(JSON.parse(await file.text()));
        if (!imported.length) throw new Error("No valid conversations were found in this backup.");
        if (!window.confirm("Import " + imported.length + " conversations? Existing chats will be kept. Duplicate chat IDs will be skipped.")) return;
        const existingIds = new Set(conversations.map((item) => item.id));
        const additions = imported.filter((item) => !existingIds.has(item.id));
        conversations = [...conversations, ...additions].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_CONVERSATIONS);
        saveConversations();
        renderChat();
        savedIndicator.textContent = additions.length + " conversations imported";
    } catch (error) {
        savedIndicator.textContent = error.message || "Couldn't import this backup";
        savedIndicator.classList.add("save-error");
    } finally {
        backupFileInput.value = "";
    }
}

exportBackupBtn.addEventListener("click", exportConversationBackup);
importBackupBtn.addEventListener("click", () => backupFileInput.click());
backupFileInput.addEventListener("change", () => importConversationBackup(backupFileInput.files?.[0]));

renderChat();
initializeAuth();

// Welcome screen interaction (kept in the external script to comply with CSP).
(() => {
    const welcome = document.getElementById("welcome3d");
    const enter = document.getElementById("enterCampusAI");
    if (!welcome || !enter) return;
    const leaveWelcome = () => {
        welcome.classList.add("welcome-leaving");
        window.setTimeout(() => {
            welcome.hidden = true;
            document.body.classList.add("welcome-complete");
            const email = document.getElementById("authEmail");
            if (document.body.classList.contains("auth-required") && email) email.focus({ preventScroll: true });
        }, 520);
    };
    enter.addEventListener("click", leaveWelcome);
})();
