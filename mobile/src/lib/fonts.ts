import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular"
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium"
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold"
import { useFonts } from "expo-font"

export const useAppFonts = () => {
  const [isLoaded, error] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold })
  return isLoaded || Boolean(error)
}
