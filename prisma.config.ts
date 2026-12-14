import 'dotenv/config';
import { definePrismaConfig } from '@prisma/cli-engine';
import { defineConfig as ormConfig } from '@prisma/orm-postgres/config';

const rawDatabaseUrl = process.env['DATABASE_URL']
  ?.trim()
  .replace(/^["']|["']$/g, '')
  .trim();

export default definePrismaConfig({
  orm: ormConfig({
    contract: "./prisma/schema.prisma",
    db: {
      connection: rawDatabaseUrl || process.env['DATABASE_URL']!,
    },
  }),
});
