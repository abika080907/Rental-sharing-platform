require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const bootstrapAdmin = require('../config/bootstrapAdmin');

async function run() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required in backend/.env.');
  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env before running the admin seeder.');
  }

  await mongoose.connect(process.env.MONGODB_URI);
  await bootstrapAdmin();
  await mongoose.disconnect();
}

run().catch(async (error) => {
  console.error(error.message);
  if (mongoose.connection.readyState) await mongoose.disconnect();
  process.exitCode = 1;
});
