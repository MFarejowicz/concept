import classNames from "classnames";
import Link from "next/link";
import { useCallback } from "react";
import { roboto_mono } from "@/app/fonts";
import { ClueOption, Player, Room, Round } from "@/app/types";
import { endGame, startNextRound } from "@/app/utils";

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
      <span className={classNames(styles.code, roboto_mono.className)}>{room.code}</span>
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
