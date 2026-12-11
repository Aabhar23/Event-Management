import nodemailer from 'nodemailer';
import QRCode from 'qrcode';
import { config } from '../config.js';
import { escapeHtml } from './util.js';

const transporter = config.smtp.host
  ? nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
    })
  : null;

async function send(message) {
  if (!transporter) {
    console.log(`[email disabled] To: ${message.to} | Subject: ${message.subject}`);
    return;
  }
  await transporter.sendMail({ from: config.smtp.from, ...message });
}

const fmtDate = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
const fmtTime = (t) => t.slice(0, 5);

/** Fire-and-forget safe: never throws, so a mail outage cannot break a registration. */
export async function sendRegistrationEmail({ event, registration, ticketName }) {
  try {
    const ticketUrl = `${config.appUrl}/registration/${registration.reg_code}`;
    const qr = await QRCode.toBuffer(registration.reg_code, { margin: 1, width: 240 });
    const e = escapeHtml;
    const html = `
<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#111827">
  <h2 style="margin:0 0 4px">You're registered! 🎉</h2>
  <p style="color:#6b7280;margin-top:0">Hi ${e(registration.name)}, your spot for <b>${e(event.name)}</b> is confirmed.</p>
  <table style="width:100%;border-collapse:collapse;margin:16px 0">
    <tr><td style="padding:6px 0;color:#6b7280">Registration ID</td><td style="padding:6px 0"><b>${e(registration.reg_code)}</b></td></tr>
    <tr><td style="padding:6px 0;color:#6b7280">Ticket</td><td style="padding:6px 0">${e(ticketName)}</td></tr>
    <tr><td style="padding:6px 0;color:#6b7280">Date</td><td style="padding:6px 0">${e(fmtDate(event.event_date))}, ${fmtTime(event.start_time)} to ${fmtTime(event.end_time)}</td></tr>
    <tr><td style="padding:6px 0;color:#6b7280">${event.mode === 'online' ? 'Link / platform' : 'Venue'}</td><td style="padding:6px 0">${e(event.venue)}</td></tr>
  </table>
  <p>Show this QR code at check-in:</p>
  <img src="cid:ticket-qr" alt="Ticket QR code" width="180" height="180" />
  <p><a href="${e(ticketUrl)}" style="background:#4f46e5;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;display:inline-block">View / download ticket</a></p>
  <p style="color:#9ca3af;font-size:12px">Organised by ${e(event.organizer_name)}</p>
</div>`;
    await send({
      to: registration.email,
      subject: `Registration confirmed: ${event.name}`,
      html,
      text: `You're registered for ${event.name}. Registration ID: ${registration.reg_code}. Ticket: ${ticketUrl}`,
      attachments: [{ filename: 'ticket-qr.png', content: qr, cid: 'ticket-qr' }],
    });
  } catch (err) {
    console.error('Failed to send confirmation email:', err.message);
  }
}

export const ticketQrDataUrl = (code) => QRCode.toDataURL(code, { margin: 1, width: 280 });
