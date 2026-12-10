// Placing, moving and removing markers; panning and zooming, by mouse and touch.
import {
  check,
  guesserState,
  log,
  mouseDrag,
  OUT,
  pickEasyClue,
  piecesInDOM,
  rect,
  run,
  scaleOf,
  sleep,
  startGame,
  worldTransform,
} from "./lib.mjs";

await run(async () => {
  const { G, Q } = await startGame();
  await pickEasyClue(G, Q);

  await G.waitForSelector('[title="main idea pin"]');
  check("toolbox shown to clue giver only", !(await Q.$('[title="main idea pin"]')));

  // show the whole map so every target is on screen
  await G.click('[title="show the whole map"]');
  await sleep(500);
  let s = await scaleOf(G);
  log("giver map scale after fit:", s.toFixed(3));

  // A: main pin onto fire
  const pinTool = await rect(G, '[title="main idea pin"]');
  const fire = await rect(G, '[data-glyph="fire"]');
  await mouseDrag(G, { x: pinTool.cx, y: pinTool.cy }, { x: fire.cx, y: fire.cy });
  let q = await guesserState(Q);
  check("pin dropped on fire reaches guesser", q.pieces.length === 1 && q.marked.includes("fire"), JSON.stringify(q.marked));
  check("pin tool greyed out once placed", !!(await G.$('[title="main idea pin is on the map"]')));

  // B: a dot into open space (top-left map margin)
  const world = await G.$eval('[data-glyph="sun"]', (el) => { const r = el.parentElement.getBoundingClientRect(); return { l: r.left, t: r.top }; });
  const dotTool = await rect(G, '[title$="main idea dots left"]');
  await mouseDrag(G, { x: dotTool.cx, y: dotTool.cy }, { x: world.l + 15 * s, y: world.t + 15 * s });
  q = await guesserState(Q);
  check("dot in open space shows on the map but not in the strip", q.pieces.length === 2 && q.marked.length === 1, JSON.stringify(q.marked));
  check("dot counter went down", !!(await G.$('[title="9 main idea dots left"]')));

  // C: idea-1 dot just over sun's top edge (1 map unit of overlap) and one just missing it
  const sun = await rect(G, '[data-glyph="sun"]');
  const idea1Dot = async () => rect(G, '[title$="idea 1 dots left"]');
  let t = await idea1Dot();
  await mouseDrag(G, { x: t.cx, y: t.cy }, { x: sun.cx, y: sun.t - 8 * s });
  q = await guesserState(Q);
  check("dot overlapping sun by 1 unit counts for sun", q.marked.includes("sun"), JSON.stringify(q.marked));
  const beforeMiss = q.marked.length;
  // planet is also in the top row; aim 16 units above it so the 18-unit dot misses
  // by 7 (at this zoom one screen pixel is ~2 map units, so 1-unit misses aren't reliable)
  const planet = await rect(G, '[data-glyph="planet"]');
  t = await idea1Dot();
  await mouseDrag(G, { x: t.cx, y: t.cy }, { x: planet.cx, y: planet.t - 16 * s });
  q = await guesserState(Q);
  check("dot that misses planet doesn't count", !q.marked.includes("planet") && q.marked.length === beforeMiss && q.pieces.length === 4, JSON.stringify(q.marked));

  // D: move the pin from fire to water
  const ids = await piecesInDOM(G);
  const pinID = ids[0];
  const pinOnMap = await rect(G, `[data-piece="${pinID}"]`);
  const water = await rect(G, '[data-glyph="water"]');
  await mouseDrag(G, { x: pinOnMap.cx, y: pinOnMap.cy }, { x: water.cx, y: water.cy });
  await sleep(800); // guesser's slide animation
  q = await guesserState(Q);
  check("moving the pin updates the strip", q.marked.includes("water") && !q.marked.includes("fire"), JSON.stringify(q.marked));
  const gPos = await G.$eval(`[data-piece="${pinID}"]`, (el) => ({ left: parseFloat(el.style.left), top: parseFloat(el.style.top) }));
  const qPos = q.pieces.find((p) => p.id === pinID);
  check("pin lands at the same map spot for both players", Math.abs(gPos.left - qPos.left) < 0.6 && Math.abs(gPos.top - qPos.top) < 0.6, `giver ${JSON.stringify(gPos)} guesser ${JSON.stringify(qPos)}`);

  // E: drag the open-space dot back into the toolbox to remove it
  const openDotID = ids[1];
  const openDot = await rect(G, `[data-piece="${openDotID}"]`);
  const box = await rect(G, '[title="main idea pin is on the map"]');
  await mouseDrag(G, { x: openDot.cx, y: openDot.cy }, { x: box.cx, y: box.cy });
  q = await guesserState(Q);
  check("dragging a marker to the toolbox removes it", q.pieces.length === 3 && !q.pieces.some((p) => p.id === openDotID));
  check("dot counter back up", !!(await G.$('[title="10 main idea dots left"]')));

  // F: new marker let go over the toolbox places nothing; placed marker dropped off the map stays
  t = await rect(G, '[title$="idea 2 dots left"]');
  await mouseDrag(G, { x: t.cx, y: t.cy }, { x: t.cx + 30, y: t.cy + 4 });
  const offID = (await piecesInDOM(G)).find((id) => id !== pinID);
  const mapPos = () => G.$eval(`[data-piece="${offID}"]`, (el) => ({ cx: parseFloat(el.style.left), cy: parseFloat(el.style.top) }));
  const before = await mapPos();
  const from = await rect(G, `[data-piece="${offID}"]`);
  const side = await rect(G, "aside");
  await mouseDrag(G, { x: from.cx, y: from.cy }, { x: side.cx, y: side.cy });
  const after = await mapPos();
  q = await guesserState(Q);
  check("toolbox-to-toolbox drag places nothing", q.pieces.length === 3);
  check("marker dropped off the map stays where it was", Math.abs(after.cx - before.cx) < 1 && Math.abs(after.cy - before.cy) < 1);

  await G.screenshot({ path: `${OUT}/map-giver-desktop.png` });
  await Q.screenshot({ path: `${OUT}/map-guesser-desktop.png` });

  // G: guesser pans, wheel-zooms, uses buttons, taps for a caption
  const vp = await Q.$eval('[data-glyph="sun"]', (el) => { const r = el.parentElement.parentElement.getBoundingClientRect(); return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; });
  const t0 = await worldTransform(Q);
  await mouseDrag(Q, { x: vp.cx, y: vp.cy }, { x: vp.cx - 150, y: vp.cy - 90 }, 10);
  const t1 = await worldTransform(Q);
  check("mouse drag pans the guesser's map", t0 !== t1, `${t0} -> ${t1}`);
  const s0 = await scaleOf(Q);
  await Q.mouse.move(vp.cx, vp.cy);
  await Q.mouse.wheel({ deltaY: -300 });
  await sleep(200);
  const s1 = await scaleOf(Q);
  await Q.click('[title="zoom out"]');
  await sleep(400);
  const s2 = await scaleOf(Q);
  check("wheel zooms in, button zooms out", s1 > s0 && s2 < s1, `${s0.toFixed(2)} -> ${s1.toFixed(2)} -> ${s2.toFixed(2)}`);
  check("panning didn't move markers on the giver's map", (await guesserState(G)).pieces.length === 3);
  await Q.click('[title="show the whole map"]');
  await sleep(400);
  const moon = await rect(Q, '[data-glyph="moon"]');
  await Q.mouse.click(moon.cx, moon.cy);
  await sleep(200);
  check("tapping a picture shows its meanings", (await Q.$eval("[data-tooltip]", (el) => el.innerText)).includes("night"));

  // H: phones, with touch
  for (const p of [G, Q]) await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await sleep(800);
  const qCdp = await Q.createCDPSession();
  const touch = (type, points) => qCdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  const mvp = await Q.$eval('[data-glyph="sun"]', (el) => { const r = el.parentElement.parentElement.getBoundingClientRect(); return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; });
  // one finger pan
  const p0 = await worldTransform(Q);
  await touch("touchStart", [[mvp.cx, mvp.cy]]);
  for (let i = 1; i <= 10; i++) { await touch("touchMove", [[mvp.cx - i * 12, mvp.cy - i * 8]]); await sleep(10); }
  await touch("touchEnd", []);
  await sleep(600);
  const p1 = await worldTransform(Q);
  check("one-finger touch pans", p0 !== p1);
  // two finger pinch out
  const ps0 = await scaleOf(Q);
  await touch("touchStart", [[mvp.cx - 30, mvp.cy], [mvp.cx + 30, mvp.cy]]);
  for (let i = 1; i <= 10; i++) { await touch("touchMove", [[mvp.cx - 30 - i * 8, mvp.cy], [mvp.cx + 30 + i * 8, mvp.cy]]); await sleep(10); }
  await touch("touchEnd", []);
  await sleep(300);
  const ps1 = await scaleOf(Q);
  check("pinch zooms in", ps1 > ps0 * 1.5, `${ps0.toFixed(2)} -> ${ps1.toFixed(2)}`);

  // the clue giver drags a dot out of the toolbox with a finger
  const gCdp = await G.createCDPSession();
  const gTouch = (type, points) => gCdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  const piecesBefore = (await piecesInDOM(G)).length;
  const tool3 = await rect(G, '[title$="idea 3 dots left"]');
  const gvp = await G.$eval('[data-glyph="sun"]', (el) => { const r = el.parentElement.parentElement.getBoundingClientRect(); return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; });
  await gTouch("touchStart", [[tool3.cx, tool3.cy]]);
  for (let i = 1; i <= 15; i++) {
    await gTouch("touchMove", [[tool3.cx + ((gvp.cx - tool3.cx) * i) / 15, tool3.cy + ((gvp.cy - tool3.cy) * i) / 15]]);
    await sleep(10);
  }
  await gTouch("touchEnd", []);
  await sleep(800);
  const piecesAfter = (await piecesInDOM(G)).length;
  check("touch drag from the toolbox places a marker", piecesAfter === piecesBefore + 1, `${piecesBefore} -> ${piecesAfter}`);
  const newID = (await piecesInDOM(G)).at(-1);
  const landed = await rect(G, `[data-piece="${newID}"]`);
  check("touch-placed marker sits above the finger, where it was shown", Math.abs(landed.cx - gvp.cx) < 2 && Math.abs(landed.cy - (gvp.cy - 22)) < 2, `at ${landed.cx.toFixed(0)},${landed.cy.toFixed(0)} finger ${gvp.cx.toFixed(0)},${gvp.cy.toFixed(0)}`);
  const pageScroll = await G.evaluate(() => window.scrollY);
  check("dragging on the map doesn't scroll the page", pageScroll === 0, `scrollY ${pageScroll}`);

  await G.screenshot({ path: `${OUT}/map-giver-phone.png` });
  await Q.evaluate(() => document.querySelector("[data-marked]")?.scrollIntoView({ block: "center" }));
  await sleep(300);
  await Q.screenshot({ path: `${OUT}/map-guesser-phone.png` });
});
