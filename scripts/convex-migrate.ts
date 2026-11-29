import "dotenv/config";
import { readFileSync } from "node:fs";
import { Prisma, PrismaClient } from "@prisma/client";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../convex/_generated/api";

// Copies the SQLite database into the Convex deployment, preserving relationships
// by remapping Prisma cuid ids to Convex ids. Uses Prisma's own DMMF rather than a
// hand-written map per table, so new models are picked up automatically.
//
// MIGRATION_KEY=<deployment key> pnpm tsx scripts/convex-migrate.ts
const url =
  process.env.NEXT_PUBLIC_CONVEX_URL ??
  readFileSync(".env.local", "utf8").match(/NEXT_PUBLIC_CONVEX_URL=(.*)/)?.[1]?.trim();
const key: string = process.env.MIGRATION_KEY ?? "";
if (!url) throw new Error("NEXT_PUBLIC_CONVEX_URL is not set");
if (!key) throw new Error("MIGRATION_KEY is not set");

const prisma = new PrismaClient();
const convex = new ConvexHttpClient(url);
const models = Prisma.dmmf.datamodel.models;

const convexTable = (dbName: string) =>
  dbName.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
const delegate = (modelName: string) => modelName[0].toLowerCase() + modelName.slice(1);

// Dependency order: a table is copied after every table it points at.
const order: string[] = [];
const visiting = new Set<string>();
const done = new Set<string>();
function visit(model: Prisma.DMMF.Model) {
  if (done.has(model.name) || visiting.has(model.name)) return;
  visiting.add(model.name);
  for (const field of model.fields) {
    if (field.kind === "object" && field.relationFromFields?.length) {
      const target = models.find((m) => m.name === field.type);
      if (target) visit(target);
    }
  }
  visiting.delete(model.name);
  done.add(model.name);
  order.push(model.name);
}
for (const model of models) visit(model);

const ids = new Map<string, string>(); // `${prismaTable}:${cuid}` -> convex id

// Tables whose Prisma ids stay exposed while the remaining services still read SQLite.
// The auth slice resolves sessions and joins through these legacy ids.
const LEGACY_TABLES = new Set(["users", "branches", "agents", "borrowers"]);

// Foreign keys that Prisma stores as bare strings (no @relation, so DMMF can't see them).
const EXTRA_FK: Record<string, string> = {
  "DigitalCampaign.createdById": "User",
  "ReconciliationRecord.resolvedById": "User",
};

async function main() {
for (const modelName of order) {
  const model = models.find((m) => m.name === modelName)!;
  const table = convexTable(model.dbName ?? model.name);
  const rows = (await (prisma as any)[delegate(model.name)].findMany()) as Record<string, unknown>[];

  await convex.mutation(api.migrate.clearTable, { key, table });

  const fkByField = new Map(
    model.fields
      .filter((f) => f.kind === "object" && f.relationFromFields?.length)
      .map((f) => [
        f.relationFromFields![0],
        { target: models.find((m) => m.name === f.type)!, required: f.isRequired },
      ])
  );
  const dates = new Set(
    model.fields.filter((f) => f.kind === "scalar" && f.type === "DateTime").map((f) => f.name)
  );

  const docs = rows.map((row) => {
    const doc: Record<string, unknown> = {};
    for (const [field, value] of Object.entries(row)) {
      if (field === "id" || value === null) continue;
      if (dates.has(field)) {
        doc[field] = new Date(value as string).getTime();
        continue;
      }
      const extra = EXTRA_FK[`${model.name}.${field}`];
      const fk =
        fkByField.get(field) ??
        (extra
          ? {
              target: models.find((m) => m.name === extra)!,
              required: model.fields.find((f) => f.name === field)?.isRequired ?? false,
            }
          : undefined);
      if (fk) {
        const mapped = ids.get(`${convexTable(fk.target.dbName ?? fk.target.name)}:${value}`);
        // Rows can reference records deleted between the two reads; only
        // required relations abort the copy.
        if (!mapped) {
          if (!fk.required) continue;
          throw new Error(`unmapped ${modelName}.${field} -> ${String(value)}`);
        }
        doc[field] = mapped;
        continue;
      }
      doc[field] = value;
    }
    if (LEGACY_TABLES.has(table)) doc.legacyId = row.id;
    return doc;
  });

  const inserted: string[] = [];
  for (let i = 0; i < docs.length; i += 100) {
    inserted.push(
      ...(await convex.mutation(api.migrate.insertBatch, {
        key,
        table,
        docs: docs.slice(i, i + 100),
      }))
    );
  }
  rows.forEach((row, i) => ids.set(`${table}:${row.id}`, inserted[i]));
  console.log(`${table.padEnd(26)} ${String(inserted.length).padStart(6)}`);
}

for (const model of models) {
  const table = convexTable(model.dbName ?? model.name);
  const expected = (await (prisma as any)[delegate(model.name)].count()) as number;
  const actual = await convex.query(api.migrate.countRows, { table });
  if (actual !== expected) throw new Error(`${table}: expected ${expected}, got ${actual}`);
}
console.log("\nAll tables match Prisma row counts.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
