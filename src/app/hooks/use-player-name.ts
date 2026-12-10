import { useLocalStorage } from "usehooks-ts";
import { NAME_KEY } from "@/app/types";

// Remembered nickname so you don't retype it every game
export function usePlayerName() {
  return useLocalStorage(NAME_KEY, "", { initializeWithValue: false });
}
