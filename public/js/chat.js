
const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageInput");
const messages = document.getElementById("messages");
const sendButton = messageForm.querySelector(".send-btn");
const mediaInput = document.getElementById("mediaInput");
const attachBtn = document.getElementById("attachBtn");
const filePreview = document.getElementById("filePreview");

const contactList = document.getElementById("contactList");
const searchUsers = document.getElementById("searchUsers");
const groupList = document.getElementById("groupList");
const createGroupBtn = document.getElementById("createGroupBtn");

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

    let allGroups = [];
    let selectedGroup = null;
    let selectedChatType = null;

    // Connect to Socket.IO
    const socket = io("http://localhost:3000", {
        auth: {
            token: token
        }
    });

    // Generate unique room ID for two users
    function generateRoomId(email1, email2) {
        const emails = [email1.toLowerCase(), email2.toLowerCase()].sort();
        return `private_${emails[0]}_${emails[1]}`;
    }

    // Format timestamp
    function formatTime(dateValue) {
        return new Date(dateValue).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    // Display text and media messages
    function addMessage(text, timestamp, senderId, senderName, media = null) {
        const message = document.createElement("div");

        const messageType =
            Number(senderId) === Number(user.id) ? "sent" : "received";

        message.classList.add("message", messageType);

        const bubble = document.createElement("div");
        bubble.classList.add("message-bubble");

        const name = document.createElement("span");
        name.classList.add("sender-name");
        name.textContent = senderName || "Unknown User";

        bubble.appendChild(name);

        // Display text if available
        if (text) {
            const paragraph = document.createElement("p");
            paragraph.textContent = text;
            bubble.appendChild(paragraph);
        }

        // Display media if available
        if (media && media.file_url) {
            if (media.file_type?.startsWith("image/")) {
                const image = document.createElement("img");
                image.src = media.file_url;
                image.alt = media.file_name || "Shared image";
                image.classList.add("chat-media");
                image.loading = "lazy";
                bubble.appendChild(image);

            } else if (media.file_type?.startsWith("video/")) {
                const video = document.createElement("video");
                video.src = media.file_url;
                video.controls = true;
                video.classList.add("chat-media");
                bubble.appendChild(video);

            } else {
                const link = document.createElement("a");
                link.href = media.file_url;
                link.textContent = `📎 ${media.file_name || "Download file"}`;
                link.target = "_blank";
                link.rel = "noopener noreferrer";
                link.classList.add("file-link");
                bubble.appendChild(link);
            }
        }

        const time = document.createElement("span");
        time.classList.add("message-time");
        time.textContent = formatTime(timestamp);

        bubble.appendChild(time);
        message.appendChild(bubble);
        messages.appendChild(message);

        messages.scrollTop = messages.scrollHeight;
    }

    // Open file selector
    attachBtn.addEventListener("click", () => {
        if (selectedChatType !== "group" || !selectedGroup) {
            alert("File sharing is currently available only in group chats.");
            return;
        }

        mediaInput.click();
    });

    // Handle selected file
    mediaInput.addEventListener("change", () => {
        const file = mediaInput.files[0];

        if (!file) return;

        if (file.size > 50 * 1024 * 1024) {
            alert("File size cannot exceed 50 MB.");
            mediaInput.value = "";
            return;
        }

        filePreview.hidden = false;
        filePreview.textContent = `Selected: ${file.name}`;

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.textContent = "✕";

        removeButton.addEventListener("click", () => {
            mediaInput.value = "";
            filePreview.innerHTML = "";
            filePreview.hidden = true;
        });

        filePreview.appendChild(removeButton);
    });

    // Socket connection
    socket.on("connect", () => {
        if (selectedChatType === "group" && selectedGroup) {
            socket.emit("join_group", {
                groupId: selectedGroup.id
            });
        } else if (
            selectedChatType === "personal" &&
            currentRoom &&
            selectedUser
        ) {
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

    // Load groups
    async function loadGroups() {
        try {
            const response = await fetch("/api/groups", {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to load groups");
            }

            allGroups = result.data;
            displayGroups(allGroups);

        } catch (error) {
            console.error("Load Groups Error:", error);
        }
    }

    // Display groups
    function displayGroups(groups) {
        groupList.innerHTML = "";

        if (groups.length === 0) {
            groupList.innerHTML = '<p class="loading-text">No groups yet</p>';
            return;
        }

        groups.forEach(group => {
            const groupItem = document.createElement("div");
            groupItem.classList.add("group-item");

            if (
                selectedGroup &&
                Number(selectedGroup.id) === Number(group.id)
            ) {
                groupItem.classList.add("active");
            }

            const groupName = document.createElement("h4");
            groupName.textContent = group.group_name;

            groupItem.appendChild(groupName);

            groupItem.addEventListener("click", () => {
                selectGroup(group);
            });

            groupList.appendChild(groupItem);
        });
    }

    // Create a new group
    createGroupBtn.addEventListener("click", async () => {
        const groupName = prompt("Enter group name:");

        if (!groupName || !groupName.trim()) {
            return;
        }

        try {
            const response = await fetch("/api/groups", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    groupName: groupName.trim()
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to create group");
            }

            alert("Group created successfully!");

            const memberEmails = prompt(
                "Enter member emails separated by commas:"
            );

            if (memberEmails && memberEmails.trim()) {
                const emails = memberEmails
                    .split(",")
                    .map(email => email.trim().toLowerCase())
                    .filter(Boolean);

                const userIds = [...new Set(
                    emails
                        .map(email =>
                            allUsers.find(
                                user => user.email.toLowerCase() === email
                            )?.id
                        )
                        .filter(Boolean)
                )];

                if (userIds.length > 0) {
                    const memberResponse = await fetch(
                        `/api/groups/${result.data.groupId}/members`,
                        {
                            method: "POST",
                            headers: {
                                "Content-Type": "application/json",
                                Authorization: `Bearer ${token}`
                            },
                            body: JSON.stringify({ userIds })
                        }
                    );

                    const memberResult = await memberResponse.json();

                    if (!memberResponse.ok) {
                        throw new Error(
                            memberResult.message || "Failed to add members"
                        );
                    }
                } else {
                    alert("No matching registered users found.");
                }
            }

            await loadGroups();

            const newGroup = allGroups.find(
                group => Number(group.id) === Number(result.data.groupId)
            );

            if (newGroup) {
                selectGroup(newGroup);
            }

        } catch (error) {
            console.error("Create Group Error:", error);
            alert(error.message);
        }
    });

    // Load registered users
    async function loadUsers() {
        try {
            const response = await fetch("/api/users", {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`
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

        users.forEach(contact => {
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

    // Select a group
    function selectGroup(group) {
        selectedChatType = "group";
        selectedGroup = group;
        selectedUser = null;
        currentRoom = null;

        attachBtn.disabled = false;

        selectedUserName.textContent = group.group_name;
        selectedUserAvatar.textContent =
            group.group_name.charAt(0).toUpperCase();
        selectedUserStatus.textContent = "Group Chat";

        messages.innerHTML = "";
        messageInput.disabled = false;
        messageInput.placeholder = `Message ${group.group_name}...`;
        sendButton.disabled = false;

        displayGroups(allGroups);
        displayUsers(allUsers);

        if (socket.connected) {
            socket.emit("join_group", {
                groupId: group.id
            });
        }
    }

    // Select a personal chat
    function selectUser(contact) {
        selectedChatType = "personal";
        selectedGroup = null;
        selectedUser = contact;
        attachBtn.disabled = true;

        mediaInput.value = "";
        filePreview.innerHTML = "";
        filePreview.hidden = true;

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
            allUsers.filter(item =>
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

    // Load previous personal messages
    socket.on("chat_history", history => {
        if (
            selectedChatType !== "personal" ||
            !selectedUser ||
            !currentRoom
        ) {
            return;
        }

        messages.innerHTML = "";

        history.forEach(msg => {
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
    socket.on("new_message", msg => {
        if (
            selectedChatType !== "personal" ||
            !selectedUser ||
            !currentRoom
        ) {
            return;
        }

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

    // Receive previous group messages (active + archived)
    socket.on("group_history", ({ groupId, messages: history }) => {
        if (
            selectedChatType !== "group" ||
            Number(selectedGroup?.id) !== Number(groupId)
        ) {
            return;
        }

        messages.innerHTML = "";

        history.forEach(msg => {
            addMessage(
                msg.message,
                msg.created_at,
                msg.sender_id,
                msg.sender_name,
                msg
            );
        });

        messages.scrollTop = messages.scrollHeight;
    });

    // Receive new group messages
    socket.on("group_message", msg => {
        if (
            selectedChatType !== "group" ||
            Number(selectedGroup?.id) !== Number(msg.group_id)
        ) {
            return;
        }

        addMessage(
            msg.message,
            msg.created_at,
            msg.sender_id,
            msg.sender_name,
            msg
        );
    });

    // Handle group errors
    socket.on("groupError", error => {
        alert(error.message);
    });

    // Handle message errors
    socket.on("messageError", error => {
        alert(error.message);
    });

    // Existing receiveMessage listener
    socket.on("receiveMessage", msg => {
        console.log("Group message received:", msg);
    });

    // Send personal or group messages and upload media
    messageForm.addEventListener("submit", async event => {
        event.preventDefault();

        const text = messageInput.value.trim();
        const file = mediaInput.files[0];

        if (!text && !file) return;

        if (!socket.connected) {
            alert("Not connected to server. Please try again.");
            return;
        }

        if (!selectedChatType) {
            alert("Please select a chat first.");
            return;
        }

        // Upload media to S3 (group chats only)
        if (file) {
            if (selectedChatType !== "group" || !selectedGroup) {
                alert("File sharing is currently available only in group chats.");
                return;
            }

            try {
                const formData = new FormData();

                formData.append("media", file);
                formData.append("groupId", selectedGroup.id);

                const response = await fetch("/api/media/upload", {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    body: formData
                });

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(result.message || "Media upload failed");
                }

                mediaInput.value = "";
                filePreview.innerHTML = "";
                filePreview.hidden = true;

            } catch (error) {
                console.error("Media Upload Error:", error);
                alert(error.message);
                return;
            }
        }

        // Send text message if entered
        if (text) {
            if (selectedChatType === "group" && selectedGroup) {
                socket.emit("send_group_message", {
                    groupId: selectedGroup.id,
                    message: text
                });

            } else if (
                selectedChatType === "personal" &&
                selectedUser &&
                currentRoom
            ) {
                socket.emit("new_message", {
                    roomId: currentRoom,
                    message: text
                });
            }
        }

        messageInput.value = "";
        messageInput.style.height = "45px";
    });

    // Enter sends; Shift + Enter creates a new line
    messageInput.addEventListener("keydown", event => {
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

        const filteredUsers = allUsers.filter(contact =>
            contact.email.toLowerCase().includes(searchValue)
        );

        displayUsers(filteredUsers);
    });

    // Verify entered email before joining a chat
    searchUsers.addEventListener("keydown", async event => {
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
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ email })
            });

            const result = await response.json();

            if (!response.ok) {
                alert(result.message || "User not found");
                return;
            }

            selectUser(result.data);

        } catch (error) {
            console.error("Email Verification Error:", error);
            alert("Unable to verify email. Please try again.");
        }
    });

    // Load users and groups when page opens
    loadUsers();
    loadGroups();
}
