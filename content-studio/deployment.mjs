const productionKey='metaverse:content-studio:v1';
const previewKey=/^metaverse:content-studio:preview(?::[A-Za-z0-9_-]+)?$/;
const configured=value=>typeof value==='string' && Boolean(value.trim());
const passwordReady=value=>configured(value) && value.length>=16 && value.length<=512;

export function branchPreviewKey(env){
  if(env.VERCEL_ENV==='preview' && env.VERCEL_GIT_COMMIT_REF==='feat/marketingku-master-preview'){
    return 'metaverse:content-studio:preview:marketingku-master';
  }
}

export function redisSettings(env=process.env){
  const key=env.CONTENT_STUDIO_REDIS_KEY?.trim();
  return {
    url:env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL,
    token:env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN,
    key:key || branchPreviewKey(env) || productionKey
  };
}

export function previewIssues(env=process.env){
  const {key,url,token}=redisSettings(env);
  const issues=[];
  if(!previewKey.test(key))issues.push('CONTENT_STUDIO_REDIS_KEY');
  const endpoint=typeof url==='string'?URL.parse(url):null;
  if(!endpoint || endpoint.protocol!=='https:' || endpoint.username || endpoint.password)issues.push('UPSTASH_REDIS_REST_URL');
  if(!configured(token))issues.push('UPSTASH_REDIS_REST_TOKEN');
  for(const name of ['STUDIO_VANZA_PASSWORD','STUDIO_REVA_PASSWORD']){
    if(!passwordReady(env[name]))issues.push(name);
  }
  if(env.STUDIO_VANZA_PASSWORD && env.STUDIO_VANZA_PASSWORD===env.STUDIO_REVA_PASSWORD)issues.push('Gunakan dua password Preview yang berbeda.');
  if(env.ZERNIO_LOGS_ENABLED==='true' && !configured(env.ZERNIO_API_KEY))issues.push('ZERNIO_API_KEY');
  return issues;
}

export function hostedRedisSettings(env=process.env){
  const settings=redisSettings(env);
  const unsafe=env.VERCEL_ENV==='preview'?previewIssues(env).length:
    env.VERCEL_ENV==='production' && previewKey.test(settings.key);
  if(unsafe)throw Object.assign(new Error('Penyimpanan belum siap untuk environment ini.'),{status:503});
  return settings;
}
