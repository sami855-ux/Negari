import Svg, { Circle, Path } from "react-native-svg"
import { tones } from "@/lib/theme"

export const Mark = ({ size = 32, color }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <Path d="M7 25V7" stroke={color ?? tones.CITIZEN.base} strokeWidth={4.5} strokeLinecap="round" />
    <Path d="M7 7l18 18" stroke={color ?? tones.OFFICER.base} strokeWidth={4.5} strokeLinecap="round" />
    <Path d="M25 25V7" stroke={color ?? tones.WORKER.base} strokeWidth={4.5} strokeLinecap="round" />
    <Circle cx={7} cy={25} r={4} fill={color ?? tones.CITIZEN.base} />
    <Circle cx={25} cy={7} r={4} fill={color ?? tones.WORKER.base} />
  </Svg>
)
