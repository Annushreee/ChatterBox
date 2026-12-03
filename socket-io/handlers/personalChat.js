const db = require("../../src/config/db");

// Generate a consistent room ID using sorted email addresses
function generateRoomId(email1, email2) {
    const emails = [email1.toLowerCase(), email2.toLowerCase()].sort();
    return `private_${emails[0]}_${emails[1]}`;
}

const personalChatHandler = (io, socket) => {

    // Join personal chat room
    socket.on("join_room", async (data) => {
        try {
            const { roomId, receiverEmail } = data || {};

            if (
                typeof roomId !== "string" ||
                typeof receiverEmail !== "string"
            ) {
                return;
            }

            const senderEmail = socket.user.email;

            if (!senderEmail) {
                return;
            }

            // Verify receiver exists in database
            const [users] = await db.execute(
                `SELECT id, name, email
                 FROM users
                 WHERE email = ?`,
                [receiverEmail.trim().toLowerCase()]
            );

            if (users.length === 0) {
                socket.emit("messageError", {
                    message: "User not found"
                });
                return;
            }

            const receiver = users[0];

            // Prevent chatting with yourself
            if (Number(receiver.id) === Number(socket.user.id)) {
                return;
            }

            // Verify room ID matches both users' emails
            const expectedRoomId = generateRoomId(
                senderEmail,
                receiver.email
            );

            if (roomId !== expectedRoomId) {
                return;
            }

            // Leave previous personal room
            if (socket.data.personalRoom) {
                socket.leave(socket.data.personalRoom);
            }

            // Join new room
            socket.join(roomId);

            socket.data.personalRoom = roomId;
            socket.data.receiverId = receiver.id;

            console.log(
                `User ${socket.user.id} joined room ${roomId}`
            );

            // Fetch previous messages
            const [history] = await db.execute(
                `SELECT pm.id, pm.sender_id, pm.receiver_id,
                        pm.message, pm.created_at,
                        u.name AS sender_name
                 FROM personal_messages pm
                 JOIN users u ON pm.sender_id = u.id
                 WHERE
                    (pm.sender_id = ? AND pm.receiver_id = ?)
                    OR
                    (pm.sender_id = ? AND pm.receiver_id = ?)
                 ORDER BY pm.created_at ASC, pm.id ASC`,
                [
                    socket.user.id,
                    receiver.id,
                    receiver.id,
                    socket.user.id
                ]
            );

            socket.emit("chat_history", history);

        } catch (error) {
            console.error("Join Room Error:", error);
        }
    });

    // Send personal message
    socket.on("new_message", async (data) => {
        try {
            if (!data || typeof data.message !== "string") {
                return;
            }

            const message = data.message.trim();

            if (
                !message ||
                !socket.data.personalRoom ||
                data.roomId !== socket.data.personalRoom
            ) {
                return;
            }

            const senderId = Number(socket.user.id);
            const receiverId = Number(socket.data.receiverId);

            // Save message in database
            const [result] = await db.execute(
                `INSERT INTO personal_messages
                 (sender_id, receiver_id, message)
                 VALUES (?, ?, ?)`,
                [senderId, receiverId, message]
            );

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

            // Send only to users in this room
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