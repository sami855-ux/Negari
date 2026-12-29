import { ChevronDown } from "lucide-react-native"
import { useState } from "react"
import { Pressable, StyleSheet, View } from "react-native"
import Animated, { FadeIn, LinearTransition, useAnimatedStyle, withTiming } from "react-native-reanimated"
import { Screen } from "@/components/screen"
import { Text } from "@/components/text"
import { type Key, useText } from "@/lib/i18n"
import { useMe } from "@/lib/session"
import { colors } from "@/lib/theme"

const QUESTIONS = [1, 2, 3, 4] as const

const Question = ({ ask, answer, isOpen, onPress }: { ask: Key; answer: Key; isOpen: boolean; onPress: () => void }) => {
  const { t } = useText()
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: withTiming(isOpen ? "180deg" : "0deg", { duration: 200 }) }] }))
  return (
    <Animated.View layout={LinearTransition.duration(200)} style={styles.question}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ expanded: isOpen }} style={styles.ask}>
        <Text look="strong" style={styles.grow}>
          {t(ask)}
        </Text>
        <Animated.View style={turn}>
          <ChevronDown size={20} color={colors.muted} />
        </Animated.View>
      </Pressable>
      {isOpen && (
        <Animated.View entering={FadeIn.duration(220)}>
          <Text color={colors.muted} style={styles.answer}>
            {t(answer)}
          </Text>
        </Animated.View>
      )}
    </Animated.View>
  )
}

export default function HelpPage() {
  const { t } = useText()
  const { role } = useMe()
  const topic = role === "ADMIN" ? "OFFICER" : role
  const [open, setOpen] = useState(1)
  return (
    <Screen title={t("profile.help")}>
      <View style={styles.list}>
        {QUESTIONS.map((number) => (
          <Question key={number} ask={`help.${topic}.${number}`} answer={`help.${topic}.${number}a`} isOpen={open === number} onPress={() => setOpen(open === number ? 0 : number)} />
        ))}
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  question: { overflow: "hidden", borderWidth: 1, borderColor: colors.line, borderRadius: 18, backgroundColor: colors.white },
  ask: { minHeight: 58, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 17, paddingVertical: 13 },
  grow: { flex: 1 },
  answer: { paddingHorizontal: 17, paddingBottom: 17 },
})
