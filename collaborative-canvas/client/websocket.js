// client/websocket.js
const socket = io();

function joinRoom(name, room = "main") {
  socket.emit("join", { room, name });
}

function sendDrawingSegment(seg) {
  socket.emit("drawing_segment", seg);
}
function sendStrokeComplete(stroke) {
  socket.emit("stroke_complete", stroke);
}
function sendCursor(cursor) {
  socket.emit("cursor_move", cursor);
}
function requestOps() {
  socket.emit("request_ops");
}
function undo() {
  socket.emit("undo");
}
function redo() {
  socket.emit("redo");
}

// Expose for canvas.js
window.net = { socket, joinRoom, sendDrawingSegment, sendStrokeComplete, sendCursor, requestOps, undo, redo };
