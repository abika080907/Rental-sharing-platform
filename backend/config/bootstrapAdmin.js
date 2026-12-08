const User = require('../models/User');

async function bootstrapAdmin() {
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';

  if (!email && !password) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env to bootstrap the platform administrator.');
  }
  if (!email || !password) {
    throw new Error('Set both ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('ADMIN_EMAIL must be a valid email address.');
  }
  if (/@(example\.com|yourdomain\.com)$/.test(email) || /^(replace-with-|your-)/i.test(password)) {
    throw new Error('Replace the placeholder Admin credentials in backend/.env before starting RentLoop.');
  }
  if (password.length < 12) {
    throw new Error('ADMIN_PASSWORD must be at least 12 characters.');
  }

  let admin = await User.findOne({ email }).select('+password');
  if (!admin) {
    admin = new User({
      fullName: 'RentLoop Administrator',
      email,
      phone: 'Update your phone in Profile',
      password,
      role: 'admin',
      isActive: true
    });
  } else {
    admin.role = 'admin';
    admin.isActive = true;
    if (!(await admin.comparePassword(password))) admin.password = password;
  }

  await admin.save();
  console.log(`Admin account is ready for ${email}.`);
  return admin;
}

module.exports = bootstrapAdmin;
