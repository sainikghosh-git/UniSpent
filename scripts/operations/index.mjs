// Scheduled aggregate diagnostics. No HTTP API access and no owner URL fallback.
import pg from 'pg';
import { inspectJobs, alerts } from '../../apps/api/dist/jobs/operations.js';

export default {
  async fetch(req) {
    const id = req.headers.get('x-neon-trigger-invocation-id');
    if (!id || req.method !== 'POST' || new URL(req.url).pathname !== '/inspect' ||
        process.env.NEON_BRANCH_ID !== 'br-odd-salad-bitx6m07') return new Response(null,{status:401});
    const event = await req.json().catch(()=>null);
    if (event?.version !== 1 || event.invocation_id !== id || event.trigger?.type !== 'schedule' ||
        event.trigger.name !== 'unispent-inspect' || !Number.isFinite(Date.parse(event.data?.scheduled_at)))
      return new Response(null,{status:403});
    let db;
    try {
      const url = new URL(process.env.INSPECT_URL);
      if (url.hostname !== 'ep-twilight-morning-bi3lrazb-pooler.c-5.ap-southeast-1.aws.neon.tech' ||
          url.username !== 'unispent_monitor' || url.pathname !== '/neondb' || url.search !== '?sslmode=verify-full')
        throw Error('Unexpected target');
      db = new pg.Client({ connectionString:url.href, connectionTimeoutMillis:15000, query_timeout:20000 });
      await db.connect();
      await db.query('BEGIN READ ONLY');
      const report = await inspectJobs({ $queryRaw: async (sql,...values) => {
        if (values.length || sql.length !== 1) throw Error('Static diagnostics only');
        return (await db.query('SELECT invalid, failed, overdue, bytes, receipts, images, cleanup FROM unispent_monitor.metrics')).rows;
      }});
      await db.query('ROLLBACK');
      const flags = alerts(report,process.env);
      console[flags.length?'error':'info']('unispent-inspect-result',JSON.stringify({report,flags}));
      return new Response(null,{status:flags.length?503:204});
    } catch {
      console.error('unispent-inspect-failed');
      return new Response(null,{status:503});
    } finally { if (db) await db.end().catch(()=>{}); }
  }
};
