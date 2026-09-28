const KEY = "ravesafe_admin_last_change";

export type LastChangeItem = {
  target: string;
  old_value: string | null;
  new_value: string;
  summary: string;
  risk: "low" | "medium" | "high";
};

export type LastChange = {
  at: string;
  items: LastChangeItem[];
  checkPath?: string;
};

export function readLastChange(): LastChange | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LastChange;
  } catch {
    return null;
  }
}

export function writeLastChange(change: LastChange) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(change));
  } catch {
    /* ignore */
  }
}

export function clearLastChange() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
