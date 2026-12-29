/** What residents and workers read in their notifications, in the language they chose. */
export const TEXTS = {
  verified: {
    title: { en: "Your report is verified", am: "ሪፖርትዎ ተረጋግጧል" },
    message: (title) => ({ en: `"${title}" is confirmed and waiting for a worker.`, am: `"${title}" ተረጋግጦ ሠራተኛ እየጠበቀ ነው።` }),
  },
  infoNeeded: { title: { en: "We need a bit more", am: "ተጨማሪ መረጃ ያስፈልገናል" } },
  declined: { title: { en: "Your report was declined", am: "ሪፖርትዎ ተቀባይነት አላገኘም" } },
  workerChosen: {
    title: { en: "A worker has your report", am: "ሪፖርትዎ ለሠራተኛ ተሰጥቷል" },
    message: (title) => ({ en: `Work on "${title}" will start soon.`, am: `በ"${title}" ላይ ሥራው በቅርቡ ይጀመራል።` }),
  },
  started: { title: { en: "Work has started", am: "ሥራው ተጀምሯል" } },
  progress: { title: { en: "Update from the worker", am: "ከሠራተኛው አዲስ መረጃ" } },
  fixed: {
    title: { en: "Your report is fixed", am: "ሪፖርት ያደረጉት ችግር ተስተካክሏል" },
    message: (title) => ({ en: `See the result of "${title}" and tell us if it's right.`, am: `የ"${title}"ን ውጤት ይመልከቱና ትክክል መሆኑን ይንገሩን።` }),
  },
  reopened: { title: { en: "Report reopened", am: "ሪፖርቱ እንደገና ተከፍቷል" } },
  newTask: { title: { en: "New task", am: "አዲስ ሥራ" } },
  taskCancelled: { title: { en: "Task cancelled", am: "ሥራው ተሰርዟል" } },
  taskMoved: { title: { en: "Task moved to someone else", am: "ሥራው ለሌላ ሠራተኛ ተሰጥቷል" } },
  feedbackReply: { title: { en: "Reply to your feedback", am: "ለአስተያየትዎ ምላሽ" } },
  rated: (stars) => ({ en: `${stars} out of 5 stars`, am: `ከ5 ኮከብ ${stars}` }),
  commented: (name) => ({ en: `${name ?? "The reporter"} commented`, am: name ? `${name} አስተያየት ሰጥተዋል` : "ሪፖርት አድራጊው አስተያየት ሰጥተዋል" }),
  photo: { en: "Sent a photo", am: "ፎቶ ልከዋል" },
  fixedNearby: {
    title: { en: "Fixed near you", am: "በአካባቢዎ ያለ ችግር ተስተካክሏል" },
    message: (title) => ({ en: `"${title}" is fixed. You added your voice to it.`, am: `ድምፅዎን የሰጡበት "${title}" ተስተካክሏል።` }),
  },
  held: { title: { en: "Work is on hold", am: "ሥራው ለጊዜው ቆሟል" } },
  resumed: { title: { en: "Work goes on", am: "ሥራው ቀጥሏል" } },
  joined: {
    title: { en: "Your report joined another one", am: "ሪፖርትዎ ከሌላ ሪፖርት ጋር ተጣምሯል" },
    message: (code) => ({ en: `Neighbors reported the same problem as ${code}. You get every update.`, am: `ጎረቤቶች ይህንኑ ችግር በ${code} ሪፖርት አድርገዋል። ሁሉም አዲስ መረጃ ይደርስዎታል።` }),
  },
  separated: { title: { en: "Your report goes its own way again", am: "ሪፖርትዎ እንደገና ለብቻው ይታያል" } },
  danger: { title: { en: "Someone could get hurt", am: "ሰው ሊጎዳ ይችላል" } },
  alertSeen: {
    title: { en: "Someone is on it", am: "ጉዳዩን የሚከታተል ሰው አለ" },
    message: (title) => ({ en: `An officer answered your alert about "${title}".`, am: `ስለ "${title}" ላሳወቁት አደጋ ኃላፊ ምላሽ ሰጥቷል።` }),
  },
  goOn: { title: { en: "Can this work go on?", am: "ይህ ሥራ መቀጠል ይችላል?" } },
  planned: (when) => ({ en: `Planned work: ${when.en}`, am: `የታቀደ ሥራ፦ ${when.am}` }),
  planMoved: { title: { en: "Planned work has a new time", am: "የታቀደው ሥራ ጊዜ ተቀይሯል" } },
  planCancelled: { title: { en: "Planned work is cancelled", am: "የታቀደው ሥራ ተሰርዟል" } },
}

export const HOLD_REASONS = {
  PARTS: { en: "Waiting for parts", am: "ዕቃ እየተጠበቀ ነው" },
  WEATHER: { en: "The weather is too bad", am: "የአየር ሁኔታው አይመችም" },
  ACCESS: { en: "The place can't be reached", am: "ወደ ቦታው መግባት አልተቻለም" },
  OTHER_CREW: { en: "Another crew has to go first", am: "ሌላ ቡድን መቅደም አለበት" },
  SAFETY: { en: "It isn't safe to work yet", am: "ለመሥራት ገና ደህንነቱ አልተረጋገጠም" },
  OTHER: { en: "Another reason", am: "ሌላ ምክንያት" },
}

export const inLanguage = (text, locale) => (typeof text === "object" && text ? (text[locale] ?? text.en) : text)
