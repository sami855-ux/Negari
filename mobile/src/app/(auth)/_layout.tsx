import { Stack } from "expo-router"
import { colors } from "@/lib/theme"

export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.white }, animation: "ios_from_right" }} />
}
