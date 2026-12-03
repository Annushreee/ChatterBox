const express = require("express");
const router = express.Router();

const {
    createGroup,
    addMembers,
    getGroups
} = require("../controllers/groupController");

const authMiddleware = require("../middleware/authMiddleware");

router.post("/", authMiddleware, createGroup);
router.post("/:groupId/members", authMiddleware, addMembers);
router.get("/", authMiddleware, getGroups);

module.exports = router;