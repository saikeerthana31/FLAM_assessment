// server/drawing-state.js
const { v4: uuidv4 } = require("uuid");

class DrawingState {
  constructor() {
    this.ops = []; // {id, type, data, user, undone}
    this.users = new Map(); // socketId -> {name, color}
    this.nextColorIndex = 0;
    this.colors = ["#e6194b","#3cb44b","#ffe119","#4363d8","#f58231","#911eb4","#46f0f0","#f032e6","#bcf60c","#fabebe"];
  }

  addUser(socketId, name) {
    const color = this.colors[this.nextColorIndex % this.colors.length];
    this.nextColorIndex++;
    this.users.set(socketId, { name, color });
  }

  removeUser(socketId) {
    this.users.delete(socketId);
  }

  getUsersSummary() {
    const out = [];
    for (const [sid, info] of this.users.entries()) out.push({ socketId: sid, name: info.name, color: info.color });
    return out;
  }

  addOp(op) {
    const id = uuidv4();
    const entry = { id, type: op.type, data: op.data, user: op.user, socketId: op.socketId, undone: false, createdAt: Date.now() };
    this.ops.push(entry);
    return entry;
  }

  getOps() {
    // return ops including undone flag
    return this.ops.slice();
  }

  // Undo: last non-undone op
  undoLast() {
    for (let i = this.ops.length - 1; i >= 0; i--) {
      if (!this.ops[i].undone) {
        this.ops[i].undone = true;
        return this.ops[i];
      }
    }
    return null;
  }

  // Redo: last undone (the latest undone)
  redoLast() {
    for (let i = this.ops.length - 1; i >= 0; i--) {
      if (this.ops[i].undone) {
        this.ops[i].undone = false;
        return this.ops[i];
      }
    }
    return null;
  }
}

module.exports = DrawingState;
