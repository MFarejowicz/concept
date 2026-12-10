import { useEffect, useRef } from "react";
import { useSecret } from "@/app/hooks";
import { Player, Room, Round } from "@/app/types";
import { dealClueOptions, getEffectiveHostID } from "@/app/utils";
import ClueChoice from "../clue-choice";
import GlyphMap from "../glyph-map";
import Dock from "../dock";
import Spotlight from "../spotlight";
import Reveal from "../reveal";
import RoundHeader from "../round-header";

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

  const canPlace = isClueGiver && round.phase === "CLUING";

  return (
    <div className={styles.game}>
      <RoundHeader room={room} round={round} me={me} isHost={isHost} clue={secret?.clue ?? null} />

      <div className={styles.boardColumn}>
        {round.phase === "REVEALED" && (
          <Reveal room={room} round={round} me={me} isHost={isHost} />
        )}
        <GlyphMap room={room} round={round} canPlace={canPlace} />
        {round.phase !== "CHOOSING" && <Spotlight round={round} />}
      </div>

      <Dock room={room} round={round} me={me} clue={secret?.clue ?? null} />

      {isClueGiver && round.phase === "CHOOSING" && (
        <ClueChoice code={room.code} options={secret?.options ?? null} />
      )}
    </div>
  );
}
