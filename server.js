
const express = require("express");
const cors = require("cors");
const path = require("path");

require("dotenv").config();

const db = require("./src/config/db");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve frontend files
app.use(express.static(path.join(__dirname, "public")));

// Test database connection
db.getConnection()
    .then((connection) => {
        console.log("MySQL Database Connected Successfully!");
        connection.release();
    })
    .catch((error) => {
        console.error("Database Connection Failed:", error.message);
    });

// Test route
app.get("/", (req, res) => {
    res.send("ChatterBox Server is Running!");
});

// Start server
const PORT = process.env.PORT || 3000;

const authRoutes = require("./src/routes/authRoutes");

app.use("/api/auth", authRoutes);

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
