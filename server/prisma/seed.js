import bcrypt from "bcrypt"
import prisma from "../src/lib/prisma.js"
import { fromLocal, localTime } from "../src/lib/time.js"

const HOUR = 3_600_000
const ago = (hours) => new Date(Date.now() - hours * HOUR)
const at = (days, hour) => {
  const { year, month, dayOfMonth } = localTime(ago(-24 * days))
  return fromLocal(year, month, dayOfMonth, hour * 60)
}
const SLA = { CRITICAL: 24, HIGH: 72, MEDIUM: 168, LOW: 336 }

const CATEGORIES = [
  ["Roads", "Potholes, broken pavement, damaged bridges", "construction", "#8A5A2B"],
  ["Waste", "Missed collection, illegal dumping, full bins", "trash", "#4D7C2F"],
  ["Water and drainage", "Leaks, blocked drains, sewage, flooding", "droplet", "#1C7C9C"],
  ["Street lights", "Dark streets and broken lamps", "lightbulb", "#A87B00"],
  ["Electricity", "Loose wires, damaged poles, transformers", "zap", "#B4481E"],
  ["Public safety", "Open manholes, unsafe buildings, hazards", "shield", "#A8324A"],
  ["Parks and trees", "Fallen trees and damaged parks", "tree", "#2F7D57"],
]

for (const [name, description, icon, color] of CATEGORIES) {
  await prisma.reportCategory.upsert({ where: { name }, create: { name, description, icon, color }, update: {} })
}
console.log(`${CATEGORIES.length} categories are ready`)

const { ADMIN_EMAIL, ADMIN_PASSWORD, SEED_DEMO } = process.env

if (ADMIN_EMAIL && ADMIN_PASSWORD) {
  const email = ADMIN_EMAIL.toLowerCase()
  const password = await bcrypt.hash(ADMIN_PASSWORD, 10)
  await prisma.user.upsert({
    where: { email },
    create: { email, username: "Administrator", password, role: "ADMIN", isVerified: true },
    update: { role: "ADMIN", isActive: true },
  })
  console.log(`${email} is an administrator`)
}

