import { useCallback, useEffect, useRef, useState } from "react";
import { useSecret } from "@/app/hooks";
import { Player, Room, Round, Tool } from "@/app/types";
import { dealClueOptions, getEffectiveHostID } from "@/app/utils";
import Board from "../board";
import ClueChoice from "../clue-choice";
import ClueSummary from "../clue-summary";
import GuessFeed from "../guess-feed";
import MarkerTray from "../marker-tray";
import Reveal from "../reveal";
import RoundHeader from "../round-header";
import Scoreboard from "../scoreboard";

import styles from "./game.module.css";

interface Props {
  room: Room;
  round: Round;
  me: Player;
}

export default function Game({ room, round, me }: Props) {
  const isClueGiver = round.clueGiverID === me.id;
  const isHost = getEffectiveHostID(room) === me.id;
  const { secret, loading: secretLoading } = useSecret(room.code, round.id, isClueGiver);

  const [tool, setTool] = useState<Tool>({ group: 0, kind: "PIN" });

  // The new clue giver deals their own options, so nobody else ever sees them
  const dealtForRound = useRef<string | null>(null);
  useEffect(() => {
    if (!isClueGiver || round.phase !== "CHOOSING") return;
    if (secretLoading || secret || dealtForRound.current === round.id) return;
    dealtForRound.current = round.id;
    dealClueOptions(room, round).catch((e) => {
      console.error("Error dealing clues: ", e);
      dealtForRound.current = null;
    });
  }, [isClueGiver, room, round, secret, secretLoading]);

  // start each round with the main pin selected
  const [toolRoundID, setToolRoundID] = useState(round.id);
  if (toolRoundID !== round.id) {
    setToolRoundID(round.id);
    setTool({ group: 0, kind: "PIN" });
  }

  const handleSelectTool = useCallback((next: Tool) => setTool(next), []);

  const canPlace = isClueGiver && round.phase === "CLUING";

  return (
    <div className={styles.game}>
      <RoundHeader room={room} round={round} me={me} isHost={isHost} clue={secret?.clue ?? null} />

      <div className={styles.boardColumn}>
        {canPlace && (
          <MarkerTray room={room} round={round} tool={tool} onSelectTool={handleSelectTool} />
        )}
        {round.phase === "REVEALED" && (
          <Reveal room={room} round={round} me={me} isHost={isHost} />
        )}
        <Board room={room} round={round} tool={tool} canPlace={canPlace} />
      </div>

      <aside className={styles.side}>
        <ClueSummary round={round} />
        <GuessFeed room={room} round={round} me={me} clue={secret?.clue ?? null} />
        <Scoreboard room={room} round={round} me={me} />
      </aside>

      {isClueGiver && round.phase === "CHOOSING" && (
        <ClueChoice code={room.code} options={secret?.options ?? null} />
      )}
    </div>
  );
}
