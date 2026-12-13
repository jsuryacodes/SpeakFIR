/**
 * Browser storage that never throws. Browsers refuse it when site data is blocked (reading `localStorage`
 * throws) and when it is full (`setItem` throws), and SpeakFIR must keep working either way.
 */
const safe = (pick: () => Storage) => {
  const area = () => {
    try {
      return pick();
    } catch {
      return null;
    }
  };
  return {
    get(key: string) {
      try {
        return area()?.getItem(key) ?? null;
      } catch {
        return null;
      }
    },
    /** False when the browser would not keep it. */
    set(key: string, value: string) {
      try {
        const s = area();
        s?.setItem(key, value);
        return !!s;
      } catch {
        return false;
      }
    },
    remove(key: string) {
      try {
        area()?.removeItem(key);
      } catch {
        // Nothing to remove when storage is blocked.
      }
    },
  };
};

/** Kept on this device until it is deleted. */
export const store = safe(() => window.localStorage);
/** Kept only while this tab is open (discreet mode's unfinished complaint). */
export const tabStore = safe(() => window.sessionStorage);
