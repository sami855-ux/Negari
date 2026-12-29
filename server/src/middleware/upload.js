import multer from "multer"

const MB = 1024 * 1024
const memory = (fileSize, files) => multer({ storage: multer.memoryStorage(), limits: { fileSize, files, fields: 20 } })

export const reportFiles = memory(40 * MB, 6).fields([
  { name: "images", maxCount: 5 },
  { name: "video", maxCount: 1 },
])
export const proofFiles = memory(12 * MB, 5).array("images", 5)
export const oneImage = (name) => memory(12 * MB, 1).single(name)
export const oneAudio = memory(20 * MB, 1).single("audio")
