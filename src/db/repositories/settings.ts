import { eq } from 'drizzle-orm';

import { db } from '../client';
import { appSettings } from '../schema';

type Database = typeof db;

export function getSetting(key: string, database: Database = db): string | null {
  const row = database.select().from(appSettings).where(eq(appSettings.key, key)).get();
  return row?.value ?? null;
}

export function setSetting(key: string, value: string, database: Database = db): void {
  database
    .insert(appSettings)
    .values({ key, value })
    .onConflictDoUpdate({ target: appSettings.key, set: { value } })
    .run();
}
