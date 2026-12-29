import { Tabs } from "expo-router/js-tabs"
import { Dock } from "@/components/dock"
import { colors } from "@/lib/theme"

export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <Dock {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.white } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="map" />
      <Tabs.Screen name="inbox" />
      <Tabs.Screen name="profile" />
    </Tabs>
  )
}
