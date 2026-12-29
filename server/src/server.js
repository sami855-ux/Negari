import http from "node:http"
import app from "./app.js"
import env from "./config/env.js"
import { startJobs } from "./jobs/index.js"
import logger from "./lib/logger.js"
import prisma from "./lib/prisma.js"
import { startTelegram } from "./modules/bots/telegram.js"
import { startRealtime } from "./realtime/socket.js"

const server = http.createServer(app)
const io = await startRealtime(server)
const stopJobs = startJobs()

server.listen(env.PORT, () => {
  logger.info(`Negari API is running on ${env.publicUrl}`)
  startTelegram()
})

const stop = async () => {
  stopJobs()
  await io.close()
  await prisma.$disconnect()
  process.exit(0)
}

process.once("SIGTERM", stop)
process.once("SIGINT", stop)
