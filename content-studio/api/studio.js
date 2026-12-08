import { studioHandler } from '../handler.mjs';
import { redisStore } from '../stores.mjs';

let storage;
export default studioHandler({
  secureCookie:true,
  passwords:{vanza:process.env.STUDIO_VANZA_PASSWORD,reva:process.env.STUDIO_REVA_PASSWORD},
  store:()=>storage ??= redisStore({
    url:process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL,
    token:process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN,
    key:process.env.VERCEL_ENV==='preview' ? 'marketingku:preview:'+process.env.VERCEL_GIT_COMMIT_REF : process.env.CONTENT_STUDIO_REDIS_KEY
  })
});
