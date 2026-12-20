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
  assert.equal(c.cameraView(2.6, [220, 286]).x, 165);
});

test("pass tracking begins on the throw and follows the receiver", () => {
  const c = setup({ ans: "P", ball: [{ w: "qb" }, { w: "wr", t: 2.5, f: 3.2 }] });
  assert.equal(c.cameraView(2.49, [165, 286]).x, 165);
  assert.equal(c.cameraView(2.8, [165, 286]).x, 240);
  assert.equal(c.cameraView(3.3, [165, 286]).x, 260);
  c.df = { near: true };
  assert.equal(c.cameraView(3.3, [165, 286]).x, 165);
});

test("tackle target remains centered and in front even on a late read", () => {
  const c = setup({ ans: "R", ball: [{ w: "qb" }] });
  c.tk = { id: "qb", t: 4 };
  for (const readTime of [2, 4, 4.2]) {
    c.pt = readTime;
    const view = c.cameraView(4, [165, 286]);
    assert.equal(view.x, 260);
    assert.equal(view.y, 349);
  }
});
