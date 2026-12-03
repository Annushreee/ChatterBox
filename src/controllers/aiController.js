const ai = require("../config/gemini");

// Predictive typing suggestions
exports.getTypingSuggestions = async (req, res) => {
exports.getTypingSuggestions = async (req, res) => {
    try {
        const { text, tone = "casual" } = req.body;

        if (!text || !text.trim()) {
            return res.status(400).json({
                success: false,
                message: "Text is required"
            });
        }

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: `
                You are an AI typing assistant.

                The user is currently typing:
                "${text}"

                Generate exactly 3 short, relevant ways to continue this message.
                Keep the tone ${tone}.
                Suggestions should be concise and natural.

                Return ONLY a JSON array of strings.
                Example:
                ["tomorrow at 5 pm", "at the office", "after lunch"]
            `
        });

        const suggestions = JSON.parse(response.text);

        res.status(200).json({
            success: true,
            suggestions
        });

    } catch (error) {
        console.error("Typing Suggestions Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to generate typing suggestions"
        });
    }
};
};

// Smart reply suggestions
exports.getSmartReplies = async (req, res) => {
exports.getSmartReplies = async (req, res) => {
    try {
        const { message, tone = "casual" } = req.body;

        if (!message || !message.trim()) {
            return res.status(400).json({
                success: false,
                message: "Message is required"
            });
        }

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: `
                You are an AI chat assistant.

                Incoming message:
                "${message}"

                Generate exactly 3 short, natural replies.
                Use a ${tone} tone.
                Make the replies relevant to the incoming message.
                Keep each reply under 15 words.

                Return ONLY a JSON array of strings.
                Example:
                ["Yes, I'll be there!", "Running a little late.", "Can we reschedule?"]
            `
        });

        const replies = JSON.parse(response.text);

        res.status(200).json({
            success: true,
            replies
        });

    } catch (error) {
        console.error("Smart Replies Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to generate smart replies"
        });
    }
};
};