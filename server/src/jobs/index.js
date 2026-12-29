import logger from "../lib/logger.js"
import prisma from "../lib/prisma.js"
import { escalateOverdue } from "../modules/reports/reports.service.js"

const WEEK = 7 * 86_400_000

const JOBS = {
  escalateOverdue: { minutes: 10, run: escalateOverdue },
  removeOldCodes: {
    minutes: 60,
    run: async () => (await prisma.oTPVerification.deleteMany({ where: { expiresAt: { lt: new Date() } } })).count,
  },
  removeOldAnswers: {
    minutes: 60,
    run: async () => (await prisma.sentRequest.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - WEEK) } } })).count,
  },
}

const status = {}
export const jobStatus = () => status

const runJob = async (name) => {
  try {
    const handled = await JOBS[name].run()
    status[name] = { lastRun: new Date(), ok: true, handled }
  } catch (error) {
    status[name] = { lastRun: new Date(), ok: false }
    logger.error({ err: error, job: name }, "A scheduled job failed")
  }
}

export const startJobs = () => {
  const timers = Object.entries(JOBS).map(([name, { minutes }]) => {
    runJob(name)
    return setInterval(() => runJob(name), minutes * 60_000)
  })
  return () => timers.forEach(clearInterval)
}
