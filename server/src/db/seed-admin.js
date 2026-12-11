import bcrypt from 'bcryptjs';
import { config } from '../config.js';
import { pool } from './pool.js';

// Creates (or refreshes) only the admin account. Used on deploys so no demo data is added.
await pool.query(
  `INSERT INTO admins (email, password_hash) VALUES ($1,$2)
   ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
  [config.admin.email.toLowerCase(), await bcrypt.hash(config.admin.password, 10)],
);
console.log(`Admin ready: ${config.admin.email}`);
await pool.end();
