import type { Talk } from "../types";

// The journal only links to Talks. Keep the full text on the reading page.
export function journalNote({ id, title, date }: Talk) {
  return { id, title, date };
}
