
const { Server } = require("socket.io");

const authenticateSocket = require("./middleware");
const chatHandler = require("./handlers/chat");
const personalChatHandler = require("./handlers/personalChat");
const groupChatHandler = require("./handlers/groupChat");
const initializeSocket = (server) => {

    const io = new Server(server, {
        cors: {
            origin: "*",
            methods: ["GET", "POST"]
        }
    });

    // Socket authentication
    io.use(authenticateSocket);

    // Handle connections
    io.on("connection", (socket) => {
        console.log(`User ${socket.user.id} connected`);

        // Register chat events
        chatHandler(io, socket);
        personalChatHandler(io, socket);
        groupChatHandler(io, socket);

        socket.on("disconnect", () => {
            console.log(`User ${socket.user.id} disconnected`);
        });
    });

    return io;
};

module.exports = initializeSocket;
