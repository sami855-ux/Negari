import { Platform } from "react-native"
import type { Role, Status } from "./types"

export const colors = {
  ink: "#0f1214",
  muted: "#5b646a",
  faint: "#7b858b",
  line: "#e4e8e9",
  fill: "#f3f5f5",
  white: "#ffffff",
  danger: "#b4232c",
  dangerSoft: "#fdeeee",
  warn: "#8a5a00",
  warnSoft: "#fdf3dc",
  star: "#e0a100",
}

/** Only things that lie above others have a shadow. */
export const float = "0 6px 26px rgba(15, 18, 20, 0.13)"

export type Tone = { base: string; deep: string; soft: string }

export const tones: Record<Role, Tone> = {
  CITIZEN: { base: "#0b7a4b", deep: "#0a4a30", soft: "#e6f3ec" },
  WORKER: { base: "#c2570c", deep: "#6d2f06", soft: "#fcefe5" },
  OFFICER: { base: "#1d5fd6", deep: "#14397f", soft: "#e8f0fd" },
  ADMIN: { base: "#6b3fd4", deep: "#3c2380", soft: "#f0ebfc" },
}

/** The color of whoever acts next. A report that waits for its reporter is hollow, so no two marks differ by a close shade alone. */
export const statusColors: Record<Status, string> = {
  PENDING: "#59636a",
  NEEDS_MORE_INFO: "#59636a",
  VERIFIED: "#1d5fd6",
  IN_PROGRESS: "#c2570c",
  RESOLVED: "#0b7a4b",
  REJECTED: "#9aa4aa",
}

export const pinFill = (status: Status) =>
  status === "NEEDS_MORE_INFO" ? "radial-gradient(circle, #fff 34%, #59636a 38%)" : statusColors[status]

export const fonts = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
}

/** Fields show their focus with the border. */
export const noOutline = Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null
