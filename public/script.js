// Get HTML elements
const input = document.getElementById("userInput");
const sendBtn = document.getElementById("sendBtn");
const chat = document.getElementById("chat");
const micBtn = document.getElementById("micBtn");

// Text-to-Speech
function speakText(text) {
    const speech = new SpeechSynthesisUtterance(text);

    speech.lang = "en-IN";
    speech.rate = 1;
    speech.pitch = 1;

    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(speech);
}

// Send message to AI
async function sendMessage() {

    const question = input.value.trim();

    if (question === "") {
        return;
    }

    // Display user message
    const userMessage = document.createElement("div");
    userMessage.className = "message user";
    userMessage.textContent = question;

    chat.appendChild(userMessage);

    // Loading message
    const botMessage = document.createElement("div");
    botMessage.className = "message bot";
    botMessage.textContent = "Thinking...";

    chat.appendChild(botMessage);

    input.value = "";
    sendBtn.disabled = true;

    try {

        const response = await fetch("/api/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                question: question
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Something went wrong.");
        }

        // Display AI answer
        botMessage.textContent = data.answer;

        // Speak AI answer
        speakText(data.answer);

    } catch (error) {

        botMessage.textContent = error.message;
        console.error("Chat error:", error);

    } finally {

        sendBtn.disabled = false;
        chat.scrollTop = chat.scrollHeight;

    }
}

// Send button
sendBtn.addEventListener("click", sendMessage);

// Enter key
input.addEventListener("keydown", function(event) {
    if (event.key === "Enter") {
        sendMessage();
    }
});

// Voice recognition
const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

let recognition;

if (SpeechRecognition) {

    recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    micBtn.addEventListener("click", function() {

        try {
            recognition.start();
            micBtn.textContent = "🔴";

        } catch (error) {
            console.log("Recognition already active.");
        }

    });

    recognition.onresult = function(event) {

        const transcript =
            event.results[0][0].transcript;

        input.value = transcript;

        sendMessage();

    };

    recognition.onend = function() {
        micBtn.textContent = "🎙️";
    };

    recognition.onerror = function(event) {

        micBtn.textContent = "🎙️";

        console.error("Voice error:", event.error);

    };

} else {

    micBtn.disabled = true;

    console.log("Speech recognition is not supported.");

}