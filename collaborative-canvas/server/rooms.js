// server/rooms.js
const DrawingState = require("./drawing-state");

class Rooms {
  constructor() {
    this.map = new Map();
  }
  has(room) {
    return this.map.has(room);
  }
  create(room) {
    this.map.set(room, new DrawingState());
  }
  get(room) {
    if (!this.map.has(room)) {
      this.create(room);
    }
    return this.map.get(room);
  }
}

module.exports = Rooms;
