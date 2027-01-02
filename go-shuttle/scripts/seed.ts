/**
 * Base setup (safe for production): vehicle classes with capacities, extras,
 * airports, service area and compliance rules – deliberately without prices.
 *
 *   npm run db:seed            base setup
 *   npm run db:seed -- --demo  additionally TEST data (refused in production)
 */
import { seedBase, seedDemo } from '../src/server/seed';
import { closeDb } from '../src/server/db';
import { closeRedis, invalidate } from '../src/server/redis';

const demo = process.argv.includes('--demo');
if (demo && process.env.NODE_ENV === 'production') {
  console.error('Refusing to load test data in production.');
  process.exit(1);
}
try {
  await seedBase();
  console.log('Base setup complete.');
  if (demo) {
    const { password, logins } = await seedDemo();
    console.log('\nTEST data loaded. Development logins:');
    for (const l of logins) console.log(`  ${l.role.padEnd(16)} ${l.email}`);
    console.log(password ? `  Password: ${password}` : '  Password: unchanged (accounts already existed).');
  }
  await invalidate('vehicle-classes');
} finally {
  await closeRedis();
  await closeDb();
}
