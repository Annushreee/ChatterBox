const express = require("express");
const router = express.Router();

const {
    getTypingSuggestions,
    getSmartReplies
} = require("../controllers/aiController");

router.post("/typing-suggestions", getTypingSuggestions);
router.post("/smart-replies", getSmartReplies);

module.exports = router;