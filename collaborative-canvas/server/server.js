// server/server.js
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");
const DrawingState = require("./drawing-state");
const Rooms = require("./rooms");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, "..", "client")));

// simple rooms manager + drawing store per room
const rooms = new Rooms();

io.on("connection", (socket) => {
  // when a client joins: must send {room, name}
  socket.on("join", ({ room = "main", name = "Anon" }) => {
    socket.join(room);
    socket.data.name = name;
    socket.data.room = room;
    if (!rooms.has(room)) rooms.create(room);
    const state = rooms.get(room);
    // send current oplog + assigned color map + users
    socket.emit("init", {
      ops: state.getOps(),
      users: state.getUsersSummary(),
    });
    // announce user
    state.addUser(socket.id, name);
    io.to(room).emit("user_list", state.getUsersSummary());
  });

  // while drawing: real-time small segments
  socket.on("drawing_segment", (seg) => {
    // seg: {strokeId, x,y, pressure?}
    const room = socket.data.room || "main";
    socket.to(room).emit("drawing_segment", {
      ...seg,
      socketId: socket.id,
    });
  });

  // stroke finished: client sends full stroke
  socket.on("stroke_complete", (stroke) => {
    // stroke: {strokeId, path: [{x,y}], color, width, tool, userName}
    const room = socket.data.room || "main";
    const state = rooms.get(room);
    const op = state.addOp({ type: "stroke", data: stroke, user: socket.data.name, socketId: socket.id });
    // broadcast op with assigned opId
    io.to(room).emit("op", op);
  });

  // cursor updates
  socket.on("cursor_move", (cursor) => {
    const room = socket.data.room || "main";
    socket.to(room).emit("cursor_move", { socketId: socket.id, cursor });
  });

  // global undo: will undo last non-undone op globally
  socket.on("undo", () => {
    const room = socket.data.room || "main";
    const state = rooms.get(room);
    const undoneOp = state.undoLast();
    if (undoneOp) {
      io.to(room).emit("undo", { opId: undoneOp.id });
    }
  });

  // redo: reapply last undone op
  socket.on("redo", () => {
    const room = socket.data.room || "main";
    const state = rooms.get(room);
    const redone = state.redoLast();
    if (redone) {
      io.to(room).emit("op", redone);
    }
  });

  // on disconnect
  socket.on("disconnect", () => {
    const room = socket.data.room || "main";
    const state = rooms.get(room);
    if (state) {
      state.removeUser(socket.id);
      io.to(room).emit("user_list", state.getUsersSummary());
    }
  });

  // request full ops (useful after reconnect)
  socket.on("request_ops", () => {
    const room = socket.data.room || "main";
    const state = rooms.get(room);
    if (state) socket.emit("init", { ops: state.getOps(), users: state.getUsersSummary() });
  });
});

server.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));