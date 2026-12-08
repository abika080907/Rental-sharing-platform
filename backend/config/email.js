const nodemailer = require('nodemailer');

let transporter;

function isSmtpConfigured() {
  const values = [process.env.SMTP_HOST, process.env.SMTP_USER, process.env.SMTP_PASS, process.env.SMTP_FROM];
  return Boolean(
    values.every((value) => value && !/example\.com|your-smtp|smtp\.example/i.test(value)) &&
    Number(process.env.SMTP_PORT || 587) > 0
  );
}

function getTransporter() {
  if (!isSmtpConfigured()) {
    throw new Error('SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SMTP_FROM must be configured.');
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: String(process.env.SMTP_SECURE).toLowerCase() === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
  }
  return transporter;
}

async function sendPasswordResetEmail(user, resetUrl) {
  return getTransporter().sendMail({
    from: process.env.SMTP_FROM,
    to: user.email,
    subject: 'Reset your RentLoop password',
    text: [
      `Hello ${user.fullName},`,
      '',
      'We received a request to reset your RentLoop password.',
      `Use this one-time link within 15 minutes: ${resetUrl}`,
      '',
      'If you did not request a reset, you can ignore this email.'
    ].join('\n'),
    html: `<p>Hello ${escapeHtml(user.fullName)},</p><p>We received a request to reset your RentLoop password.</p><p><a href="${escapeHtml(resetUrl)}">Reset your password</a></p><p>This one-time link expires in 15 minutes. If you did not request a reset, you can ignore this email.</p>`
  });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

module.exports = { isSmtpConfigured, sendPasswordResetEmail };
