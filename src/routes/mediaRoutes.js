const express = require("express");
const router = express.Router();
router.get("/test", (req, res) => {
    res.json({
        success: true,
        message: "Media routes are working!"
    });
});
console.log("Media routes loaded successfully");

const { uploadMedia } = require("../controllers/mediaController");
const authMiddleware = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");

router.post(
    "/upload",
    authMiddleware,
    upload.single("media"),
    uploadMedia
);

module.exports = router;