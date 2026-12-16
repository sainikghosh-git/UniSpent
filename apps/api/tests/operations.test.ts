import { expect, it } from 'vitest';
import { alerts, checkWorkerTarget } from '../src/jobs/operations';
import type { Env } from '../src/config/env';
const stage = {
  NODE_ENV: 'staging',
  DATABASE_URL: 'postgresql://unispent_api@ep-twilight-morning-bi3lrazb-pooler.c-5.ap-southeast-1.aws.neon.tech/neondb?sslmode=verify-full',
  NEON_STORAGE_ENDPOINT: 'https://br-odd-salad-bitx6m07.storage.c-5.ap-southeast-1.aws.neon.tech',
  NEON_STORAGE_ACCESS_KEY_ID: 'fixture',
  NEON_STORAGE_SECRET_ACCESS_KEY: 'fixture',
} as Env;
it('accepts the restricted staging worker target', () => expect(() => checkWorkerTarget(stage)).not.toThrow());
it.each([{NODE_ENV:'production'}, {NEON_STORAGE_ENDPOINT:''},
  {DATABASE_URL:stage.DATABASE_URL.replace('unispent_api','neondb_owner')},
  {DATABASE_URL:stage.DATABASE_URL+'&host=other.invalid'},
  {DATABASE_URL:stage.DATABASE_URL+'&sslmode=disable'},
  {DATABASE_URL:stage.DATABASE_URL.replace('twilight-morning-bi3lrazb','royal-forest-bixbnngq')}
])('refuses unsafe or mixed worker targets %#', overrides => {
  expect(() => checkWorkerTarget({...stage,...overrides} as Env)).toThrow();
});

const clean = { invalid: 0, failed: 0, overdue: 0, overdueCleanup: 0,
  databaseBytes: 100, trackedReceiptBytes: 20, wishlistImages: 1 };
it('raises only aggregate alerts, including exact quota boundaries', () => {
  expect(alerts(clean, {})).toEqual([]);
  expect(alerts({...clean, invalid: 1, overdue: 1, overdueCleanup: 1},
    {JOB_DB_WARN_BYTES:'100',JOB_OBJECT_WARN_BYTES:'262164'}))
    .toEqual(['journal','delivery','cleanup','JOB_DB_WARN_BYTES','JOB_OBJECT_WARN_BYTES']);
  expect(alerts({...clean, failed: 1}, {JOB_DB_WARN_BYTES:'bad'})).toEqual(['delivery','JOB_DB_WARN_BYTES']);
});
