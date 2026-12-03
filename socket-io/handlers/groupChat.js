
const db = require("../../src/config/db");

const groupChatHandler = (io, socket) => {

    // Join a group room
    socket.on("join_group", async ({ groupId } = {}) => {
        try {
            const id = Number(groupId);

            if (!Number.isInteger(id) || id <= 0) return;

            // Verify that the user belongs to this group
            const [members] = await db.execute(
                `SELECT id FROM group_members
                 WHERE group_id = ? AND user_id = ?`,
                [id, socket.user.id]
            );

            if (members.length === 0) {
                socket.emit("groupError", {
                    message: "You are not a member of this group"
                });
                return;
            }

            const roomId = `group_${id}`;

            // Leave previous group room
            if (socket.data.groupRoom) {
                socket.leave(socket.data.groupRoom);
            }

            socket.join(roomId);
            socket.data.groupRoom = roomId;
            socket.data.groupId = id;

            // Fetch previous group messages
            const [history] = await db.execute(
                `SELECT gm.id, gm.group_id, gm.sender_id,
                        gm.message, gm.created_at,
                        u.name AS sender_name
                 FROM group_messages gm
                 JOIN users u ON gm.sender_id = u.id
                 WHERE gm.group_id = ?
                 ORDER BY gm.created_at ASC, gm.id ASC`,
                [id]
            );

            socket.emit("group_history", {
                groupId: id,
                messages: history
            });

        } catch (error) {
            console.error("Join Group Error:", error);
        }
    });

    // Send a group message
    socket.on("send_group_message", async ({ groupId, message } = {}) => {
        try {
            const id = Number(groupId);
            const text = typeof message === "string" ? message.trim() : "";

            if (
                !Number.isInteger(id) ||
                id <= 0 ||
                !text ||
                text.length > 5000 ||
                socket.data.groupId !== id
            ) {
                return;
            }

            // Verify membership before saving
            const [members] = await db.execute(
                `SELECT id FROM group_members
                 WHERE group_id = ? AND user_id = ?`,
                [id, socket.user.id]
            );

            if (members.length === 0) return;

            // Save message in MySQL
            const [result] = await db.execute(
                `INSERT INTO group_messages
                 (group_id, sender_id, message)
                 VALUES (?, ?, ?)`,
                [id, socket.user.id, text]
            );

            const [users] = await db.execute(
                "SELECT name FROM users WHERE id = ?",
                [socket.user.id]
            );

            const newMessage = {
                id: result.insertId,
                group_id: id,
                sender_id: socket.user.id,
                sender_name: users[0].name,
                message: text,
                created_at: new Date()
            };

            // Broadcast to all members in this group room
            io.to(`group_${id}`).emit("group_message", newMessage);

        } catch (error) {
            console.error("Send Group Message Error:", error);

            socket.emit("groupError", {
                message: "Failed to send group message"
            });
        }
    });
};

module.exports = groupChatHandler;
