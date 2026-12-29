import crypto from "node:crypto"
import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { v2 as cloudinary } from "cloudinary"
import sharp from "sharp"
import env from "../config/env.js"
import { badRequest } from "./errors.js"

export const UPLOAD_DIR = path.resolve("uploads")

if (env.has.cloudinary) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
  })
}

const toCloudinary = (buffer, options) =>
  new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream(options, (error, result) => (error ? reject(error) : resolve(result.secure_url)))
      .end(buffer)
  })

const toDisk = async (buffer, folder, extension) => {
  const name = `${crypto.randomUUID()}.${extension}`
  await mkdir(path.join(UPLOAD_DIR, folder), { recursive: true })
  await writeFile(path.join(UPLOAD_DIR, folder, name), buffer)
  return `${env.publicUrl}/uploads/${folder}/${name}`
}

// Re-encoding drops the camera's location and device details, which matters for anonymous reports.
export const saveImage = async (file, folder, size = 1600) => {
  let buffer
  try {
    buffer = await sharp(file.buffer, { limitInputPixels: 60_000_000 })
      .rotate()
      .resize({ width: size, height: size, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer()
  } catch {
    throw badRequest("One of the photos could not be read. Use a JPEG, PNG or WebP image.", "BAD_IMAGE")
  }
  return env.has.cloudinary
    ? toCloudinary(buffer, { folder: `negari/${folder}`, resource_type: "image" })
    : toDisk(buffer, folder, "jpg")
}

const isVideo = (buffer) =>
  buffer.subarray(4, 8).toString("latin1") === "ftyp" || buffer.subarray(0, 4).toString("hex") === "1a45dfa3"

// Phones write the place and the device into these parts of an MP4. Emptied and marked as free, players skip them.
const clearVideoTags = (buffer, start = 0, end = buffer.length) => {
  for (let at = start; at + 8 <= end; ) {
    const type = buffer.toString("latin1", at + 4, at + 8)
    const isLong = buffer.readUInt32BE(at) === 1 && at + 16 <= end
    const head = isLong ? 16 : 8
    const size = isLong ? Number(buffer.readBigUInt64BE(at + 8)) : buffer.readUInt32BE(at) || end - at
    if (size < head || at + size > end) return
    if (["udta", "meta", "uuid"].includes(type)) buffer.fill(0, at + head, at + size).write("free", at + 4, "latin1")
    else if (["moov", "trak"].includes(type)) clearVideoTags(buffer, at + head, at + size)
    at += size
  }
}

export const saveVideo = async (file, folder) => {
  if (!isVideo(file.buffer)) throw badRequest("The video could not be read. Use an MP4 or WebM file.", "BAD_VIDEO")
  const extension = file.buffer.subarray(0, 4).toString("hex") === "1a45dfa3" ? "webm" : "mp4"
  if (extension === "mp4") clearVideoTags(file.buffer)
  return env.has.cloudinary
    ? toCloudinary(file.buffer, { folder: `negari/${folder}`, resource_type: "video" })
    : toDisk(file.buffer, folder, extension)
}
