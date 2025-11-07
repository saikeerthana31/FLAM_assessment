// client/canvas.js
(function () {
  const canvas = document.getElementById("canvas");
  const colorInput = document.getElementById("color");
  const widthInput = document.getElementById("width");
  const toolSelect = document.getElementById("tool");
  const undoBtn = document.getElementById("undo");
  const redoBtn = document.getElementById("redo");
  const joinBtn = document.getElementById("join");
  const nameInput = document.getElementById("name");
  const statusSpan = document.getElementById("status");
  const userListEl = document.getElementById("userList");
  const cursorsLayer = document.getElementById("cursors");

  // canvas sizing
  function fitCanvas() {
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
    redrawFromOps();
  }
  window.addEventListener("resize", fitCanvas);

  const ctx = canvas.getContext("2d", { alpha: true });

  // local op log and strokes (keeps in sync with server ops)
  let ops = []; // server ops with undone flags
  const liveSegments = new Map(); // strokeId -> {points...} for in-progress remote strokes

  // drawing state
  let drawing = false;
  let currentStrokeId = null;
  let currentPath = [];
  let userColor = colorInput.value;
  let userWidth = Number(widthInput.value);

  // local user info
  let myName = "Anon";
  let mySocketId = null;
  let users = []; // summary

  // helper: redraw canvas from ops (server-op order)
  function redrawFromOps() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const op of ops) {
      if (op.undone) continue;
      if (op.type === "stroke") drawStroke(ctx, op.data);
    }
    // draw any in-progress remote segments
    for (const seg of liveSegments.values()) {
      drawStroke(ctx, seg, true);
    }
  }

  // draw stroke data: {strokeId, path: [{x,y}], color, width, tool}
  function drawStroke(ctx, stroke, isPreview = false) {
    if (!stroke || !stroke.path || stroke.path.length === 0) return;
    ctx.save();
    if (stroke.tool === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
    } else {
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = stroke.color || "#000";
    }
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.lineWidth = stroke.width || 4;
    ctx.beginPath();
    const p0 = stroke.path[0];
    ctx.moveTo(p0.x * canvas.width, p0.y * canvas.height);
    for (let i = 1; i < stroke.path.length; i++) {
      const p = stroke.path[i];
      ctx.lineTo(p.x * canvas.width, p.y * canvas.height);
    }
    ctx.stroke();
    ctx.restore();
  }

  // normalize coordinates to 0..1 for resolution independence
  function norm(x, y) {
    return { x: x / canvas.width, y: y / canvas.height };
  }

  // pointer events
  canvas.addEventListener("pointerdown", (e) => {
    if (!net.socket.connected) return;
    drawing = true;
    currentStrokeId = crypto.randomUUID();
    currentPath = [];
    const pt = norm(e.offsetX, e.offsetY);
    currentPath.push(pt);
    // send live segment
    net.sendDrawingSegment({ strokeId: currentStrokeId, path: [pt], color: colorInput.value, width: Number(widthInput.value), tool: toolSelect.value });
  });

  canvas.addEventListener("pointermove", (e) => {
    const pt = norm(e.offsetX, e.offsetY);
    net.sendCursor({ x: pt.x, y: pt.y });
    if (!drawing) return;
    currentPath.push(pt);
    // send small buffer for live preview
    net.sendDrawingSegment({ strokeId: currentStrokeId, path: [pt], color: colorInput.value, width: Number(widthInput.value), tool: toolSelect.value });
    // local preview for immediate feel
    redrawFromOps();
    drawStroke(ctx, { path: currentPath, color: colorInput.value, width: Number(widthInput.value), tool: toolSelect.value }, true);
  });

  canvas.addEventListener("pointerup", (e) => {
    if (!drawing) return;
    drawing = false;
    // finalize stroke: send full path
    const stroke = { strokeId: currentStrokeId, path: currentPath, color: colorInput.value, width: Number(widthInput.value), tool: toolSelect.value, userName: myName };
    net.sendStrokeComplete(stroke);
    currentStrokeId = null;
    currentPath = [];
  });

  // UI bindings
  undoBtn.addEventListener("click", () => net.undo());
  redoBtn.addEventListener("click", () => net.redo());
  joinBtn.addEventListener("click", () => {
    myName = nameInput.value.trim() || "Anon";
    net.joinRoom(myName, "main");
    statusSpan.textContent = `Joined as ${myName}`;
    // remember socket id when connected
    net.socket.on("connect", () => { mySocketId = net.socket.id; });
  });

  // socket listeners
  net.socket.on("init", ({ ops: serverOps = [], users: serverUsers = [] }) => {
    ops = serverOps;
    users = serverUsers;
    renderUsers();
    redrawFromOps();
  });

  net.socket.on("op", (op) => {
    // new op created (or re-applied redo)
    // replace if exists else push
    const idx = ops.findIndex(o => o.id === op.id);
    if (idx >= 0) ops[idx] = op;
    else ops.push(op);
    redrawFromOps();
  });

  net.socket.on("drawing_segment", ({ strokeId, path, color, width, tool, socketId }) => {
    // accumulate to liveSegments
    let seg = liveSegments.get(strokeId) || { strokeId, path: [], color, width, tool };
    seg.path.push(...path);
    liveSegments.set(strokeId, seg);
    redrawFromOps();
  });

  net.socket.on("undo", ({ opId }) => {
    const op = ops.find(o => o.id === opId);
    if (op) {
      op.undone = true;
    }
    redrawFromOps();
  });

  net.socket.on("user_list", (list) => {
    users = list;
    renderUsers();
  });

  net.socket.on("cursor_move", ({ socketId, cursor }) => {
    // update cursor DOM
    let el = document.getElementById("c_"+socketId);
    const u = users.find(x => x.socketId === socketId);
    const name = u ? u.name : "User";
    const color = u ? u.color : "#000";
    if (!el) {
      el = document.createElement("div");
      el.className = "cursor";
      el.id = "c_" + socketId;
      el.style.borderColor = color;
      cursorsLayer.appendChild(el);
    }
    el.style.left = (cursor.x * canvas.width) + "px";
    el.style.top = (cursor.y * canvas.height) + "px";
    el.textContent = name;
  });

  // clean up remote cursors on user list change
  function renderUsers() {
    userListEl.innerHTML = "";
    for (const u of users) {
      const li = document.createElement("li");
      li.textContent = u.name;
      li.style.color = u.color;
      userListEl.appendChild(li);
    }
    // remove cursor elements for missing users
    const present = new Set(users.map(u => u.socketId));
    for (const child of Array.from(cursorsLayer.children)) {
      const sid = child.id && child.id.replace("c_", "");
      if (sid && !present.has(sid)) child.remove();
    }
  }

  // clean map for live segments when op confirmed arrives
  net.socket.on("op", (op) => {
    // remote op added -> remove any liveSegments with same strokeId
    if (op.type === "stroke") {
      liveSegments.delete(op.data.strokeId);
    }
    // update ops list handled earlier
  });

  // when server asks to reinit or we reconnect
  net.socket.on("connect", () => {
    statusSpan.textContent = "Connected";
    if (myName) net.joinRoom(myName, "main");
    net.requestOps();
  });

  net.socket.on("disconnect", () => { statusSpan.textContent = "Disconnected"; });

  // initial canvas sizing and draw
  setTimeout(() => {
    fitCanvas();
  }, 10);

})();
