import {zernioClient} from './zernio-monitoring.mjs';

if(!process.env.ZERNIO_API_KEY?.trim()){
  console.error('ZERNIO_API_KEY MISSING');
  process.exitCode=1;
}else{
  const client=zernioClient({env:{...process.env,ZERNIO_LOGS_ENABLED:'true'}});
  try{
    const logs=await client.logs(new Date().toISOString(),{smoke:true});
    console.log('Zernio GET /v1/logs OK. Jumlah aktivitas:',logs.entries.length);
  }catch(error){
    console.error(error.message);
    process.exitCode=1;
  }
}
