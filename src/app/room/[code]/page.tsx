"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { UserProvider, useUser } from "@/app/contexts";
import { usePresence, useRoom } from "@/app/hooks";
import { normalizeCode } from "@/app/utils";
import Game from "./components/game";
import JoinPrompt from "./components/join-prompt";
import Lobby from "./components/lobby";

import styles from "./room.module.css";

function RoomScreen() {
  const params = useParams<{ code: string }>();
  const code = normalizeCode(params.code ?? "");
  const { user } = useUser();
  const { room, loading, error } = useRoom(code);

  const me = room?.players?.[user.uid];
  // a bare { online } record can be left behind by presence after leaving
  const isMember = !!me?.id;

  usePresence(code, user.uid, isMember);

  if (loading) {
    return <div className={styles.status}>loading room...</div>;
  }

  if (error || !room?.code) {
    return (
      <div className={styles.status}>
        <p>no room called {code}</p>
        <Link href="/" className="button">
          back home
        </Link>
      </div>
    );
  }

  if (!isMember || !me) {
    return <JoinPrompt room={room} />;
  }

  if (room.status === "LOBBY" || !room.round) {
    return <Lobby room={room} me={me} />;
  }

  return <Game room={room} round={room.round} me={me} />;
}

export default function RoomPage() {
  return (
    <UserProvider loadingFallback={<div className={styles.status}>connecting...</div>}>
      <RoomScreen />
    </UserProvider>
  );
}
