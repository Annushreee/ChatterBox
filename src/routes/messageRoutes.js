
const express = require("express");
const router = express.Router();

const { sendMessage } = require("../controllers/messageController");
const authMiddleware = require("../middleware/authMiddleware");

// POST API to send a message
router.post("/send", authMiddleware, sendMessage);

module.exports = router;
