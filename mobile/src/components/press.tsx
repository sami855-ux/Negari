import type { ReactNode } from "react"
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native"
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated"

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

type Props = Omit<PressableProps, "style" | "children"> & { style?: StyleProp<ViewStyle>; children?: ReactNode; depth?: number }

/** Everything that can be tapped gives in a little. */
export const Press = ({ style, depth = 0.97, onPressIn, onPressOut, ...props }: Props) => {
  const scale = useSharedValue(1)
  const pressed = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }))
  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...props}
      onPressIn={(event) => {
        scale.set(withSpring(depth, { damping: 20, stiffness: 400 }))
        onPressIn?.(event)
      }}
      onPressOut={(event) => {
        scale.set(withSpring(1, { damping: 14, stiffness: 300 }))
        onPressOut?.(event)
      }}
      style={[style, pressed]}
    />
  )
}
