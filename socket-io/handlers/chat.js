
const db = require("../../src/config/db");

const chatHandler = (io, socket) => {

    socket.on("sendMessage", async (messageText) => {
        try {
            if (
                typeof messageText !== "string" ||
                !messageText.trim()
            ) {
                return;
            }

            const senderId = socket.user.id;

            const [result] = await db.execute(
                "INSERT INTO messages (sender_id, message) VALUES (?, ?)",
                [senderId, messageText.trim()]
            );

            const [users] = await db.execute(
                "SELECT name FROM users WHERE id = ?",
                [senderId]
            );

            const newMessage = {
                id: result.insertId,
                sender_id: senderId,
                sender_name: users[0].name,
                message: messageText.trim(),
                created_at: new Date()
            };

            io.emit("receiveMessage", newMessage);

        } catch (error) {
            console.error("Socket Message Error:", error);

            socket.emit("messageError", {
                message: "Failed to send message"
            });
        }
    });

};

module.exports = chatHandler;
