import "dotenv/config";
import { createPrismaClient } from "../src/lib/db-client";

const db = createPrismaClient();

async function main() {
  await db.$executeRawUnsafe(
    `CREATE TRIGGER IF NOT EXISTS audit_events_no_update BEFORE UPDATE ON audit_events BEGIN SELECT RAISE(ABORT, 'audit_events is append-only'); END;`
  );
  await db.$executeRawUnsafe(
    `CREATE TRIGGER IF NOT EXISTS audit_events_no_delete BEFORE DELETE ON audit_events BEGIN SELECT RAISE(ABORT, 'audit_events is append-only'); END;`
  );
  console.log("Audit append-only triggers installed.");
}

main().finally(() => db.$disconnect());
