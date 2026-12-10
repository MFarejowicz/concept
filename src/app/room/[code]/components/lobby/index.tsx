import classNames from "classnames";
import Link from "next/link";
import { useCallback, useState } from "react";
import { PiCheckBold, PiCopyBold, PiCrownSimpleFill } from "react-icons/pi";
import Credits from "@/app/common/credits";
import { roboto_mono } from "@/app/fonts";
import { Player, Room } from "@/app/types";
import { getEffectiveHostID, getOnlinePlayers, getPlayers, removePlayer, startGame } from "@/app/utils";

import styles from "./lobby.module.css";

const MIN_PLAYERS = 2;

interface Props {
  room: Room;
  me: Player;
}

export default function Lobby({ room, me }: Props) {
  const [copied, setCopied] = useState(false);
  const [starting, setStarting] = useState(false);

  const players = getPlayers(room);
  const onlineCount = getOnlinePlayers(room).length;
  const hostID = getEffectiveHostID(room);
  const isHost = hostID === me.id;
  const hasScores = players.some((p) => p.score > 0);
  const canStart = onlineCount >= MIN_PLAYERS;

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/room/${room.code}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (e) {
      console.error(e);
    }
  }, [room.code]);

  const handleStart = useCallback(async () => {
    setStarting(true);
    try {
      await startGame(room);
    } finally {
      setStarting(false);
    }
  }, [room]);

  const handleLeave = useCallback(() => {
    removePlayer(room.code, me.id);
  }, [me.id, room.code]);

  return (
    <div className={styles.lobby}>
      <div className={styles.codeBlock}>
        <span className="muted">room code</span>
        <span className={classNames(styles.code, roboto_mono.className)}>{room.code}</span>
        <button className={classNames("button", styles.copy)} onClick={handleCopy}>
          {copied ? <PiCheckBold /> : <PiCopyBold />}
          {copied ? "copied" : "copy invite link"}
        </button>
      </div>

      <div className={styles.players}>
        <h2 className={styles.heading}>
          players <span className="muted">({onlineCount})</span>
        </h2>
        <ul className={styles.list}>
          {players.map((player) => (
            <li
              key={player.id}
              className={classNames(styles.player, { [styles.offline]: !player.online })}
            >
              <span className={styles.swatch} style={{ backgroundColor: player.color }} />
              <span className={classNames(styles.playerName, "ellipsis")}>
                {player.name}
                {player.id === me.id && <span className="muted"> (you)</span>}
              </span>
              {player.id === hostID && <PiCrownSimpleFill title="host" className={styles.crown} />}
              {hasScores && <span className={styles.score}>{player.score}</span>}
            </li>
          ))}
        </ul>
      </div>

      <div className={styles.actions}>
        {isHost ? (
          <>
            <button
              className={classNames("button", "button-primary", styles.start)}
              disabled={!canStart || starting}
              onClick={handleStart}
            >
              {hasScores ? "start a new game" : "start game"}
            </button>
            {!canStart && <p className="muted">waiting for at least {MIN_PLAYERS} players...</p>}
          </>
        ) : (
          <p className="muted">waiting for the host to start...</p>
        )}
        <Link href="/" className={classNames("muted", styles.leave)} onClick={handleLeave}>
          leave room
        </Link>
      </div>

      <Credits />
    </div>
  );
}
