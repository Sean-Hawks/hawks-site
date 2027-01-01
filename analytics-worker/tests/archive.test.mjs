import assert from 'node:assert/strict';
import { test, before, beforeEach, after } from 'node:test';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { dayWindow, validDay, today, collectDay, storeDay, archiveDay, runScheduled, ensureSource } from '../src/archive.js';
import { createHandler } from '../src/index.js';

const NOW = Date.parse('2026-09-19T06:00:00Z');
const DAY = '2026-09-18';
const SECRET = 'test-dashboard-only-'.repeat(3);
const base = { CF_ACCOUNT_ID: 'a'.repeat(32), CF_SITE_TAG: 'b'.repeat(32), SITE_HOST: 'hawks.tw', TIME_ZONE: 'Asia/Taipei', ARCHIVE_START_DATE: '2026-09-14', CF_ANALYTICS_TOKEN: 'test-analytics-only' };
const runtime = new Miniflare(convertV4MiniflareOptions({
  modules: ['index.js','archive.js','visitors.js'].map(name => ({ type:'ESModule', path:fileURLToPath(new URL('../src/'+name,import.meta.url)) })),
  modulesRoot: fileURLToPath(new URL('../src',import.meta.url)), compatibilityDate: '2026-09-18',
  d1Databases: { ANALYTICS_DB: 'test-analytics' }, bindings: { ...base, DASHBOARD_TOKEN: SECRET },
  ratelimits: { VIEW_LIMIT: { namespace_id:'47104', simple:{limit:120,period:60} }, REPORT_LIMIT: { namespace_id:'47103', simple:{limit:60,period:60} } },
}));
let db;
before(async () => {
  db=await runtime.getD1Database('ANALYTICS_DB');
  for (const name of ['0001_archive','0002_visitor_views']) {
    const sql=await readFile(new URL('../migrations/'+name+'.sql',import.meta.url),'utf8');
    await db.exec(sql.replace(/\s+/g,' '));
  }
});
beforeEach(async()=>{await db.batch(['daily_stats','archive_source','sync_state','visitor_views'].map(table=>db.prepare(`DELETE FROM ${table}`)));});
after(async()=>{await runtime.dispose();});
const env = () => ({...base,ANALYTICS_DB:db,DASHBOARD_TOKEN:SECRET,REPORT_LIMIT:{limit:async()=>({success:true})}});
function result(rows, errors=null) { return Response.json({data:{viewer:{accounts:[{rows}]}},errors}); }
function row(count=12, dimension, key='/', visits=3) {return {count,sum:{visits},avg:{sampleInterval:1},...(dimension?{dimensions:{[dimension]:key}}:{})};}
function fakeFetch({failDimension,empty=false,seen=[]}={}) {
  return async(url,options)=>{
    assert.equal(url,'https://api.cloudflare.com/client/v4/graphql');
    assert.equal(options.redirect,'manual');
    const request=JSON.parse(options.body);seen.push(request);
    const dimension=/dimensions \{ (\w+) \}/.exec(request.query)?.[1];
    if(dimension===failDimension && failDimension)return result([], [{message:'do not expose upstream text'}]);
    return result(empty?[]:[row(12,dimension,dimension==='refererHost'?'google.com':'/blog/hello/')]);
  };
}
function options(extra={}) {return {now:NOW,fetcher:fakeFetch(),...extra};}
async function call(path='/api/report',overrides={},headers={Authorization:`Bearer ${SECRET}`}) {
  return createHandler({now:()=>NOW}).fetch(new Request('https://analytics.example'+path,{headers}),{...env(),...overrides});
}

