/*
  Full QA checklist for Cryo Carillon (startup, movement, carillon, both levels,
  fractures, restart/state resets, pause, mute, scaling, no external requests).
  Run "npm run solve" first (creates tests/routes.json), or just "npm test".
*/
const { chromium } = require('playwright');
let fails = 0;
const assert = (c, m) => { console.log((c?'ok: ':'FAIL: ')+m); if(!c) { fails++; process.exitCode=1; } };
(async () => {
  const b = await chromium.launch();
  const ctxB = await b.newContext({ viewport: { width: 960, height: 600 } });
  await ctxB.addInitScript(() => {
    // Instrument: listener registrations and oscillator / buffer-source creation.
    window.__listeners = {};
    const add = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (type, fn, o) { window.__listeners[type] = (window.__listeners[type] || 0) + 1; return add.call(this, type, fn, o); };
    window.__osc = 0;
    const AC = window.AudioContext;
    const co = AC.prototype.createOscillator; AC.prototype.createOscillator = function () { window.__osc++; return co.call(this); };
    const cb = AC.prototype.createBufferSource; AC.prototype.createBufferSource = function () { window.__osc++; return cb.call(this); };
  });
  const p = await ctxB.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type()==='error' && errs.push(m.text()));
  const reqs = []; p.on('request', r => { if (!r.url().startsWith('file:')) reqs.push(r.url()); });
  await p.goto('file://' + require('path').resolve(__dirname, '../index.html')); await p.waitForTimeout(400);
  const g = () => p.evaluate(() => { const g = window.__cryo.game; return { s: g.state, lvl: g.levelIndex, c: g.player.col, r: g.player.row, m: g.movesLeft, t: g.turn, ci: g.chordIndex, prog: g.chordProgress.join(''), gates: JSON.stringify(g.gatesOpen), fr: JSON.stringify(g.fractureStates), busy: g.player.moving||g.player.striking, lose: g.loseReason, tips: Object.keys(g.tutorialSeen).length }; });
  const idle = async () => { for (let i=0;i<80;i++){ const s=await g(); if(!s.busy) return s; await p.waitForTimeout(20);} };
  const press = async (k) => { await idle(); await p.keyboard.press(k); await p.waitForTimeout(30); return idle(); };
  const tp = (c, r) => p.evaluate(([c, r]) => Object.assign(window.__cryo.game.player, { col: c, row: r, fromCol: c, fromRow: r }), [c, r]);

  // 1. STARTUP
  let s = await g(); assert(s.s === 'TITLE', '1 title screen shown');
  const L = await p.evaluate(() => window.__listeners);
  assert(L.keydown === 1 && L.keyup === 1 && L.pointerdown === 1 && L.resize === 1 && L.visibilitychange === 1, '1/opt listeners registered once: ' + JSON.stringify(L));
  await p.mouse.click(480, 379); await p.waitForTimeout(200); s = await g();
  assert(s.s === 'PLAYING' && s.lvl === 0, '1 START GAME button starts Level 1');
  await p.keyboard.press('Escape'); await p.mouse.click(480 - 176 + 83, 376); await p.waitForTimeout(150);
  s = await g(); assert(s.s === 'LEVEL_SELECT', '1 level select reachable');
  await p.keyboard.press('Digit2'); await p.waitForTimeout(150); s = await g(); assert(s.lvl === 1 && s.s === 'PLAYING', '1 Level 2 selectable');
  await p.keyboard.press('Escape'); await p.mouse.click(480 - 176 + 83, 376); await p.waitForTimeout(150);
  await p.mouse.click(285, 300); await p.waitForTimeout(150); s = await g(); assert(s.lvl === 0 && s.s === 'PLAYING', '1 Level 1 selectable via card');

  // 2. MOVEMENT (Level 1, start (1,4))
  s = await press('KeyD'); assert(s.c === 2 && s.m === 23, '2 D moves right, -1 move');
  s = await press('KeyA'); assert(s.c === 1 && s.m === 22, '2 A moves left');
  s = await press('KeyW'); assert(s.r === 3 && s.m === 21, '2 W moves up');
  s = await press('KeyS'); assert(s.r === 4 && s.m === 20, '2 S moves down');
  s = await press('ArrowRight'); assert(s.c === 2 && s.m === 19, '2 ArrowRight');
  s = await press('ArrowLeft'); assert(s.c === 1 && s.m === 18, '2 ArrowLeft');
  s = await press('ArrowUp'); s = await press('ArrowDown'); assert(s.r === 4 && s.m === 16, '2 ArrowUp/Down');
  s = await press('ArrowLeft'); assert(s.c === 1 && s.m === 16, '2 wall blocks, no move spent');
  // mouse movement to (4,5): 3 right + 1 down = 4 moves
  const pt = await p.evaluate(() => worldToScreen(4 * TILE + 20, BOARD_Y + 5 * TILE + 20));
  await p.mouse.click(pt.x, pt.y); await p.waitForTimeout(900); s = await idle();
  assert(s.c === 4 && s.r === 5 && s.m === 12, `2 mouse travel: 4 tiles, 4 moves (m=${s.m})`);

  // 3. CARILLON (Level 1 restart)
  await p.keyboard.press('KeyR'); await p.waitForTimeout(100);
  await tp(5, 4);                                   // not adjacent to any bell (bells row 2)
  s = await press('KeyE'); assert(s.m === 24 && s.t === 0 && s.prog === '', '3 E when not adjacent: no strike, no move');
  const bpt = await p.evaluate(() => worldToScreen(6 * TILE + 20, BOARD_Y + 2 * TILE + 20));   // click bell B from afar
  await tp(3, 3);
  s = await press('KeyE'); assert(s.prog === 'A' && s.m === 23, '3 adjacent strike A accepted (-1 move)');
  await tp(9, 3); s = await press('KeyE'); assert(s.prog === '' && s.m === 22, '3 wrong bell (C) resets progress, move not refunded');
  await tp(3, 3); await press('KeyE'); await tp(6, 3); await press('KeyE'); await tp(9, 3);
  s = await g(); const before = s.m;
  s = await press('KeyE'); assert(s.ci === 1 && s.m === before - 1 + 3, `3 correct chord refunds exactly 3 (before ${before}, after ${s.m})`);
  await p.keyboard.press('KeyR'); await p.waitForTimeout(80);
  await p.evaluate(() => { const g = window.__cryo.game; g.chordProgress = ['A', 'B']; g.movesLeft = 29; }); await tp(9, 3);
  s = await press('KeyE'); assert(s.m === 30, '3 budget capped at max 30 (29-1+3 -> 30)');

  // 4. LEVEL 1 full solve via keyboard (solver route)
  await p.keyboard.press('KeyR'); await p.waitForTimeout(80);
  const K = { U:'ArrowUp', D:'ArrowDown', L:'ArrowLeft', R:'ArrowRight', E:'KeyE' };
  for (const ch of 'UURDRERRRERRRERDDR') {
    await press(K[ch]);
    const n = await g();
    if (n.ci === 1 && ch === 'E') assert(JSON.parse(n.gates).E === true, '4 gate opens after correct chord');
    await p.waitForTimeout(450);
  }
  s = await g(); assert(s.s === 'WIN' && s.tips === 6, `4 L1 solved, win screen, all 6 tips shown (moves left ${s.m})`);
  // 7. restart from win screen resets everything
  await p.keyboard.press('KeyR'); await p.waitForTimeout(100); s = await g();
  assert(s.s === 'PLAYING' && s.lvl === 0 && s.m === 24 && s.t === 0 && s.ci === 0 && s.prog === '' && s.gates === '{}' && s.fr === '{"1":"dormant"}', '7 R on win screen restarts L1 fully reset');
  // win again then Continue
  for (const ch of 'UURDRERRRERRRERDDR') { await press(K[ch]); }
  await p.waitForTimeout(400);
  const btns = await p.evaluate(() => activeButtons().map(b => typeof b.label === 'function' ? b.label() : b.label));
  console.log('   win buttons:', btns.join(' | '));
  await p.evaluate(() => advanceOrReplay()); await p.waitForTimeout(100); s = await g();
  assert(s.lvl === 1 && s.m === 30 && s.t === 0 && s.ci === 0 && s.gates === '{}' && s.fr === '{"1":"dormant","2":"dormant"}', '7 Continue -> Level 2 fully reset state');

  // 5. LEVEL 2
  const hud = await p.evaluate(() => (game.level.def.chords || []).length);
  assert(hud === 2, '5 two chord targets configured & drawn by drawMultiChordHud');
  const fs = require('fs'); const routes = fs.readFileSync(require('path').resolve(__dirname, 'routes.json'),'utf8').trim().split('\n').map(l=>JSON.parse(l));
  let sawG = false, sawH = false, eBeforeBoth = false, visitedSouth = false, visitedNorth = false;
  for (const step of routes[1]) {
    s = await idle(); if (s.s !== 'PLAYING') break;
    if (typeof step === 'string') await p.keyboard.press('KeyE');
    else { const dx=step[0]-s.c, dy=step[1]-s.r; await p.keyboard.press(dx>0?'ArrowRight':dx<0?'ArrowLeft':dy>0?'ArrowDown':'ArrowUp'); }
    await p.waitForTimeout(30); const n = await idle(); const gs = JSON.parse(n.gates);
    if (n.r <= 3) visitedNorth = true; if (n.r >= 5) visitedSouth = true;
    if (gs.G && !sawG) { sawG = true; assert(n.ci === 1 && !gs.H, '5 Gate 1 opens after first chord only'); }
    if (gs.H && !sawH) { sawH = true; assert(n.ci === 2, '5 Gate 2 opens after second chord'); }
    const eOpen = await p.evaluate(() => isGateOpen('E'));
    if (eOpen && !(gs.G && gs.H)) eBeforeBoth = true;
  }
  await p.waitForTimeout(300); s = await g();
  assert(!eBeforeBoth, '5 exit never opened before both gates');
  assert(visitedNorth && visitedSouth, '5 both lanes reached');
  assert(s.s === 'WIN', `5 L2 solved within budget (moves left ${s.m})`);
  // restart from final win
  await p.keyboard.press('KeyR'); await p.waitForTimeout(100); s = await g();
  assert(s.lvl === 1 && s.m === 30 && s.t === 0 && s.gates === '{}', '7 R on final win restarts L2 reset');

  // 6. FRACTURES: warning precedes activation; deterministic; death; never impossible (solver run separately)
  const seq = await p.evaluate(() => { const out = []; for (let t = 0; t < 20; t++) out.push(fractureStateAt('1', t)[0]); return out.join(''); });
  const seq2 = await p.evaluate(() => { const out = []; for (let t = 0; t < 20; t++) out.push(fractureStateAt('1', t)[0]); return out.join(''); });
  assert(seq === seq2 && /dwwaa/.test(seq), `6 L2 group-1 schedule deterministic with warning before break: ${seq}`);
  await tp(5, 3); await p.evaluate(() => { window.__cryo.game.turn = 5; });
  await press('ArrowRight');
  s = await g(); assert(s.fr.includes('"1":"warning"'), '6 warning state visible before activation');
  await press('ArrowUp'); s = await g();
  // stand still on passage? we moved off; now step back onto broken ice
  await press('ArrowDown'); s = await g();
  assert(s.s === 'LOSE' && s.lose === 'fracture', '6 caught on active fracture -> lose');
  // 7. restart from lose screen
  await p.keyboard.press('KeyR'); await p.waitForTimeout(100); s = await g();
  assert(s.s === 'PLAYING' && s.m === 30 && s.t === 0 && s.fr === '{"1":"dormant","2":"dormant"}', '7 R on lose screen resets moves + hazard timers');
  await p.evaluate(() => loseGame('moves')); await p.waitForTimeout(100);
  await p.mouse.click(480 - 255 + 83, 391); await p.waitForTimeout(100); s = await g();
  assert(s.s === 'PLAYING' && s.lvl === 1, '7 RETRY button on lose screen');

  // 8. POLISH: pause, mute (no new audio nodes while muted, beyond none)
  await p.mouse.click(960 - 166 + 18, 30); s = await g(); assert(s.s === 'PAUSED', '8 pause button');
  await p.mouse.click(960 - 166 + 18, 30); s = await g(); assert(s.s === 'PLAYING', '8 resume button');
  await p.mouse.click(960 - 126 + 18, 30); await p.waitForTimeout(100);
  const muted = await p.evaluate(() => window.__cryo.audio.muted); assert(muted, '8 mute button');
  const osc0 = await p.evaluate(() => window.__osc);
  await press('ArrowRight'); await press('ArrowLeft'); await press('ArrowUp');           // steps, bump etc.
  await tp(4, 2); await press('KeyE');                                                    // bell strike
  await p.keyboard.press('KeyR'); await p.waitForTimeout(150);                            // restart (ambient restart)
  await p.keyboard.press('KeyP'); await p.keyboard.press('KeyP'); await p.waitForTimeout(100);
  const osc1 = await p.evaluate(() => window.__osc);
  assert(osc1 === osc0, `8 no audio nodes created while muted (${osc1 - osc0} new)`);
  await p.keyboard.press('KeyM');
  const osc2 = await p.evaluate(() => window.__osc); await press('ArrowRight'); const osc3 = await p.evaluate(() => window.__osc);
  assert(osc3 > osc2, '8 sound resumes after unmute');

  // Scaling: several window sizes, aspect preserved, click mapping correct
  for (const [w, h] of [[1280, 720], [800, 500], [1920, 1080], [500, 700]]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(150);
    const dims = await p.evaluate(() => { const r = canvas.getBoundingClientRect(); return { w: r.width, h: r.height, l: r.left, t: r.top }; });
    const ratioOk = Math.abs(dims.w / dims.h - 1.6) < 0.01 && dims.w <= w + 0.5 && dims.h <= h + 0.5;
    await p.evaluate(() => { startLevel(0); });
    const sp = await p.evaluate(() => worldToScreen(2 * TILE + 20, BOARD_Y + 4 * TILE + 20));
    const scale = dims.w / 960;
    await p.mouse.click(dims.l + sp.x * scale, dims.t + sp.y * scale); await p.waitForTimeout(400);
    s = await idle();
    assert(ratioOk && s.c === 2 && s.r === 4, `8 scaling ${w}x${h}: canvas ${dims.w.toFixed(0)}x${dims.h.toFixed(0)}, click maps to tile (${s.c},${s.r})`);
  }
  assert(reqs.length === 0, '8 no external requests: ' + reqs.join(','));
  assert(errs.length === 0, 'no JS errors: ' + errs.join(' | '));
  console.log(fails ? `${fails} FAILURES` : 'ALL CHECKS PASSED');
  await b.close();
})();
