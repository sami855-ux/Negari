import nodemailer from "nodemailer"
import env from "../config/env.js"
import logger from "../lib/logger.js"

const transport =
  env.has.email &&
  nodemailer.createTransport({
    ...(env.SMTP_HOST ? { host: env.SMTP_HOST, port: env.SMTP_PORT, secure: env.SMTP_PORT === 465 } : { service: "gmail" }),
    auth: { user: env.EMAIL_USER, pass: env.EMAIL_PASS },
  })

const escape = (text) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c])

const layout = ({ title, lines, code, action }) => `
<div style="background:#f4f6f5;padding:32px 16px;font-family:Inter,Segoe UI,Arial,sans-serif;color:#14181b">
  <div style="max-width:480px;margin:auto;background:#fff;border:1px solid #e3e7e5;border-radius:14px;padding:32px">
    <p style="margin:0 0 24px;font-weight:700;color:#0b7a4b">Negari</p>
    <h1 style="margin:0 0 12px;font-size:22px">${escape(title)}</h1>
    ${lines.map((line) => `<p style="margin:0 0 14px;line-height:1.55;color:#4a5459">${escape(line)}</p>`).join("")}
    ${code ? `<p style="margin:22px 0;font-size:32px;font-weight:700;letter-spacing:8px">${code}</p>` : ""}
    ${action ? `<p style="margin:26px 0 0"><a href="${action.url}" style="display:inline-block;background:#0b7a4b;color:#fff;text-decoration:none;padding:13px 22px;border-radius:10px;font-weight:600">${escape(action.label)}</a></p>` : ""}
  </div>
</div>`

export const outbox = []

const send = async (to, content) => {
  const text = [content.title, ...content.lines, content.code, content.action?.url].filter(Boolean).join("\n\n")
  if (env.NODE_ENV === "test") return void outbox.push({ to, ...content })
  if (!transport) return logger.info({ to, text }, "Email is not set up, so this message was only logged")
  try {
    await transport.sendMail({ from: `Negari <${env.EMAIL_USER}>`, to, subject: content.title, text, html: layout(content) })
  } catch (error) {
    logger.error({ err: error }, "Email could not be sent")
  }
}

export const sendVerificationCode = (user, code) =>
  send(user.email, {
    title: "Your Negari code",
    lines: [`Hello ${user.username}, enter this code in Negari. It works for 10 minutes.`],
    code,
  })

export const sendPasswordReset = (user, token) =>
  send(user.email, {
    title: "Choose a new password",
    lines: ["Someone asked to reset your Negari password. The link works for 15 minutes.", "If it wasn't you, ignore this email and nothing changes."],
    action: { label: "Choose a new password", url: `${env.FRONTEND_URL}/reset-password/${token}` },
  })

export const sendInvite = (user, token, role) =>
  send(user.email, {
    title: "You're invited to Negari",
    lines: [`Hello ${user.username}, an administrator added you as ${role}. Set your password to start. The link works for 3 days.`],
    action: { label: "Set your password", url: `${env.FRONTEND_URL}/reset-password/${token}?welcome=1` },
  })

export const sendPartnerRequest = (team, { code, title, note, link }) =>
  send(team.email, {
    title: `${code}: ${title}`,
    lines: [`Hello ${team.name}, Negari has a report for you.`, note, "Open it to see the photos and the place, to say when you will come, and to mark it as fixed."].filter(Boolean),
    action: { label: "Open the report", url: link },
  })
