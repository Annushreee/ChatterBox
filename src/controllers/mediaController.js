
const { PutObjectCommand, GetObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const crypto = require("crypto");
const path = require("path");

const db = require("../config/db");
const s3 = require("../config/s3");

const uploadMedia = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please select a file"
            });
        }

        const groupId = Number(req.body.groupId);

        if (!Number.isInteger(groupId) || groupId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Valid groupId is required"
            });
        }

        // Verify group membership
        const [members] = await db.execute(
            `SELECT id FROM group_members
             WHERE group_id = ? AND user_id = ?`,
            [groupId, req.user.id]
        );

        if (members.length === 0) {
            return res.status(403).json({
                success: false,
                message: "You are not a member of this group"
            });
        }

        const file = req.file;

        const extension = path.extname(file.originalname);
        const fileName = `${crypto.randomUUID()}${extension}`;
        const key = `chat-media/${fileName}`;

        // Upload file to S3
        const command = new PutObjectCommand({
            Bucket: process.env.AWS_S3_BUCKET_NAME,
            Key: key,
            Body: file.buffer,
            ContentType: file.mimetype
        });

        await s3.send(command);

        // Save media message in MySQL
        const [result] = await db.execute(
            `INSERT INTO group_messages
             (group_id, sender_id, message, media_key, file_name, file_type, file_size)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                groupId,
                req.user.id,
                "",
                key,
                file.originalname,
                file.mimetype,
                file.size
            ]
        );

        // Generate secure viewing URL
        const getCommand = new GetObjectCommand({
            Bucket: process.env.AWS_S3_BUCKET_NAME,
            Key: key
        });

        const fileUrl = await getSignedUrl(s3, getCommand, {
            expiresIn: 3600
        });

        // Get sender name
        const [users] = await db.execute(
            "SELECT name FROM users WHERE id = ?",
            [req.user.id]
        );

        const newMessage = {
            id: result.insertId,
            group_id: groupId,
            sender_id: req.user.id,
            sender_name: users[0].name,
            message: "",
            media_key: key,
            file_name: file.originalname,
            file_type: file.mimetype,
            file_size: file.size,
            file_url: fileUrl,
            created_at: new Date()
        };

       const io = req.app.locals.io;

if (!io) {
    throw new Error("Socket.IO instance is not available");
}

io.to(`group_${groupId}`).emit("group_message", newMessage);

        return res.status(200).json({
            success: true,
            message: "Media uploaded and shared successfully",
            data: newMessage
        });

    } catch (error) {
        console.error("Media Upload Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to upload and share media"
        });
    }
};

module.exports = { uploadMedia };
