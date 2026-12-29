import { StyleSheet, View } from "react-native"
import Svg, { Path } from "react-native-svg"
import { trailSteps } from "@/lib/format"
import { useText } from "@/lib/i18n"
import { tones } from "@/lib/theme"
import type { Report } from "@/lib/types"
import { Thumb } from "./bits"

const REST = "#dde2e4"
const STOPPED = "#a9b2b7"
const GAP = 13
const shapes: Record<string, string[]> = {}

/** Six arcs, one per step, starting at the top. */
const arcs = (size: number, width: number) =>
  (shapes[`${size}/${width}`] ??= Array.from({ length: 6 }, (_, index) => {
    const radius = (size - width) / 2
    const point = (degrees: number) => {
      const angle = ((degrees - 90) * Math.PI) / 180
      return `${(size / 2 + radius * Math.cos(angle)).toFixed(2)} ${(size / 2 + radius * Math.sin(angle)).toFixed(2)}`
    }
    return `M${point(index * 60 + GAP / 2)}A${radius} ${radius} 0 0 1 ${point((index + 1) * 60 - GAP / 2)}`
  }))

type Props = { report: Pick<Report, "status" | "worker" | "confirmedAt" | "images" | "category">; size?: number }

/** The way of a report around its picture. Each step wears the color of whoever does it. */
export const Ring = ({ report, size = 62 }: Props) => {
  const { t } = useText()
  const width = Math.max(3.2, size / 18)
  const inside = size - width * 2 - size / 9
  const steps = trailSteps(report)
  const now = steps.find(({ state }) => state === "now")!
  const isStopped = report.status === "REJECTED"
  const lines: Record<string, string> = {}
  arcs(size, width).forEach((shape, index) => {
    const { role, state } = steps[index]
    const color = state === "next" ? REST : isStopped ? STOPPED : tones[role].base
    lines[color] = (lines[color] ?? "") + shape
  })
  return (
    <View style={[styles.ring, { width: size, height: size }]} accessible accessibilityLabel={isStopped ? t("status.REJECTED") : t(now.key)}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        {Object.entries(lines).map(([color, shape]) => (
          <Path key={color} d={shape} stroke={color} strokeWidth={width} strokeLinecap="round" fill="none" />
        ))}
      </Svg>
      <Thumb report={report} size={inside} radius={inside / 2} />
    </View>
  )
}

const styles = StyleSheet.create({ ring: { alignItems: "center", justifyContent: "center" } })
