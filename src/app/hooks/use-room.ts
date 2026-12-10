import { onValue } from "firebase/database";
import { useEffect, useState } from "react";
import { Room } from "@/app/types";
import { roomRef } from "@/app/utils";

type UseRoom = {
  room: Room | null;
  loading: boolean;
  error: Error | null;
};
// Live subscription to everything public about a room
export function useRoom(code: string): UseRoom {
  const [state, setState] = useState<UseRoom & { code: string }>({
    code,
    room: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    const unsubscribe = onValue(
      roomRef(code),
      (snapshot) => {
        setState({ code, room: snapshot.val() ?? null, loading: false, error: null });
      },
      (error: Error) => {
        console.log(error);
        setState({ code, room: null, loading: false, error });
      }
    );
    return unsubscribe;
  }, [code]);

  // don't hand back a stale room while switching codes
  if (state.code !== code) return { room: null, loading: true, error: null };
  return { room: state.room, loading: state.loading, error: state.error };
}
