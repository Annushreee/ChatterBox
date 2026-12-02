const db = require("../../src/config/db");

const personalChatHandler = (io, socket) => {

    // Join personal chat room
    socket.on("join_room", async (roomId) => {
        try {
            if (typeof roomId !== "string") return;

            // Validate room ID and extract both user IDs
            const match = roomId.match(/^private_(\d+)_(\d+)$/);

            if (!match) return;

            const user1 = Number(match[1]);
            const user2 = Number(match[2]);
            const currentUserId = Number(socket.user.id);

            if (
                user1 === user2 ||
                ![user1, user2].includes(currentUserId)
            ) {
                return;
            }

            const receiverId =
                user1 === currentUserId ? user2 : user1;

            // Leave previous personal chat room
            if (socket.data.personalRoom) {
                socket.leave(socket.data.personalRoom);
            }

            socket.join(roomId);
            socket.data.personalRoom = roomId;
            socket.data.receiverId = receiverId;

            // Fetch previous messages from MySQL
            const [history] = await db.execute(
                `SELECT pm.id, pm.sender_id, pm.receiver_id,
                        pm.message, pm.created_at, u.name AS sender_name
                 FROM personal_messages pm
                 JOIN users u ON pm.sender_id = u.id
                 WHERE
                    (pm.sender_id = ? AND pm.receiver_id = ?)
                    OR
                    (pm.sender_id = ? AND pm.receiver_id = ?)
                 ORDER BY pm.created_at ASC, pm.id ASC`,
                [currentUserId, receiverId, receiverId, currentUserId]
            );

            // Send previous messages only to the user who joined
            socket.emit("chat_history", history);

            console.log(`User ${currentUserId} joined ${roomId}`);

        } catch (error) {
            console.error("Join Room Error:", error);
        }
    });

    // Send and save personal message
    socket.on("new_message", async (data) => {
        try {
            if (!data || typeof data.message !== "string") return;

            const message = data.message.trim();

            if (
                !message ||
                !socket.data.personalRoom ||
                data.roomId !== socket.data.personalRoom
            ) {
                return;
            }

            const senderId = Number(socket.user.id);
            const receiverId = socket.data.receiverId;

            // Save message in MySQL
            const [result] = await db.execute(
                `INSERT INTO personal_messages
                 (sender_id, receiver_id, message)
                 VALUES (?, ?, ?)`,
                [senderId, receiverId, message]
            );

            // Get sender name
            const [users] = await db.execute(
                "SELECT name FROM users WHERE id = ?",
                [senderId]
            );

            const newMessage = {
                id: result.insertId,
                sender_id: senderId,
                receiver_id: receiverId,
                sender_name: users[0].name,
                message,
                created_at: new Date()
            };

            // Send message to both users in the room
            io.to(socket.data.personalRoom).emit(
                "new_message",
                newMessage
            );

        } catch (error) {
            console.error("Personal Message Error:", error);
            socket.emit("messageError", {
                message: "Failed to send message"
            });
        }
    });

};

module.exports = personalChatHandler;