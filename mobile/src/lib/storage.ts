import * as SecureStore from "expo-secure-store"

const TOKEN = "negari.token"

export const readToken = () => SecureStore.getItemAsync(TOKEN).catch(() => null)
export const saveToken = (token: string | null) => (token ? SecureStore.setItemAsync(TOKEN, token) : SecureStore.deleteItemAsync(TOKEN))
