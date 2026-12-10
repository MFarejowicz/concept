"use client";

import { createContext, PropsWithChildren, ReactNode, useContext, useEffect, useState } from "react";
import { signInAnonymously, User } from "firebase/auth";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth } from "../firebase";

interface UserContextValue {
  user: User;
}

const UserContext = createContext<UserContextValue>(undefined!);
export const useUser = () => useContext(UserContext);

interface Props {
  loadingFallback?: ReactNode;
  errorFallback?: ReactNode;
}
// Players don't make accounts; everyone gets an anonymous firebase user
// that sticks around in this browser so refreshing keeps your seat
export function UserProvider({ children, loadingFallback, errorFallback }: PropsWithChildren<Props>) {
  const [user, loading, authError] = useAuthState(auth);
  const [signInError, setSignInError] = useState<Error | null>(null);
  const error = authError ?? signInError;

  useEffect(() => {
    if (!loading && !user && !error) {
      signInAnonymously(auth).catch((e) => {
        console.error("Error signing in: ", e);
        setSignInError(e);
      });
    }
  }, [loading, user, error]);

  if (error) return errorFallback === undefined ? <div>error signing in...</div> : errorFallback;
  if (loading || !user) return loadingFallback === undefined ? <div>loading...</div> : loadingFallback;

  return <UserContext.Provider value={{ user }}>{children}</UserContext.Provider>;
}
