/** Creates the first administrator: npm run admin:create -- admin@example.com "Vorname" "Nachname" */
import { randomBytes } from 'node:crypto';
import { createUser } from '../src/server/auth/service';
import { closeDb } from '../src/server/db';

const [email, firstName = 'Admin', lastName = 'GO-SHUTTLE'] = process.argv.slice(2);
if (!email) {
  console.error('Usage: npm run admin:create -- <email> [firstName] [lastName]');
  process.exit(1);
}
const password = process.env.ADMIN_PASSWORD ?? `${randomBytes(12).toString('base64url')}9a`;
try {
  await createUser({ email, password, firstName, lastName, role: 'admin', verified: true });
  console.log(`Administrator created: ${email}`);
  if (!process.env.ADMIN_PASSWORD) console.log(`Initial password (shown once): ${password}`);
  console.log('Two-factor authentication must be set up at first sign-in.');
} finally {
  await closeDb();
}
