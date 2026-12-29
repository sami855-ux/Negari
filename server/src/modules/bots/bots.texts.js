import { codeOf } from "../reports/reports.present.js"

/** What people read by SMS and in Telegram. Short, because every SMS costs money. */
export const SAY = {
  hello: {
    en: (numbers) => `Negari: tell us what is broken and where, in one message. Example: Deep pothole in Bole, near Edna Mall. Send your code (NG-00012) to see where a report is.${numbers}`,
    am: (numbers) => `ነጋሪ፦ ምን እንደተበላሸና የት እንደሆነ በአንድ መልእክት ይጻፉ። ምሳሌ፦ ቦሌ ኤድና ሞል አጠገብ ጥልቅ ጉድጓድ። ሪፖርትዎ የት እንደደረሰ ለማየት ኮድዎን (NG-00012) ይላኩ።${numbers}`,
  },
  danger: { en: (list) => ` In danger now? Call ${list}.`, am: (list) => ` አሁን አደጋ አለ? ${list} ይደውሉ።` },
  tellMore: { en: "Tell us a bit more: what is wrong there?", am: "ትንሽ ያብራሩልን፦ እዚያ ምን ችግር አለ?" },
  sendPlace: {
    en: "Where is it? Press the button to send your location, or write the name of the area.",
    am: "የት ነው? ያሉበትን ቦታ ለመላክ ቁልፉን ይጫኑ፣ ወይም የአካባቢውን ስም ይጻፉ።",
  },
  locationButton: { en: "Send my location", am: "ያለሁበትን ቦታ ላክ" },
  choosePlace: { en: (list) => `Which area is it in? Answer with a number.\n${list}`, am: (list) => `በየትኛው አካባቢ ነው? በቁጥር ይመልሱ።\n${list}` },
  photoSaved: { en: "Got the photo.", am: "ፎቶው ደርሶናል።" },
  badPhoto: { en: "That photo could not be read. You can send another one.", am: "ፎቶውን ማንበብ አልተቻለም። ሌላ መላክ ይችላሉ።" },
  thanks: {
    en: (code) => `Thank you. Your report is ${code}. We write to you when something happens. Send ${code} any time to see where it is.`,
    am: (code) => `እናመሰግናለን። የሪፖርትዎ ኮድ ${code} ነው። አዲስ ነገር ሲኖር እንጽፍልዎታለን። የት እንደደረሰ ለማየት ${code} ይላኩ።`,
  },
  cancelled: { en: "Cancelled. Write to us any time.", am: "ተሰርዟል። በማንኛውም ጊዜ ይጻፉልን።" },
  unknownCode: { en: (code) => `We can't find ${code}. Check the number and try again.`, am: (code) => `${code} አልተገኘም። ቁጥሩን አይተው እንደገና ይሞክሩ።` },
  tooMany: { en: "You sent many reports today. Please try again tomorrow.", am: "ዛሬ ብዙ ሪፖርት ልከዋል። እባክዎ ነገ ይሞክሩ።" },
  staff: { en: "This number belongs to a staff account. Reports come from resident accounts.", am: "ይህ ቁጥር የሠራተኛ ነው። ሪፖርት የሚላከው ከነዋሪ መለያ ነው።" },
  closed: { en: (code) => `This isn't possible any more. Send ${code} to see where the report is.`, am: (code) => `ይህ አሁን አይቻልም። ሪፖርቱ የት እንደደረሰ ለማየት ${code} ይላኩ።` },
  answered: { en: "Thank you. We passed your answer on.", am: "እናመሰግናለን። መልስዎን አስተላልፈናል።" },
  rated: { en: "Thank you for telling us.", am: "ስለ አስተያየትዎ እናመሰግናለን።" },
  whatIsWrong: { en: "Sorry to hear that. What is still wrong?", am: "ይቅርታ። አሁንም ምን ችግር አለ?" },
  reopened: { en: (code) => `${code} is open again. We'll take another look.`, am: (code) => `${code} እንደገና ተከፍቷል። ዳግም እናየዋለን።` },

  verified: { en: (code) => `${code} is verified. A worker comes next.`, am: (code) => `${code} ተረጋግጧል። ቀጥሎ ሠራተኛ ይመደባል።` },
  started: { en: (code) => `Work on ${code} has started.`, am: (code) => `በ${code} ላይ ሥራ ተጀምሯል።` },
  held: { en: (code) => `Work on ${code} is on hold for now.`, am: (code) => `በ${code} ላይ ያለው ሥራ ለጊዜው ቆሟል።` },
  infoNeeded: { en: (code, note) => `About ${code}: ${note} Answer this message.`, am: (code, note) => `ስለ ${code}፦ ${note} ለዚህ መልእክት ይመልሱ።` },
  declined: { en: (code, note) => `${code} was declined: ${note}`, am: (code, note) => `${code} ተቀባይነት አላገኘም፦ ${note}` },
  fixed: {
    en: (code) => `${code} is fixed. Answer 1 to 5 (5 is best) to rate it, or NO if it isn't fixed.`,
    am: (code) => `${code} ተስተካክሏል። ከ1 እስከ 5 (5 ምርጥ) ይመዝኑ፣ ካልተስተካከለ አይ ብለው ይመልሱ።`,
  },
  joined: {
    en: (code, note) => `${code} is about the same problem as ${note}. You still get every update.`,
    am: (code, note) => `${code} ከ${note} ጋር አንድ ችግር ነው። አዲስ መረጃ ሁሉ ይደርስዎታል።`,
  },
}

const STATUS = {
  PENDING: { en: "waiting for an officer", am: "ኃላፊ እስኪያየው እየጠበቀ ነው" },
  NEEDS_MORE_INFO: { en: "waiting for your answer", am: "የእርስዎን መልስ እየጠበቀ ነው" },
  VERIFIED: { en: "verified, a worker comes next", am: "ተረጋግጧል፣ ቀጥሎ ሠራተኛ ይመደባል" },
  IN_PROGRESS: { en: "being worked on", am: "እየተሠራ ነው" },
  RESOLVED: { en: "fixed", am: "ተስተካክሏል" },
  REJECTED: { en: "declined", am: "ተቀባይነት አላገኘም" },
}
const HELD = { en: "on hold for now", am: "ለጊዜው ቆሟል" }

export const statusLine = (report, locale) =>
  `${codeOf(report.number)}: ${(report.heldAt ? HELD : STATUS[report.status])[locale]}${locale === "am" ? "።" : "."}`
