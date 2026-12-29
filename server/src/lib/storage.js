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

export const saveVideo = async (file, folder) => {
  if (!isVideo(file.buffer)) throw badRequest("The video could not be read. Use an MP4 or WebM file.", "BAD_VIDEO")
  const extension = file.buffer.subarray(0, 4).toString("hex") === "1a45dfa3" ? "webm" : "mp4"
  return env.has.cloudinary
    ? toCloudinary(file.buffer, { folder: `negari/${folder}`, resource_type: "video" })
    : toDisk(file.buffer, folder, extension)
}
