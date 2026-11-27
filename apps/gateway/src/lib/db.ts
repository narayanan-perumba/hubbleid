import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

function getDatabaseSchema(): string {
  if (process.env.DB_SCHEMA) return process.env.DB_SCHEMA;
  if (process.env.DATABASE_URL) {
    try {
      const url = new URL(process.env.DATABASE_URL);
      const schemaParam = url.searchParams.get('schema');
      if (schemaParam) return schemaParam;
    } catch {
      // ignore URL parsing error
    }
  }
  return 'hubbleid';
}

const dbSchema = getDatabaseSchema();

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      db: { schema: dbSchema },
    })
  : (null as unknown as ReturnType<typeof createClient<any, string>>);

const globalForPrisma = global as unknown as { prisma: PrismaClient };
let prismaInstance: PrismaClient;

if (globalForPrisma.prisma) {
  prismaInstance = globalForPrisma.prisma;
} else {
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });
  const adapter = new PrismaPg(pool, { schema: dbSchema });
  prismaInstance = new PrismaClient({ adapter, log: ['error'] });
  if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prismaInstance;
}

export const prisma = prismaInstance;
export default prisma;
