import classNames from "classnames";
import { motion } from "motion/react";
import { useCallback, useState } from "react";
import { ClueOption } from "@/app/types";
import { chooseClue } from "@/app/utils";

import styles from "./clue-choice.module.css";

const DIFFICULTY_LABELS = {
  EASY: "easy",
  MEDIUM: "medium",
  HARD: "hard",
};

interface Props {
  code: string;
  options: ClueOption[] | null;
}

// Modal for the clue giver to secretly pick one of three clues
export default function ClueChoice({ code, options }: Props) {
  const [choosing, setChoosing] = useState(false);

  const handleChoose = useCallback(
    async (option: ClueOption) => {
      setChoosing(true);
      try {
        await chooseClue(code, option);
      } catch (e) {
        console.error("Error choosing clue: ", e);
        setChoosing(false);
      }
    },
    [code]
  );

  return (
    <div className={styles.backdrop}>
      <motion.div
        className={styles.card}
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
      >
        <h2 className={styles.heading}>you&apos;re giving clues</h2>
        <p className="muted">pick one. only you can see these.</p>
        <div className={styles.options}>
          {options ? (
            options.map((option) => (
              <button
                key={option.text}
                className={classNames("button", styles.option)}
                disabled={choosing}
                onClick={() => handleChoose(option)}
              >
                <span className={classNames(styles.difficulty, styles[option.difficulty])}>
                  {DIFFICULTY_LABELS[option.difficulty]}
                </span>
                <span className={styles.text}>{option.text}</span>
              </button>
            ))
          ) : (
            <p className="muted">dealing...</p>
          )}
        </div>
      </motion.div>
    </div>
  );
}
