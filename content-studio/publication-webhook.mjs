import {createHash,createHmac,timingSafeEqual,randomUUID} from 'node:crypto';
const fail=(message,status)=>{throw Object.assign(new Error(message),{status});};
export async function readNotification(req){
  const chunks=[];let size=0;
  for await(const part of req){
    const bytes=Buffer.from(part);size+=bytes.length;
    if(size>65536)fail('Payload melebihi batas.',413);
    chunks.push(bytes);
  }
  return Buffer.concat(chunks);
}
export async function reconcileNotification({raw,signature,secret,store,provider,now=Date.now()}){
  if(!secret)fail('Callback belum aktif.',503);
  if(raw.length>65536)fail('Payload melebihi batas.',413);
  if(typeof signature!=='string'||!/^[a-f0-9]{64}$/i.test(signature)||!timingSafeEqual(Buffer.from(signature,'hex'),createHmac('sha256',secret).update(raw).digest()))fail('Tanda tangan tidak valid.',401);
  let payload;try{payload=JSON.parse(raw);}catch{fail('Payload tidak valid.',400);}
  const postId=payload?.post?._id||payload?.data?.post?._id||payload?.data?.postId;
  if(typeof postId!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(postId))return {matched:false};
  const hash=createHash('sha256').update(raw).digest('hex'),lease=randomUUID();
  const action=await store.change(db=>{
    const project=db.videoProjects?.find(p=>p.publication?.id===postId);
    if(!project)return null;
    const job=project.publication;
    if(job.seen?.includes(hash))return null;
    if(job.syncLease?.until>now)fail('Rekonsiliasi sedang berjalan.',503);
    job.syncLease={lease,until:now+30000};return {project:project.id,key:job.key};
  });
  if(!action)return {accepted:true};
  try{
    const remote=await provider.lookup(action.key,postId);
    if(!remote||remote.id!==postId)fail('Status resmi belum tersedia.',503);
    await store.change(db=>{
      const job=db.videoProjects.find(p=>p.id===action.project)?.publication;
      if(job?.syncLease?.lease!==lease||job.key!==action.key)return;
      Object.assign(job,remote,{syncedAt:new Date(now).toISOString(),seen:[...(job.seen||[]),hash].slice(-150)});delete job.syncLease;
    });
    return {accepted:true};
  }catch(e){
    await store.change(db=>{const job=db.videoProjects.find(p=>p.id===action.project)?.publication;if(job?.syncLease?.lease===lease)delete job.syncLease;});throw e;
  }
}
