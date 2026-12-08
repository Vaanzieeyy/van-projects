const env=process.env;
const present=key=>Boolean(env[key]?.trim());
const groups=[
 ['Zernio key',present('ZERNIO_API_KEY')],
 ['Zernio feature enabled',env.ZERNIO_LOGS_ENABLED==='true'],
 ['Cron secret',present('CRON_SECRET')&&env.CRON_SECRET.length>=32],
 ['Redis REST URL',present('UPSTASH_REDIS_REST_URL')||present('KV_REST_API_URL')],
 ['Redis REST token',present('UPSTASH_REDIS_REST_TOKEN')||present('KV_REST_API_TOKEN')],
 ['Explicit Redis namespace',present('CONTENT_STUDIO_REDIS_KEY')],
 ['Vanza initial password',present('STUDIO_VANZA_PASSWORD')&&env.STUDIO_VANZA_PASSWORD.length>=16],
 ['Reva initial password',present('STUDIO_REVA_PASSWORD')&&env.STUDIO_REVA_PASSWORD.length>=16],
 ['Shayla provider configured',present('OPENAI_API_KEY')||present('SHAYLA_BASE_URL')]
];
for(const [name,ok] of groups)console.log(name+': '+(ok?'SET':'MISSING / DISABLED'));
console.log('Presence checks only; credentials, permissions, environment isolation and API connectivity are not verified.');
