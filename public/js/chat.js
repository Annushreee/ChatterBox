
const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageInput");
const messages = document.getElementById("messages");
const sendButton = messageForm.querySelector(".send-btn");

// Get login details from localStorage
const token = localStorage.getItem("token");
const user = JSON.parse(localStorage.getItem("user") || "null");

// Redirect if user is not logged in
if (!token || !user) {
    window.location.href = "login.html";
} else {

    // Connect to Socket.IO server
    const socket = io("http://localhost:3000",{
        auth: {
            token: token
        }
    });

    // Format timestamp
    function formatTime(dateValue) {
        return new Date(dateValue).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    // Display a message in the chat window
    
function addMessage(text, timestamp, senderId, senderName) {
    const message = document.createElement("div");

    const messageType =
        Number(senderId) === Number(user.id)
            ? "sent"
            : "received";

    message.classList.add("message", messageType);

    const bubble = document.createElement("div");
    bubble.classList.add("message-bubble");

    // Sender's actual name
    const name = document.createElement("span");
    name.classList.add("sender-name");
    name.textContent = senderName || "Unknown User";

    const paragraph = document.createElement("p");
    paragraph.textContent = text;

    const time = document.createElement("span");
    time.classList.add("message-time");
    time.textContent = formatTime(timestamp);

    bubble.appendChild(name);
    bubble.appendChild(paragraph);
    bubble.appendChild(time);

    message.appendChild(bubble);
    messages.appendChild(message);

    messages.scrollTop = messages.scrollHeight;
}


    // Socket connection events
    socket.on("connect", () => {
        console.log("Connected to ChatterBox server!");
    });

    socket.on("connect_error", (error) => {
        console.error("Socket Connection Error:", error.message);

        if (
            error.message === "Invalid or expired token" ||
            error.message === "Authentication token required"
        ) {
            localStorage.removeItem("token");
            localStorage.removeItem("user");

            alert("Session expired. Please login again.");
            window.location.href = "login.html";
        }
    });

    // Receive live messages from server
    socket.on("receiveMessage", (msg) => {
        addMessage(
            msg.message,
            msg.created_at,
            msg.sender_id
        );
    });

    // Handle message sending errors
    socket.on("messageError", (error) => {
        alert(error.message);
    });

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
                if (response.status === 401) {
                    localStorage.removeItem("token");
                    localStorage.removeItem("user");

                    alert("Session expired. Please login again.");
                    window.location.href = "login.html";
                    return;
                }

                alert(data.message || "Failed to load messages");
                return;
            }

            // Clear existing messages
            messages.innerHTML = "";

            // Display messages from database
            data.data.forEach((msg) => {
                addMessage(
                    msg.message,
                    msg.created_at,
                    msg.sender_id
                );
            });

            messages.scrollTop = messages.scrollHeight;

        } catch (error) {
            console.error("Load Messages Error:", error);
            alert("Unable to load messages from server");
        }
    }

    // Send message through WebSocket
    messageForm.addEventListener("submit", (event) => {
        event.preventDefault();

        const text = messageInput.value.trim();

        if (!text) {
            return;
        }

        if (!socket.connected) {
            alert("Not connected to server. Please try again.");
            return;
        }

        // Send message to Socket.IO server
        socket.emit("sendMessage", text);

        // Clear input
        messageInput.value = "";
        messageInput.style.height = "45px";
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

    // Load previous messages when chat page opens
    loadMessages();
}
