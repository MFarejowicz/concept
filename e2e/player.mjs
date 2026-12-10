// A player that Claude (or you) can drive one move at a time, to play a real game
// against people. It attaches to a long-running Chrome so the player stays online
// between moves. See README.md.
import fs from "node:fs";
import puppeteer from "puppeteer-core";

const OUT = new globalThis.URL("./screenshots/", import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });
const URL = process.env.BASE_URL ?? "http://localhost:3123";
const [cmd, ...args] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.connect({ browserURL: "http://127.0.0.1:9333", defaultViewport: null });
const pages = await browser.pages();
const page = pages.find((p) => p.url().startsWith(URL)) ?? pages[0];
await page.setViewport({ width: 1300, height: 900 });

const clickText = async (text, sel = "button") => {
  const h = await page.waitForFunction(
    (sel, text) => [...document.querySelectorAll(sel)].find((b) => b.textContent.trim().includes(text) && !b.disabled),
    { timeout: 10000 }, sel, text);
  await h.asElement().click();
};
const rect = (sel) => page.$eval(sel, (el) => { const r = el.getBoundingClientRect(); return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width }; });
async function drag(from, to) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 20; i++) { await page.mouse.move(from.x + ((to.x - from.x) * i) / 20, from.y + ((to.y - from.y) * i) / 20); await sleep(10); }
  await page.mouse.up();
  await sleep(500);
}
const GROUPS = ["main idea", "idea 1", "idea 2", "idea 3", "idea 4"];

async function state() {
  const s = await page.evaluate(() => {
    const txt = (el) => el?.innerText.replace(/\n+/g, " | ").trim() ?? "";
    const lobby = !document.querySelector("[data-glyph]");
    return {
      url: location.pathname,
      header: txt(document.querySelector('[class*="header"]')),
      lobby: lobby ? txt(document.querySelector("main") ?? document.body) : null,
      options: [...document.querySelectorAll('[class*="option"]')].map((b) => b.innerText.replace(/\n/g, " ")),
      reveal: txt(document.querySelector('[class*="reveal"]')),
      summary: txt(document.querySelector('[class*="summary"]')),
      marked: [...document.querySelectorAll("[data-marked]")].map((el) => {
        const colors = { "#f17e33": "main", "#3b82c4": "idea1", "#9b5fc0": "idea2", "#2aa198": "idea3", "#e05a8a": "idea4" };
        const pieces = [...el.querySelectorAll('[class*="piece"] > span')].map((p) => {
          const kind = /pin/.test(p.className) ? "PIN" : "dot";
          return `${colors[p.style.getPropertyValue("--piece-color").trim()] ?? "?"} ${kind}`;
        });
        return `${el.getAttribute("aria-label") ?? el.title}: ${pieces.join(", ")}`;
      }),
      guesses: [...document.querySelectorAll('[class*="feed"] li')].map((li) => li.innerText.replace(/\n/g, " ")),
      scores: txt(document.querySelector('[class*="scoreboard"]')),
    };
  });
  for (const [k, v] of Object.entries(s)) if (v && (!Array.isArray(v) || v.length)) console.log(`${k}:`, Array.isArray(v) ? "\n  " + v.join("\n  ") : v);
}

try {
  switch (cmd) {
    case "host": {
      await page.goto(URL);
      await page.waitForSelector('input[placeholder="nickname"]');
      await page.type('input[placeholder="nickname"]', args[0] ?? "claude");
      await clickText("host a game");
      await page.waitForFunction(() => location.pathname.startsWith("/room/"), { timeout: 15000 });
      await sleep(1000);
      console.log("ROOM", (await page.evaluate(() => location.pathname)).split("/").pop());
      break;
    }
    case "join": {
      await page.goto(`${URL}/room/${args[0]}`);
      await sleep(2500);
      const prompt = await page.$('input[placeholder="your name"]');
      if (prompt) {
        await prompt.click({ clickCount: 3 });
        await prompt.type(args[1] ?? "claude");
        await page.keyboard.press("Enter");
        await sleep(1500);
      }
      break;
    }
    case "click": await clickText(args.join(" ")); await sleep(800); break;
    case "choose": await page.evaluate((i) => document.querySelectorAll('[class*="option"]')[i].click(), Number(args[0])); await sleep(800); break;
    case "place": {
      // place <group 0-4> <pin|dot> <glyph id> [dx dy in map units from the tile center]
      const [g, kind, glyph, dx = 0, dy = 0] = args;
      await page.click('[title="show the whole map"]');
      await sleep(400);
      const label = GROUPS[Number(g)];
      const toolSel = kind === "pin" ? `[title="${label} pin"]` : `[title$="${label} dots left"]`;
      const tool = await rect(toolSel);
      let tile = await rect(`[data-glyph="${glyph}"]`);
      // if the picture is hidden under the toolbox, pan the map down first
      const box = await page.$eval('[title="clear every marker"]', (el) => el.parentElement.getBoundingClientRect().bottom);
      if (tile.cy < box + 40) {
        const vp = await page.$eval("[data-glyph]", (el) => { const r = el.parentElement.parentElement.getBoundingClientRect(); return { x: r.left + 40, y: r.top + r.height / 2 }; });
        await drag({ x: vp.x, y: vp.y }, { x: vp.x, y: vp.y + (box + 80 - tile.cy) });
        await sleep(600);
        tile = await rect(`[data-glyph="${glyph}"]`);
      }
      const s = tile.w / 56;
      await drag({ x: tool.cx, y: tool.cy }, { x: tile.cx + Number(dx) * s, y: tile.cy + Number(dy) * s });
      break;
    }
    case "guess": {
      await page.type('input[placeholder="your guess..."]', args.join(" "));
      await page.keyboard.press("Enter");
      await sleep(600);
      break;
    }
    case "mark": {
      // mark <correct|close|off> <guess text...>
      const [fb, ...rest] = args;
      const ok = await page.evaluate((text, fb) => {
        const li = [...document.querySelectorAll('[class*="feed"] li')].reverse().find((l) => l.innerText.toLowerCase().includes(text.toLowerCase()) && l.querySelector("button"));
        const b = li && [...li.querySelectorAll("button")].find((b) => b.title.toLowerCase().includes(fb));
        b?.click();
        return !!b;
      }, rest.join(" "), fb);
      console.log(ok ? "marked" : "guess not found");
      await sleep(600);
      break;
    }
    case "glyphs": {
      // every picture id and its meanings, for planning clues
      console.log((await page.$$eval("[data-glyph]", (els) => els.map((e) => e.dataset.glyph))).join(" "));
      break;
    }
  }
  await state();
  await page.screenshot({ path: `${OUT}/player-view.png` });
} catch (e) {
  console.log("ERROR:", e.message);
  await state().catch(() => {});
}
browser.disconnect();
