/**
 * localStorage that never throws. Browsers refuse it when site data is blocked (reading `localStorage`
 * throws) and when it is full (`setItem` throws), and SpeakFIR must keep working either way.
 */
const area = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

export const store = {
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
