import classNames from "classnames";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { roboto_mono } from "@/app/fonts";
import { ClueOption, Player, Room, Round } from "@/app/types";
import { copyText, endGame, roomLink, startNextRound } from "@/app/utils";

import styles from "./round-header.module.css";

interface Props {
  room: Room;
  round: Round;
  me: Player;
  isHost: boolean;
  clue: ClueOption | null;
}

export default function RoundHeader({ room, round, me, isHost, clue }: Props) {
  const clueGiver = room.players?.[round.clueGiverID];
  const isClueGiver = round.clueGiverID === me.id;
  const clueGiverName = clueGiver?.name ?? "someone";
  const clueGiverAway = !clueGiver?.online;

  const handleSkip = useCallback(() => {
    if (confirm(`skip ${clueGiverName}'s turn?`)) startNextRound(room);
  }, [clueGiverName, room]);

  // the room code doubles as a copy-invite-link button
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timeout = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timeout);
  }, [copied]);
  const handleCopy = useCallback(() => {
    copyText(roomLink(room.code))
      .then(() => setCopied(true))
      .catch((e) => console.error("Error copying link: ", e));
  }, [room.code]);

  const handleEnd = useCallback(() => {
    if (confirm("end the game for everyone and go back to the lobby?")) endGame(room);
  }, [room]);

  let status: React.ReactNode;
  if (round.phase === "CHOOSING") {
    status = isClueGiver ? "pick your clue" : <>{clueGiverName} is picking a clue...</>;
  } else if (round.phase === "CLUING") {
    status = isClueGiver ? (
      <>
        your clue: <strong className={styles.clue}>{clue?.text ?? "..."}</strong>
      </>
    ) : (
      <>
        <strong>{clueGiverName}</strong> is giving clues. start guessing!
      </>
    );
  } else {
    status = "round over";
  }

  return (
    <header className={styles.header}>
      <Link href="/" className={styles.logo}>
        glyph
      </Link>
      <button
        className={classNames(styles.code, roboto_mono.className, { [styles.copied]: copied })}
        onClick={handleCopy}
        title="copy invite link"
      >
        {copied ? "copied!" : room.code}
      </button>
      <span className="muted">round {round.number}</span>
      <span className={styles.status}>{status}</span>
      <span className={styles.actions}>
        {isHost && !isClueGiver && round.phase !== "REVEALED" && (
          <button
            className={classNames("button", styles.small, { [styles.attention]: clueGiverAway })}
            onClick={handleSkip}
            title={clueGiverAway ? `${clueGiverName} seems to have left` : undefined}
          >
            skip turn
          </button>
        )}
        {isHost && (
          <button className={classNames("button", styles.small)} onClick={handleEnd}>
            end game
          </button>
        )}
      </span>
    </header>
  );
}
