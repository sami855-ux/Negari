import { onlineManager } from "@tanstack/react-query"
import { addNetworkStateListener, getNetworkStateAsync, type NetworkState } from "expo-network"
import { useSyncExternalStore } from "react"

const isOn = ({ isConnected, isInternetReachable }: NetworkState) => isConnected !== false && isInternetReachable !== false

/** Tells React Query and the outbox when the phone has a connection again. */
export const watchNetwork = () => {
  onlineManager.setEventListener((setOnline) => {
    getNetworkStateAsync()
      .then((state) => setOnline(isOn(state)))
      .catch(() => {})
    const watcher = addNetworkStateListener((state) => setOnline(isOn(state)))
    return () => watcher.remove()
  })
}

/** Some networks look closed to the phone although the server can be reached. */
export const markOnline = () => onlineManager.setOnline(true)

const listen = (listener: () => void) => onlineManager.subscribe(listener)
const read = () => onlineManager.isOnline()
export const useNetwork = () => useSyncExternalStore(listen, read, read)
