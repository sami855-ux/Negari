# Negari

Negari lets residents report problems in their neighborhood and follow each one until it is fixed. A resident sends a photo and the place. An officer checks the report and gives it to a worker. The worker fixes it and adds a photo as proof. The resident confirms the result, or opens it again.

![The landing page of Negari](docs/screens/landing.webp)

## The trail of a report

Every report walks the same six steps, and everyone involved sees the same trail. Each step carries the color of the role that does it.

| Step | Who | What happens |
| --- | --- | --- |
| Reported | Resident | Sends photos, the place and a few words |
| Verified | Officer | Checks it, sets how urgent it is, or asks for more details |
| Assigned | Officer | Chooses a worker and sees how busy each one is |
| In progress | Worker | Starts the task and can post updates |
| Fixed | Worker | Says what was done and adds photos of the result |
| Confirmed | Resident | Rates the work, or opens the report again |

| Role | Color |
| --- | --- |
| Resident | Green `#0B7A4B` |
| Worker | Orange `#C2570C` |
| Officer | Blue `#1D5FD6` |
| Administrator | Violet `#6B3FD4` |

## Features

**Residents**
- Report with up to 5 photos, a short video, a pin on the map and a voice note that turns into text
- Report from the phone on one page: take a photo, say what is wrong and send. The app finds the place itself
- See reports close by before sending, and add a voice with "Me too" instead of a duplicate
- Hide their name. The place and phone details hidden inside photos and videos are always removed
- Mark a danger and answer questions from the officer
- Confirm and rate finished work, or open a report again within the allowed days
- Follow any report by its code without signing in
- Sign up with an email or a phone number
- Report without the app or a data plan, by SMS or through a Telegram bot
- See planned water, power and road work before it starts, also while writing a report about that place
- See the emergency numbers of the city as soon as someone could get hurt

**Workers**
- Tasks sorted by due time, with directions to the place
- Start, post updates and finish with photos, also without a connection
- Put work on hold with a reason and a likely date. The clock stops and the resident sees why
- Hand a task back when it can't be done. The officer reads the reason and finds someone else
- Prove the work was done at the place. The app compares the photo with the location of the report
- Write down materials, labor and transport for each job

**Officers**
- A queue for their area as a list or a board, with filters, due times and a map
- Reports open beside the list. `J` and `K` go to the next one and the one before
- Verify, ask, reject, assign and correct reports
- Give reports to a team of the city or to an outside partner such as the water utility. Partners answer through a private link and need no account
- Join reports about the same problem. Everyone who sent one gets the updates, and one tap takes them apart again
- Hear about emergencies right away while on call. If nobody answers in time, everyone nearby is told
- Plan time off and name who stands in. Work that waits too long moves on by itself
- Plan work on the map and tell the residents of that area
- See trouble spots, where the same problem keeps coming back
- Internal notes, replies to ratings, announcements and a spreadsheet export

**Administrators**
- Invite people, change roles, pause accounts
- Draw areas on a map, manage categories, set response times
- Set up teams and partners, and which categories go to them
- Plan who is on call and when
- Set budgets and compare them with what the work really cost
- Decide what each role may do
- Compare officers and areas, see who did what, download all data

**Everyone**
- Live updates, push messages and direct messages with photos
- Quick search on the website with `Ctrl K` or `⌘ K` for reports, pages and people
- Before and after photos with a slider to compare them
- English and Amharic in the phone app, with Ethiopian dates in Amharic
- The phone app keeps reports, steps and drafts when there is no connection, then sends each one exactly once

New reports are sorted by category and urgency before an officer sees them. This works with built in word rules, or with an OpenAI model if you set one up. The officer always has the last word.

## Screens

| Officer | Administrator |
| --- | --- |
| ![Dashboard of an officer](web/public/screens/officer.webp) | ![Dashboard of an administrator](web/public/screens/admin.webp) |

![Four screens of the phone app](docs/screens/phone.webp)

## What is inside

| Folder | What it is | Made with |
| --- | --- | --- |
| [`server`](server) | API, live updates and scheduled jobs | Node.js, Express 5, Prisma, PostgreSQL, Socket.IO |
| [`web`](web) | Landing page and workspace for all roles | Next.js 16, React 19, Tailwind CSS 4, TanStack Query, Leaflet |
| [`mobile`](mobile) | App for Android and iOS | Expo 58, React Native, Expo Router, Reanimated |
| [`docs/api.md`](docs/api.md) | Requests, permissions and live events | |

## Run it on your computer

