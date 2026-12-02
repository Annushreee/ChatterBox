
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
