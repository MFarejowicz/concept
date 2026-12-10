import classNames from "classnames";
import { motion } from "motion/react";
import { useCallback, useState } from "react";
import { Player, Room, Round } from "@/app/types";
import { startNextRound } from "@/app/utils";

import styles from "./reveal.module.css";

interface Props {
  room: Room;
  round: Round;
  me: Player;
  isHost: boolean;
}

// End of round: show the answer and who got it
export default function Reveal({ room, round, me, isHost }: Props) {
  const [advancing, setAdvancing] = useState(false);

  const winner = round.winnerID ? room.players?.[round.winnerID] : null;
  const clueGiver = room.players?.[round.clueGiverID];
  // the clue giver or host moves things along, so two people can't double-advance
  const canAdvance = isHost || round.clueGiverID === me.id;

  const handleNext = useCallback(async () => {
    setAdvancing(true);
    try {
      await startNextRound(room);
    } catch (e) {
      console.error("Error starting round: ", e);
      setAdvancing(false);
    }
  }, [room]);

  return (
    <motion.div
      className={classNames(styles.reveal, { [styles.won]: !!winner })}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <div className={styles.text}>
        <span className="muted">the clue was</span>
        <strong className={styles.clue}>{round.revealedClue?.text ?? "(skipped)"}</strong>
        <span>
          {winner ? (
            <>
              <strong>{winner.id === me.id ? "you" : winner.name}</strong> got it! +1
              {winner.id === me.id && " 🎉"}
            </>
          ) : (
            "nobody got it this time"
          )}
        </span>
      </div>
      {canAdvance ? (
        <button
          className={classNames("button", "button-primary", styles.next)}
          disabled={advancing}
          onClick={handleNext}
        >
          next round
        </button>
      ) : (
        <span className="muted">waiting for {clueGiver?.name ?? "the clue giver"}...</span>
      )}
    </motion.div>
  );
}
