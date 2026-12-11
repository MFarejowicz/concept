// Game screen layout: spotlight, guess panel, scores drawer, phone sheet, invite link,
// late joiners and the round-over card.
import {
  check,
  hasText,
  mouseDrag,
  newPlayer,
  OUT,
  pickEasyClue,
  rect,
  run,
  sleep,
  startGame,
  URL,
  waitText,
} from "./lib.mjs";

await run(async () => {
  const { code, A, G, Q, qName } = await startGame({ clipboard: true });

  // phone-sized guesser while the clue is being picked: no gap under the sheet
  await Q.setViewport({ width: 392, height: 770, isMobile: true, hasTouch: true });
  await sleep(700);
  const pickPhone = await Q.evaluate(() => {
    const d = document.querySelector("aside").getBoundingClientRect();
    return { bottom: d.bottom, vh: innerHeight, page: document.documentElement.scrollHeight };
  });
  check("phone, picking phase: guess sheet reaches the bottom of the screen", Math.abs(pickPhone.bottom - pickPhone.vh) < 1.5, JSON.stringify(pickPhone));
  await Q.screenshot({ path: `${OUT}/v2-picking-phone.png` });
  // opening the scores drawer slides over the page; it mustn't shrink the map
  const mapH = () => Q.$eval("[data-glyph]", (el) => el.parentElement.parentElement.getBoundingClientRect().height);
  const mapBefore = await mapH();
  await Q.click('button[title="show scores"]');
  await sleep(700);
  const mapOpen = await mapH();
  const sheetBottom = await Q.$eval("aside", (el) => el.getBoundingClientRect().bottom);
  await Q.screenshot({ path: `${OUT}/v2-picking-phone-scores.png` });
  await Q.click('button[title="hide scores"]');
  await sleep(700);
  const mapClosed = await mapH();
  check("phone, short page: opening scores doesn't change the map's height", Math.abs(mapOpen - mapBefore) < 1 && Math.abs(mapClosed - mapBefore) < 1, `${mapBefore} -> ${mapOpen} -> ${mapClosed}`);
  check("phone, short page: open sheet still reaches the bottom of the screen", Math.abs(sheetBottom - 770) < 1.5, `bottom ${sheetBottom}`);
  await Q.setViewport({ width: 1300, height: 900 });
  await sleep(700);
  await pickEasyClue(G, Q);

  // room code copies the invite link
  await A.click(`button[title="copy invite link"]`);
  await sleep(200);
  const clip = await A.evaluate(() => navigator.clipboard.readText()).catch((e) => "ERR " + e.message);
  check("tapping the room code copies the room link", clip === `${URL}/room/${code}`, clip);
  check("room code shows 'copied!'", await hasText(A, "copied!"));

  // the toolbox doesn't cover any picture in the starting or fitted view
  const covered = () => G.evaluate(() => {
    const box = document.querySelector('[title="clear every marker"]').parentElement.getBoundingClientRect();
    return [...document.querySelectorAll("[data-glyph]")].filter((t) => {
      const r = t.getBoundingClientRect();
      return r.bottom > box.top && r.top < box.bottom && r.right > box.left && r.left < box.right;
    }).map((t) => t.dataset.glyph);
  });
  check("starting view: toolbox covers no pictures", (await covered()).length === 0, (await covered()).join(","));
  await G.click('[title="show the whole map"]');
  await sleep(500);
  check("whole-map view: toolbox covers no pictures", (await covered()).length === 0, (await covered()).join(","));

  // place on a top-row picture without panning, plus a few more
  const place = async (tool, glyph, dx = 0, dy = 0) => {
    const t = await rect(G, tool);
    const tile = await rect(G, `[data-glyph="${glyph}"]`);
    const s = tile.w / 56;
    await mouseDrag(G, { x: t.cx, y: t.cy }, { x: tile.cx + dx * s, y: tile.cy + dy * s });
  };
  await place('[title="main idea pin"]', "red");
  await place('[title$="main idea dots left"]', "fire", 12, 12);
  await place('[title$="main idea dots left"]', "sun", -14, -14);
  await place('[title="idea 1 pin"]', "water");
  await place('[title$="idea 1 dots left"]', "circle", 10, -12);
  const marked = await Q.$$eval("[data-marked]", (els) => els.map((e) => e.dataset.marked));
  check("top-row picture (red) can be marked straight from the fitted view", marked.includes("red"), marked.join(","));

  // spotlight
  const spot = await Q.evaluate(() => {
    const grid = document.querySelector("[data-marked]").parentElement;
    const items = [...grid.children];
    const tops = [...new Set(items.map((i) => Math.round(i.getBoundingClientRect().top)))];
    return {
      title: grid.parentElement.firstElementChild.textContent,
      text: items.map((i) => i.innerText.trim()).join(""),
      perRow: items.filter((i) => Math.round(i.getBoundingClientRect().top) === tops[0]).length,
      rows: tops.length,
      scrolls: grid.scrollWidth > grid.clientWidth,
    };
  });
  check("section is called spotlight", spot.title === "spotlight");
  check("no text under spotlight pictures (pin symbols aside)", spot.text.replace(/[★1-4]/g, "") === "", JSON.stringify(spot.text));
  check("spotlight doesn't scroll sideways", !spot.scrolls);
  check("idea summary box is gone", !(await Q.$('[class*="summary"]')));
  const look = await Q.$eval('[data-marked="fire"]', (el) => ({
    opacity: getComputedStyle(el.querySelector('span[style*="left"]')).opacity,
    fill: el.querySelector("svg").getBoundingClientRect().width / el.getBoundingClientRect().width,
  }));
  check("spotlight markers are see-through", Number(look.opacity) < 1, look.opacity);
  check("spotlight pictures fill ~90-95% of the box", look.fill >= 0.88 && look.fill <= 0.96, look.fill.toFixed(2));

  const fireItem = await rect(Q, '[data-marked="fire"]');
  await Q.mouse.click(fireItem.cx, fireItem.cy);
  await sleep(200);
  const tipText = await Q.$eval('[data-marked="fire"]', (el) => el.innerText.replace(/\n/g, " "));
  check("tapping a spotlight picture shows its meanings", tipText.includes("fire") && tipText.includes("flame"), tipText);
  await Q.screenshot({ path: `${OUT}/v2-guesser-desktop.png` });
  await Q.mouse.click(5, 5);
  await sleep(200);
  check("tapping elsewhere closes it", (await Q.$eval('[data-marked="fire"]', (el) => el.innerText.trim())) === "");

  // guesses: newest first, under the input
  for (const g of ["one", "two", "three", "four", "five", "six"]) {
    await Q.type('input[placeholder="your guess..."]', g);
    await Q.keyboard.press("Enter");
    await sleep(150);
  }
  await sleep(600);
  const feed = await Q.evaluate(() => {
    const form = document.querySelector("form").getBoundingClientRect();
    const list = document.querySelector("ol");
    return { first: list.querySelector("li").innerText.replace(/\n/g, " "), listTop: list.getBoundingClientRect().top, formBottom: form.bottom };
  });
  check("guess list sits under the input", feed.listTop >= feed.formBottom, `${feed.listTop} vs ${feed.formBottom}`);
  check("newest guess is first and says 'you'", feed.first.startsWith("you") && feed.first.includes("six"), feed.first);
  const gFirst = await G.$eval("ol li", (li) => li.innerText.replace(/\n/g, " "));
  check("clue giver sees the guesser's name", gFirst.startsWith(qName), gFirst);

  // desktop: guesses fill the column, scores always showing at the bottom
  const scoresShown = (p) => p.evaluate(() => [...document.querySelectorAll("ul li")].some((li) => li.innerText.includes("(you)")));
  const column = await Q.evaluate(() => {
    const dock = document.querySelector("aside").getBoundingClientRect();
    const scores = document.querySelector("aside ul").getBoundingClientRect();
    return { dockH: dock.height, gapUnderScores: dock.bottom - scores.bottom, vh: innerHeight, handle: !!document.querySelector('button[title="show scores"]') };
  });
  check("desktop: guess panel fills the column", column.dockH > column.vh * 0.75, `${column.dockH.toFixed(0)} of ${column.vh}`);
  check("desktop: scores always showing, at the bottom", (await scoresShown(Q)) && column.gapUnderScores < 20, `gap under scores ${column.gapUnderScores.toFixed(0)}`);
  check("desktop: no scores drawer handle", !column.handle);

  // a late joiner
  const C = await newPlayer("cleo");
  await C.goto(`${URL}/room/${code}`);
  await C.waitForSelector('input[placeholder="your name"]');
  await C.type('input[placeholder="your name"]', "cleo");
  await C.keyboard.press("Enter");
  await waitText(C, "is giving clues");
  await sleep(800);
  check("late joiner lands in the running round", (await C.$$("[data-marked]")).length === 5);
  await C.type('input[placeholder="your guess..."]', "late guess");
  await C.keyboard.press("Enter");
  await waitText(G, "late guess");
  check("late joiner can guess", true);

  // phone layout
  for (const p of [Q, G]) await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await sleep(800);
  await Q.evaluate(() => window.scrollTo(0, 0));
  await sleep(300);
  const dock = await Q.evaluate(() => {
    const d = document.querySelector("aside").getBoundingClientRect();
    const list = document.querySelector("ol");
    const grid = document.querySelector("[data-marked]").parentElement;
    const tops = [...grid.children].map((i) => Math.round(i.getBoundingClientRect().top));
    return { left: d.left, right: d.right, bottom: d.bottom, top: d.top, vh: innerHeight, listH: list.clientHeight, listScrolls: list.scrollHeight > list.clientHeight, perRow: tops.filter((t) => t === tops[0]).length, gridScrolls: grid.scrollWidth > grid.clientWidth };
  });
  check("phone: guess sheet stays pinned to the bottom of the screen", Math.abs(dock.bottom - dock.vh) < 2, `sheet ${dock.top.toFixed(0)}..${dock.bottom.toFixed(0)} of ${dock.vh}`);
  check("phone: guess sheet spans the full screen width", dock.left <= 0.5 && dock.right >= 389.5, `${dock.left}..${dock.right}`);
  check("phone: about 4 guesses tall, the rest scroll", dock.listH <= 120 && dock.listScrolls, `list height ${dock.listH}`);
  check("phone: spotlight fits 4+ per row without sideways scroll", dock.perRow >= 4 && !dock.gridScrolls, `${dock.perRow} per row`);
  await Q.screenshot({ path: `${OUT}/v2-guesser-phone.png` });

  const cdp = await Q.createCDPSession();
  const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  check("phone: scores hidden in the drawer by default", !(await scoresShown(Q)));
  const h = await rect(Q, 'button[title="show scores"]');
  await touch("touchStart", [[h.cx, h.cy]]);
  for (let i = 1; i <= 6; i++) { await touch("touchMove", [[h.cx, h.cy - i * 8]]); await sleep(10); }
  await touch("touchEnd", []);
  await sleep(600);
  check("phone: swiping the handle up opens scores", await scoresShown(Q));
  const h2 = await rect(Q, 'button[title="hide scores"]');
  await Q.mouse.click(h2.cx, h2.cy);
  await sleep(600);
  check("phone: tapping the handle closes them", !(await scoresShown(Q)));
  await Q.click('button[title="show scores"]');
  await sleep(600);
  await Q.screenshot({ path: `${OUT}/v2-guesser-phone-scores.png` });
  await G.evaluate(() => window.scrollTo(0, 0));
  await G.screenshot({ path: `${OUT}/v2-giver-phone.png` });

  // the win message
  await G.evaluate(() => {
    const li = [...document.querySelectorAll("ol li")].find((l) => l.innerText.includes("six"));
    [...li.querySelectorAll("button")].find((b) => b.title === "correct!").click();
  });
  await Promise.all([waitText(Q, "the clue was"), waitText(G, "the clue was")]);
  check("winner sees 'you got it!'", await hasText(Q, "you got it!"));
  check("others see the winner's name", await hasText(G, `${qName} got it!`));
  await Q.evaluate(() => window.scrollTo(0, 400));
  await sleep(400);
  const card = await Q.$eval('[class*="reveal"]', (el) => el.getBoundingClientRect().top);
  check("round-over card keeps a gap from the top of the screen when stuck", card >= 9, `top ${card}`);
  await Q.screenshot({ path: `${OUT}/v2-reveal-phone.png` });
});
