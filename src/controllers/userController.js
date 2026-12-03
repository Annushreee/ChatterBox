const db = require("../config/db");

// Get all registered users except the logged-in user
exports.getUsers = async (req, res) => {
    try {
        const currentUserId = req.user.id;

        const [users] = await db.execute(
            `SELECT id, name, email
             FROM users
             WHERE id != ?
             ORDER BY name ASC`,
            [currentUserId]
        );

        res.status(200).json({
            success: true,
            data: users
        });

    } catch (error) {
        console.error("Get Users Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch users"
        });
    }
};

// Verify whether an email belongs to a registered user
exports.verifyEmail = async (req, res) => {
    try {
        const email = req.body.email?.trim().toLowerCase();

        if (!email) {
            return res.status(400).json({
                success: false,
                message: "Email is required"
            });
        }

        const [users] = await db.execute(
            `SELECT id, name, email
             FROM users
             WHERE email = ? AND id != ?`,
            [email, req.user.id]
        );

        if (users.length === 0) {
            return res.status(404).json({
                success: false,
                message: "No registered user found with this email"
            });
        }

        res.status(200).json({
            success: true,
            message: "User found",
            data: users[0]
        });

    } catch (error) {
        console.error("Verify Email Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to verify email"
        });
    }
};