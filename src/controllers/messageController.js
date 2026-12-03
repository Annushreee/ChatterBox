
const db = require("../config/db");

// Send and save a message
exports.sendMessage = async (req, res) => {
    try {
        const { message } = req.body;

        // Validate message
        if (!message || !message.trim()) {
            return res.status(400).json({
                success: false,
                message: "Message cannot be empty"
            });
        }

        // Get sender ID from verified JWT token
        const senderId = req.user.id;

        // Insert message into database
        const [result] = await db.execute(
            "INSERT INTO messages (sender_id, message) VALUES (?, ?)",
            [senderId, message.trim()]
        );

        // Return saved message details
        res.status(201).json({
            success: true,
            message: "Message sent successfully",
            data: {
                id: result.insertId,
                sender_id: senderId,
                message: message.trim(),
                created_at: new Date()
            }
        });

    } catch (error) {
        console.error("Send Message Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to send message"
        });
    }
};


exports.getMessages = async (req, res) => {
    try {
        const [messages] = await db.execute(`
            SELECT
                combined.id,
                combined.sender_id,
                users.name AS sender_name,
                combined.message,
                combined.created_at
            FROM (
                SELECT id, sender_id, message, created_at
                FROM messages

                UNION ALL

                SELECT id, sender_id, message, created_at
                FROM archived_messages
            ) AS combined
            JOIN users ON combined.sender_id = users.id
            ORDER BY combined.created_at ASC
        `);

        res.status(200).json({
            success: true,
            message: "Messages fetched successfully",
            data: messages
        });

    } catch (error) {
        console.error("Get Messages Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch messages"
        });
    }
};
