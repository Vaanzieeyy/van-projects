import { studioHandler } from '../handler.mjs';
import { redisStore } from '../stores.mjs';
import { hostedRedisSettings } from '../deployment.mjs';

export const config={api:{bodyParser:false}};
let storage;
export default studioHandler({
  secureCookie:true,
  passwords:{vanza:process.env.STUDIO_VANZA_PASSWORD,reva:process.env.STUDIO_REVA_PASSWORD},
  store:()=>storage ??= redisStore(hostedRedisSettings())
});
