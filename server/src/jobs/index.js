import logger from "../lib/logger.js"
import prisma from "../lib/prisma.js"
import { removeFiles } from "../lib/storage.js"
import { answerLateAlerts, escalateOverdue, passOnWaiting, remindHeld } from "../modules/reports/reports.jobs.js"

const WEEK = 7 * 86_400_000

const removeOldTalks = async () => {
  const where = { updatedAt: { lt: new Date(Date.now() - 8 * WEEK) } }
  const old = await prisma.botSession.findMany({ where })
  removeFiles(old.flatMap(({ data }) => data.images ?? []))
  return (await prisma.botSession.deleteMany({ where })).count
}

const JOBS = {
  answerLateAlerts: { minutes: 1, run: answerLateAlerts },
  passOnWaiting: { minutes: 10, run: passOnWaiting },
  remindHeld: { minutes: 30, run: remindHeld },
  removeOldTalks: { minutes: 720, run: removeOldTalks },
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