test('Taiwan calendar days are half-open UTC windows, including leap years',()=>{
  assert.deepEqual(dayWindow('2026-09-18'),{datetime_geq:'2026-09-17T16:00:00.000Z',datetime_lt:'2026-09-18T16:00:00.000Z'});
  assert.equal(today(Date.parse('2026-09-18T16:01:00Z')),'2026-09-19');
  assert.equal(validDay('2026-02-29'),false);assert.equal(validDay('2024-02-29'),true);
});
test('archive queries pin site, hostname, bot exclusion, timezone; sampled counts are not multiplied',async()=>{
  const seen=[];
  const snapshot=await collectDay(env(),DAY,options({fetcher:fakeFetch({seen})}));
  assert.equal(snapshot.totals.pageviews,12);assert.equal(snapshot.pages[0].key,'/blog/hello/');
  for(const request of seen){assert.equal(request.variables.filter.bot,0);assert.equal(request.variables.filter.siteTag,base.CF_SITE_TAG);assert.equal(request.variables.filter.requestHost,'hawks.tw');assert.equal(request.variables.filter.datetime_lt,'2026-09-18T16:00:00.000Z');}
  await assert.rejects(()=>collectDay(env(),'2026-09-19',options()),/day_outside/);
});
test('all pages of dimensions are archived, including the empty referrer key',async()=>{
  const seen=[];
  const fetcher=async(_url,options)=>{
    const {query,variables:{filter}}=JSON.parse(options.body);seen.push(filter);
    if(query.includes('dimensions { requestPath }')) return result(filter.requestPath_gt ? [row(2,'requestPath','/last')] : Array.from({length:500},(_,i)=>row(1,'requestPath','/'+String(i).padStart(3,'0'),0)));
    if(query.includes('dimensions { refererHost }'))return result([row(3,'refererHost','')]);
    return result([row(502)]);
  };
  const snapshot=await collectDay(env(),DAY,options({fetcher}));
  assert.equal(snapshot.pages.length,501);assert.equal(snapshot.sources[0].key,'');assert.ok(seen.some(filter=>filter.requestPath_gt==='/499'));
});
test('non-advancing pagination fails rather than double-counting dimensions',async()=>{
  const fetcher=async(_url,options)=>JSON.parse(options.body).query.includes('dimensions { requestPath }')?result(Array.from({length:500},(_,i)=>row(1,'requestPath','/'+i))):result([row()]);
  await assert.rejects(()=>collectDay(env(),DAY,options({fetcher})),/non_advancing/);
});
test('HTTP errors, GraphQL partial errors, missing account and invalid numbers never become zero traffic',async()=>{
  for(const response of [new Response('denied',{status:403}),result([row()], [{message:'partial'}]),Response.json({data:{viewer:{accounts:[]}}}),result([{...row(),count:-1}])]) {
    await assert.rejects(()=>collectDay(env(),DAY,options({fetcher:async()=>response}))); }
});
test('zero traffic is saved only after all three successful empty queries',async()=>{
  const snapshot=await archiveDay(env(),DAY,options({fetcher:fakeFetch({empty:true})}));
  assert.equal(snapshot.totals.pageviews,0);assert.equal(snapshot.totals.sampleInterval,null);
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM daily_stats').first()).n,1);
});
test('failed source detail query preserves the previous complete day',async()=>{
  await archiveDay(env(),DAY,options());
  await assert.rejects(()=>archiveDay(env(),DAY,options({fetcher:fakeFetch({failDimension:'refererHost'})})),/analytics_query_error/);
  assert.equal((await db.prepare('SELECT pageviews FROM daily_stats WHERE day=?').bind(DAY).first()).pageviews,12);
});
test('idempotent atomic daily replacement rejects an older overlapping capture',async()=>{
  const snapshot=await collectDay(env(),DAY,options());
  await storeDay(db,env(),snapshot);await storeDay(db,env(),snapshot);
  await storeDay(db,env(),{...snapshot,capturedAt:'2026-09-18T20:00:00Z',totals:{...snapshot.totals,pageviews:99}});
  assert.equal((await db.prepare('SELECT SUM(pageviews) AS n FROM daily_stats').first()).n,12);
  await storeDay(db,env(),{...snapshot,capturedAt:'2026-09-19T07:00:00Z',totals:{...snapshot.totals,pageviews:13}});
  assert.equal((await db.prepare('SELECT SUM(pageviews) AS n FROM daily_stats').first()).n,13);
});
test('changing source configuration cannot mix different sites into the archive',async()=>{
  await ensureSource(db,env());
  await assert.rejects(()=>archiveDay({...env(),CF_SITE_TAG:'c'.repeat(32)},DAY,options()),/source_mismatch/);
});
test('cron refreshes three recent days and repairs an older gap; reruns do not accumulate',async()=>{
  const first=await runScheduled(env(),options());assert.deepEqual(first.archived,['2026-09-18','2026-09-17','2026-09-16','2026-09-14']);
  const second=await runScheduled(env(),options());assert.ok(second.archived.includes('2026-09-15'));
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM daily_stats').first()).n,5);
  assert.equal((await db.prepare('SELECT last_error FROM sync_state').first()).last_error,null);
});
test('cron failure is visible and does not claim success',async()=>{
  await assert.rejects(()=>runScheduled(env(),options({fetcher:fakeFetch({failDimension:'refererHost'})})),/analytics_query_error/);
  const state=await db.prepare('SELECT * FROM sync_state').first();assert.equal(state.last_success,null);assert.equal(state.last_error,'analytics_query_error');
});
test('private report, details and unknown API routes require the dashboard credential',async()=>{
  for(const path of ['/api/report','/api/day?date='+DAY,'/api/unknown','/api/visitors']) {
    assert.equal((await call(path,{},{})).status,401);
    assert.equal((await call(path,{}, {Authorization:`Bearer ${base.CF_ANALYTICS_TOKEN}`})).status,401);
  }
  assert.equal((await call('/api/report',{DASHBOARD_TOKEN:''})).status,503);
  assert.equal((await call('/api/report',{}, {Authorization:`Bearer ${SECRET}`,Origin:'https://evil.example'})).status,403);
  assert.equal((await call('/api/report',{REPORT_LIMIT:{limit:async()=>({success:false})}})).status,429);
});
test('reports expose missing days, retain zero days, and keep credentials out of JSON',async()=>{
  await archiveDay(env(),DAY,options({fetcher:fakeFetch({empty:true})}));
  const response=await call();assert.equal(response.status,200);assert.equal(response.headers.get('Cache-Control'),'no-store');assert.equal(response.headers.get('Access-Control-Allow-Origin'),null);
  const data=await response.json();assert.equal(data.expectedDays,5);assert.equal(data.missingDays,4);assert.equal(data.days.length,1);assert.equal(data.total.pageviews,0);
  assert.ok(!JSON.stringify(data).includes(base.CF_ANALYTICS_TOKEN));assert.ok(!JSON.stringify(data).includes(SECRET));
  assert.equal((await call('/api/day?date=2026-09-17')).status,404);
  assert.equal((await call('/api/report?from=2026-02-30&to=2026-09-19')).status,400);
});
test('real Worker runtime enforces report authentication and reads D1',async()=>{
  await archiveDay(env(),DAY,options());
  const publicResponse=await runtime.dispatchFetch('https://analytics.example/api/report');assert.equal(publicResponse.status,401);
  const response=await runtime.dispatchFetch('https://analytics.example/api/report?from=2026-09-18&to=2026-09-18',{headers:{Authorization:`Bearer ${SECRET}`}});
  assert.equal(response.status,200);assert.equal((await response.json()).total.pageviews,12);
});

