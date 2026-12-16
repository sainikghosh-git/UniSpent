// Synthetic only. No persistent table, stored secret or provider session is read.
import assert from 'node:assert/strict';
import { randomUUID, randomBytes, createHash, createCipheriv, createDecipheriv } from 'node:crypto';
import pg from 'pg';
import { readFileSync, readdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const hash = data => createHash('sha256').update(data).digest('hex');
const run = async () => {
  const url = new URL(process.env.DATABASE_URL);
  assert(url.hostname === 'ep-royal-forest-bixbnngq-pooler.c-5.ap-southeast-1.aws.neon.tech'
    && url.pathname === '/neondb' && url.username === 'unispent_api'
    && url.searchParams.get('sslmode') === 'verify-full');
  const storage = process.argv.includes('--objects') ? await import('../apps/api/dist/modules/finance/storage.js') : null;
  const probes = [];
  async function roundTrip(data) {
    if (!storage) return data;
    const key = randomUUID() + '/' + randomUUID();
    probes.push(key);
    await storage.store('PUT', key, data);
    const link = storage.signedUrl('GET', key);
    const response = await fetch(link, {redirect:'error', signal:AbortSignal.timeout(15000)});
    assert.equal(response.status,200);
    const result = Buffer.from(await response.arrayBuffer());
    assert.equal(hash(result),hash(data));
    return result;
  }
  const db = new pg.Client({ connectionString: url.href, connectionTimeoutMillis: 15000 });
  await db.connect();
  const query = (sql, args) => db.query(sql, args).then(r => r.rows);
  const dir = mkdtempSync(join(tmpdir(), 'unispent-synthetic-'));
  const migrations = () => readdirSync('apps/api/prisma/migrations',{withFileTypes:true})
    .filter(d=>d.isDirectory()).map(d=>[d.name,hash(readFileSync(join(d.parentPath,d.name,'migration.sql')))]).sort();
  const config = () => ['apps/web/vercel.json','render.yaml','docs/deployment/runner/unispent-staging.timer',
    'docs/deployment/runner/unispent-staging.service'].map(p=>({name:p.split('/').pop(),bytes:readFileSync(p,'base64')}));
  const started = Date.now();
  try {
    await query('BEGIN');
    await query(`CREATE TEMP TABLE drill_source (subject text, owner text, journal int, account text, paise bigint);
      CREATE TEMP TABLE drill_profiles (LIKE unispent."Profile" INCLUDING DEFAULTS INCLUDING INDEXES);
      INSERT INTO pg_temp.drill_profiles (id,issuer,subject,email,"updatedAt") VALUES
      ('A','https://fixture.invalid','sub-a','a@example.invalid',now()),
      ('B','https://fixture.invalid','sub-b','b@example.invalid',now());
      INSERT INTO pg_temp.drill_source VALUES
       ('sub-a','A',1,'wallet',500000),('sub-a','A',1,'equity',-500000),
       ('sub-a','A',2,'wallet',-12550),('sub-a','A',2,'expense',12550),
       ('sub-b','B',3,'wallet',10000),('sub-b','B',3,'equity',-10000)`);
    const rows = await query('SELECT * FROM pg_temp.drill_source ORDER BY journal, account');
    const profiles = await query('SELECT id,issuer,subject FROM pg_temp.drill_profiles ORDER BY id');
    await query('ROLLBACK');
    const files = [];
    for(const name of ['A-receipt','B-wishlist']) {
      const data=await roundTrip(randomBytes(1024));
      files.push({name,sha:hash(data),bytes:data.toString('base64')});
    }
    const key=randomBytes(32), iv=randomBytes(12);
    const cipher=createCipheriv('aes-256-gcm',key,iv);
    const body=Buffer.concat([cipher.update(JSON.stringify({rows,profiles,files,migrations:migrations(),config:config()})),cipher.final()]);
    const archive=join(dir,'synthetic.enc');
    writeFileSync(archive,Buffer.concat([iv,cipher.getAuthTag(),body]),{mode:0o600});
    const unpack = bytes => {
      const d=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12));
      d.setAuthTag(bytes.subarray(12,28));
      return JSON.parse(Buffer.concat([d.update(bytes.subarray(28)),d.final()]).toString());
    };
    const damaged=readFileSync(archive);
    damaged[30]^=1;
    assert.throws(()=>unpack(damaged));
    await query('BEGIN');
    await query(`CREATE TEMP TABLE drill_restore (subject text, owner text, journal int, account text, paise bigint);
      CREATE TEMP TABLE drill_mapping (id text PRIMARY KEY, issuer text NOT NULL, subject text UNIQUE NOT NULL)`);
    const saved=unpack(readFileSync(archive));
    assert.deepEqual(saved.migrations,migrations());
    assert.deepEqual(saved.config,config());
    for(const item of saved.config) {
      const dest=join(dir,item.name);
      writeFileSync(dest,Buffer.from(item.bytes,'base64'),{flag:'wx',mode:0o600});
      assert.equal(readFileSync(dest,'base64'),item.bytes);
    }
    await query('INSERT INTO pg_temp.drill_mapping SELECT * FROM jsonb_populate_recordset(NULL::pg_temp.drill_mapping,$1::jsonb)',[JSON.stringify(saved.profiles)]);
    assert.deepEqual(await query('SELECT * FROM pg_temp.drill_mapping ORDER BY id'),profiles);
    await query('INSERT INTO pg_temp.drill_restore SELECT * FROM jsonb_populate_recordset(NULL::pg_temp.drill_restore,$1::jsonb)',[JSON.stringify(saved.rows)]);
    assert.deepEqual(await query('SELECT * FROM pg_temp.drill_restore ORDER BY journal, account'),rows);
    assert.deepEqual(await query('SELECT journal FROM pg_temp.drill_restore GROUP BY journal HAVING sum(paise)<>0 OR count(*)<2 OR count(distinct owner)<>1'),[]);
    assert.deepEqual(await query("SELECT subject,owner,sum(paise)::text AS balance FROM pg_temp.drill_restore WHERE account='wallet' GROUP BY subject,owner ORDER BY owner"),
      [{subject:'sub-a',owner:'A',balance:'487450'},{subject:'sub-b',owner:'B',balance:'10000'}]);
    assert.deepEqual(await query('SELECT 1 FROM pg_temp.drill_restore r LEFT JOIN pg_temp.drill_mapping m ON m.id=r.owner AND m.subject=r.subject WHERE m.id IS NULL'),[]);
    await query('ROLLBACK');
    for (const file of files) {
      const obj=saved.files.find(x=>x.name===file.name);
      const path=join(dir,file.name);
      writeFileSync(path,Buffer.from(obj.bytes,'base64'),{flag:'wx',mode:0o600});
      assert.equal(hash(await roundTrip(readFileSync(path))),file.sha);
    }
    console.log('Elapsed ms',Date.now()-started,'private PUT/read pairs', probes.length);
    console.log('Balances 487450/10000, mappings, journals, two object hashes, tamper rejection and config passed. Migrations:',saved.migrations.length);
  } finally {
    try { await query('ROLLBACK'); } finally {
      await db.end();
      const results=await Promise.allSettled(probes.map(key=>storage.store('DELETE',key)));
      assert(results.every(r=>r.status==='fulfilled'));
      console.log('Probe cleanup complete');
    }
  }
};
run().catch(e=>{console.error('Synthetic drill failed',e.code || e.name);process.exitCode=1});
