import bcrypt from 'bcryptjs';
import { initDb, queryOne, run, saveDb } from './database.js';

const DEFAULT_PASSWORD = 'admin123';

async function seed() {
  await initDb();

  const hash = bcrypt.hashSync(DEFAULT_PASSWORD, 10);

  const existing = queryOne('SELECT id FROM admin WHERE id = 1');
  if (existing) {
    run('UPDATE admin SET password_hash = ? WHERE id = 1', [hash]);
    console.log('Admin password updated.');
  } else {
    run('INSERT INTO admin (id, password_hash) VALUES (1, ?)', [hash]);
    console.log('Admin user created.');
  }

  saveDb();
  console.log(`Default password: ${DEFAULT_PASSWORD}`);
}

seed().catch(console.error);