test('reports cross calendar years and preserve the original sampling estimate',async()=>{
  const settings={...env(),ARCHIVE_START_DATE:'2025-12-31'};
  const clock=Date.parse('2026-01-03T06:00:00Z');
  const sampled=async(_url,options)=>{
    const dimension=/dimensions \{ (\w+) \}/.exec(JSON.parse(options.body).query)?.[1];
    return result([{...row(20,dimension,'/'),avg:{sampleInterval:10}}]);
  };
  await archiveDay(settings,'2025-12-31',{now:clock,fetcher:sampled});
  await archiveDay(settings,'2026-01-01',{now:clock,fetcher:sampled});
  const response=await createHandler({now:()=>clock}).fetch(new Request('https://analytics.example/api/report?from=2025-01-01&to=2026-12-31',{headers:{Authorization:`Bearer ${SECRET}`}}),settings);
  const data=await response.json();assert.equal(data.total.pageviews,40);assert.equal(data.sampledDays,2);assert.equal(data.expectedDays,3);assert.equal(data.missingDays,1);
});

test('analytics redirects are rejected without forwarding credentials or replacing an archived day',async()=>{
  await archiveDay(env(),DAY,options());
  let calls=0;
  const fetcher=async(url,init)=>{
    calls++; assert.equal(init.redirect,'manual');
    assert.equal(url,'https://api.cloudflare.com/client/v4/graphql');
    return new Response(null,{status:302,headers:{Location:'https://untrusted.example/'}});
  };
  await assert.rejects(()=>archiveDay(env(),DAY,options({fetcher})),/analytics_http_302/);
  assert.equal(calls,1);
  assert.equal((await db.prepare('SELECT pageviews FROM daily_stats WHERE day=?').bind(DAY).first()).pageviews,12);
});

