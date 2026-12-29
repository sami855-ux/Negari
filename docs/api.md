# API

Everything lives under `/api` and speaks JSON.

```jsonc
// Success. Lists add `meta` with page, pageSize, total and pages.
{ "data": { }, "meta": { } }

// Problem. `fields` names each field that needs another look.
{ "error": { "code": "INVALID_INPUT", "message": "…", "fields": { "title": "Give the problem a short title" } } }
```

**Signing in.** The website keeps its session in an `httpOnly` cookie. The app sends `x-negari-client: mobile` when signing in, receives a `token` and passes it on as `Authorization: Bearer <token>`.

**Sending twice.** Reports, steps and comments accept an `Idempotency-Key` header. A repeated request with the same key gets the first answer back, so a bad connection never creates a second copy.

**Permissions.** Each role has a set of permissions that an administrator can change. The tables name the permission where one is needed.

## Account

| Request | What it does |
| --- | --- |
| `POST /auth/register` | Creates an account and emails a 6 digit code |
| `POST /auth/verify`, `POST /auth/verify/resend` | Confirms the email, sends a new code |
| `POST /auth/login`, `POST /auth/logout` | Signs in with email and password, signs out |
| `POST /auth/google`, `POST /auth/telegram` | Signs in with Google or Telegram |
| `POST /auth/forgot-password`, `POST /auth/reset-password` | Emails a link, sets a new password |
| `GET /auth/me` | The signed in person and what they may do |
| `GET /auth/socket-ticket` | A short lived ticket for live updates |
| `PATCH /me`, `POST /me/avatar`, `PUT /me/password` | Changes name, language, picture or password |
| `DELETE /me` | Closes the account and removes personal details |
| `POST /me/devices`, `DELETE /me/devices` | Turns push messages on or off for a phone |

## Reports

| Request | Who | What it does |
| --- | --- | --- |
| `GET /reports` | Everyone, their own scope | List with search, filters and sorting |
| `GET /reports/feed` | Signed in | Public reports, near a place if one is given |
| `GET /reports/nearby` | Signed in | Open reports close to a point, to avoid duplicates |
| `GET /reports/export.csv` | `canExportReports` | The filtered list as a spreadsheet |
| `POST /reports` | Residents | Sends a report with up to 5 photos and a video |
| `POST /reports/transcribe` | Signed in | Turns a voice note into text |
| `GET /reports/:id` | Involved people, everyone for public reports | One report with its trail and the steps open to the reader |
| `PATCH /reports/:id` | `canVerifyReports` | Corrects title, description, category, severity or visibility |
| `DELETE /reports/:id` | Reporter while it waits, `canDeleteReports` | Withdraws or deletes a report |
| `PUT`, `DELETE /reports/:id/support` | Other residents | Adds or takes back a voice |
| `GET`, `POST /reports/:id/comments` | Involved people | Conversation about the report, staff can add internal notes |

### Steps

Every step is a `POST /reports/:id/<step>`. The `actions` list of a report names the steps open to the reader. "Officer" means the officer in charge of the report or an administrator.

| Step | Who | Needs |
| --- | --- | --- |
| `verify` | Officer | Optional severity, category and note |
| `request-info` | Officer | A question for the reporter |
| `provide-info` | Reporter | An answer, photos are optional |
| `reject` | Officer | A reason |
| `assign` | Officer | A worker |
| `reassign` | Administrator | An officer |
| `start` | Worker | Nothing |
| `progress` | Worker | A note, photos are optional |
| `resolve` | Worker or officer | A note, and a photo from workers |
| `confirm` | Reporter | 1 to 5 stars, a comment is optional |
| `reopen` | Reporter within the allowed days, officer | A reason |

## People and messages

| Request | Who | What it does |
| --- | --- | --- |
| `GET /users`, `GET /users/:id` | `canViewUsers` | People with search and filters, one person with their numbers |
| `POST /users` | `canAssignUserRoles` | Invites someone and emails them a link |
| `PATCH /users/:id` | `canEditUsers` | Changes name, role, region or pauses an account |
| `DELETE /users/:id` | `canSuspendUsers` | Closes an account |
| `GET /users/workers` | `canAssignReports` | Workers with their open tasks |
| `GET /users/contacts` | Signed in | People the reader may write to |
| `GET /messages`, `GET /messages/with/:id` | Signed in | Conversations, one conversation |
| `POST /messages/with/:id`, `POST /messages/with/:id/read` | Signed in | Sends text or a photo, marks as read |
| `DELETE /messages/:id` | The sender | Takes a message back |
| `GET /notifications` | Signed in | Notifications with the unread count |
| `POST /notifications/read-all`, `POST /notifications/:id/read` | Signed in | Marks as read |
| `DELETE /notifications/:id` | Signed in | Removes one |
| `POST /notifications/announce` | `canSendNotifications` | Tells everyone, a role or a region |

## Running the service

| Request | Who | What it does |
| --- | --- | --- |
| `GET /categories` | Everyone | Kinds of problems |
| `POST`, `PATCH`, `DELETE /categories` | `canManageCategories` | Changes them |
| `GET /regions` | `canViewReports` | Areas with their officers |
| `POST`, `PATCH`, `DELETE /regions` | `canManageSettings` | Draws and changes areas |
| `GET /stats/overview` | `canViewAnalytics` | Numbers for the dashboard |
| `GET /stats/officers`, `GET /stats/regions` | Administrators | Compares officers and areas |
| `GET /feedback` | Officers, administrators | Ratings from residents |
| `POST /feedback/:id/reply`, `DELETE /feedback/:id` | `canRespondToFeedback`, `canManageFeedback` | Answers or removes a rating |
| `GET /policies`, `PUT /policies/:role` | `canToggleSystemPolicy` | What each role may do |
| `GET /settings`, `PATCH /settings` | `canManageSettings` | Response times, reopening, duplicates, sorting |
| `GET /activity` | Administrators | Who did what and when |
| `GET /system/health`, `GET /system/export.json` | Administrators | State of the server, a copy of all data |

## Without signing in

| Request | What it does |
| --- | --- |
| `GET /health` | Answers when the API and its database are up |
| `GET /public/config` | What this server offers |
| `GET /public/stats`, `GET /public/reports` | Numbers and pins for the landing page |
| `GET /public/track/:code` | The trail of a report by its code |

## Live updates

Connect with Socket.IO and pass the ticket from `GET /auth/socket-ticket` as `auth.token`. The app may pass its own token.

| Event | Carries |
| --- | --- |
| `notification` | A new notification |
| `report`, `comment` | The id of a report that changed |
| `message`, `message:read`, `message:deleted` | Changes in a conversation |
| `presence`, `typing` | Who is online, who is writing |