if (SEED_DEMO === "true") {
  if (process.env.NODE_ENV === "production") throw new Error("Demo data is only for development")
  if (await prisma.report.count()) throw new Error("Demo data needs an empty database")

  const password = await bcrypt.hash("Negari-demo-1", 10)
  const square = (west, south, east, north) => ({
    type: "Polygon",
    coordinates: [[[west, south], [east, south], [east, north], [west, north], [west, south]]],
  })
  const region = (name, polygon, budget) => prisma.region.create({ data: { name, polygon, budget } })
  const bole = await region("Bole", square(38.76, 8.96, 38.83, 9.02), 900_000)
  const kirkos = await region("Kirkos", square(38.73, 8.98, 38.76, 9.025), 600_000)
  const arada = await region("Arada", square(38.72, 9.025, 38.78, 9.06), 450_000)

  const user = (username, role, extra = {}) =>
    prisma.user.create({
      data: { username, role, email: `${username.split(" ")[0].toLowerCase()}@demo.negari.et`, password, isVerified: true, createdAt: ago(24 * 90), ...extra },
    })
  const admin = await user("Meron Tadesse", "ADMIN")
  const officers = [
    await user("Dawit Bekele", "OFFICER", { regionId: bole.id }),
    await user("Selam Girma", "OFFICER", { regionId: kirkos.id }),
    await user("Yonas Alemu", "OFFICER", { regionId: arada.id }),
  ]
  const workers = [
    await user("Abebe Worku", "WORKER", { regionId: bole.id }),
    await user("Tigist Haile", "WORKER", { regionId: kirkos.id }),
    await user("Kebede Mulu", "WORKER", { regionId: arada.id }),
    await user("Rahel Tesfaye", "WORKER", { regionId: bole.id }),
  ]
  const citizens = [
    await user("Hana Solomon", "CITIZEN", { regionId: bole.id }),
    await user("Samuel Desta", "CITIZEN"),
    await user("Liya Abera", "CITIZEN"),
    await user("Nahom Kifle", "CITIZEN"),
  ]
  const categories = Object.fromEntries((await prisma.reportCategory.findMany()).map(({ name, id }) => [name, id]))
  const areas = { bole: [bole, 0], kirkos: [kirkos, 1], arada: [arada, 2] }

  const team = (name, kind, names, extra) =>
    prisma.team.create({ data: { name, kind, categories: { connect: names.map((category) => ({ name: category })) }, ...extra } })
  await team("Road crew", "INTERNAL", ["Roads"], { leadId: officers[0].id, members: { connect: [officers[0], workers[0], workers[3]].map(({ id }) => ({ id })) } })
  await team("Water utility", "PARTNER", ["Water and drainage"], { email: "desk@water.demo.negari.et" })
  await team("Power utility", "PARTNER", ["Electricity", "Street lights"], { email: "desk@power.demo.negari.et" })

  // title, description, category, area, place, severity, status, hours since it was sent, hours it took, address
  const REPORTS = [
    ["Deep pothole near Edna Mall", "The hole is in the right lane and cars swerve into the bus stop to avoid it.", "Roads", "bole", 8.9975, 38.7868, "HIGH", "IN_PROGRESS", 40, 0, "Bole Medhanialem Road"],
    ["Open manhole on the school route", "The cover has been missing since Sunday. Children walk past it every morning.", "Public safety", "bole", 8.9931, 38.7955, "CRITICAL", "VERIFIED", 9, 0, "Behind Bole Secondary School", { worker: "Abebe Worku" }],
    ["Street lights out along Cameroon Street", "Six lamps in a row are off, so the whole street is dark after seven.", "Street lights", "bole", 9.0058, 38.7991, "MEDIUM", "PENDING", 5, 0, "Cameroon Street"],
    ["Rubbish not collected for two weeks", "The bins are full and bags are piling up on the pavement.", "Waste", "bole", 9.0012, 38.7742, "MEDIUM", "PENDING", 2, 0, "Near Atlas Hotel"],
    ["Water pipe leaking onto the road", "Clean water has been running down the hill since yesterday afternoon.", "Water and drainage", "bole", 8.9889, 38.7893, "HIGH", "VERIFIED", 96, 0, "Rwanda Street"],
    ["Broken paving outside the clinic", "People in wheelchairs can't reach the entrance.", "Roads", "bole", 9.0102, 38.7811, "MEDIUM", "NEEDS_MORE_INFO", 30, 0, "Haya Hulet"],
    ["Fallen tree blocks the footpath", "It came down in the wind and covers the whole path.", "Parks and trees", "bole", 8.9861, 38.8012, "MEDIUM", "RESOLVED", 220, 31, "Bole Bulbula", { stars: 5, comment: "Gone the next day. Thank you." }],
    ["Blocked drain floods the junction", "Every time it rains the water reaches the shop doors.", "Water and drainage", "bole", 9.0133, 38.7902, "HIGH", "RESOLVED", 400, 52, "Megenagna", { stars: 4, comment: "It rained yesterday and the junction stayed dry." }],
    ["Loose electric wire over the market", "The wire hangs low enough to touch.", "Electricity", "bole", 8.9998, 38.7702, "CRITICAL", "RESOLVED", 510, 8, "Shola", { stars: 5, comment: "They came the same evening." }],
    ["Pothole after the roundabout", "Fixed once in October but it opened again.", "Roads", "bole", 9.0041, 38.7848, "MEDIUM", "RESOLVED", 640, 90, "Bole Roundabout", { stars: 3, comment: "It took longer than I hoped." }],
    ["Dumped building rubble", "A truck left rubble across half of the side street.", "Waste", "kirkos", 9.0051, 38.7512, "MEDIUM", "IN_PROGRESS", 60, 0, "Kazanchis"],
    ["Traffic light stuck on red", "Drivers have started to ignore it.", "Public safety", "kirkos", 9.0102, 38.7478, "HIGH", "PENDING", 3, 0, "Meskel Square"],
    ["Sewage smell by the bus stop", "The drain cover is cracked and it is getting worse.", "Water and drainage", "kirkos", 8.9958, 38.7419, "HIGH", "RESOLVED", 300, 44, "Gotera", { stars: 4, comment: "Much better. The new cover sits firmly." }],
    ["Lamp post leaning over the pavement", "It moved after a car hit it last night.", "Street lights", "arada", 9.0352, 38.7528, "HIGH", "VERIFIED", 20, 0, "Piassa"],
    ["Stairs without a railing", "Two people slipped here this week.", "Public safety", "arada", 9.0398, 38.7621, "MEDIUM", "RESOLVED", 700, 130, "Arat Kilo", { stars: 4, comment: "Solid railing on both sides now." }],
    ["Full bins behind the market", "Dogs have opened the bags.", "Waste", "arada", 9.0334, 38.7489, "LOW", "REJECTED", 110, 0, "Piassa"],
    ["Bus shelter roof has come loose", "One corner lifts when it is windy.", "Public safety", "bole", 8.9952, 38.7785, "MEDIUM", "VERIFIED", 26, 0, "Friendship Square", { worker: "Abebe Worku" }],
    ["Traffic sign knocked over", "The stop sign lies on the pavement and nobody slows down.", "Roads", "bole", 9.0077, 38.7939, "HIGH", "IN_PROGRESS", 18, 0, "Gerji Road", { worker: "Rahel Tesfaye" }],
    ["Pothole is back near Edna Mall", "The patch from last month came loose after the rain.", "Roads", "bole", 8.9976, 38.7869, "MEDIUM", "RESOLVED", 1500, 70, "Bole Medhanialem Road", { stars: 3 }],
    ["Hole in the right lane at Edna Mall", "Two cars lost a tyre here this week.", "Roads", "bole", 8.9974, 38.7867, "HIGH", "RESOLVED", 3100, 49, "Bole Medhanialem Road", { stars: 4 }],
    ["Road surface breaking up", "The asphalt is lifting along the whole bus stop.", "Roads", "bole", 8.9975, 38.787, "MEDIUM", "RESOLVED", 5200, 88, "Bole Medhanialem Road", { stars: 4 }],
    ["Drain blocked again at the junction", "The water stands knee deep after every rain.", "Water and drainage", "bole", 9.0134, 38.7903, "HIGH", "RESOLVED", 1900, 40, "Megenagna", { stars: 4 }],
    ["Flooded crossing at Megenagna", "People walk on the road to get around the water.", "Water and drainage", "bole", 9.0132, 38.7901, "MEDIUM", "RESOLVED", 3900, 66, "Megenagna", { stars: 5 }],
    ["Street sign bent into the road", "Buses have to swing around it.", "Roads", "bole", 9.0021, 38.7911, "MEDIUM", "IN_PROGRESS", 70, 0, "Rwanda Street", { worker: "Abebe Worku" }],
    ["Pavement slab missing by the kiosk", "It is hard to see in the evening.", "Roads", "bole", 9.0049, 38.7756, "MEDIUM", "PENDING", 6, 0, null, { channel: "SMS" }],
    ["Big hole beside the bus stop", "Cars drive around it on the wrong side.", "Roads", "bole", 8.9977, 38.787, "MEDIUM", "PENDING", 1, 0, "Bole Medhanialem Road"],
  ]

  const MATERIALS = {
    Roads: "Cold asphalt",
    Waste: "Heavy duty sacks",
    "Water and drainage": "Pipe sealant and gravel",
    "Street lights": "Lamps",
    Electricity: "Insulated cable ties",
    "Public safety": "Cement",
    "Parks and trees": "Mulch",
  }

  for (const [index, row] of REPORTS.entries()) {
    const [title, description, category, area, latitude, longitude, severity, status, sent, took, address, { stars, comment, worker: name, channel = "APP" } = {}] = row
    const [zone, officerIndex] = areas[area]
    const officer = officers[officerIndex]
    const worker = workers.find(({ username, regionId }) => (name ? username === name : regionId === zone.id))
    const reporter = citizens[index % citizens.length]
    const sentAt = ago(sent)
    const later = (hours) => new Date(sentAt.getTime() + hours * HOUR)
    const isPast = (...names) => names.includes(status)
    const verified = isPast("VERIFIED", "IN_PROGRESS", "RESOLVED")
    const assigned = Boolean(name) || isPast("IN_PROGRESS", "RESOLVED")
    const started = isPast("IN_PROGRESS", "RESOLVED")
    const events = [{ type: "REPORTED", actorId: reporter.id, actorRole: "CITIZEN", createdAt: sentAt }]
    const add = (type, person, hours, note) =>
      events.push({ type, actorId: person.id, actorRole: person.role, createdAt: later(hours), note })
    if (verified) add("VERIFIED", officer, Math.min(2, sent / 3))
    if (assigned) add("ASSIGNED", officer, Math.min(3, sent / 2))
    if (started) add("STARTED", worker, Math.min(6, took || sent / 1.5))
    if (status === "NEEDS_MORE_INFO") add("INFO_REQUESTED", officer, 4, "Which clinic is it? A photo of the entrance would help.")
    if (status === "REJECTED") add("REJECTED", officer, 5, "The bins were emptied on the regular round this morning.")
    if (status === "RESOLVED") add("RESOLVED", worker, took, "The work is finished and the site is clean.")
    if (stars) add("CONFIRMED", reporter, took + 6)
    await prisma.report.create({
      data: {
        title,
        description,
        severity,
        status,
        createdAt: sentAt,
        dueAt: later(SLA[severity]),
        isAnonymous: index % 7 === 3,
        channel,
        isApproximate: channel === "SMS",
        handedAt: sentAt,
        verifiedAt: verified ? later(2) : null,
        assignedAt: assigned ? later(3) : null,
        inProgressAt: status === "IN_PROGRESS" ? later(6) : null,
        resolvedAt: status === "RESOLVED" ? later(took) : null,
        confirmedAt: stars ? later(took + 6) : null,
        rejectedAt: status === "REJECTED" ? later(5) : null,
        rejectionReason: status === "REJECTED" ? "The bins were emptied on the regular round this morning." : null,
        resolutionNote: status === "RESOLVED" ? "The work is finished and the site is clean." : null,
        location: { create: { latitude, longitude, address, city: "Addis Ababa", region: zone.name } },
        reporter: { connect: { id: reporter.id } },
        category: { connect: { id: categories[category] } },
        region: { connect: { id: zone.id } },
        assignedTo: { connect: { id: officer.id } },
        ...(assigned && { assignedToWorker: { connect: { id: worker.id } } }),
        events: { create: events },
        supports: { create: citizens.slice(0, index % 4).filter(({ id }) => id !== reporter.id).map(({ id }) => ({ userId: id })) },
        ...(status === "RESOLVED" && {
          costs: {
            create: [
              { kind: "MATERIAL", name: MATERIALS[category], quantity: 4 + (index % 5), unit: "bags", unitPrice: 850 + index * 40, addedById: worker.id, createdAt: later(took) },
              { kind: "LABOR", name: "Crew of two", quantity: 1 + (index % 3), unit: "days", unitPrice: 2400, addedById: worker.id, createdAt: later(took) },
            ],
          },
        }),
        ...(stars && { feedback: { create: { rating: stars, comment, createdAt: later(took + 6) } } }),
      },
    })
  }

  const find = (title) => prisma.report.findFirstOrThrow({ where: { title } })
  const note = (report, type, person, hours, extra) =>
    prisma.reportEvent.create({ data: { reportId: report.id, type, actorId: person?.id, actorRole: person?.role, createdAt: ago(hours), ...extra } })

  const sign = await find("Street sign bent into the road")
  await prisma.report.update({
    where: { id: sign.id },
    data: { heldAt: ago(20), holdReason: "PARTS", holdNote: "The new post is still at the workshop.", holdUntil: at(2, 18) },
  })
  await note(sign, "HELD", workers[0], 20, { label: "PARTS", note: "The new post is still at the workshop." })

  const manhole = await find("Open manhole on the school route")
  await prisma.report.update({
    where: { id: manhole.id },
    data: { isDanger: true, alertedAt: ago(9), alertAnsweredAt: ago(8.9), alertAnsweredById: officers[0].id, alertTo: [officers[0].id] },
  })
  await note(manhole, "ALERTED", null, 9)
  await note(manhole, "ALERT_ANSWERED", officers[0], 8.9)

  const tree = await find("Fallen tree blocks the footpath")
  await prisma.report.update({ where: { id: tree.id }, data: { proof: { place: "AT", distance: 14, source: "PHOTO", takenAt: ago(190), isOld: false } } })

  const teams = await prisma.team.findMany()
  const teamOf = (name) => teams.find((team) => team.name === name)
  await prisma.report.updateMany({ where: { categoryId: categories.Roads, regionId: bole.id }, data: { teamId: teamOf("Road crew").id } })

  const leak = await find("Water pipe leaking onto the road")
  await prisma.report.update({
    where: { id: leak.id },
    data: {
      teamId: teamOf("Water utility").id,
      status: "IN_PROGRESS",
      inProgressAt: ago(20),
      dueAt: ago(-30),
      partner: { sentAt: ago(26), acceptedAt: ago(20), reference: "WO-2214", promisedAt: at(1, 18) },
    },
  })
  await note(leak, "SENT_TO_PARTNER", officers[0], 26, { label: "Water utility" })
  await note(leak, "PARTNER_ACCEPTED", null, 20, { label: "Water utility" })
  await note(leak, "PROGRESS", null, 6, { label: "Water utility", note: "The valve is closed. We dig tomorrow morning." })

  const everyDay = [0, 1, 2, 3, 4, 5, 6]
  await prisma.shift.createMany({
    data: [
      { userId: officers[0].id, regionId: bole.id, days: everyDay, startsAt: 7 * 60, endsAt: 19 * 60 },
      { userId: officers[1].id, days: everyDay, startsAt: 19 * 60, endsAt: 7 * 60 },
    ],
  })
  const plan = (title, description, category, area, latitude, longitude, radius, place, startsAt, endsAt) =>
    prisma.plannedWork.create({
      data: { title, description, categoryId: categories[category], regionId: area.id, latitude, longitude, radius, place, startsAt, endsAt, createdById: officers[0].id },
    })
  await plan("Water is off for a new pipe", "Please keep some water ready for the day.", "Water and drainage", bole, 8.9995, 38.788, 700, "Between Edna Mall and Rwanda Street", at(2, 8), at(2, 17))
  await plan("New surface on Cameroon Street", "One lane stays open. Buses stop at the corner.", "Roads", bole, 9.0062, 38.7988, 400, "Cameroon Street", at(5, 7), at(7, 18))
  await plan("Power is off while poles are changed", null, "Electricity", arada, 9.0355, 38.753, 500, "Piassa", at(0, 0), at(0, 23.5))

  await prisma.systemSetting.create({
    data: {
      key: "general",
      value: { emergencyNumbers: [{ label: "Police", number: "991" }, { label: "Ambulance", number: "907" }, { label: "Fire brigade", number: "939" }] },
    },
  })
  console.log(`${admin.username} runs the demo office`)

  const talk = await prisma.conversation.create({ data: { participantAId: officers[0].id, participantBId: workers[0].id } })
  const lines = [
    [officers[0], "Can you look at the pothole near Edna Mall this morning?", 30],
    [workers[0], "Yes. I'm loading the asphalt now.", 29.5],
    [workers[0], "The lane is closed and we have started.", 27],
  ]
  for (const [sender, content, hours] of lines) {
    await prisma.message.create({ data: { conversationId: talk.id, senderId: sender.id, content, createdAt: ago(hours) } })
  }
  console.log(`${REPORTS.length} demo reports are ready. Every demo account uses the password Negari-demo-1`)
}

await prisma.$disconnect()
