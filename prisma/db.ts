import 'dotenv/config';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from './schema.d';
import contractJson from './schema.json' with { type: 'json' };

export const contract = contractFromJson<Contract>(contractJson);

const rawDatabaseUrl = process.env['DATABASE_URL']
  ?.trim()
  .replace(/^["']|["']$/g, '')
  .trim();

export const db = postgres({
  contract,
  ...(rawDatabaseUrl ? { url: rawDatabaseUrl } : {}),
});
