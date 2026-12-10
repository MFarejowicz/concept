import classNames from "classnames";
import { PiChatCircleDotsFill, PiCrownSimpleFill } from "react-icons/pi";
import { Player, Room, Round } from "@/app/types";
import { getEffectiveHostID, getPlayers } from "@/app/utils";

import styles from "./scoreboard.module.css";

interface Props {
  room: Room;
  round: Round;
  me: Player;
}

export default function Scoreboard({ room, round, me }: Props) {
  const hostID = getEffectiveHostID(room);
  const players = getPlayers(room).sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt);

  return (
    <div className={styles.scoreboard}>
      <h2 className={styles.heading}>scores</h2>
      <ul className={styles.list}>
        {players.map((player) => (
          <li
            key={player.id}
            className={classNames(styles.player, { [styles.offline]: !player.online })}
          >
            <span className={styles.swatch} style={{ backgroundColor: player.color }} />
            <span className={classNames(styles.name, "ellipsis")}>
              {player.name}
              {player.id === me.id && <span className="muted"> (you)</span>}
            </span>
            {player.id === round.clueGiverID && (
              <PiChatCircleDotsFill className={styles.giver} title="giving clues" />
            )}
            {player.id === hostID && <PiCrownSimpleFill className={styles.host} title="host" />}
            <span className={styles.score}>{player.score}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
