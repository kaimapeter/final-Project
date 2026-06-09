const nodemailer = require('nodemailer');

let transporter;
function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: false,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
}

async function sendMail({ to, subject, html }) {
  // In development without SMTP configured, log instead of throwing.
  if (!process.env.SMTP_HOST || process.env.SMTP_HOST === 'smtp.example.com') {
    console.log(`[email stub] to=${to} subject="${subject}"`);
    return;
  }
  await getTransporter().sendMail({ from: process.env.SMTP_FROM, to, subject, html });
}

function passwordResetEmail(name, link) {
  return {
    subject: 'Password Reset Request',
    html: `<p>Hi ${name},</p>
      <p>You requested a password reset. This link expires in 30 minutes:</p>
      <p><a href="${link}">${link}</a></p>
      <p>If you did not request this, ignore this email.</p>`,
  };
}

module.exports = { sendMail, passwordResetEmail };
