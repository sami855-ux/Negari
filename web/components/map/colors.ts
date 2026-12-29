import type { Status } from "@/lib/types"

/** Pin fills. A report that waits for its reporter is hollow, so no two pins differ by a close shade alone. */
export const STATUS_COLORS: Record<Status, string> = {
  PENDING: "#59636a",
  NEEDS_MORE_INFO: "radial-gradient(circle, #fff 34%, #59636a 38%)",
  VERIFIED: "#1d5fd6",
  IN_PROGRESS: "#c2570c",
  RESOLVED: "#0b7a4b",
  REJECTED: "#9aa4aa",
}
