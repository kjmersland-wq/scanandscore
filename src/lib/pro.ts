import { useProUnlocked } from "./storage";

// Until payment exists the owner keeps the finished Pro features open for everyone.
// Set to false to make them depend on the local unlock flag (and, later, a purchase).
export const PRO_OPEN_TO_ALL = true;

/** The code unlock exists only in the Norwegian edition. */
export const canUnlockPro = (lang: string) => lang === "no";

export function hasProAccess(unlocked: boolean, openToAll = PRO_OPEN_TO_ALL) {
  return openToAll || unlocked;
}

export const useHasPro = () => hasProAccess(useProUnlocked());
