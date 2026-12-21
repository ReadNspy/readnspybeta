const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const vm = require("node:vm");

const source = readFileSync("index.html", "utf8");
function section(start, end) {
  const first = source.indexOf(start), last = source.indexOf(end, first);
  if (first < 0 || last < 0) throw new Error(`Missing section: ${start}`);
  return source.slice(first, last);
}

function editor() {
  const handlers = {}, canvas = {
    addEventListener(type, handler) { (handlers[type] ??= []).push(handler); },
    getBoundingClientRect() { return { left: 10, top: 20, width: 180, height: 270 }; },
    setPointerCapture() {}
  };
  const c = vm.createContext({
    EDITOR_LINE_Y: 300, EDITOR_Y_SCALE: .9, EDITOR_X_SPREAD: 1.2,
    S: { qb: [180, 232], ol1: [140, 254] },
    ROUTE_PLAYERS: [["qb", "Quarterback"]], FORMATIONS: [{ id: "base" }],
    editorPositions: {}, editorRoutes: { qb: [[180, 232], [210, 300]] },
    routeDrawingMode: false, dragPlayer: null, selectedRoutePlayer: "qb",
    clamp: (value, min, max) => Math.max(min, Math.min(max, value)),
    editorData: () => ({ formation: "base" }),
    formationStart: () => ({ ...c.S, ...c.editorPositions }),
    syncRouteControls() {}, drawRouteEditor() {},
    document: { getElementById: id => id === "route-canvas" ? canvas : { addEventListener() {} } }
  });
  vm.runInContext(section("function editorScreenPoint", "function drawRouteEditor") +
    section("function setupRouteEditor", "function restoreCreator"), c);
  c.setupRouteEditor();
  return {
    c,
    send(type, x, y, pointerId = 1) {
      const event = { clientX: x, clientY: y, pointerId, pointerType: "touch", button: 0, preventDefault() {} };
      for (const handler of handlers[type] || []) handler(event);
    }
  };
}

test("dragging moves the nearest offensive player and keeps its route attached", () => {
  const { c, send } = editor();
  const [x, y] = c.editorScreenPoint(c.S.qb);
  const left = 10 + x / 2, top = 20 + y / 2;
  send("pointerdown", left + 4, top);
  send("pointermove", left + 4, top, 2);
  assert.equal(c.editorPositions.qb, undefined);
  send("pointermove", left + 24, top + 5);
  assert.deepEqual([...c.editorPositions.qb], [213, 241]);
  assert.deepEqual([...c.editorRoutes.qb[0]], [213, 241]);
  assert.deepEqual([...c.editorRoutes.qb[1]], [210, 300]);
  send("pointerup", left + 24, top + 5);
  send("pointermove", left + 30, top + 10);
  assert.deepEqual([...c.editorPositions.qb], [213, 241]);
});

test("dragging is bounded to the offensive side and stops on pointer cancellation", () => {
  const { c, send } = editor();
  const [x, y] = c.editorScreenPoint(c.S.ol1);
  send("pointerdown", 10 + x / 2, 20 + y / 2);
  send("pointermove", 1000, 1000);
  assert.ok(c.editorPositions.ol1[0] <= 322);
  assert.equal(c.editorPositions.ol1[1], 258);
  send("pointercancel", 1000, 1000);
  send("pointermove", 20, 20);
  assert.equal(c.editorPositions.ol1[1], 258);
});

test("drawing a route does not start a player drag", () => {
  const { c, send } = editor();
  c.routeDrawingMode = true;
  const [x, y] = c.editorScreenPoint(c.S.qb);
  send("pointerdown", 10 + x / 2, 20 + y / 2);
  send("pointermove", 150, 100);
  assert.equal(c.editorPositions.qb, undefined);
  assert.equal(c.dragPlayer, null);
});
