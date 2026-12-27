const input = document.getElementById("userInput");
const sendBtn = document.getElementById("sendBtn");
const chatForm = document.getElementById("chatForm");
const chat = document.getElementById("chat");
const micBtn = document.getElementById("micBtn");
const clearBtn = document.getElementById("clearBtn");
const menuBtn = document.getElementById("menuBtn");
const sidebar = document.getElementById("sidebar");
const mobileOverlay = document.getElementById("mobileOverlay");
const helpPrompt = document.getElementById("helpPrompt");

const conversation = [];
const MAX_CONTEXT_MESSAGES = 8;
let isSending = false;
let recognition = null;

function scrollChatToBottom() {
    chat.scrollTop = chat.scrollHeight;
}

function addMessage(role, content, options = {}) {
    const row = document.createElement("div");
    row.className = role === "user" ? "message-row user-row" : "message-row assistant-row";

    if (role !== "user") {
        const avatar = document.createElement("div");
        avatar.className = "message-avatar";
        avatar.setAttribute("aria-hidden", "true");
        avatar.textContent = "✦";
        row.appendChild(avatar);
    }

    const bubble = document.createElement("div");
    bubble.className = role === "user" ? "message user-message" : "message assistant-message";

    if (role !== "user") {
        const meta = document.createElement("div");
        meta.className = "message-meta";
        const author = document.createElement("strong");
        author.textContent = "CampusAI";
        const time = document.createElement("span");
        time.textContent = options.loading ? "THINKING" : "JUST NOW";
        meta.append(author, time);
        bubble.appendChild(meta);
    }

    const paragraph = document.createElement("p");
    paragraph.textContent = content;
    if (options.loading) {
        paragraph.className = "typing-indicator";
        paragraph.replaceChildren();
        for (let i = 0; i < 3; i += 1) {
            paragraph.appendChild(document.createElement("span"));
        }
    }
    bubble.appendChild(paragraph);
    row.appendChild(bubble);
    chat.appendChild(row);
    scrollChatToBottom();
    return { row, paragraph, meta: bubble.querySelector(".message-meta"), bubble };
}

function setLoading(message, loading) {
    if (message.meta) {
        const time = message.meta.querySelector("span");
        if (time) time.textContent = loading ? "THINKING" : "JUST NOW";
    }
    message.paragraph.className = loading ? "typing-indicator" : "";
    if (loading) {
        message.paragraph.replaceChildren();
        for (let i = 0; i < 3; i += 1) message.paragraph.appendChild(document.createElement("span"));
    }
}

function speakText(text) {
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) return;
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = "en-IN";
    speech.rate = 0.95;
    speech.pitch = 1;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(speech);
}

function resizeInput() {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 120) + "px";
}

function closeMobileMenu() {
    sidebar.classList.remove("open");
    mobileOverlay.classList.remove("show");
    menuBtn.setAttribute("aria-expanded", "false");
}

function openMobileMenu() {
    sidebar.classList.add("open");
    mobileOverlay.classList.add("show");
    menuBtn.setAttribute("aria-expanded", "true");
}

async function sendMessage(prefilledQuestion) {
    if (isSending) return;
    const question = (typeof prefilledQuestion === "string" ? prefilledQuestion : input.value).trim();
    if (!question) {
        input.focus();
        return;
    }

    isSending = true;
    input.value = "";
    resizeInput();
    sendBtn.disabled = true;
    sendBtn.querySelector("span").textContent = "Sending";

    addMessage("user", question);
    const loadingMessage = addMessage("assistant", "", { loading: true });
    conversation.push({ role: "user", content: question });

    try {
        const response = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                question,
                history: conversation.slice(0, -1).slice(-MAX_CONTEXT_MESSAGES)
            })
        });

        let data;
        try {
            data = await response.json();
        } catch {
            throw new Error("The server returned an unreadable response. Please try again.");
        }

        if (!response.ok) throw new Error(data.error || "The assistant could not answer. Please try again.");
        if (typeof data.answer !== "string" || !data.answer.trim()) {
            throw new Error("The assistant returned an empty answer. Please try again.");
        }

        loadingMessage.paragraph.textContent = data.answer;
        setLoading(loadingMessage, false);

        if (Array.isArray(data.sources) && data.sources.length) {
            const sourceList = document.createElement("div");
            sourceList.className = "message-sources";
            const label = document.createElement("span");
            label.textContent = "OFFICIAL SOURCES";
            sourceList.appendChild(label);

            data.sources.forEach((source) => {
                if (typeof source?.url !== "string" || !/^https:\/\/(vignaniit\.edu\.in|files\.vignaniit\.edu\.in)\//.test(source.url)) return;
                const link = document.createElement("a");
                link.href = source.url;
                link.target = "_blank";
                link.rel = "noopener noreferrer";
                link.textContent = source.title || "VIIT official website";
                sourceList.appendChild(link);
            });

            if (sourceList.querySelector("a")) loadingMessage.bubble.appendChild(sourceList);
        }
        conversation.push({ role: "assistant", content: data.answer });
        while (conversation.length > MAX_CONTEXT_MESSAGES) conversation.shift();
        speakText(data.answer);
    } catch (error) {
        loadingMessage.paragraph.textContent = error.message || "Something went wrong. Please try again.";
        setLoading(loadingMessage, false);
        console.error("CampusAI chat request failed:", error);
    } finally {
        isSending = false;
        sendBtn.disabled = false;
        sendBtn.querySelector("span").textContent = "Send";
        scrollChatToBottom();
        input.focus();
    }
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

helpPrompt.addEventListener("click", () => {
    input.focus();
    closeMobileMenu();
});

clearBtn.addEventListener("click", () => {
    if (isSending) return;
    conversation.length = 0;
    chat.replaceChildren();
    addMessage("assistant", "Hello again! 👋 What would you like to work on today?");
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    input.focus();
});

menuBtn.addEventListener("click", () => {
    sidebar.classList.contains("open") ? closeMobileMenu() : openMobileMenu();
});
mobileOverlay.addEventListener("click", closeMobileMenu);
window.addEventListener("resize", () => {
    if (window.innerWidth > 760) closeMobileMenu();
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
        } catch (error) {
            console.info("Voice recognition is already active.");
        }
    });

    recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) {
            input.value = transcript;
            resizeInput();
            sendMessage();
        }
    };

    recognition.onend = () => {
        micBtn.classList.remove("listening");
        micBtn.setAttribute("aria-label", "Use voice input");
        micBtn.title = "Voice input";
    };

    recognition.onerror = (event) => {
        micBtn.classList.remove("listening");
        micBtn.setAttribute("aria-label", "Use voice input");
        micBtn.title = "Voice input";
        if (event.error !== "no-speech" && event.error !== "aborted") {
            addMessage("assistant", "I couldn't access voice input. Please check your browser's microphone permission or type your question instead.");
        }
    };
} else {
    micBtn.disabled = true;
    micBtn.title = "Voice input is not supported in this browser";
    micBtn.setAttribute("aria-label", "Voice input not supported");
}
