import { onlineManager } from "@tanstack/react-query"
import { addNetworkStateListener, getNetworkStateAsync, type NetworkState } from "expo-network"
import { useSyncExternalStore } from "react"
import { api } from "./api"

/** Tells React Query and the outbox when the phone has a connection again. */
export const watchNetwork = () => {
  onlineManager.setEventListener((setOnline) => {
    let latest = 0
    const follow = async ({ isConnected, isInternetReachable }: NetworkState) => {
      const turn = ++latest
      if (isConnected === false) return setOnline(false)
      // Android asks a Google page if the internet works, and some networks block it. Then our own server decides.
      const isReachable = isInternetReachable !== false || (await api("/health").then(() => true, () => false))
      if (turn === latest) setOnline(isReachable)
    }
    getNetworkStateAsync().then(follow).catch(() => {})
    const watcher = addNetworkStateListener(follow)
    return () => watcher.remove()
  })
}

const listen = (listener: () => void) => onlineManager.subscribe(listener)
const read = () => onlineManager.isOnline()
export const useNetwork = () => useSyncExternalStore(listen, read, read)
