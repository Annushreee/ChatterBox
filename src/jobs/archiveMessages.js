
const db = require("../config/db");

const archiveMessages = async () => {
    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        // Archive personal chat messages
        await connection.query(`
            INSERT INTO archived_messages
            (id, sender_id, message, created_at)
            SELECT id, sender_id, message, created_at
            FROM messages
            WHERE created_at < NOW() - INTERVAL 1 DAY
        `);

        // Delete archived personal messages
        await connection.query(`
            DELETE FROM messages
            WHERE created_at < NOW() - INTERVAL 1 DAY
        `);

        // Archive group chat messages
        await connection.query(`
            INSERT INTO archived_group_messages
            (id, group_id, sender_id, message, created_at,
             media_key, file_name, file_type, file_size)
            SELECT id, group_id, sender_id, message, created_at,
                   media_key, file_name, file_type, file_size
            FROM group_messages
            WHERE created_at < NOW() - INTERVAL 1 DAY
        `);

        // Delete archived group messages
        await connection.query(`
            DELETE FROM group_messages
            WHERE created_at < NOW() - INTERVAL 1 DAY
        `);

        await connection.commit();

        console.log("Old messages archived successfully!");
    } catch (error) {
        await connection.rollback();
        console.error("Message archiving failed:", error);
    } finally {
        connection.release();
    }
};

module.exports = archiveMessages;
