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
function context(code, globals = {}) {
  const c = vm.createContext({ secondaryBackup: null, secondaryDelays: { c1: .4, c2: .4, s1: .4 }, ...globals });
  vm.runInContext(code, c);
  return c;
}

test("the situation shows the original film number, including saved copies of play 38", () => {
  const elements = { pn: {}, situation: {} };
  const c = context(
    section("const S=", "const FORMATIONS=") +
    "\nlet cur,playSet,order=[0],idx=0,choice,tk,df,t,phase,rt,playMode='real'; const res={},quitBtn={},msg={},replayView={};\n" +
    section("function loadPlay()", "function menu4()"),
    {
      document: { body: { classList: { remove() {} } }, getElementById: id => elements[id] },
      opts4() {},
      setBtns() {}
    }
  );
  c.play = vm.runInContext("PQ[0]", c);
  vm.runInContext("playSet=[play]; loadPlay()", c);
  assert.match(elements.situation.textContent, /^Film play #17 · 1st & 10/);
  c.play = vm.runInContext("({...PUBLISHED_PLAYS[0], n:undefined})", c);
  vm.runInContext("playSet=[play]; loadPlay()", c);
  assert.match(elements.situation.textContent, /^Film play #38 · 3rd & 3/);
  c.play = { dd: "2nd & 5" };
  vm.runInContext("playSet=[play]; loadPlay()", c);
  assert.equal(elements.situation.textContent, "2nd & 5");
});

test("yardline coordinates and number labels count correctly on both sides of midfield", () => {
  const c = context(section("function fieldYardline", "function pos"));
  assert.deepEqual({ ...c.fieldYardline(0, 50) }, { y: 262, toGoal: 50, number: 50 });
  assert.deepEqual({ ...c.fieldYardline(10, 50) }, { y: 332, toGoal: 40, number: 40 });
  assert.deepEqual({ ...c.fieldYardline(-10, 50) }, { y: 192, toGoal: 60, number: 40 });
  assert.deepEqual({ ...c.fieldYardline(50, 50) }, { y: 612, toGoal: 0, number: 0 });
  assert.deepEqual({ ...c.fieldYardline(-50, 50) }, { y: -88, toGoal: 100, number: 0 });
});

test("carriers move at a consistent speed after possession without a jump", () => {
  const c = context(
    section("const S=", "const FORMATIONS=") +
    "\nlet cur,tk=null;\n" +
    section("function polyAt", "function ballPos")
  );
  const plays = vm.runInContext("PL", c);
  for (const play of plays) {
    c.play = play;
    vm.runInContext("cur=play", c);
    const event = play.ball.at(-1);
    const start = event.w === "qb"
      ? Math.max(2, ...(play.fk || []).map(fake => fake[2]))
      : (event.f ?? event.t);
    const atStart = c.pos(event.w, start);
    const justAfter = c.pos(event.w, start + 0.00001);
    assert.ok(Math.hypot(justAfter[0] - atStart[0], justAfter[1] - atStart[1]) < 0.001, play.note);
    for (let time = start; time < 5.39; time += 0.05) {
      const a = c.pos(event.w, time), b = c.pos(event.w, time + 0.05);
      assert.ok(a.every(Number.isFinite) && b.every(Number.isFinite), play.note);
      assert.ok(Math.hypot(b[0] - a[0], b[1] - a[1]) <= 87 * 0.05 + 0.001, play.note);
    }
  }
});

test("a caught screen keeps moving downfield after its recorded route ends", () => {
  const c = context(
    section("const S=", "const FORMATIONS=") +
      "\nlet cur,tk=null;\n" +
      section("function polyAt", "function ballPos")
  );
  const screen = vm.runInContext("PL.find(play=>play.n===30)", c);
  c.play = screen;
  vm.runInContext("cur=play", c);
  const caughtAt = screen.ball.at(-1).f;
  const catchPoint = c.pos("wb", caughtAt);
  const routeEnd = c.pos("wb", 4);
  const later = c.pos("wb", 5.4);
  assert.ok(routeEnd[1] >= 262);
  assert.ok(later[1] > routeEnd[1]);
  assert.ok(later[1] > catchPoint[1]);
  assert.ok(Math.round((later[1] - 262) / 7) > 0);
});

test("the post-play overhead renders the route trace and ball carrier path", () => {
  const strokes = [];
  const methods = ["setTransform", "fillRect", "beginPath", "moveTo", "lineTo", "arc", "fill", "ellipse", "fillText"];
  const replayCtx = Object.fromEntries(methods.map(name => [name, () => {}]));
  replayCtx.stroke = function () { strokes.push(this.strokeStyle); };
  const c = context(
    "const END=5.4,t=4; let cur={ball:[{w:'qb',t:0},{w:'rb',t:2.4,f:2.6}],tr:{rb:[[2.6,4,[[160,220],[190,280]]]],wr:[[2,4,[[300,250],[330,300]]]]},fk:[]};\n" +
      "function playerPositions(){return{O:{rb:[190,280],wr:[330,300]},E:{},b:[190,280]}} function pos(id,time){return id==='rb'?[160+30*(time-2.6)/1.4,220+60*(time-2.6)/1.4]:[300+30*(time-2)/2,250+50*(time-2)/2]} function snapBallVisual(){return null}\n" +
      section("function drawReplay()", "function snapTimingQuality"),
    { replayCtx }
  );
  c.drawReplay();
  assert.ok(strokes.includes("#ff8c69"));
  assert.ok(strokes.includes("#facc15"));
});

test("tendency explanation uses the actual fallback and weighted draw", () => {
  const c = context(
    "const S={qb:[180,232]}; const formationForPlay=()=> 'Test formation'; const clamp=(n,min,max)=>Math.max(min,Math.min(max,n)); const GAME_LENGTH=15; let idx=0,selectionDetails=[],playSet,playMode='test';\n" +
    section("function playSituation", "function hint") +
    section("function realOrder", "function newGame")
  );
  vm.runInContext(`playSet=[
    {dd:"1st & 10",yd:50,ans:"P",ball:[{w:"wr"}]},
    {dd:"1st & 10",yd:49,ans:"M",ball:[{w:"qb"}]},
    {dd:"2nd & 2",yd:3,ans:"M",ball:[{w:"rb"}]}
  ];`, c);
  const order = vm.runInContext("realOrder(playSet)", c);
  assert.equal(order.length, 15);
  assert.equal(new Set(order.slice(0, 3)).size, 3);
  vm.runInContext("selectionDetails=[{chance:.2}]", c);
  const text = vm.runInContext("tendencyText(playSet[1],playSet)", c);
  assert.match(text, /3 available plays and a baseline estimate/);
  assert.match(text, /QB keepers: 1\/2 sampled runs \(not separately weighted\)/);
  assert.match(text, /Draw chance: \d+\.\d%/);
  vm.runInContext("selectionDetails=[]", c);
  assert.match(vm.runInContext("tendencyText(playSet[0],playSet)", c), /Creator test: selected directly/);
  assert.equal(c.playSituation({ yd: null }).yd, 50);
});

test("formation analytics use matching situations and disclose formation-wide fallback", () => {
  const c = context(
    "const S={qb:[180,232]}; const formationForPlay=()=> 'Shotgun';\n" +
    section("function playSituation", "function priorRunRate") +
    section("function formationAnalytics", "function tendencyText")
  );
  const base = { dd: "1st & 10", yd: 50, ans: "R" };
  const matching = [base, { ...base, ans: "P" }, { ...base, ans: "R" }];
  const unrelated = { ...base, st: { qb: [180, 210] }, ans: "P" };
  assert.match(c.formationAnalytics(base, [...matching, unrelated]), /67% of 3.*similar down/);
  assert.match(c.formationAnalytics({ ...base, dd: "3rd & 2" }, matching), /67% of 3.*all available situations/);
});

test("GameSim advances down, distance, field position, and ends drives correctly", () => {
  const c = context(section("function driveDown", "function selectDrivePlay"));
  const initial = { down: 1, distance: 10, yd: 75 };
  const second = c.nextDriveState(initial, 4, false);
  assert.deepEqual({ ...second }, { down: 2, distance: 6, yd: 71 });
  assert.deepEqual({ ...c.nextDriveState(second, -3, false) }, { down: 3, distance: 9, yd: 74 });
  assert.deepEqual({ ...c.nextDriveState(second, 7, false) }, { down: 1, distance: 10, yd: 64 });
  assert.deepEqual({ ...c.nextDriveState({ down: 2, distance: 3, yd: 5 }, 3, false) },
    { down: 1, distance: 2, yd: 2 });
  assert.match(c.nextDriveState({ down: 3, distance: 5, yd: 24 }, 1, false).end, /40-yard field goal/);
  assert.deepEqual({ ...c.nextDriveState({ down: 3, distance: 5, yd: 25 }, 1, false) },
    { down: 4, distance: 4, yd: 24 });
  assert.match(c.nextDriveState({ down: 3, distance: 6, yd: 57 }, 1, false).end, /punts/);
  assert.deepEqual({ ...c.nextDriveState({ down: 3, distance: 6, yd: 56 }, 1, false) },
    { down: 4, distance: 5, yd: 55 });
  assert.deepEqual({ ...c.nextDriveState({ down: 3, distance: 5, yd: 24 }, 2, false) },
    { down: 4, distance: 3, yd: 22 });
  assert.deepEqual({ ...c.nextDriveState({ down: 3, distance: 3, yd: 50 }, 1, false) },
    { down: 4, distance: 2, yd: 49 });
  assert.match(c.nextDriveState({ down: 4, distance: 2, yd: 49 }, 1, false).end, /Turnover on downs/);
  assert.match(c.nextDriveState({ down: 2, distance: 3, yd: 5 }, 5, false).end, /Touchdown/);
  assert.match(c.nextDriveState(initial, 20, true).end, /Interception/);
  assert.match(c.nextDriveState(initial, -25, false).end, /Safety/);
});

test("GameSim plays four drives and replay does not advance the drive", () => {
  const c = context(
    "const DRIVE_COUNT=4,S={},FORMATIONS=[]; let cur={formationName:'Trips left'},playMode='sim',driveNumber=1,drive={down:1,distance:10,yd:75},idx=0,choice='R',df=null,t=5.4,phase='done',creatorReturn=null,order=[],playSet=[]; const res={},replayView={},quitBtn={},msg={};\n" +
      section("function initialDrive", "function nextDriveState") +
      section("function formationForPlay", "function end"),
    {
      document: { body: { classList: { add() {}, remove() {} } }, getElementById: () => ({}) },
      setBtns() {},
      key: () => "R",
      yds: () => 0,
      speedTxt: () => "",
      outcome: () => "",
      lab: () => "Run",
      playNote: () => "",
      tendencyText: () => "",
      driveDown: () => "1st & 10",
      nextDriveState: () => c.nextState,
      selectDrivePlay: state => c.selected.push({ ...state }),
      loadPlay() {},
      show: (_, __, ___, buttons) => { c.buttons = buttons; },
      end: () => { c.ended = true; },
      selected: [],
      nextState: { down: 2, distance: 6, yd: 71 }
    }
  );
  c.finish();
  assert.equal(vm.runInContext("replayView.hidden", c), false);
  assert.equal(c.buttons[1][0], "Next play");
  c.buttons[1][1]();
  assert.equal(vm.runInContext("driveNumber", c), 1);
  assert.deepEqual(c.selected.at(-1), { down: 2, distance: 6, yd: 71 });
  c.nextState = { end: "Fourth down: punt." };
  for (let driveNumber = 1; driveNumber <= 4; driveNumber++) {
    c.finish();
    assert.equal(c.buttons[1][0], driveNumber === 4 ? "See my score" : "Next drive");
    c.buttons[0][1]();
    assert.equal(vm.runInContext("driveNumber", c), driveNumber);
    assert.equal(vm.runInContext("t", c), 0);
    c.finish();
    c.buttons[1][1]();
    if (driveNumber < 4) {
      assert.equal(vm.runInContext("driveNumber", c), driveNumber + 1);
      assert.deepEqual(c.selected.at(-1), { down: 1, distance: 10, yd: 75 });
    }
  }
  assert.equal(c.ended, true);
});

test("GameSim selects from the actual situation's matching film sample", () => {
  const c = context(
    "const clamp=(n,min,max)=>Math.max(min,Math.min(max,n)); let playSet,order=[],idx=0,selectionDetails=[];\n" +
    section("function playSituation", "function hint") +
    section("function driveDown", "function newGame")
  );
  vm.runInContext(`playSet=[
    {dd:"2nd & 6",yd:71,ans:"M",ball:[{w:"rb"}]},
    {dd:"2nd & 6",yd:70,ans:"P",ball:[{w:"wr"}]},
    {dd:"2nd & 5",yd:69,ans:"M",ball:[{w:"qb"}]},
    {dd:"1st & 10",yd:70,ans:"P",ball:[{w:"wr"}]}
  ]; selectDrivePlay({down:2,distance:6,yd:71});`, c);
  assert.ok(vm.runInContext("order[0] < 3", c));
  assert.ok(vm.runInContext("selectionDetails[0].chance > 0 && selectionDetails[0].chance <= 1", c));
});

test("GameSim discounts a back-to-back play without making repeats impossible", () => {
  const c = context(
    "const S={rb:[180,205]}; let playSet,order=[0],idx=0,selectionDetails=[]; Math.random=()=>0;\n" +
    "function tendencySample(){return{sample:playSet.map(play=>({play,situation:{distance:10,yd:75}}))}} function runTendency(){return .5}\n" +
    section("function driveDown", "function newGame")
  );
  vm.runInContext(`playSet=[
    {ans:"M",ball:[{w:"rb"}]},
    {ans:"P",ball:[{w:"rb"}]},
    {ans:"L",ball:[{w:"rb"}]}
  ]; selectDrivePlay({down:1,distance:10,yd:75});`, c);
  assert.equal(vm.runInContext("order[1]", c), 0);
  assert.ok(vm.runInContext("selectionDetails[0].chance < 0.2", c));
});

test("GameSim permits repeated calls when consecutive film records show them", () => {
  const c = context(
    "const S={rb:[180,205]};\n" +
    section("function playCallSignature", "function newGame")
  );
  vm.runInContext(`const first={n:17,ans:"R",ball:[{w:"rb"}],tr:{rb:[[2,3,[[180,205],[220,250]]]]}};
    const repeat={n:18,ans:"R",ball:[{w:"rb"}],tr:{rb:[[2,3,[[180,205],[220,250]]]]}};
    const other={n:19,ans:"L",ball:[{w:"rb"}],tr:{rb:[[2,3,[[180,205],[130,250]]]]}};
    globalThis.repeatedWeight=repeatPlayWeight(first,repeat,[first,repeat,other]);
    globalThis.unobservedWeight=repeatPlayWeight(other,other,[first,repeat,other]);`, c);
  assert.ok(c.repeatedWeight > c.unobservedWeight);
  assert.ok(c.repeatedWeight <= 1);
});

test("corner coverage can break up a pass arriving near the route", () => {
  const c = context(
    "const END=5.4,D={c1:[100,320],c2:[400,100]},cur={ans:'P',bk:{}};\n" +
      "function supportDefenderPos(){return D.c1.slice()} function pos(_,time){return[100,300+20*(time-3)]}\n" +
      section("function pathPosition", "function cornerPursuit") +
      section("function cornerPursuit", "function secondaryDefenderTackle")
  );
  const defense = c.cornerPassDefense({ w: "wr", t: 3, f: 3.3 });
  assert.equal(defense.defender, "c1");
  assert.ok(defense.time <= 3.32);
  const [x, y] = c.pathPosition(defense.path, defense.time), target = c.pos("wr", defense.time);
  assert.ok(Math.hypot(x - target[0], y - target[1]) <= 8);
});

test("custom analysis removes old generated player lists but keeps coach notes", () => {
  const c = context(
    section("const S=", "const FORMATIONS=") +
    "\nlet idx=0,selectionDetails=[]; const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));\n" +
    section("function playSituation", "function hint")
  );
  const published = vm.runInContext("PUBLISHED_PLAYS[0]", c);
  assert.equal(c.playNote(published), "Formation: Shotgun trips left (custom).");
  assert.equal(c.playNote({ ...published, note: published.note + " Watch the guard." }),
    "Formation: Shotgun trips left (custom). Watch the guard.");
  assert.equal(c.playNote({ custom: true, formationName: "Spread", note: "Watch the wingback block." }),
    "Formation: Spread. Watch the wingback block.");
  assert.equal(c.playNote({ note: "Watch the pulling guard." }), "Watch the pulling guard.");
});

test("new custom plays store coach notes without generated player lists", () => {
  const c = context(section("function buildCustomPlay", "function suggestedRouteFor"), {
    FORMATIONS: [{ id: "spread", name: "Spread", st: { qb: [180, 210] } }],
    S: { qb: [180, 210] },
    ROUTE_PLAYERS: [["qb", "Quarterback"]],
    editorRoutes: {},
    editorActions: {},
    formationStart: formation => formation.st,
    suggestedRouteFor: () => [[180, 210], [180, 270]]
  });
  const data = { formation: "spread", playType: "run", carrier: "qb", direction: "M",
    down: "1", distance: "10", yd: "50", weather: "Clear", name: "Keeper", notes: " Watch the guard. " };
  const play = c.buildCustomPlay(data);
  assert.equal(play.note, "Watch the guard.");
});

test("pass tackles require a reachable receiver, and escapes remain valid reads", () => {
  const c = context(
    "const END=5.4, DEFENDER_SPEED=80, PASS_PURSUIT_SPEED=120; let choice=null,phase='anim',t=3,pt=2,rt=1.5,rs=0,tk=null,df=null,pursuit=null,autoTackle=null,dif=1,score=0; const cur={ans:'P',ball:[{w:'qb',t:0},{w:'wr',t:2.5,f:3.2}]};\n" +
    section("function pursuitPath", "opts.forEach(o=>") +
    section("function outcome()", "function draw()"),
    {
      D: { c1: [55, 345], c2: [505, 545] },
      ballPos: () => [270, 275],
      target: [270, 275],
      pos: () => c.target,
      mDef: () => [165, 286],
      key: () => "P",
      snapTimingQuality: () => 1,
      setBtns: () => {},
      msg: {},
      document: { getElementById: () => ({}) }
    }
  );
  c.pick("P");
  assert.ok(vm.runInContext("tk && tk.pass && tk.t <= END", c));
  assert.match(c.outcome(), /made the tackle/);
  vm.runInContext("choice=null; t=4.8; score=0;", c);
  c.target = [500, 300];
  c.pick("P");
  assert.equal(vm.runInContext("tk", c), null);
  assert.equal(vm.runInContext("df", c), null);
  assert.match(c.outcome(), /out of reach/);
  assert.equal(vm.runInContext("score", c), 1);
});

test("a 0.7-second pass read holds leverage and tackles the reachable bubble screen", () => {
  const c = context(
    section("const S=", "const FORMATIONS=") +
      "\nlet cur=PL.find(play=>play.n===30),choice=null,phase='anim',t=2.7,pt=2,rt=2.2,rs=0,tk=null,df=null,pursuit=null,autoTackle=null,dif=1,score=0;\n" +
      section("function polyAt", "function snapBallVisual") +
      section("function snapTimingQuality", "function speedTxt") +
      section("function mDef", "function mPos") +
      section("function pursuitPath", "opts.forEach(o=>"),
    {
      clamp: (n, min, max) => Math.max(min, Math.min(max, n)),
      key: () => "P",
      setBtns: () => {},
      msg: {},
      document: { getElementById: () => ({}) }
    }
  );
  c.pick("P");
  const tackle = vm.runInContext("tk", c), path = vm.runInContext("pursuit", c);
  assert.ok(tackle?.pass && !tackle.secondaryDefender);
  assert.ok(tackle.t >= vm.runInContext("cur.ball.at(-1).f", c));
  assert.ok(Math.round((c.pos(tackle.id, tackle.t)[1] - 262) / 7) <= 3);
  for (let i = 1; i < path.length; i++) {
    const [time, x, y] = path[i], [before, px, py] = path[i - 1];
    assert.ok(y <= py && Math.hypot(x - px, y - py) <= 120 * (time - before) + 1e-8);
  }
  const [, x, y] = path.at(-1), target = c.pos(tackle.id, tackle.t);
  assert.ok(Math.hypot(x - target[0], y - (target[1] + 2)) <= 8);
});

test("a run cannot be tackled before the handoff is complete", () => {
  const c = context(
    "const END=5.4, DEFENDER_SPEED=80; let choice=null,phase='anim',t=2,pt=2,rt=1.5,rs=0,tk=null,df=null,pursuit=null,autoTackle=null,dif=0,score=0; const cur={ans:'M',ball:[{w:'qb',t:0},{w:'rb',t:2.4,f:2.7}]};\n" +
    section("function pursuitPath", "opts.forEach(o=>"),
    {
      pos: () => [165, 300],
      mDef: () => [165, 306],
      key: () => "M:B",
      snapTimingQuality: () => 1,
      setBtns: () => {},
      msg: {},
      document: { getElementById: () => ({}) }
    }
  );
  c.pick("M:B");
  assert.ok(vm.runInContext("tk.t >= cur.ball[1].f", c));
});

test("pursuit follows the current carrier instead of running backward toward a future spot", () => {
  const c = context(
    "const END=5.4, DEFENDER_SPEED=80;\n" + section("function pursuitPath", "function pick"),
    { pos: (_, time) => [230, 240 + 70 * (time - 2)] }
  );
  const chase = c.pursuitPath("rb", 2.5, 2, [165, 280]);
  assert.ok(chase.path[1][2] < chase.path[0][2], "the linebacker initially moves into the backfield");
  for (let i = 1; i < chase.path.length; i++) {
    const [time, x, y] = chase.path[i], [previousTime, px, py] = chase.path[i - 1];
    assert.ok(Math.hypot(x - px, y - py) <= 80 * (time - previousTime) + 1e-8);
    if (c.pos("rb", previousTime)[1] + 2 < py) assert.ok(y <= py + 1e-8);
  }
  if (chase.time !== null) {
    const [, x, y] = chase.path.at(-1), target = c.pos("rb", chase.time);
    assert.ok(chase.time >= 2.5);
    assert.ok(Math.hypot(x - target[0], y - (target[1] + 2)) <= 8);
  }
});

test("pursuit stops when a runner gets past the linebacker instead of chasing backward", () => {
  const c = context(
    "const END=5.4, DEFENDER_SPEED=80;\n" + section("function pursuitPath", "function pick"),
    { pos: (_, time) => [180, 280 + 100 * (time - 2.5)] }
  );
  const chase = c.pursuitPath("wb", 2.5, 2.5, [165, 280]);
  assert.equal(chase.time, null);
  assert.ok(chase.path.at(-1)[0] < 2.8);
  assert.ok(chase.path.every((point, index) => !index || point[2] <= chase.path[index - 1][2]));
});

test("a runner already behind the linebacker is not chased downfield", () => {
  const c = context(
    "const END=5.4, DEFENDER_SPEED=80;\n" + section("function pursuitPath", "function pick"),
    { pos: () => [165, 305] }
  );
  const chase = c.pursuitPath("wb", 2.5, 2.5, [165, 280]);
  assert.equal(chase.time, null);
  assert.equal(chase.path.length, 1);
});

test("wingback plays do not pull the linebacker backward after a 0.7-second reaction", () => {
  const c = context(
    section("const S=", "const FORMATIONS=") +
      "\nlet cur,tk=null;\n" +
      section("function polyAt", "function ballPos") +
      section("function mDef", "function mPos") +
      section("function pursuitPath", "function supportDefenderPos")
  );
  const plays = vm.runInContext("PL.filter(play=>play.ans!=='P' && play.ball.at(-1).w==='wb')", c);
  assert.ok(plays.length);
  for (const play of plays) {
    c.play = play;
    vm.runInContext("cur=play", c);
    const event = play.ball.at(-1), reactionTime = 2.49;
    const chase = c.pursuitPath(event.w, event.f, reactionTime + 0.1, c.mDef(reactionTime),
      play.yd == null ? null : 262 + 7 * play.yd);
    assert.ok(chase.path.every((point, index) => !index || point[2] <= chase.path[index - 1][2]),
      `film play ${play.n}`);
  }
});

test("a correct wingback read at 0.8 seconds keeps leverage and makes contact", () => {
  const c = context(
    section("const S=", "const FORMATIONS=") +
      "\nlet cur,choice=null,phase='anim',t=2.8,pt=2,rt=2.3,rs=0,tk=null,df=null,pursuit=null,autoTackle=null,dif=1,score=0;\n" +
      section("function polyAt", "function snapBallVisual") +
      section("function snapTimingQuality", "function speedTxt") +
      section("function mDef", "function mPos") +
      section("function pursuitPath", "opts.forEach(o=>"),
    {
      clamp: (n, min, max) => Math.max(min, Math.min(max, n)),
      key: () => "R:W",
      setBtns: () => {},
      msg: {},
      document: { getElementById: () => ({}) }
    }
  );
  for (const number of [3, 14]) {
    c.number = number;
    vm.runInContext("cur=PL.find(play=>play.n===number);choice=null;tk=null;df=null;pursuit=null", c);
    c.pick("R:W");
    const tackle = vm.runInContext("tk", c), path = vm.runInContext("pursuit", c);
    assert.ok(tackle && !tackle.secondaryDefender, `film play ${number}`);
    assert.ok(tackle.t >= vm.runInContext("cur.ball.at(-1).f", c));
    for (let i = 1; i < path.length; i++) {
      const [time, x, y] = path[i], [before, px, py] = path[i - 1];
      assert.ok(Math.hypot(x - px, y - py) <= 240 * (time - before) + 1e-8);
    }
    const [, x, y] = path.at(-1), target = c.pos(tackle.id, tackle.t);
    assert.ok(Math.hypot(x - target[0], y - (target[1] + 2)) <= 8);
  }
});

test("a correct run read tackles every recorded run that does not score", () => {
  const c = context(
    section("const S=", "const FORMATIONS=") +
      "\nconst clamp=(n,min,max)=>Math.max(min,Math.min(max,n)); let cur,choice=null,phase='anim',t=2.8,pt=2,rt=1.5,rs=0,tk=null,df=null,pursuit=null,autoTackle=null,dif=1,score=0;\n" +
      "const key=()=>cur.ans==='P'?'P':cur.ans+':'+(({qb:'Q',rb:'B'})[cur.ball[cur.ball.length-1].w]||'W');\n" +
      section("function polyAt", "function snapBallVisual") +
      section("function snapTimingQuality", "function speedTxt") +
      section("function mDef", "function mPos") +
      section("function pursuitPath", "function outsideReadTackle") +
      section("function outsideReadTackle", "opts.forEach(o=>"),
    {
      setBtns() {},
      msg: {},
      document: { getElementById: () => ({}) }
    }
  );
  const runs = vm.runInContext("PL.filter(play=>play.ans!=='P')", c);
  for (const play of runs) {
    for (const reaction of [0.6, 1.5, 2.4, 2.8]) {
      c.play = play;
      c.reaction = reaction;
      vm.runInContext("cur=play;choice=null;tk=null;df=null;pursuit=null;autoTackle=automaticTackleForPlay();secondaryBackup=automaticTackleForPlay(['c1','c2','s1']);rt=reaction;t=reaction<=2?reaction:2+(reaction-2)*.7", c);
      c.pick(vm.runInContext("key()", c));
      const tackle = vm.runInContext("tk", c);
      assert.ok(tackle || (play.yd != null && c.pos(play.ball.at(-1).w, 5.4)[1] >= 262 + 7 * play.yd),
        `film play ${play.n}, reaction ${reaction}s`);
    }
  }
});

test("medium outside runs follow the requested reaction and gain windows", () => {
  const c = context(
    section("const S=", "const FORMATIONS=") +
      "\nconst clamp=(n,min,max)=>Math.max(min,Math.min(max,n)); let cur,choice=null,phase='anim',t,pt,rt,rs=0,tk=null,df=null,pursuit=null,autoTackle=null,dif=1,score=0;\n" +
      "const key=()=>cur.ans+':'+(({qb:'Q',rb:'B'})[cur.ball[cur.ball.length-1].w]||'W');\n" +
      section("function polyAt", "function snapBallVisual") +
      section("function snapTimingQuality", "function speedTxt") +
      section("function mDef", "function mPos") +
      section("function pursuitPath", "opts.forEach(o=>"),
    { setBtns() {}, msg: {}, document: { getElementById: () => ({}) } }
  );
  const runs = vm.runInContext("PL.filter(play=>play.ans==='L'||play.ans==='R')", c);
  for (const play of runs) for (const reaction of [0.6, 0.7, 0.71, 0.9, 0.91, 1, 1.2]) {
    c.play = { ...play, yd: 75 };
    c.reaction = reaction;
    vm.runInContext("cur=play;choice=null;tk=null;df=null;pursuit=null;autoTackle=automaticTackleForPlay();secondaryBackup=automaticTackleForPlay(['c1','c2','s1']);rt=1.5+reaction;t=2+reaction", c);
    c.pick(vm.runInContext("key()", c));
    const tackle = vm.runInContext("tk", c);
    assert.ok(tackle, `film ${play.n}, reaction ${reaction}`);
    const gain = Math.round((c.pos(tackle.id, tackle.t)[1] - 262) / 7);
    if (reaction <= .7) assert.ok(gain < 2, `film ${play.n}, ${reaction}s: ${gain} yards`);
    else if (reaction <= .9) assert.ok(gain >= 2 && gain <= 5, `film ${play.n}, ${reaction}s: ${gain} yards`);
    else if (!tackle.secondaryDefender) assert.ok(gain > 5, `film ${play.n}, ${reaction}s: ${gain} yards`);
    const path = vm.runInContext("pursuit", c);
    for (let i = 1; i < path.length; i++) {
      const [time, x, y] = path[i], [before, px, py] = path[i - 1];
      if (reaction > .9) {
        assert.ok(Math.hypot(x - px, y - py) <= 110 * (time - before) + 1e-8,
          `film ${play.n}, ${reaction}s: late pursuit is too fast`);
      }
      assert.ok(y <= py + 1e-8, `film ${play.n}, ${reaction}s: linebacker moved backward`);
    }
    if (reaction <= .9) {
      const [, x, y] = path.at(-1), target = c.pos(tackle.id, tackle.t);
      assert.ok(Math.hypot(x - target[0], y - target[1]) <= 8 + 1e-8,
        `film ${play.n}, ${reaction}s: missed contact`);
    }
  }
});

test("late outside pursuit holds space instead of running past the carrier", () => {
  const c = context(
    "const END=5.4, DEFENDER_SPEED=80;\n" + section("function pursuitPath", "function pick"),
    { pos: () => [180, 280] }
  );
  const chase = c.pursuitPath("rb", 2, 2, [165, 280], null, false, 110, 16, true, 6);
  assert.equal(chase.time, null);
  assert.ok(chase.path.every(([, x, y]) => Math.hypot(x - 180, y - 282) >= 10 - 1e-8));
  assert.ok(chase.path.at(-1)[1] < 180, "the linebacker stays behind the runner");
});

test("a tackle only registers within a reasonable contact distance", () => {
  const c = context(
    "const END=5.4, DEFENDER_SPEED=0;\n" +
      section("function pursuitPath", "function pick"),
    { pos: () => [100, 100] }
  );
  assert.ok(Math.abs(c.pursuitPath("rb", 2, 2, [108, 102]).time - 2.12) < 1e-8);
  assert.equal(c.pursuitPath("rb", 2, 2, [109, 102]).time, null);
});

test("the center climbs to block the other linebacker on middle runs", () => {
  const c = context(
    section("const S=", "const FORMATIONS=") +
    "\nlet cur={ans:'M',tr:{},ball:[{w:'rb',t:0}],bk:{}},tk=null,df=null,pursuit=null,autoTackle=null;\n" +
    "function pos(id){return S[id]} function ballPos(){return S.rb} function mDef(){return D.m} function mPos(){return D.m} function pathPosition(){return [0,0]} function clamp(n,a,b){return Math.max(a,Math.min(b,n))}\n" +
    section("function playerPositions", "function fp()") +
    section("function effectiveBlocks", "function pathPosition")
  );
  const pre = c.playerPositions(2), block = c.playerPositions(2.8);
  assert.ok(block.O.ol3[1] > pre.O.ol3[1]);
  assert.ok(Math.hypot(block.O.ol3[0] - block.E.l3[0], block.O.ol3[1] - block.E.l3[1]) <= 15);
  assert.equal(vm.runInContext("effectiveBlocks().ol3", c), "l3");
  vm.runInContext("cur.ans='R'", c);
  assert.equal(vm.runInContext("effectiveBlocks().ol3", c), undefined);
});

test("a cornerback can only make a secondary tackle when ahead and in the carrier's path", () => {
  const c = context(
    "const END=5.4,D={c1:[100,311],c2:[400,100]},cur={ans:'R',bk:{}};\n" +
      section("function supportDefenderPos", "function pick"),
    {
      ballPos: () => [100, 300],
      pos: (_, time) => [100, 300 + (time - 2) * 10]
    }
  );
  assert.equal(c.secondaryDefenderTackle("rb", 2.2, 2.2).defender, "c1");
  vm.runInContext("D.c1=[100,290]", c);
  assert.equal(c.secondaryDefenderTackle("rb", 2.2, 2.2), null);
  vm.runInContext("D.c1=[100,311];cur.bk={rb:'c1'}", c);
  assert.equal(c.secondaryDefenderTackle("rb", 2.2, 2.2), null);
});

test("corner and safety reaction delays produce different real tackle gains", () => {
  const c = context(
    section("const S=", "const FORMATIONS=") +
      "\nlet cur,tk=null,df=null;\n" +
      section("function polyAt", "function snapBallVisual") +
      section("function supportDefenderPos", "function pick")
  );
  for (const [number, defender] of [[32, "c2"], [4, "s1"]]) {
    c.number = number;
    vm.runInContext("cur={...PL.find(play=>play.n===number),yd:75}", c);
    const gains = [];
    for (const delay of [.1, .9]) {
      c.secondaryDelays = { c1: delay, c2: delay, s1: delay };
      const tackle = c.automaticTackleForPlay([defender]);
      assert.equal(tackle.defender, defender);
      const first = tackle.path[0], start = c.supportDefenderPos(defender, first[0]);
      assert.ok(Math.hypot(first[1] - start[0], first[2] - start[1]) < 1e-8);
      for (let i = 1; i < tackle.path.length; i++) {
        const [time, x, y] = tackle.path[i], [before, px, py] = tackle.path[i - 1];
        assert.ok(Math.hypot(x - px, y - py) <= 160 * (time - before) + 1e-8);
      }
      const [x, y] = c.pathPosition(tackle.path, tackle.time);
      const carrier = c.pos(vm.runInContext("cur.ball.at(-1).w", c), tackle.time);
      assert.ok(Math.hypot(x - carrier[0], y - carrier[1]) <= 8);
      gains.push(Math.round((carrier[1] - 262) / 7));
    }
    assert.ok(gains[1] > gains[0], `film ${number}: ${gains}`);
  }
});

test("a corner closes on a nearby catch and makes contact without teleporting", () => {
  const c = context(
    "const END=5.4,D={c1:[100,320],c2:[400,100]},cur={ans:'P',bk:{}};\n" +
      section("function supportDefenderPos", "function pick"),
    {
      ballPos: () => [100, 300],
      pos: (_, time) => [100, 300 + 20 * (time - 3)]
    }
  );
  const tackle = c.secondaryDefenderTackle("wr", 3, 3);
  assert.equal(tackle.defender, "c1");
  assert.ok(tackle.time >= 3.1);
  for (let i = 1; i < tackle.path.length; i++) {
    const [time, x, y] = tackle.path[i], [before, px, py] = tackle.path[i - 1];
    assert.ok(Math.hypot(x - px, y - py) <= 160 * (time - before) + 1e-8);
  }
  const [x, y] = c.pathPosition(tackle.path, tackle.time);
  const receiver = c.pos("wr", tackle.time);
  assert.ok(Math.hypot(x - receiver[0], y - receiver[1]) <= 8);
  vm.runInContext("cur.bk={wr:'c1'}", c);
  assert.equal(c.secondaryDefenderTackle("wr", 3, 3), null);
  vm.runInContext("cur.bk={};D.c1=[400,100]", c);
  assert.equal(c.secondaryDefenderTackle("wr", 3, 3), null);
});

test("a corner cannot catch a receiver who escapes faster or crosses the goal line", () => {
  const c = context(
    "const END=5.4,D={c1:[100,275],c2:[400,100]},cur={ans:'P',bk:{}};\n" +
      section("function supportDefenderPos", "function pick"),
    { ballPos: () => [100, 300], pos: (_, time) => [100, 300 + 150 * (time - 3)] }
  );
  assert.equal(c.secondaryDefenderTackle("wr", 3, 3), null);
  vm.runInContext("D.c1=[100,310]", c);
  assert.equal(c.secondaryDefenderTackle("wr", 3, 3, 310), null);
  assert.equal(c.secondaryDefenderTackle("wr", 3, 3, 310, ["c1"], { c1: .9 }), null);
});

test("a nearby corner tackles the receiver on the real play-action pass", () => {
  const c = context(
    section("const S=", "const FORMATIONS=") +
      "\nlet cur,tk=null,df=null;\n" +
      section("function polyAt", "function snapBallVisual") +
      section("function supportDefenderPos", "function pick")
  );
  vm.runInContext("cur=PL.find(play=>play.n===13)", c);
  const result = c.automaticTackleForPlay();
  assert.equal(result.defender, "c2");
  assert.ok(result.time >= vm.runInContext("cur.ball.at(-1).f", c));
  c.resultTime = result.time;
  assert.ok(vm.runInContext("pos(cur.ball.at(-1).w, END)[1]", c) -
    vm.runInContext("pos(cur.ball.at(-1).w, resultTime)[1]", c) > 0);
});

test("a nearby teammate finishes a no-read play without moving the linebacker to the tackle", () => {
  const c = context(
    "const END=5.4,DEFENDER_SPEED=0,D={l1:[100,311],l2:[400,100],l3:[400,100],c1:[400,100],c2:[400,100],s1:[400,100],m:[0,0]};\n" +
      "let cur={ans:'R',ball:[{w:'qb',t:0},{w:'rb',t:2.2,f:2.2}],bk:{}},choice='X',phase='anim',t=2.2,pt=2.2,rt=1.5,rs=0,tk=null,df=null,pursuit=null,autoTackle=null,dif=0,score=0;\n" +
      section("function pursuitPath", "function pick") +
      section("function mPos", "function outcome()"),
    {
      ballPos: () => [100, 302],
      pos: (_, time) => [100, 300 + (time - 2) * 10],
      mDef: () => [0, 0],
      clamp: (n, min, max) => Math.max(min, Math.min(max, n))
    }
  );
  vm.runInContext("autoTackle=automaticTackleForPlay(); applyAutomaticTackle(2.2)", c);
  assert.equal(vm.runInContext("tk.secondaryDefender", c), "l1");
  assert.deepEqual([...c.mPos(2.3)], [0, 0]);
  vm.runInContext("tk=null;D.l1=[100,500]", c);
  assert.equal(vm.runInContext("automaticTackleForPlay()", c), null);
});

test("pursuit ends at the goal line rather than chasing beyond a touchdown", () => {
  const c = context(
    "const END=5.4, DEFENDER_SPEED=80;\n" + section("function pursuitPath", "function pick"),
    { pos: (_, time) => [300, 260 + 40 * (time - 2)] }
  );
  const chase = c.pursuitPath("rb", 2, 2, [165, 280], 281);
  assert.equal(chase.time, null);
  assert.ok(chase.path.at(-1)[0] < 2.6);
});

test("a touchdown gain stops at the goal line", () => {
  const c = context(
    "const END=5.4; let tk=null,df=null; const cur={yd:3,ball:[{w:'qb'}]};\n" +
    section("function yds()", "function sit()"),
    { pos: () => [165, 332] }
  );
  assert.equal(c.yds(), 3);
});
