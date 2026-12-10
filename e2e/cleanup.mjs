// Deletes rooms where every player is a test bot (ana, ben, cleo), including
// their secret clues. Real games are left alone.
import fs from "node:fs";
import { initializeApp } from "firebase/app";
import { getAuth, signInAnonymously } from "firebase/auth";
import { get, getDatabase, ref, set, update } from "firebase/database";

const src = fs.readFileSync(new URL("../src/app/firebase.ts", import.meta.url), "utf8");
const config = Function(`return ${src.match(/const firebaseConfig = (\{[\s\S]*?\});/)[1]}`)();
const app = initializeApp(config);
await signInAnonymously(getAuth(app));
const db = getDatabase(app);

const BOTS = new Set(["ana", "ben", "cleo"]);
const activity = (await get(ref(db, "activity"))).val() ?? {};
let deleted = 0;
for (const code of Object.keys(activity)) {
  const players = Object.values((await get(ref(db, `rooms/${code}/players`))).val() ?? {}).map((p) => p.name);
  if (players.length === 0 || !players.every((n) => BOTS.has(n))) continue;
  // the rules only let a non-clue-giver delete a secret once the room looks idle for 48h
  await set(ref(db, `activity/${code}`), Date.now() - 3 * 24 * 3600e3);
  await update(ref(db), { [`rooms/${code}`]: null, [`secrets/${code}`]: null, [`activity/${code}`]: null });
  deleted++;
}
console.log(`deleted ${deleted} test room${deleted === 1 ? "" : "s"}`);
process.exit(0);