test('popular pages aggregate the selected days, merge slash aliases and preserve sampled estimates',async()=>{
  const sample=await collectDay(env(),DAY,options());
  await storeDay(db,env(),{...sample,day:'2026-09-17',pages:[{key:'/blog/hello',pageviews:20},{key:'/blog/other/',pageviews:5}]});
  await storeDay(db,env(),{...sample,pages:[{key:'/blog/hello/',pageviews:30},{key:'/',pageviews:8}]});
  let response=await call('/api/report?from=2026-09-17&to=2026-09-18');
  const data=await response.json();
  assert.deepEqual(data.popularPages,{rows:[{key:'/blog/hello/',pageviews:50},{key:'/',pageviews:8},{key:'/blog/other/',pageviews:5}],total:63,count:3});
  response=await call('/api/report?from=2026-09-18&to=2026-09-18');
  assert.equal((await response.json()).popularPages.rows[0].pageviews,30);
  response=await call('/api/report?from=2026-09-14&to=2026-09-14');
  assert.deepEqual((await response.json()).popularPages,{rows:[],total:0,count:0});
});

test('popular page limit retains the full denominator and reports omitted paths',async()=>{
  const sample=await collectDay(env(),DAY,options());
  await storeDay(db,env(),{...sample,pages:Array.from({length:502},(_,i)=>({key:'/page-'+i,pageviews:1}))});
  const response=await call();const {popularPages}=await response.json();
  assert.equal(popularPages.rows.length,500);assert.equal(popularPages.count,502);assert.equal(popularPages.total,502);
});

