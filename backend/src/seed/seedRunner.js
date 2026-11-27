import dotenv from 'dotenv';
import { connectDB } from '../config/db.js';
import { seedDatabase } from './seedData.js';

dotenv.config();

const run = async () => {
  await connectDB();
  await seedDatabase(true);
  console.log('Database reset & seeded successfully.');
  process.exit(0);
};

run();
