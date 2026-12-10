import { AnimatePresence, motion } from "motion/react";
import { useCallback, useRef, useState } from "react";
import { ClueOption, Player, Room, Round } from "@/app/types";
import GuessFeed from "../guess-feed";
import Scoreboard from "../scoreboard";

import styles from "./dock.module.css";

interface Props {
  room: Room;
  round: Round;
  me: Player;
  clue: ClueOption | null;
}

// how far the handle has to be dragged to open or close the drawer
const SWIPE = 16;

// Guessing and the guess list stay in view; scores sit in a drawer you pull up.
// On phones this is a bottom sheet, on wide screens the right-hand column.
export default function Dock({ room, round, me, clue }: Props) {
  const [scoresOpen, setScoresOpen] = useState(false);
  const pressY = useRef<number | null>(null);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    pressY.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  }, []);

  // swipe up opens, swipe down closes, a tap toggles
  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    const start = pressY.current;
    pressY.current = null;
    if (start === null) return;
    const dy = e.clientY - start;
    if (dy < -SWIPE) setScoresOpen(true);
    else if (dy > SWIPE) setScoresOpen(false);
    else setScoresOpen((open) => !open);
  }, []);

  // keyboard presses arrive as clicks with no pointer behind them
  const handleClick = useCallback((e: React.MouseEvent) => {
    if (e.detail === 0) setScoresOpen((open) => !open);
  }, []);

  return (
    <aside className={styles.dock}>
      <GuessFeed room={room} round={round} me={me} clue={clue} />

      <button
        className={styles.handle}
        aria-expanded={scoresOpen}
        title={scoresOpen ? "hide scores" : "show scores"}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => (pressY.current = null)}
        onClick={handleClick}
      >
        <span className={styles.pill} />
      </button>

      <AnimatePresence initial={false}>
        {scoresOpen && (
          <motion.div
            className={styles.drawer}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 38 }}
          >
            <Scoreboard room={room} round={round} me={me} />
          </motion.div>
        )}
      </AnimatePresence>
    </aside>
  );
}
