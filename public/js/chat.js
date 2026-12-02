
const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageInput");
const messages = document.getElementById("messages");
const sendButton = messageForm.querySelector(".send-btn");

const contactList = document.getElementById("contactList");
const searchUsers = document.getElementById("searchUsers");

const currentUserAvatar = document.getElementById("currentUserAvatar");
const selectedUserName = document.getElementById("selectedUserName");
const selectedUserAvatar = document.getElementById("selectedUserAvatar");
const selectedUserStatus = document.getElementById("selectedUserStatus");

// Login details
const token = localStorage.getItem("token");
const user = JSON.parse(localStorage.getItem("user") || "null");

if (!token || !user) {
    window.location.href = "login.html";
} else {

    // Current user details
    currentUserAvatar.textContent = user.name.charAt(0).toUpperCase();

    let allUsers = [];
    let selectedUser = null;
    let currentRoom = null;
    let chatHistories = {};

    // Connect to Socket.IO
    const socket = io("http://localhost:3000", {
        auth: {
            token: token
        }
    });

    // Generate same room ID for both users
    function generateRoomId(user1, user2) {
        const ids = [Number(user1), Number(user2)].sort((a, b) => a - b);

        return `private_${ids[0]}_${ids[1]}`;
    }

    // Format timestamp
    function formatTime(dateValue) {
        return new Date(dateValue).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    // Display message
    function addMessage(text, timestamp, senderId, senderName) {
        const message = document.createElement("div");

        const messageType =
            Number(senderId) === Number(user.id)
                ? "sent"
                : "received";

        message.classList.add("message", messageType);

        const bubble = document.createElement("div");
        bubble.classList.add("message-bubble");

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
    function saveCurrentChat() {
    if (!currentRoom) return;

    chatHistories[currentRoom] = Array.from(messages.children)
        .map(element => element.cloneNode(true));
}

function restoreChat(roomId) {
    messages.innerHTML = "";

    const savedMessages = chatHistories[roomId] || [];

    savedMessages.forEach(element => {
        messages.appendChild(element);
    });

    messages.scrollTop = messages.scrollHeight;
}

    // Socket connection events
    socket.on("connect", () => {
        console.log("Connected to ChatterBox server!");

        // Rejoin selected room after reconnection
        if (currentRoom) {
            socket.emit("join_room", currentRoom);
        }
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

    // Load registered users
    async function loadUsers() {
        try {
            const response = await fetch("/api/users", {
                method: "GET",
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to load users");
            }

            allUsers = result.data;
            displayUsers(allUsers);

        } catch (error) {
            console.error("Load Users Error:", error);
            contactList.textContent = "Unable to load users.";
        }
    }

    // Display users in sidebar
    function displayUsers(users) {
        contactList.innerHTML = "";

        if (users.length === 0) {
            contactList.textContent = "No other registered users found.";
            return;
        }

        users.forEach((contact) => {
            const contactDiv = document.createElement("div");
            contactDiv.classList.add("contact");

            contactDiv.dataset.userId = contact.id;

            if (
                selectedUser &&
                Number(selectedUser.id) === Number(contact.id)
            ) {
                contactDiv.classList.add("active");
            }

            const avatar = document.createElement("div");
            avatar.classList.add("contact-avatar");
            avatar.textContent = contact.name.charAt(0).toUpperCase();

            const info = document.createElement("div");
            info.classList.add("contact-info");

            const name = document.createElement("h3");
            name.textContent = contact.name;

            const status = document.createElement("p");
            status.textContent = "Registered user";

            info.appendChild(name);
            info.appendChild(status);

            contactDiv.appendChild(avatar);
            contactDiv.appendChild(info);

            // Select contact
            contactDiv.addEventListener("click", () => {
                selectUser(contact);
            });

            contactList.appendChild(contactDiv);
        });
    }

    // Select a user and join personal chat room
    function selectUser(contact) {
        saveCurrentChat();
        selectedUser = contact;

        currentRoom = generateRoomId(user.id, contact.id);

        selectedUserName.textContent = contact.name;
        selectedUserAvatar.textContent =
            contact.name.charAt(0).toUpperCase();

        selectedUserStatus.textContent = "Personal chat";

        restoreChat(currentRoom);

        messageInput.disabled = false;
        messageInput.placeholder = `Message ${contact.name}...`;
        sendButton.disabled = false;

        // Update active contact
        displayUsers(allUsers);

        if (socket.connected) {
            socket.emit("join_room", currentRoom);
        }

        console.log("Joined personal chat:", currentRoom);
    }

    // Receive personal messages
   // Load previous messages when a chat is opened
socket.on("chat_history", (history) => {
    messages.innerHTML = "";

    history.forEach((msg) => {
        addMessage(
            msg.message,
            msg.created_at,
            msg.sender_id,
            msg.sender_name
        );
    });

    messages.scrollTop = messages.scrollHeight;
});

// Display newly received messages
socket.on("new_message", (msg) => {
    if (!selectedUser || !currentRoom) return;

    const senderName =
        Number(msg.sender_id) === Number(user.id)
            ? user.name
            : msg.sender_name;

    addMessage(
        msg.message,
        msg.created_at,
        msg.sender_id,
        senderName
    );
});
    // Existing group chat message listener
    socket.on("receiveMessage", (msg) => {
        console.log("Group message received:", msg);
    });

    // Send personal message
    messageForm.addEventListener("submit", (event) => {
        event.preventDefault();

        const text = messageInput.value.trim();

        if (!text || !selectedUser || !currentRoom) {
            return;
        }

        if (!socket.connected) {
            alert("Not connected to server. Please try again.");
            return;
        }

        socket.emit("new_message", {
            roomId: currentRoom,
            message: text
        });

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

    // Search registered users
    searchUsers.addEventListener("input", () => {
        const searchValue = searchUsers.value.toLowerCase();

        const filteredUsers = allUsers.filter((contact) =>
            contact.name.toLowerCase().includes(searchValue)
        );

        displayUsers(filteredUsers);
    });

    // Load users when page opens
    loadUsers();
}
