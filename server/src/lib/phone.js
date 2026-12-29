import env from "../config/env.js"

/** Reads a phone number the way people write it (0911 22 33 44, 251911…, +251…) and returns the international form. */
export const toPhone = (text) => {
  const plain = String(text ?? "").replace(/[\s().-]/g, "")
  const code = env.COUNTRY_CODE
  const full = plain.startsWith("+")
    ? plain
    : plain.startsWith("00")
      ? `+${plain.slice(2)}`
      : plain.startsWith("0")
        ? `+${code}${plain.slice(1)}`
        : plain.startsWith(code) && plain.length > 10
          ? `+${plain}`
          : `+${code}${plain}`
  return /^\+[1-9]\d{9,14}$/.test(full) ? full : null
}

export const isPhone = (contact) => contact.startsWith("+")
export const byContact = (contact) => (isPhone(contact) ? { phone: contact } : { email: contact })
