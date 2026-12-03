
const { GetObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");

const s3 = require("../../src/config/s3");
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
            
// Fetch active and archived group messages
console.log("Fetching history for group ID:", id);
const [history] = await db.execute(
    `SELECT
        combined.id,
        combined.group_id,
        combined.sender_id,
        combined.message,
        combined.created_at,
        combined.media_key,
        combined.file_name,
        combined.file_type,
        combined.file_size,
        u.name AS sender_name
     FROM (
        SELECT id, group_id, sender_id, message, created_at,
               media_key, file_name, file_type, file_size
        FROM group_messages
        WHERE group_id = ?

        UNION ALL

        SELECT id, group_id, sender_id, message, created_at,
               media_key, file_name, file_type, file_size
        FROM archived_group_messages
        WHERE group_id = ?
     ) AS combined
     JOIN users u ON combined.sender_id = u.id
     ORDER BY combined.created_at ASC, combined.id ASC`,
    [id, id]
);

            // Generate secure URLs for media messages
            for (const message of history) {
                if (message.media_key) {
                    const command = new GetObjectCommand({
                        Bucket: process.env.AWS_S3_BUCKET_NAME,
                        Key: message.media_key
                    });

                    message.file_url = await getSignedUrl(
                        s3,
                        command,
                        { expiresIn: 3600 }
                    );
                }
            }

            // Send history after URLs are generated
            socket.emit("group_history", {
        
                groupId: id,
                messages: history
            });
console.log("Group history sent:", history);
console.log("Fetched group history:", history);
        } catch (error) {
            console.error("Join Group Error:", error);

            socket.emit("groupError", {
                message: "Failed to load group messages"
            });
        }
    });


    // Send a group text message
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
