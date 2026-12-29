import { Linking, Share } from "react-native"
import type { Report, Spot } from "./types"

export const openDirections = ({ latitude, longitude }: Spot) =>
  Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`).catch(() => {})

export const shareReport = ({ title, code }: Pick<Report, "title" | "code">, webUrl?: string) => {
  const link = webUrl ? `\n${webUrl}/track?code=${code}` : ""
  return Share.share({ message: `${title} (${code})${link}` }).catch(() => {})
}
