import Constants from "expo-constants"
import * as Device from "expo-device"
import {
  AndroidImportance,
  getExpoPushTokenAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from "expo-notifications"
import { Platform } from "react-native"
import { api } from "./api"

const isPhone = Platform.OS !== "web" && Device.isDevice
let registered: string | null = null

// While the app is open, its own messages at the top of the screen do this job.
setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
})

const openChannel = async () => {
  if (Platform.OS === "android") await setNotificationChannelAsync("default", { name: "Negari", importance: AndroidImportance.HIGH })
}

export const pushStatus = async () => (isPhone ? (await getPermissionsAsync()).status : "unavailable")

export const registerPush = async () => {
  if (!isPhone) return
  await openChannel()
  if ((await getPermissionsAsync()).status !== "granted") return
  try {
    const { data: token } = await getExpoPushTokenAsync({ projectId: Constants.expoConfig?.extra?.eas?.projectId })
    await api("/me/devices", { body: { token, platform: Platform.OS } })
    registered = token
  } catch (error) {
    // Push needs a build with Firebase set up. Everything else works without it.
    if (__DEV__) console.warn("Push is not available", error)
  }
}

export const askForPush = async () => {
  await openChannel()
  const { status } = await requestPermissionsAsync()
  if (status === "granted") await registerPush()
  return status === "granted"
}

/** Signing out never waits long for a slow connection. */
export const removePush = async () => {
  if (!registered) return
  const told = api("/me/devices", { method: "DELETE", body: { token: registered } }).catch(() => {})
  await Promise.race([told, new Promise((resolve) => setTimeout(resolve, 4000))])
  registered = null
}
