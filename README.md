# Collaborative Canvas

Vanilla JS + HTML5 Canvas real-time collaborative drawing app using Socket.io.

## Setup
1. Clone repo
2. `npm install`
3. `npm start`
4. Open `http://localhost:3000` in multiple browser tabs to test.

## Features
- Live drawing sync while drawing
- Cursor presence for other users
- Brush / Eraser / color / width
- Global Undo / Redo (server-managed op-log)
- No frameworks; plain JS canvas

## Known limitations
- Undo/redo is operation-based and pops most recent non-undone op globally (simple global semantics).

## Time spent
~3–4 hours to implement core real-time sync and global undo/redo prototype.