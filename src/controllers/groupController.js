
const db = require("../config/db");

// Create a new group
exports.createGroup = async (req, res) => {
    const connection = await db.getConnection();

    try {
        const { groupName } = req.body;
        const createdBy = req.user.id;

        if (!groupName || !groupName.trim()) {
            return res.status(400).json({
                success: false,
                message: "Group name is required"
            });
        }

        await connection.beginTransaction();

        // Create group
        const [groupResult] = await connection.execute(
            `INSERT INTO chat_groups (group_name, created_by)
             VALUES (?, ?)`,
            [groupName.trim(), createdBy]
        );

        const groupId = groupResult.insertId;

        // Add creator as the first group member
        await connection.execute(
            `INSERT INTO group_members (group_id, user_id)
             VALUES (?, ?)`,
            [groupId, createdBy]
        );

        await connection.commit();

        res.status(201).json({
            success: true,
            message: "Group created successfully",
            data: {
                groupId,
                groupName: groupName.trim(),
                createdBy
            }
        });

    } catch (error) {
        await connection.rollback();

        console.error("Create Group Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to create group"
        });

    } finally {
        connection.release();
    }
};

// Add members to a group
exports.addMembers = async (req, res) => {
    const connection = await db.getConnection();

    try {
        const groupId = req.params.groupId;
        const userIds = req.body.userIds;
        const currentUserId = req.user.id;

        if (!Array.isArray(userIds) || userIds.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Please provide user IDs"
            });
        }

        await connection.beginTransaction();

        // Check whether the logged-in user created this group
        const [groups] = await connection.execute(
            `SELECT id FROM chat_groups
             WHERE id = ? AND created_by = ?`,
            [groupId, currentUserId]
        );

        if (groups.length === 0) {
            await connection.rollback();

            return res.status(403).json({
                success: false,
                message: "Only the group creator can add members"
            });
        }

        // Check that all users exist
        const placeholders = userIds.map(() => "?").join(",");

        const [users] = await connection.execute(
            `SELECT id FROM users WHERE id IN (${placeholders})`,
            userIds
        );

        if (users.length !== new Set(userIds.map(Number)).size) {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "One or more users do not exist"
            });
        }

        // Add members (ignore users already in the group)
        for (const userId of userIds) {
            await connection.execute(
                `INSERT IGNORE INTO group_members (group_id, user_id)
                 VALUES (?, ?)`,
                [groupId, userId]
            );
        }

        await connection.commit();

        res.status(200).json({
            success: true,
            message: "Members added successfully"
        });

    } catch (error) {
        await connection.rollback();

        console.error("Add Members Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to add members"
        });

    } finally {
        connection.release();
    }
};

 // Get all groups for the logged-in user
exports.getGroups = async (req, res) => {
    try {
        const userId = req.user.id;

        const [groups] = await db.execute(
            `SELECT g.id, g.group_name, g.created_by, g.created_at
             FROM chat_groups g
             INNER JOIN group_members gm ON g.id = gm.group_id
             WHERE gm.user_id = ?
             ORDER BY g.created_at DESC`,
            [userId]
        );

        res.status(200).json({
            success: true,
            data: groups
        });

    } catch (error) {
        console.error("Get Groups Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch groups"
        });
    }
};
