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
}

export const inLanguage = (text, locale) => (typeof text === "object" && text ? (text[locale] ?? text.en) : text)
