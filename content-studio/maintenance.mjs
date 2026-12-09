import {randomUUID} from 'node:crypto';

const dayWib=time=>new Date(time+7*3600000).toISOString().slice(0,10);
export function operationalReport(db,now=Date.now()){
  const projects=db.videoProjects||[];
  const jobs=projects.map(p=>p.job).filter(Boolean);
  const findings=[
    ['Job video gagal',jobs.filter(j=>j.state==='failed').length],
    ['Worker melewati batas waktu',jobs.filter(j=>j.state==='running'&&j.lease<now).length],
    ['Job menunggu lebih dari satu jam',jobs.filter(j=>j.state==='queued'&&now-Date.parse(j.at)>3600000).length],
    ['Pengiriman perlu rekonsiliasi',projects.filter(p=>p.publication?.status==='unknown'||(p.publication?.status==='preparing'&&now-Date.parse(p.publication.at)>3600000)).length],
    ['Publikasi gagal atau sebagian',projects.filter(p=>['failed','partial'].includes(p.publication?.status)).length],
    ['Sinkronisasi Zernio bermasalah',db.zernio?.error?1:0]
  ].filter(([,count])=>count>0).map(([label,count])=>({label,count}));
  return {day:dayWib(now),at:new Date(now).toISOString(),projects:projects.length,queued:jobs.filter(j=>j.state==='queued').length,
    ready:projects.filter(p=>p.versions?.at(-1)?.review==='Menunggu ACC').length,findings};
}
export async function dailyMaintenance({store,env=process.env,request=fetch,now=Date.now()}){
  const day=dayWib(now);
  const mail=env.VERCEL_ENV==='production'&&env.MAINTENANCE_MAIL_ENABLED==='true'&&env.RESEND_API_KEY&&env.MAINTENANCE_FROM&&env.MAINTENANCE_HEAD_EMAIL;
  const entry=await store.change(db=>{
    db.maintenanceReports??=[];
    let r=db.maintenanceReports.find(r=>r.day===day);
    if(!r){r=operationalReport(db,now);db.maintenanceReports.push(r);db.maintenanceReports=db.maintenanceReports.slice(-30);}
    if(!mail||r.sentAt||r.mailLease>now)return {report:r};
    r.mailLease=now+90000;r.mailAttempt=randomUUID();return {report:r,attempt:r.mailAttempt};
  });
  if(!entry.attempt)return {day,delivery:entry.report.sentAt?'sent':'dashboard'};
  const r=entry.report;
  const text=['Marketingku · '+day+' WIB',r.projects+' proyek · '+r.queued+' dalam antrean · '+r.ready+' menunggu ACC',
    ...(r.findings.length?r.findings.map(f=>f.label+' · '+f.count):['Tidak ada kendala tercatat pada pemeriksaan antrean dan publikasi.']),
    'Dashboard internal: https://marketingkuv1.vercel.app/#dashboard'].join('\n');
  let sent=false;
  try{
    const result=await request('https://api.resend.com/emails',{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
      headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'marketingku-head-'+day},
      body:JSON.stringify({from:env.MAINTENANCE_FROM,to:[env.MAINTENANCE_HEAD_EMAIL],subject:'Marketingku · Laporan operasional '+day,text})});
    sent=result.ok;
  }catch{}
  await store.change(db=>{
    const saved=db.maintenanceReports?.find(r=>r.day===day);
    if(saved?.mailAttempt!==entry.attempt)return;
    delete saved.mailLease;delete saved.mailAttempt;
    if(sent)saved.sentAt=new Date(now).toISOString();saved.delivery=sent?'sent':'failed';
  });
  return {day,delivery:sent?'sent':'failed'};
}
