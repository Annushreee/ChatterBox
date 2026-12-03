
const express = require("express");
const router = express.Router();

const {
    getUsers,
    verifyEmail
} = require("../controllers/userController");

const authMiddleware = require("../middleware/authMiddleware");

// Get all registered users
router.get("/", authMiddleware, getUsers);

// Verify email before joining a chat room
router.post("/verify-email", authMiddleware, verifyEmail);

module.exports = router;