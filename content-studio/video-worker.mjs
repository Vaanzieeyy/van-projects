import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as pause} from 'node:timers/promises';
import {S3Client,GetObjectCommand,PutObjectCommand} from '@aws-sdk/client-s3';
import {redisStore} from './stores.mjs';
import {previewIssues,redisSettings} from './deployment.mjs';
import {localVideo} from './local-video.mjs';

const env=process.env;
if(env.VIDEO_FFMPEG_WORKER_ENABLED!=='true'||env.VERCEL_ENV!=='preview')throw Error('Worker memerlukan environment Preview dengan flag FFmpeg aktif.');
// The worker operates on a dedicated Preview database. It does not need panel passwords.
const storageIssues=previewIssues(env).filter(name=>['CONTENT_STUDIO_REDIS_KEY','UPSTASH_REDIS_REST_URL','UPSTASH_REDIS_REST_TOKEN'].includes(name));
if(storageIssues.length||!env.VIDEO_S3_REGION||!env.VIDEO_S3_BUCKET)throw Error('Periksa konfigurasi storage dan database Preview worker.');
const Bucket=env.VIDEO_S3_BUCKET,client=new S3Client({region:env.VIDEO_S3_REGION});
const store=redisStore(redisSettings(env)),dir=await mkdtemp(join(tmpdir(),'marketingku-worker-'));
const media=await localVideo(dir,store,{
  async download(asset,p){
    if(!asset.key?.startsWith('marketingku/preview/'+p.id+'/')||asset.bytes>3*1024*1024)throw Error('Materi di luar proyek.');
    const data=await client.send(new GetObjectCommand({Bucket,Key:asset.key,VersionId:asset.versionId}));
    if(data.ContentLength!==asset.bytes)throw Error('Ukuran aset tidak sesuai.');
    return Buffer.from(await data.Body.transformToByteArray());
  },
  async upload(id,bytes,p){
    if(bytes.length>32*1024*1024)throw Error('Hasil render melebihi batas storage.');
    const key='marketingku/preview/'+p.id+'/'+id+'.mp4';
    const res=await client.send(new PutObjectCommand({Bucket,Key:key,Body:bytes,ContentType:'video/mp4',IfNoneMatch:'*'}));
    return {key,versionId:res.VersionId};
  }
});
let stopping=false;
process.on('SIGTERM',()=>{stopping=true;});process.on('SIGINT',()=>{stopping=true;});
try{
  while(!stopping){
    try{if(!await media.runOne())await pause(4000);}
    catch{console.error('Pemeriksaan antrean gagal. Mencoba kembali.');await pause(10000);}
  }
}finally{await rm(dir,{recursive:true,force:true});}
