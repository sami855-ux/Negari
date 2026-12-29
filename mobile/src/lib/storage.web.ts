const TOKEN = "negari.token"

export const readToken = async () => localStorage.getItem(TOKEN)
export const saveToken = async (token: string | null) => {
  if (token) localStorage.setItem(TOKEN, token)
  else localStorage.removeItem(TOKEN)
}
