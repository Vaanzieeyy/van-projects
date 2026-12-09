import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyMaintenance,operationalReport} from '../maintenance.mjs';
test('daily report uses WIB, flags stalled jobs and preserves empty metrics',()=>{
 const now=Date.parse('2026-12-09T18:00:00Z');
 const r=operationalReport({videoProjects:[{job:{state:'running',lease:now-1},versions:[]}]},now);
 assert.equal(r.day,'2026-12-10');assert.equal(r.findings[0].count,1);assert.equal(r.ready,0);
});
test('preview never emails and production retries do not duplicate a daily report',async()=>{
 const db={},store={change:async fn=>fn(db)},now=Date.now();
 const env={MAINTENANCE_MAIL_ENABLED:'true',RESEND_API_KEY:'fake',MAINTENANCE_FROM:'fixture',MAINTENANCE_HEAD_EMAIL:'fixture',VERCEL_ENV:'preview'};
 let sends=0;const request=async()=>{sends++;return {ok:true};};
 await dailyMaintenance({store,env,now,request});assert.equal(sends,0);env.VERCEL_ENV='production';
 await dailyMaintenance({store,env,now,request});await dailyMaintenance({store,env,now,request});
 assert.equal(db.maintenanceReports.length,1);assert.equal(sends,1);
});
