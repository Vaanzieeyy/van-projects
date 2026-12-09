import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash,randomUUID} from 'node:crypto';
import {mkdir,readFile,writeFile,unlink} from 'node:fs/promises';
import {resolve} from 'node:path';
import {dimensions} from './video-workflow.mjs';

const exec=promisify(execFile);
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const bad=message=>{throw Object.assign(new Error(message),{status:422});};
const bounded={timeout:120000,maxBuffer:4*1024*1024};
async function mediaInfo(path){
  const {stdout}=await exec('ffprobe',['-v','error','-protocol_whitelist','file,pipe','-f','mov','-show_streams','-show_format','-of','json',path],bounded);
  const info=JSON.parse(stdout),video=info.streams.find(s=>s.codec_type==='video');
  const ms=Math.round(Number(info.format.duration)*1000);
  if(!video||!Number.isSafeInteger(ms)||ms<=0||ms>180000||video.width*video.height>4096*2160)bad('MP4 melebihi batas durasi atau dimensi.');
  return {ms,width:video.width,height:video.height,codec:video.codec_name,audio:info.streams.some(s=>s.codec_type==='audio')};
}
async function scenes(file){
  const {stderr}=await exec('ffmpeg',['-hide_banner','-nostats','-protocol_whitelist','file,pipe','-f','mov','-i',file,'-vf',"fps=4,scale=160:-2,select='gt(scene,0.24)',showinfo",'-an','-f','null','-'],bounded);
  return [...stderr.matchAll(/pts_time:([\d.]+)/g)].map(m=>Math.round(Number(m[1])*1000)).filter(n=>n>=400);
}
export function planTimeline(sources,target,referenceCuts,ratio){
  const boundaries=[0,...referenceCuts].sort((a,b)=>a-b);
  const intervals=boundaries.slice(1).map((t,i)=>t-boundaries[i]).filter(n=>n>=500&&n<=10000);
  const rhythm=intervals.length?intervals.sort((a,b)=>a-b)[Math.floor(intervals.length/2)]:3000;
  const slots=sources.map(a=>({...a,used:0})),cuts=[];
  let start=0;
  while(start<target){
    let advanced=false;
    for(const slot of slots){
      const left=slot.ms-slot.used;
      if(left<=0||start===target)continue;
      const length=Math.min(left,rhythm,target-start);
      const mark=slot.scenes?.find(t=>t>=slot.used&&t+length<=slot.ms);
      const spare=slots.reduce((n,s)=>n+s.ms-s.used,0)-(target-start);
      const sourceIn=mark!==undefined&&mark-slot.used<=spare?mark:slot.used;
      cuts.push({assetId:slot.id,sourceInMs:sourceIn,sourceOutMs:sourceIn+length,startMs:start});start+=length;slot.used=sourceIn+length;advanced=true;
    }
    if(!advanced)bad('Durasi footage kurang untuk timeline ini.');
  }
  return {schemaVersion:1,targetDurationMs:target,aspectRatio:ratio,rhythmMs:rhythm,cuts};
}
export async function localVideo(dir,store,remote=null){
  const root=resolve(dir,'private-video');await mkdir(root,{recursive:true,mode:0o700});
  const path=id=>{if(!/^[a-f0-9-]{36}$/.test(id))bad('ID materi tidak valid.');return resolve(root,id+'.mp4');};
  const remove=file=>unlink(file).catch(()=>{});
  async function ingest(input){
    const bytes=Buffer.from(input.data||'','base64');
    if(input.rights!==true||!['source','reference','final'].includes(input.type)||bytes.length>3*1024*1024||bytes.toString('ascii',4,8)!=='ftyp')bad('Gunakan MP4 berizin maksimal 3 MiB.');
    const id=randomUUID(),file=path(id);await writeFile(file,bytes,{flag:'wx',mode:0o600});
    try{
      const info=await mediaInfo(file);
      await exec('ffmpeg',['-v','error','-xerror','-protocol_whitelist','file,pipe','-f','mov','-i',file,'-f','null','-'],bounded);
      return {id,type:input.type,name:String(input.name||'Video').slice(0,120),ready:true,bytes:bytes.length,sha256:digest(bytes),...info,local:true};
    }catch{await remove(file);bad('Video gagal dibaca atau melampaui batas media.');}
  }
  async function runOne(){
    const db=await store.get();
    if(!db.videoProjects?.some(p=>p.job?.state==='queued'||(p.job?.state==='running'&&p.job.lease<Date.now())))return false;
    const claimed=await store.change(db=>{
      const p=db.videoProjects?.find(p=>p.job?.state==='queued'||(p.job?.state==='running'&&p.job.lease<Date.now()));if(!p)return null;
      if(p.job.attempt>=3){p.job.state='failed';p.job.error='Worker berhenti tiga kali.';return null;}
      Object.assign(p.job,{state:'running',attempt:p.job.attempt+1,token:randomUUID(),lease:Date.now()+180000});return structuredClone(p);
    });
    if(!claimed)return false;
    const p=claimed,j=p.job,output=randomUUID(),file=path(output),segments=[],inputs=new Map();
    const update=fn=>store.change(db=>{
      const current=db.videoProjects.find(v=>v.id===p.id);
      if(current?.job?.token!==j.token||current.job.state!=='running'||current.publication)bad('Job sudah berakhir.');
      current.job.lease=Date.now()+180000;return fn(current);
    });
    try{
      for(const id of new Set([...j.sources,j.reference])){
        const a=p.assets.find(a=>a.id===id&&a.ready);
        if(!a)bad('Materi job tidak tersedia.');
        if(!remote){inputs.set(id,path(id));continue;}
        const inputFile=path(randomUUID());segments.push(inputFile);
        const bytes=await remote.download(a,p);
        if(bytes.length!==a.bytes||digest(bytes)!==a.sha256)bad('Materi tidak cocok dengan hash unggahan.');
        await writeFile(inputFile,bytes,{mode:0o600});inputs.set(id,inputFile);
      }
      await update(current=>{current.job.phase='analysis';return true;});
      const ref=await scenes(inputs.get(j.reference)),sources=[];
      for(const id of j.sources){await update(()=>true);const a=p.assets.find(a=>a.id===id);sources.push({...a,scenes:await scenes(inputs.get(id))});}
      const edl=planTimeline(sources,p.target,ref,p.ratio||'9:16'),[w,h]=dimensions(edl.aspectRatio,p.resolution);
      const style='scale='+w+':'+h+':force_original_aspect_ratio=decrease,pad='+w+':'+h+':(ow-iw)/2:(oh-ih)/2,setsar=1,fps=25';
      let visual=style;
      if(j.subtitle){
        const textFile=file+'.caption';segments.push(textFile);
        const text=j.subtitle.replace(/\s+/g,' ').trim().match(/.{1,26}(?:\s|$)|.{1,26}/gu)?.join('\n')||'';
        await writeFile(textFile,text,{mode:0o600});
        // Use a generated filename in a private working directory. Captions are data, never filter expressions.
        visual+=',drawtext=textfile='+textFile.split('/').at(-1)+':expansion=none:fontsize='+Math.round(Math.min(w,h)*0.04)+':fontcolor=white:box=1:boxcolor=black@0.7:boxborderw=8:x=(w-tw)/2:y=h*0.84-th';
        edl.caption={text:j.subtitle,language:'id',source:'operator'};
      }
      await update(current=>{current.job.phase='render';return true;});
      const parts=[];
      for(const cut of edl.cuts){
        await update(()=>true);
        const a=sources.find(a=>a.id===cut.assetId),out=path(randomUUID());segments.push(out);parts.push(out);
        const args=['-v','error','-xerror','-ss',String(cut.sourceInMs/1000),'-protocol_whitelist','file,pipe','-f','mov','-i',inputs.get(a.id)];
        if(!a.audio)args.push('-f','lavfi','-i','anullsrc=r=48000:cl=stereo');
        args.push('-t',String((cut.sourceOutMs-cut.sourceInMs)/1000),'-map','0:v:0','-map',a.audio?'0:a:0':'1:a:0','-vf',visual,'-c:v','libx264','-threads','2','-preset','veryfast','-pix_fmt','yuv420p','-c:a','aac','-ar','48000','-ac','2',out);
        await exec('ffmpeg',args,{...bounded,cwd:root});
      }
      const manifest=file+'.txt';segments.push(manifest);
      await writeFile(manifest,parts.map(f=>"file '"+f.split('/').at(-1)+"'").join('\n'),{mode:0o600});
      await exec('ffmpeg',['-v','error','-f','concat','-safe','1','-i',manifest,'-c','copy','-movflags','+faststart',file],bounded);
      await update(current=>{current.job.phase='qc';return true;});
      const qc=await mediaInfo(file);
      if(Math.abs(qc.ms-p.target)>500||qc.width!==w||qc.height!==h||qc.codec!=='h264'||!qc.audio)bad('QC media gagal.');
      const check=await exec('ffmpeg',['-v','info','-nostats','-xerror','-i',file,'-vf','blackdetect=d=0.5:pix_th=0.10,freezedetect=n=-50dB:d=2','-af','volumedetect','-f','null','-'],bounded);
      const black=[...check.stderr.matchAll(/black_start:([\d.]+) black_end:([\d.]+) black_duration:([\d.]+)/g)].map(m=>({start:+m[1],end:+m[2],seconds:+m[3]}));
      if(black.some(row=>row.seconds>=qc.ms/1000-0.5))bad('QC gagal: sepanjang video berisi frame hitam.');
      qc.black=black;
      qc.frozenFrom=[...check.stderr.matchAll(/freeze_start: ([\d.]+)/g)].map(m=>+m[1]);
      const peak=/max_volume: (-?[\d.]+) dB/.exec(check.stderr);
      qc.peakDb=peak?Number(peak[1]):null;
      qc.warnings=[...(black.length?['Periksa bagian gelap.']:[]),...(qc.frozenFrom.length?['Periksa frame statis.']:[]),...(qc.peakDb!==null&&qc.peakDb>=-0.1?['Puncak audio mendekati 0 dBFS.']:[])];
      const bytes=await readFile(file),at=new Date().toISOString(),sha256=digest(bytes);
      await update(()=>true);
      const storage=remote?await remote.upload(output,bytes,p):{local:true};
      await update(current=>{
        if((current.versions.at(-1)?.id||null)!==j.parent)bad('Versi proyek sudah berubah.');
        current.assets.push({id:output,type:'final',name:'Hasil edit '+(current.versions.length+1)+'.mp4',ready:true,...storage,bytes:bytes.length,sha256,...qc});
        current.versions.push({id:output,parent:j.parent,review:'Menunggu ACC',sha256,ms:qc.ms,comments:[],qc:{...qc,decode:true},edl,at,provider:remote?'ffmpeg-worker':'ffmpeg-local',brand:j.brand});
        current.approval=null;Object.assign(current.job,{state:'done',finishedAt:at});return true;
      });
    }catch(e){await remove(file);await update(current=>{current.job.state='failed';current.job.error=e.status===422?e.message:'Worker gagal memproses media. Periksa footage dan coba lagi.';return true;}).catch(()=>{});}
    finally{if(remote)await remove(file);await Promise.all(segments.map(remove));}
    return true;
  }
  return {ingest,runOne,read:id=>readFile(path(id)),discard:id=>remove(path(id))};
}
