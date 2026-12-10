import classNames from "classnames";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useUser } from "@/app/contexts";
import { usePlayerName } from "@/app/hooks";
import { Room } from "@/app/types";
import { joinRoom } from "@/app/utils";

import styles from "./join-prompt.module.css";

interface Props {
  room: Room;
}

// Shown when you land on a room link you aren't part of yet. If we already
// know your name (you came from the landing page) we join right away.
export default function JoinPrompt({ room }: Props) {
  const { user } = useUser();
  const [storedName, setStoredName] = usePlayerName();
  const [draft, setDraft] = useState("");
  const autoJoinAttempted = useRef(false);

  const join = useCallback(
    async (name: string) => {
      try {
        await joinRoom({ room, userID: user.uid, name });
      } catch (e) {
        console.error("Error joining room: ", e);
      }
    },
    [room, user.uid]
  );

  useEffect(() => {
    const name = storedName.trim();
    if (!name || autoJoinAttempted.current) return;
    autoJoinAttempted.current = true;
    join(name);
  }, [join, storedName]);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const name = draft.trim();
      if (!name) return;
      setStoredName(name);
      autoJoinAttempted.current = true;
      join(name);
    },
    [draft, join, setStoredName]
  );

  if (storedName.trim()) {
    return <div className={styles.prompt}>joining {room.code}...</div>;
  }

  return (
    <form className={styles.prompt} onSubmit={handleSubmit}>
      <h1 className={styles.heading}>join room {room.code}</h1>
      <input
        className={classNames("input", styles.input)}
        autoFocus
        autoComplete="off"
        autoCorrect="off"
        spellCheck="false"
        placeholder="your name"
        maxLength={16}
        value={draft}
        onChange={(e) => setDraft(e.currentTarget.value)}
      />
      <button className="button button-primary" type="submit" disabled={!draft.trim()}>
        join
      </button>
      <Link href="/" className="muted">
        back home
      </Link>
    </form>
  );
}
