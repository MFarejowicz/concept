import { child, onDisconnect, onValue, ref, runTransaction, set } from "firebase/database";
import { useEffect } from "react";
import { database } from "@/app/firebase";
import { roomRef, touchRoom } from "@/app/utils";

// Keeps players/{id}/online accurate so turns can skip people who left
export function usePresence(code: string, userID: string, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;

    const playerRef = child(roomRef(code), `players/${userID}`);
    const onlineRef = child(playerRef, "online");
    const connectedRef = ref(database, ".info/connected");

    const unsubscribe = onValue(connectedRef, (snapshot) => {
      if (snapshot.val() !== true) return;
      // someone opening the room counts as activity
      touchRoom(code);
      onDisconnect(onlineRef)
        .set(false)
        .then(() => set(onlineRef, true));
    });

    return () => {
      unsubscribe();
      onDisconnect(onlineRef).cancel();
      // only mark offline if we're still in the room; writing straight to
      // online would recreate a half-empty player after leaving
      runTransaction(playerRef, (player) => (player ? { ...player, online: false } : undefined));
    };
  }, [code, userID, enabled]);
}
