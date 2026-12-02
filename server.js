
const http = require("http");
const { Server } = require("socket.io");
const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config();

const db = require("./src/config/db");

const authRoutes = require("./src/routes/authRoutes");
const messageRoutes = require("./src/routes/messageRoutes");

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

const jwt = require("jsonwebtoken");

// Authenticate Socket.IO connections
io.use((socket, next) => {
    try {
        const token = socket.handshake.auth.token;

        if (!token) {
            return next(new Error("Authentication token required"));
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        socket.user = decoded;

        next();

    } catch (error) {
        next(new Error("Invalid or expired token"));
    }
});


io.on("connection", (socket) => {
    console.log(`User ${socket.user.id} connected`);

    socket.on("sendMessage", async (messageText) => {
        try {
            if (
                typeof messageText !== "string" ||
                !messageText.trim()
            ) {
                return;
            }

            const senderId = socket.user.id;

            // Save message in MySQL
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

            // Send message to all connected users
            io.emit("receiveMessage", newMessage);

        } catch (error) {
            console.error("Socket Message Error:", error);

            socket.emit("messageError", {
                message: "Failed to send message"
            });
        }
    });

    socket.on("disconnect", () => {
        console.log(`User ${socket.user.id} disconnected`);
    });
});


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
app.use("/api/auth", authRoutes);
app.use("/api/messages", messageRoutes);

// Start server
const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
