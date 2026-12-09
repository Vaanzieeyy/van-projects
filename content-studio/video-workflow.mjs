import {randomUUID} from 'node:crypto';

export const brand=Object.freeze({version:'metaverse-id-1',name:'Metaverse Koper',language:'id',rules:['Tampilkan warna, tekstur, roda dan ukuran produk sesuai footage asli.','Gunakan hanya harga, klaim dan periode promo yang sudah disetujui.','Gunakan footage referensi untuk membaca ritme. Materi akhir berasal dari footage berizin.']});
export const ratios={'9:16':[9,16],'1:1':[1,1],'16:9':[16,9],'4:5':[4,5]};
export function dimensions(ratio,resolution){
  const [w,h]=Object.hasOwn(ratios,ratio)?ratios[ratio]:ratios['9:16'];
  const unit=Number(resolution)===1080?1080:720;
  return [w,h].map(n=>2*Math.round(n*unit/Math.min(w,h)/2));
}
const conflict=message=>{throw Object.assign(new Error(message),{status:409});};
export function queueJob(project){
  if(project.publication)conflict('Pengiriman sudah dimulai.');
  if(project.job&&['queued','running'].includes(project.job.state))return project.job;
  const sources=project.assets.filter(a=>a.ready&&a.type==='source'),reference=project.assets.findLast(a=>a.ready&&a.type==='reference');
  if(!reference||!sources.length||sources.reduce((n,a)=>n+a.ms,0)<project.target)conflict('Tambahkan referensi dan footage dengan total durasi yang cukup.');
  if((project.jobHistory?.length||0)>=20)conflict('Batas percobaan proyek tercapai.');
  project.jobHistory??=[];if(project.job)project.jobHistory.push(project.job);
  return project.job={id:randomUUID(),state:'queued',attempt:0,sources:sources.map(a=>a.id),reference:reference.id,subtitle:project.subtitle||'',parent:project.versions.at(-1)?.id||null,brand:brand.version,at:new Date().toISOString()};
}
export function cancelJob(project,id){
  if(project.job?.id!==id||!['running','queued'].includes(project.job.state))conflict('Job sudah berubah. Muat ulang proyek.');
  project.job.state='cancelled';project.job.finishedAt=new Date().toISOString();return project.job;
}
export function workflow(project){
  const version=project.versions.at(-1);
  return {id:project.id,title:project.title,link:project.link,channels:project.publication?.channels||[],schedule:project.approval?.schedule||null,version:version?.id||null,count:project.versions.length,status:project.publication?.status||project.approval&&'Disetujui'||version?.review||project.job?.state||'Draft',updated:project.approval?.at||version?.at||project.job?.at||project.created};
}
export function revision(project,actor,input){
  const v=project.versions.at(-1);
  if(actor.role!=='head')throw Object.assign(new Error('Keputusan review memerlukan Head.'),{status:403});
  if(!v||v.id!==input.version||project.publication||!String(input.note||'').trim())conflict('Pilih versi terkini dan isi alasan revisi.');
  if(input.reviewRevision!==undefined&&input.reviewRevision!==(v.reviewRevision||0))conflict('Keputusan review terbaru sudah berubah.');
  v.reviewRevision=(v.reviewRevision||0)+1;v.review='Perlu revisi';v.comments.push({ms:0,note:String(input.note).trim().slice(0,700),by:actor.name,at:new Date().toISOString()});project.approval=null;
}
