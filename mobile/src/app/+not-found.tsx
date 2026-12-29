import { Redirect } from "expo-router"
import { getToken } from "@/lib/api"

export default function NotFound() {
  return <Redirect href={getToken() ? "/(tabs)" : "/(auth)"} />
}
