import assert from 'node:assert/strict';
import { test } from 'node:test';
import monitor from './monitor/index.mjs';
import inspector from './operations/index.mjs';

function event(path, name, id = 'delivery') {
  return new Request('https://fixture.invalid/'+path, {method:'POST',
    headers:{'x-neon-trigger-invocation-id':id},
    body:JSON.stringify({version:1,invocation_id:'delivery',trigger:{name,type:'schedule'},
      data:{scheduled_at:'2026-12-16T11:50:00Z'}})});
}
for (const [handler,path,name] of [[monitor,'availability','unispent-availability'],[inspector,'inspect','unispent-inspect']]) {
  test(path+' denies requests from other branches, ordinary requests and mismatched deliveries',async()=>{
    process.env.NEON_BRANCH_ID='other';
    assert.equal((await handler.fetch(event(path,name))).status,401);
    process.env.NEON_BRANCH_ID='br-odd-salad-bitx6m07';
    assert.equal((await handler.fetch(new Request('https://fixture.invalid/'+path))).status,401);
    assert.equal((await handler.fetch(event(path,name,'different'))).status,403);
    assert.equal((await handler.fetch(event(path,'another'))).status,403);
  });
}
test('health monitor fails on access drift and connectivity loss without following redirects',async t=>{
  process.env.NEON_BRANCH_ID='br-odd-salad-bitx6m07';
  let failure='';
  const requests=t.mock.method(globalThis,'fetch',async(url,opts)=>{
    assert.equal(opts.redirect,'manual');
    if (failure==='routing' && url.endsWith('/health'))
      return new Response(null,{status:502,headers:{'x-render-routing':'no-deploy'}});
    if (failure==='network') throw Error();
    if (url.includes('vercel.app')) {
      if (failure==='redirect') return Response.redirect('https://vercel.com/login');
      return new Response(null,{status:url.endsWith('/me') && failure!=='session'?401:200});
    }
    return new Response(null,{status:url.endsWith('/me') && failure!=='key'?403:200});
  });
  const run=async()=> (await monitor.fetch(event('availability','unispent-availability'))).status;
  assert.equal(await run(),204);
  for(failure of ['redirect','network','key','session','routing']) assert.equal(await run(),503);
  assert.equal(requests.mock.callCount(),30);
});

test('restricted view matches the worker aggregate and excludes raw columns', async () => {
  const {readFileSync} = await import('node:fs');
  const {inspectJobs} = await import('../apps/api/dist/jobs/operations.js');
  const view = readFileSync(new URL('./operations/diagnostics.sql',import.meta.url),'utf8');
  const query = view.split('WITH (security_barrier = true) AS')[1].split(';')[0];
  await inspectJobs({ $queryRaw: async ([sql])=>{
    assert.equal(query.trim(),sql.trim());
    return [{invalid:0,failed:0,overdue:0,bytes:99,receipts:0,images:0,cleanup:0}];
  }});
  assert.match(view,/REVOKE ALL ON unispent_monitor.metrics FROM PUBLIC/);
});

test('operator alert queues one failure and recovery, retries rejection and rejects header injection', async t=>{
  const {notify}=await import('./operations/alert.mjs');
  const {mkdtempSync,rmdirSync}=await import('node:fs');
  const {tmpdir}=await import('node:os');
  const {join}=await import('node:path');
  const dir=mkdtempSync(join(tmpdir(),'unispent-alert-'));
  t.after(()=>rmdirSync(dir));
  const out=[];
  const send=message=>!!out.push(message);
  const alert=event=>notify(event,'ops@example.invalid',dir,send);
  assert.throws(()=>notify('failure','ops@example.invalid\nCc: bad@example.invalid',dir,send));
  assert.throws(()=>notify('failure','ops@example.invalid',dir,()=>false));
  assert.equal(alert('success'),false);
  assert.equal(alert('failure'),true);
  assert.equal(alert('failure'),false);
  assert.equal(alert('success'),true);
  assert.equal(out.length,2);
  assert.match(out[0],/worker failure/);
  assert.match(out[1],/worker recovered/);
});
