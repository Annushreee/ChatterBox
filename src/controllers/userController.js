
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
