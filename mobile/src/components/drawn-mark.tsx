import { useEffect } from "react"
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated"
import Svg, { Circle, Path } from "react-native-svg"

const AnimatedPath = Animated.createAnimatedComponent(Path)
const AnimatedCircle = Animated.createAnimatedComponent(Circle)

const LINES = [
  { path: "M7 25V7", length: 18, start: 120, time: 360 },
  { path: "M7 7l18 18", length: 25.5, start: 440, time: 420 },
  { path: "M25 25V7", length: 18, start: 820, time: 360 },
]

type LineProps = (typeof LINES)[number] & { color: string; isStill: boolean }

const Line = ({ path, length, start, time, color, isStill }: LineProps) => {
  const left = useSharedValue(isStill ? 0 : length)
  useEffect(() => {
    left.set(withDelay(start, withTiming(0, { duration: time, easing: Easing.inOut(Easing.cubic) })))
  }, [left, start, time])
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: left.get(), strokeOpacity: left.get() >= length ? 0 : 1 }))
  return <AnimatedPath d={path} stroke={color} strokeWidth={4.4} strokeLinecap="round" strokeDasharray={[length, length + 6]} animatedProps={drawn} />
}

const Stop = ({ x, y, start, color, isStill }: { x: number; y: number; start: number; color: string; isStill: boolean }) => {
  const radius = useSharedValue(isStill ? 4 : 0)
  useEffect(() => {
    radius.set(withDelay(start, withTiming(4, { duration: 260, easing: Easing.out(Easing.back(2)) })))
  }, [radius, start])
  const size = useAnimatedProps(() => ({ r: radius.get() }))
  return <AnimatedCircle cx={x} cy={y} fill={color} animatedProps={size} />
}

/** The logo is a report's way through the city: the resident tells, the officer verifies, the worker fixes. */
export const DrawnMark = ({ size, colors: [first, second, third] }: { size: number; colors: [string, string, string] }) => {
  const isStill = useReducedMotion()
  return (
    <Svg width={size} height={size} viewBox="2 2 28 28" fill="none">
      {LINES.map((line, index) => (
        <Line key={line.path} {...line} color={[first, second, third][index]} isStill={isStill} />
      ))}
      <Stop x={7} y={25} start={0} color={first} isStill={isStill} />
      <Stop x={25} y={7} start={1120} color={third} isStill={isStill} />
    </Svg>
  )
}
