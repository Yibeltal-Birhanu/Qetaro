// Creates local development databases if they are missing.
// The embedded PostgreSQL binaries ship no `createdb`, so `npm run db:start`
// uses this script instead. It connects to the maintenance database and only
// ever issues `CREATE DATABASE` for names it validated.
//
// Usage: node scripts/ensure-databases.mjs qetaro_dev qetaro_test
import { PrismaClient } from "@prisma/client";

const target = process.argv[2];
if (!target || !/^[a-z_][a-z0-9_]*$/.test(target)) {
  console.error("Pass a database name such as qetaro_dev.");
  process.exit(1);
}

const baseUrl = process.env.DATABASE_URL ?? "";
const maintenanceUrl = baseUrl.replace(/\/[^/?]+(\?|$)/, "/postgres$1");
if (!maintenanceUrl.startsWith("postgresql://")) {
  console.error("DATABASE_URL is not set to a PostgreSQL URL.");
  process.exit(1);
}

const admin = new PrismaClient({ datasourceUrl: maintenanceUrl });

try {
  const rows = await admin.$queryRaw`SELECT datname FROM pg_database WHERE datname = ${target}`;
  if (rows.length === 0) {
    await admin.$executeRawUnsafe(`CREATE DATABASE "${target}"`);
    console.log(`Created database ${target}.`);
  } else {
    console.log(`Database ${target} already exists.`);
  }
} catch (error) {
  console.error(`Could not ensure database ${target}:`, error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await admin.$disconnect();
}
