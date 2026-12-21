const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const vm = require("node:vm");

const source = readFileSync("index.html", "utf8");
const match = source.match(/function cameraView\(tm,defender\)\{[\s\S]*?\n\}\n(?=\nfunction dot)/);
if (!match) throw new Error("cameraView not found");

function setup(play) {
  const context = {
    D: { m: [165, 286] },
    cur: play,
    tk: null,
    df: null,
    pt: 2,
    clamp: (n, min, max) => Math.max(min, Math.min(max, n)),
    ballPos: () => [240, 325],
    pos: () => [260, 340]
  };
  vm.createContext(context);
  vm.runInContext(match[0], context);
  return context;
}

test("handoffs do not reveal the carrier before the tackle", () => {
  const c = setup({ ans: "R", ball: [{ w: "qb" }, { w: "rb", t: 2.4, f: 2.7 }] });
  c.tk = { id: "rb", t: 4 };
  assert.equal(c.cameraView(2.6, [220, 286]).angle, 0);
});

test("pass tracking follows the ball in flight and stays on the receiver after the catch", () => {
  const c = setup({ ans: "P", ball: [{ w: "qb" }, { w: "wr", t: 2.5, f: 3.2 }] });
  assert.equal(c.cameraView(2.49, [165, 286]).angle, 0);
  const firstTurn = c.cameraView(2.8, [165, 286]).angle;
  assert.ok(firstTurn > 0);
  const atCatch = c.cameraView(3.2, [165, 286]).angle;
  assert.ok(firstTurn <= atCatch);
  assert.ok(Math.abs(atCatch - Math.atan2(95, 8)) < 1e-8);
  assert.equal(c.cameraView(3.4, [165, 286]).angle, atCatch);
  c.tk = { id: "wr", t: 3.3 };
  assert.equal(c.cameraView(3.4, [165, 286]).angle, atCatch);
  c.tk = null;
  c.df = { near: true };
  assert.ok(c.cameraView(3.3, [165, 286]).angle > 0);
  assert.ok(c.cameraView(3.56, [165, 286]).angle > 0);
  assert.equal(c.cameraView(3.61, [165, 286]).angle, 0);
});

test("turning toward the tackle never teleports the camera", () => {
  const c = setup({ ans: "R", ball: [{ w: "qb" }] });
  c.tk = { id: "qb", t: 4 };
  for (const time of [2, 3.5, 3.75, 4]) {
    const view = c.cameraView(time, [200, 320]);
    assert.equal(view.x, 200);
    assert.equal(view.y, 336);
  }
  assert.ok(c.cameraView(4, [200, 320]).angle > 0);
  assert.ok(c.cameraView(3.5, [200, 320]).angle > 0);
  assert.ok(c.cameraView(3.5, [200, 320]).angle < c.cameraView(4, [200, 320]).angle);
});

test("a teammate's tackle does not turn the linebacker's head", () => {
  const c = setup({ ans: "R", ball: [{ w: "qb" }] });
  c.tk = { id: "qb", t: 4, secondaryDefender: "c1" };
  assert.equal(c.cameraView(4, [200, 320]).angle, 0);
});

test("the linebacker does not move sideways to reveal a handoff", () => {
  const movement = source.match(/function mDef\(tm\)\{[^\n]+\}/);
  if (!movement) throw new Error("mDef not found");
  const c = vm.createContext({ D: { m: [165, 286] }, cur: { ans: "R" } });
  vm.runInContext(movement[0], c);
  assert.equal(c.mDef(2.2)[0], 165);
  assert.equal(c.mDef(3)[0], 165);
});
