import {brand} from './video-workflow.mjs';

const definitions={
  getBrandGuidelines:'Baca aturan merek yang berlaku untuk keputusan kreatif.',
  getContentStatus:'Lihat proyek, jumlah versi dan status terbaru dalam ruang kerja pengguna.',
  draftBrief:'Susun draf brief dari judul dan status proyek terpilih tanpa menyimpan perubahan.',
  proposeVideoRevision:'Siapkan usulan review untuk proyek terpilih tanpa mengubah versi.',
  getPublicationSummary:'Baca status publikasi konten yang sudah ditautkan di Tracker.',
  summarizeZernioFailures:'Ringkas hambatan dan kegagalan sinkronisasi untuk Head.'
};
export function videoTools(workspace){
  return Object.entries(definitions).filter(([name])=>name!=='summarizeZernioFailures'||workspace.profile?.role==='head').map(([name,description])=>{
    const project=['draftBrief','proposeVideoRevision'].includes(name);
    return {type:'function',function:{name,description,parameters:{type:'object',properties:project?{projectId:{type:'string'}}:{},required:project?['projectId']:[],additionalProperties:false}}};
  });
}
export function useVideoTool(name,args,workspace,report){
  const spec=videoTools(workspace).find(t=>t.function.name===name);
  if(!spec||!args||typeof args!=='object'||Array.isArray(args)||Object.keys(args).some(k=>!Object.hasOwn(spec.function.parameters.properties,k)))throw Object.assign(new Error('Akses atau argumen alat tidak sesuai.'),{status:403});
  const projects=workspace.videoWorkflow||[];
  if(name==='getBrandGuidelines')return brand.version+' · '+brand.rules.join(' ');
  if(name==='getPublicationSummary')return report?.()||'Belum ada data publikasi.';
  if(name==='summarizeZernioFailures'){
    const issues=(workspace.content||[]).filter(c=>c.zernio&&(c.zernio.error||['failed','partial','unknown'].includes(c.zernio.status)));
    return issues.length?issues.slice(0,15).map(c=>c.title+' ['+c.id+'] · '+c.zernio.status+' · '+c.zernio.checkedAt+' · Periksa akun tujuan dan status provider di Tracker.').join('\n'):'Belum ada kegagalan yang tercatat pada konten tertaut.';
  }
  if(name==='getContentStatus')return projects.slice(0,20).map(p=>p.title+' ['+p.id+'] · '+p.status+' · '+p.updated).join('\n')||'Belum ada proyek video.';
  const p=projects.find(p=>p.id===args.projectId);if(!p)throw Object.assign(new Error('Proyek tidak tersedia.'),{status:404});
  const ref=p.title+' ['+p.id+'] · '+p.updated;
  return name==='draftBrief'?ref+'\nDraf brief: rekam produk dari depan, perlihatkan satu detail yang disebut dalam brief, lalu tutup dengan CTA yang telah disetujui. Periksa harga dan hak aset sebelum produksi.':ref+'\nUsulan revisi: putar versi '+p.count+', catat detik saat detail produk kurang jelas, lalu tentukan footage pengganti sebelum meminta ACC ulang.';
}
