"use client";

import classNames from "classnames";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { PiCircleFill, PiSquareFill, PiTriangleFill } from "react-icons/pi";
import Credits from "@/app/common/credits";
import { UserProvider, useUser } from "@/app/contexts";
import { roboto_mono } from "@/app/fonts";
import { usePlayerName } from "@/app/hooks";
import {
  cleanupStaleRooms,
  CODE_LENGTH,
  createRoom,
  normalizeCode,
  roomExists,
} from "@/app/utils";

import styles from "./landing.module.css";

const MAX_NAME_LENGTH = 16;

function Landing() {
  const { user } = useUser();
  const router = useRouter();

  const [name, setName] = usePlayerName();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const cleanedName = name.trim();

  // sweep out abandoned rooms in the background; failures are harmless
  useEffect(() => {
    cleanupStaleRooms().catch((e) => console.log("Room cleanup skipped: ", e));
  }, []);

  const handleName = useCallback(
    (e: React.FormEvent<HTMLInputElement>) => {
      setName(e.currentTarget.value.slice(0, MAX_NAME_LENGTH));
      setError("");
    },
    [setName]
  );

  const handleCode = useCallback((e: React.FormEvent<HTMLInputElement>) => {
    setCode(normalizeCode(e.currentTarget.value));
    setError("");
  }, []);

  const handleHost = useCallback(async () => {
    if (!cleanedName) {
      setError("pick a name first");
      return;
    }
    setBusy(true);
    try {
      const newCode = await createRoom({ userID: user.uid, name: cleanedName });
      router.push(`/room/${newCode}`);
    } catch (e) {
      console.error(e);
      setError("couldn't create a room, try again?");
      setBusy(false);
    }
  }, [cleanedName, router, user.uid]);

  const handleJoin = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault();
      if (!cleanedName) {
        setError("pick a name first");
        return;
      }
      if (code.length !== CODE_LENGTH) {
        setError(`room codes are ${CODE_LENGTH} letters`);
        return;
      }
      setBusy(true);
      try {
        if (!(await roomExists(code))) {
          setError(`no room called ${code}`);
          setBusy(false);
          return;
        }
        router.push(`/room/${code}`);
      } catch (e) {
        console.error(e);
        setError("couldn't join, try again?");
        setBusy(false);
      }
    },
    [cleanedName, code, router]
  );

  return (
    <div className={styles.landing}>
      <div className={styles.title}>
        <div className={styles.logo} aria-hidden>
          <span className={styles.logoTile}>
            <PiSquareFill />
          </span>
          <span className={styles.logoTile}>
            <PiCircleFill />
          </span>
          <span className={styles.logoTile}>
            <PiTriangleFill />
          </span>
        </div>
        <h1 className={styles.name}>glyph</h1>
        <p className="muted">guess the idea from the pictures</p>
      </div>

      <label className={styles.section}>
        <span className={styles.label}>your name</span>
        <input
          className={classNames("input", styles.bigInput)}
          autoComplete="off"
          autoCorrect="off"
          spellCheck="false"
          placeholder="nickname"
          value={name}
          onChange={handleName}
        />
      </label>

      <div className={styles.section}>
        <button
          className={classNames("button", "button-primary", styles.actionButton)}
          disabled={busy}
          onClick={handleHost}
        >
          host a game
        </button>
      </div>

      <div className={styles.divider}>or</div>

      <form className={styles.section} onSubmit={handleJoin}>
        <span className={styles.label}>join with a room code</span>
        <div className={styles.row}>
          <input
            className={classNames("input", styles.codeInput, roboto_mono.className)}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck="false"
            placeholder="ABCD"
            value={code}
            onChange={handleCode}
          />
          <button className={classNames("button", styles.actionButton)} disabled={busy} type="submit">
            join
          </button>
        </div>
      </form>

      <p className={styles.error}>{error}</p>

      <details className={styles.howTo}>
        <summary>how to play</summary>
        <ol>
          <li>each round one player is the clue giver and secretly picks a word or phrase.</li>
          <li>
            without talking, they place markers on the board of pictures. the ★ pin marks the
            main idea, numbered pins mark supporting ideas, and dots add detail to the pin of
            the same color.
          </li>
          <li>everyone else types guesses. the clue giver marks them close or way off.</li>
          <li>the first correct guess scores a point, then the next player gives clues.</li>
        </ol>
      </details>

      <Credits />
    </div>
  );
}

export default function Home() {
  return (
    <UserProvider loadingFallback={null}>
      <Landing />
    </UserProvider>
  );
}
