
const http = require("http");
const express = require("express");
const cors = require("cors");
const path = require("path");
const cron = require("node-cron");
const aiRoutes = require("./src/routes/aiRoutes");
const archiveMessages = require("./src/jobs/archiveMessages");

require("dotenv").config();

const db = require("./src/config/db");

const authRoutes = require("./src/routes/authRoutes");
const userRoutes = require("./src/routes/userRoutes");
const messageRoutes = require("./src/routes/messageRoutes");
const groupRoutes = require("./src/routes/groupRoutes");
const mediaRoutes = require("./src/routes/mediaRoutes");

const initializeSocket = require("./socket-io");

const app = express();
const server = http.createServer(app);

// Initialize Socket.IO
const io = initializeSocket(server);
app.locals.io= io; // Make io accessible in routes via req.app.get('io')

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve frontend files
app.use(express.static(path.join(__dirname, "public")));

// Database connection
db.getConnection()
    .then(connection => {
        console.log("MySQL Database Connected Successfully!");
        connection.release();
    })
    .catch(error => {
        console.error("Database Connection Failed:", error.message);
    });

// Test route
app.get("/", (req, res) => {
    res.redirect("/login.html");
});

// API routes
app.use("/api/groups", groupRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/users", userRoutes);
app.use("/api/media", mediaRoutes);
app.use("/api/ai", aiRoutes);
app.get("/api/media/test-direct", (req, res) => {
    res.json({
        success: true,
        message: "Server.js route is working!"
    });
});
// Start server
const PORT = process.env.PORT || 3000;
// Run message archiving every day at midnight IST
cron.schedule("0 0 * * *", async () => {
    console.log("Starting daily message archiving...");

    try {
        await archiveMessages();
        console.log("Daily message archiving completed.");
    } catch (error) {
        console.error("Scheduled archiving failed:", error);
    }
}, {
    timezone: "Asia/Kolkata"
});