const view = {consent:true,id:crypto.randomUUID(),event:crypto.randomUUID(),source:'google.com',path:'/blog/hello/',seconds:0,depth:15};
function payload(changes={},headers={}) {
  const body=JSON.stringify({...view,...changes});
  return {method:'POST',body, headers:{Origin:'https://hawks.tw','Content-Length':String(Buffer.byteLength(body)),
    'Content-Type':'text/plain;charset=UTF-8','User-Agent':'Windows Chrome/115.0','CF-Connecting-IP':'192.0.2.1',...headers}};
}
function collect(changes={},time=NOW,headers={},success=true) {
  const request=new Request('https://analytics.example/collect',payload(changes,headers));
  request.cf={country:'TW',region:'New Taipei City',city:'Yingge',latitude:'25.00'};
  return createHandler({now:()=>time}).fetch(request,{...env(),VIEW_LIMIT:{limit:async()=>({success})}});
}
test('visitor writes require the exact origin, valid fields, consent and rate budget',async()=>{
  assert.equal((await call('/collect')).status,405);
  for(const headers of [{Origin:'https://hawks.tw.example'},{Origin:''},{DNT:'1'},{'Sec-GPC':'1'}])
    assert.equal((await collect({},NOW,headers)).status,403);
  for(const changes of [{consent:false},{id:[]},{path:'/blog/?email=me'},{path:'/blog/../secret'},{path:'//example.org'},{depth:101},{seconds:-1},{source:'google.com/path'}])
    assert.equal((await collect(changes)).status,400);
  assert.equal((await collect({},NOW,{},false)).status,429);
  assert.equal((await collect({extra:'x'.repeat(2050)})).status,413);
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM visitor_views').first()).n,0);
});
test('visitor counts use Taipei days, deduplicate late updates and expose only coarse details',async()=>{
  const start=Date.parse('2026-09-18T15:59:50Z');
  for(const [offset,change] of [[0,{}],[15000,{seconds:15,depth:88}],[16000,{}],[20000,{event:crypto.randomUUID(),path:'/'}]])
    assert.equal((await collect(change,start+offset)).status,204);
  await collect({id:crypto.randomUUID(),event:crypto.randomUUID()},NOW,{'User-Agent':'Googlebot Mobile Android'});
  const report=await (await call('/api/visitors')).json();
  assert.equal(report.total,2);assert.equal(report.views,3);
  const row=report.rows[0];
  assert.deepEqual([row.views,row.days,row.first_seen,row.last_seen,row.city,row.device,row.browser,row.os,row.duration],
    [2,2,start,start+20000,'Yingge','電腦','Chrome','Windows',15]);
  const details=await (await call('/api/visitors?visitor='+row.visitor)).json();
  assert.deepEqual(details.rows.map(r=>[r.path,r.depth,r.seconds]),[['/blog/hello/',88,15],['/',15,0]]);
  const stored=JSON.stringify(await db.prepare('SELECT * FROM visitor_views').all());
  for(const secret of ['192.0.2.1',view.id,'25.00','Chrome/115.0'])assert.ok(!stored.includes(secret));
  for(const filter of ['bots','returning','mobile','people'])assert.equal((await (await call('/api/visitors?filter='+filter)).json()).total,1);
  assert.equal((await (await call('/api/visitors?from=2026-09-19')).json()).views,2);
  for(const query of ['sort=__proto__','offset=-1','from=2025-01-01','visitor=x'])assert.equal((await call('/api/visitors?'+query)).status,400);
  const {pruneViews}=await import('../src/visitors.js');
  await pruneViews(db,NOW+89*86400000);
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM visitor_views').first()).n,2);
});
test('Worker accepts a browser POST and keeps visitor reports private',async()=>{
  const response=await runtime.dispatchFetch('https://analytics.example/collect',payload());
  assert.equal(response.status,204);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'),'https://hawks.tw');
  const report=await runtime.dispatchFetch('https://analytics.example/api/visitors',{headers:{Authorization:'Bearer '+SECRET}});
  assert.equal(report.headers.get('Access-Control-Allow-Origin'),null);
  assert.equal((await report.json()).views,1);
});

test('historical totals use a whole unsampled partition, retaining the original payload',async()=>{
  const sample=await collectDay(env(),DAY,options());
  const metrics=(pageviews,visits,sampleInterval)=>({pageviews,visits,sampleInterval});
  const original={...sample,totals:metrics(1000,1000,1000),
    pages:[{key:'/a',...metrics(100,100,100)}],
    sources:[{key:'hawks.tw',...metrics(38,0,1)},{key:'',...metrics(39,39,1)}]};
  await storeDay(db,env(),original);
  const report=await (await call()).json();
  assert.deepEqual(report.total,{pageviews:77,visits:39});
  assert.equal(report.sampledDays,0);
  assert.equal(report.days[0].basis,'sources');
  assert.equal(report.days[0].raw_pageviews,1000);
  const detail=await (await call('/api/day?date='+DAY)).json();
  assert.deepEqual(detail.totals,metrics(77,39,1));
  assert.deepEqual(detail.rawTotals,original.totals);
  const saved=await db.prepare('SELECT pageviews,payload FROM daily_stats').first();
  assert.equal(saved.pageviews,1000);
  assert.deepEqual(JSON.parse(saved.payload),original);
  await archiveDay(env(),DAY,options({now:NOW+1000,fetcher:fakeFetch({empty:true})}));
  assert.equal((await (await call()).json()).total.pageviews,77);
});

