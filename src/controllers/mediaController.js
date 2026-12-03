const { PutObjectCommand } = require("@aws-sdk/client-s3");
const crypto = require("crypto");
const path = require("path");

const s3 = require("../config/s3");

const uploadMedia = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please select a file"
            });
        }

        const file = req.file;

        const fileExtension = path.extname(file.originalname);
        const fileName = `${crypto.randomUUID()}${fileExtension}`;

        const key = `chat-media/${fileName}`;

        const command = new PutObjectCommand({
            Bucket: process.env.AWS_S3_BUCKET_NAME,
            Key: key,
            Body: file.buffer,
            ContentType: file.mimetype
        });

        await s3.send(command);

        const fileUrl =
            `https://${process.env.AWS_S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;

        return res.status(200).json({
            success: true,
            message: "Media uploaded successfully",
            data: {
                fileName: file.originalname,
                fileUrl,
                fileType: file.mimetype,
                fileSize: file.size
            }
        });

    } catch (error) {
        console.error("Media Upload Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to upload media"
        });
    }
};

module.exports = { uploadMedia };