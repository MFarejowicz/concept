import { onValue } from "firebase/database";
import { useEffect, useState } from "react";
import { Secret } from "@/app/types";
import { secretRef } from "@/app/utils";

type UseSecret = {
  secret: Secret | null;
  loading: boolean;
};
// The clue options and chosen clue. Database rules only let the current
// clue giver read this, so only subscribe when that's us.
export function useSecret(code: string, roundID: string | undefined, enabled: boolean): UseSecret {
  const [state, setState] = useState<{ key: string; secret: Secret | null } | null>(null);

  const key = `${code}:${roundID}`;

  useEffect(() => {
    if (!enabled || !roundID) return;

    const unsubscribe = onValue(
      secretRef(code),
      (snapshot) => {
        setState({ key, secret: snapshot.val() ?? null });
      },
      (error: Error) => {
        // expected briefly while the clue giver hand-off propagates
        console.log(error);
        setState({ key, secret: null });
      }
    );
    return unsubscribe;
  }, [code, roundID, enabled, key]);

  if (!enabled || !roundID) return { secret: null, loading: false };
  if (state?.key !== key) return { secret: null, loading: true };
  // ignore leftovers from a previous round
  const secret = state.secret?.roundID === roundID ? state.secret : null;
  return { secret, loading: false };
}