test('partial samples and conflicting complete breakdowns never silently replace the total',async()=>{
  const sample=await collectDay(env(),DAY,options());
  for (const [i,mixed] of [true,false].entries()) {
    const pages=[{...sample.pages[0],sampleInterval:mixed?10:1}];
    const sources=[...sample.sources,{key:'',pageviews:13,visits:2,sampleInterval:mixed?100:1}];
    await storeDay(db,env(),{...sample,totals:{pageviews:200,visits:100,sampleInterval:100},pages,sources,capturedAt:new Date(NOW+i).toISOString()});
    const report=await (await call()).json();
    const detail=await (await call('/api/day?date='+DAY)).json();
    assert.equal(detail.totals.pageviews,200);
    assert.equal(report.total.pageviews,200);
    assert.equal(Boolean(report.days[0].conflict),!mixed);
    assert.equal(Boolean(detail.conflict),!mixed);
  }
});

test('four disjoint Taipei windows recover the same totals and merge path and source aliases once',async()=>{
  const windows=[];
  const fetcher=async(_url,init)=>{
    const {query,variables:{filter}}=JSON.parse(init.body);
    if (query.includes('dimensions { requestPath refererHost }')) {
      windows.push([filter.datetime_geq,filter.datetime_lt]);
      return result([{...row(3,undefined,'',1),dimensions:{requestPath:'/article/',refererHost:''}}]);
    }
    if (query.includes('dimensions { requestPath }')) return result([{...row(12,'requestPath','/article/',4),avg:{sampleInterval:3}}]);
    if (query.includes('dimensions { refererHost }')) return result([]);
    return result([{...row(100),avg:{sampleInterval:100}}]);
  };
  const s=await archiveDay(env(),DAY,options({fetcher}));
  assert.equal(s.basis,'windows');
  assert.equal(s.totals.pageviews,12);
  assert.equal(s.totals.visits,4);
  assert.equal(s.rawTotals.pageviews,100);
  assert.equal(s.pages.length,1);
  assert.equal(s.sources[0].pageviews,12);
  assert.equal(windows.length,4);
  assert.equal(windows[0][0],dayWindow(DAY).datetime_geq);
  assert.equal(windows[3][1],dayWindow(DAY).datetime_lt);
  for(let i=1;i<4;i++) assert.equal(windows[i-1][1],windows[i][0]);
  assert.equal((await (await call()).json()).days[0].basis,'windows');
});

test('lower sampling wins over a coarser total when both breakdowns agree and a split fails',async()=>{
  const fetcher=async(_url,init)=>{
    const {query}=JSON.parse(init.body);
    if (query.includes('dimensions { requestPath refererHost }')) return result([], [{message:'partial'}]);
    const dimension=/dimensions \{ (\w+) \}/.exec(query)?.[1];
    return result([dimension?{...row(135,dimension,'/',81),avg:{sampleInterval:1.06}}:{...row(190,undefined,'',100),avg:{sampleInterval:10}}]);
  };
  const s=await archiveDay(env(),DAY,options({fetcher}));
  assert.equal(s.basis,'matched');
  assert.equal(s.totals.pageviews,135);
  assert.equal(s.totals.sampleInterval,1.06);
  assert.equal((await (await call()).json()).sampledDays,1);
  await storeDay(db,env(),{...s,totals:s.rawTotals,capturedAt:new Date(NOW+1).toISOString()});
  assert.equal((await (await call()).json()).total.pageviews,135);
});

test('failed window verification cannot create a false zero or block later days',async()=>{
  const fetcher=async(url,init)=>{
    const {query,variables:{filter}}=JSON.parse(init.body);
    if (filter.datetime_geq===dayWindow(DAY).datetime_geq) {
      if (query.includes('dimensions { requestPath refererHost }')) return result([], [{message:'partial'}]);
      return result([]);
    }
    return fakeFetch()(url,init);
  };
  await assert.rejects(()=>runScheduled(env(),options({fetcher})),/analytics_query_error/);
  assert.equal((await call('/api/day?date='+DAY)).status,404);
  assert.equal((await call('/api/day?date=2026-09-17')).status,200);
});
