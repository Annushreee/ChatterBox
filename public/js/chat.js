
const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageInput");
const messages = document.getElementById("messages");
const sendButton = messageForm.querySelector(".send-btn");

// Get JWT token saved during login
const token = localStorage.getItem("token");

// Redirect if user is not logged in
if (!token) {
    window.location.href = "login.html";
}

// Format timestamp
function formatTime(dateValue) {
    return new Date(dateValue).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit"
    });
}

// Display a message in the chat window
function addMessage(text, timestamp) {
    const message = document.createElement("div");
    message.classList.add("message", "sent");

    const bubble = document.createElement("div");
    bubble.classList.add("message-bubble");

    const paragraph = document.createElement("p");
    paragraph.textContent = text;

    const time = document.createElement("span");
    time.classList.add("message-time");
    time.textContent = formatTime(timestamp);

    bubble.appendChild(paragraph);
    bubble.appendChild(time);
    message.appendChild(bubble);

    messages.appendChild(message);

    // Scroll to latest message
    messages.scrollTop = messages.scrollHeight;
}

// Send message to backend
messageForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const text = messageInput.value.trim();

    if (!text) {
        return;
    }

    try {
        sendButton.disabled = true;

        const response = await fetch("/api/messages/send", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({
                message: text
            })
        });

        const data = await response.json();

        if (!response.ok) {
            if (response.status === 401) {
                localStorage.removeItem("token");
                localStorage.removeItem("user");
                alert("Session expired. Please login again.");
                window.location.href = "login.html";
                return;
            }

            alert(data.message || "Unable to send message.");
            return;
        }

        // Display only after database successfully saves it
        addMessage(data.data.message, data.data.created_at);

        messageInput.value = "";
        messageInput.style.height = "45px";

    } catch (error) {
        console.error("Send Message Error:", error);
        alert("Unable to connect to server. Please try again.");

    } finally {
        sendButton.disabled = false;
    }
});

// Enter sends; Shift + Enter creates a new line
messageInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        messageForm.requestSubmit();
    }
});

// Automatically adjust textarea height
messageInput.addEventListener("input", () => {
    messageInput.style.height = "45px";
    messageInput.style.height =
        Math.min(messageInput.scrollHeight, 110) + "px";
});

// Scroll to latest message on page load
messages.scrollTop = messages.scrollHeight;

// Fetch previous messages from database
async function loadMessages() {
    try {
        const response = await fetch("/api/messages", {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (!response.ok) {
            alert(data.message || "Failed to load messages");
            return;
        }

        // Remove existing messages before loading database messages
        messages.innerHTML = "";

        data.data.forEach((msg) => {
            const message = document.createElement("div");

            // Identify whether current user sent the message
            const user = JSON.parse(localStorage.getItem("user"));

            const messageType =
                msg.sender_id === user.id ? "sent" : "received";

            message.classList.add("message", messageType);

            const bubble = document.createElement("div");
            bubble.classList.add("message-bubble");

            const paragraph = document.createElement("p");
            paragraph.textContent = msg.message;

            const timestamp = document.createElement("span");
            timestamp.classList.add("message-time");
            timestamp.textContent = formatTime(msg.created_at);

            bubble.appendChild(paragraph);
            bubble.appendChild(timestamp);
            message.appendChild(bubble);

            messages.appendChild(message);
        });

        // Scroll to latest message
        messages.scrollTop = messages.scrollHeight;

    } catch (error) {
        console.error("Load Messages Error:", error);
        alert("Unable to load messages from server");
    }
}

// Load messages when chat page opens
loadMessages();
