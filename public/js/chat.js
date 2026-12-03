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

    currentUserAvatar.textContent = user.name.charAt(0).toUpperCase();

    let allUsers = [];
    let selectedUser = null;
    let currentRoom = null;

    // Connect to Socket.IO
    const socket = io("http://localhost:3000", {
        auth: {
            token: token
        }
    });

    // Generate unique room ID for two users
    // Generate the same room ID regardless of who starts the chat
function generateRoomId(email1, email2) {
    const emails = [email1.toLowerCase(), email2.toLowerCase()]
        .sort();

    return `private_${emails[0]}_${emails[1]}`;
}

    // Format timestamp
    function formatTime(dateValue) {
        return new Date(dateValue).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    // Display a message
    function addMessage(text, timestamp, senderId, senderName) {
        const message = document.createElement("div");

        const messageType =
            Number(senderId) === Number(user.id) ? "sent" : "received";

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

    // Socket connection events
    socket.on("connect", () => {
        console.log("Connected to ChatterBox server!");

        // Rejoin selected room after reconnection
       if (currentRoom && selectedUser) {
    socket.emit("join_room", {
        roomId: currentRoom,
        receiverEmail: selectedUser.email
    });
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
            contactList.textContent = "No matching users found.";
            return;
        }

        users.forEach((contact) => {
            const contactDiv = document.createElement("div");
            contactDiv.classList.add("contact");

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

            const email = document.createElement("p");
            email.textContent = contact.email;

            info.appendChild(name);
            info.appendChild(email);

            contactDiv.appendChild(avatar);
            contactDiv.appendChild(info);

            contactDiv.addEventListener("click", () => {
                selectUser(contact);
            });

            contactList.appendChild(contactDiv);
        });
    }

    // Select user and join personal chat room
    function selectUser(contact) {
        selectedUser = contact;
        currentRoom = generateRoomId(user.email, contact.email);

        selectedUserName.textContent = contact.name;
        selectedUserAvatar.textContent =
            contact.name.charAt(0).toUpperCase();

        selectedUserStatus.textContent = "Personal chat";

        messages.innerHTML = "";

        messageInput.disabled = false;
        messageInput.placeholder = `Message ${contact.name}...`;
        sendButton.disabled = false;

        displayUsers(
            allUsers.filter((item) =>
                item.name.toLowerCase().includes(searchUsers.value.trim().toLowerCase()) ||
                item.email.toLowerCase().includes(searchUsers.value.trim().toLowerCase())
            )
        );

        if (socket.connected) {
    socket.emit("join_room", {
        roomId: currentRoom,
        receiverEmail: contact.email
    });
}

        console.log("Joined personal chat:", currentRoom);
    }

    // Load previous messages from MySQL
    socket.on("chat_history", (history) => {
        if (!selectedUser || !currentRoom) return;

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

    // Receive new personal messages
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

    // Handle message errors
    socket.on("messageError", (error) => {
        alert(error.message);
    });

    // Existing group chat listener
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

    // Search registered users by email
searchUsers.addEventListener("input", () => {
    const searchValue = searchUsers.value.trim().toLowerCase();

    const filteredUsers = allUsers.filter((contact) =>
        contact.email.toLowerCase().includes(searchValue)
    );

    displayUsers(filteredUsers);
});

// Verify entered email before joining a chat
searchUsers.addEventListener("keydown", async (event) => {
    if (event.key !== "Enter") return;

    event.preventDefault();

    const email = searchUsers.value.trim().toLowerCase();

    if (!email) {
        alert("Please enter an email address");
        return;
    }

    try {
        const response = await fetch("/api/users/verify-email", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({ email })
        });

        const result = await response.json();

        if (!response.ok) {
            alert(result.message || "User not found");
            return;
        }

        // Join chat only after successful email verification
        selectUser(result.data);

    } catch (error) {
        console.error("Email Verification Error:", error);
        alert("Unable to verify email. Please try again.");
    }
});
    // Load users when page opens
    loadUsers();
}