You need Node.js 22.13 or newer and PostgreSQL.

**1. API**

```bash
cd server
npm install
cp .env.example .env
```

Fill in `DATABASE_URL` and `JWT_SECRET` in `server/.env`, then:

```bash
npm run db:migrate
SEED_DEMO=true npm run db:seed
npm run dev
```

**2. Website**

```bash
cd web
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000 and sign in with a demo account. The password is `Negari-demo-1` for all of them.

| Role | Email |
| --- | --- |
| Resident | `hana@demo.negari.et` |
| Worker | `abebe@demo.negari.et` |
| Officer | `dawit@demo.negari.et` |
| Administrator | `meron@demo.negari.et` |

**3. Phone app**

```bash
cd mobile
npm install
cp .env.example .env
```

Put the address of your computer in `mobile/.env`, for example `EXPO_PUBLIC_API_URL=http://192.168.1.20:5000`. The app has native parts, so build it once and then work with live reload:

```bash
npx expo run:android
```

Without an email account in `server/.env`, sign up codes appear in the log of the API.

## Checks

| Where | Command | What it checks |
| --- | --- | --- |
| `server` | `npm test` | Accounts, access, the whole life of a report, partners, emergencies, costs, SMS and Telegram, live updates. Needs an empty database with `test` in its name |
| `web` | `npm run test:e2e` | The journey of a report, access rules and the office pages in a real browser. Needs the demo data |
| `mobile` | `npm test` | Offline sending, both languages, Ethiopian dates, money, distances, the trail |

`npm run lint` works in all three folders, `npm run typecheck` in `web` and `mobile`. GitHub Actions runs everything on each pull request.

## Put it online

**API**, for example on Render with the root folder `server`:

| Setting | Value |
| --- | --- |
| Build command | `npm ci && npm run db:migrate` |
| Start command | `npm start` |
| Health check | `/api/health` |

Set `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET` (32 characters or more), `FRONTEND_URL` and `PUBLIC_URL`. Add the Cloudinary and email values as well, because most hosts empty their disk on every deploy and residents need their sign up code. [`server/.env.example`](server/.env.example) explains each value.

Create the first administrator with:

```bash
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=a-long-password npm run db:seed
```

**Website**, for example on Vercel with the root folder `web`: set `API_URL` and `NEXT_PUBLIC_API_URL` to the address of the API.

**Phone app** with EAS: check `EXPO_PUBLIC_API_URL` in [`mobile/eas.json`](mobile/eas.json), then:

```bash
npx eas-cli build --profile preview --platform android
```

- Push messages on Android need a Firebase project and its `google-services.json`, as the [Expo guide](https://docs.expo.dev/push-notifications/fcm-credentials/) describes.
- Google sign in needs a web and an Android client from the Google console. Put the web one first in `GOOGLE_CLIENT_IDS`.

## Phone numbers, SMS and Telegram

These are optional. Residents only see what is set up.

**Phone numbers and SMS** need one provider: AfroMessage, Africa's Talking or Twilio. Fill in its values in `server/.env`. People can then sign up with a phone number, and whoever is on call gets emergencies as an SMS too.

To take reports by SMS, set `SMS_NUMBER` to the number residents write to and `SMS_WEBHOOK_SECRET` to a long random text. Then let the provider send incoming messages to:

```
https://your-api.example.com/api/bots/sms/<SMS_WEBHOOK_SECRET>
```

**Telegram** needs a bot. Create one with [@BotFather](https://t.me/BotFather) and put its token in `TELEGRAM_BOT_TOKEN`. The bot starts to listen by itself once `PUBLIC_URL` is an https address. For the button on the website, set `NEXT_PUBLIC_TELEGRAM_BOT` to its name.

## Before the first day

A new city starts with sensible settings. An administrator should still look at these on the website:

| Where | What |
| --- | --- |
| Settings | Emergency numbers, response times, how close a photo has to be, when unanswered work moves on |
| Regions and Categories | The parts of the city and the kinds of problems |
| Teams | Own teams, outside partners and the categories each one looks after |
| On call | Who hears about emergencies, day and night |
| Costs | The budget for the year |

## Coming from version 1

The new version keeps the old database with all its data.

1. Make a backup of the database.
2. Set `API_URL` and `NEXT_PUBLIC_API_URL` on the website, and a `JWT_SECRET` with at least 32 characters on the API.
3. Mark the existing tables as known, then update them:

   ```bash
   npm run db:baseline
   ```

   ```bash
   npm run db:migrate
   ```

Everyone signs in once more afterwards.
