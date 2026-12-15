import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';

const db = new DatabaseSync('./vams.db');

// Edit usernames and passwords below as needed
const usersToUpdate = [
  ['superadmin', 'Super@Ops2026'],
  ['admin', 'Admin@Ops2026'],
  ['ceo', 'Ceo@Ops2026'],
  ['guard', 'Guard@Ops2026'],
  ['reception', 'Reception@Ops2026'],
  ['employee', 'Employee@Ops2026'],
];

const stmt = db.prepare('UPDATE users SET password = ? WHERE username = ?');

for (const [username, password] of usersToUpdate) {
  const result = stmt.run(bcrypt.hashSync(password, 10), username);
  console.log(`${username}: ${result.changes ? 'updated' : 'not found'}`);
}
