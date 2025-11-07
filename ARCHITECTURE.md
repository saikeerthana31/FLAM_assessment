# ARCHITECTURE

## Data Flow
- Client pointer events -> normalized segments sent via `drawing_segment` for live preview.
- On pointerup, client sends `stroke_complete` with full path.
- Server assigns an op id and appends to the room's op-log, then broadcasts `op` to room.
- Clients maintain local `ops` list (mirror of server) and redraw canvas from ops when needed.

## WebSocket Protocol (events)
- Client -> Server:
  - `join` {room, name}
  - `drawing_segment` {strokeId, path:[{x,y}], color, width, tool}
  - `stroke_complete` {strokeId, path, color, width, tool}
  - `cursor_move` {x,y}
  - `undo`, `redo`
  - `request_ops`
- Server -> Client:
  - `init` {ops, users}
  - `drawing_segment` (forwarded)
  - `op` (a confirmed op with `id`)
  - `undo` {opId}
  - `user_list`
  - `cursor_move` (forwarded)

## Undo/Redo Strategy
- Server maintains ordered op-log: each op {id, type, data, undone}
- `undo`: server finds last non-undone op, marks `undone=true`, broadcasts `undo`.
- `redo`: server finds last undone op (most recent), marks `undone=false`, broadcasts `op`.
- Clients reconstruct canvas by replaying ops in order excluding undone ones.

## Performance decisions
- Normalize coordinates to 0..1 for compact network payload and resolution independence.
- Send small `drawing_segment` messages during pointermove for live preview; final commit uses `stroke_complete`.
- Server op-log kept in memory for speed (simple approach). For scaling: snapshot bitmaps, store ops to a DB, or use per-room snapshot + tail ops.

## Conflict resolution
- Canvas is raster; operations are applied in server op order (last-write wins visually).
- Global undo pops last operation regardless of owner — simple global semantic easiest to reason about in interviews.
- For finer per-user undo semantics you can attach per-user stacks or implement CRDTs.