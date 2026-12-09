import {branchPreviewKey,previewIssues} from './deployment.mjs';

const required=['CONTENT_STUDIO_REDIS_KEY','UPSTASH_REDIS_REST_URL','UPSTASH_REDIS_REST_TOKEN','STUDIO_VANZA_PASSWORD','STUDIO_REVA_PASSWORD'];
const optional=[
  'CONTENT_STUDIO_DATA','HOST','PORT','STUDIO_ACCOUNT_REVISION','KV_REST_API_URL','KV_REST_API_TOKEN',
  'ZERNIO_API_KEY','ZERNIO_LOGS_ENABLED','CRON_SECRET','OPENAI_API_KEY','OPENAI_MODEL','OPENAI_WEB_MODEL',
  'SHAYLA_BASE_URL','SHAYLA_API_KEY','SHAYLA_MODEL','YOUTUBE_API_KEY','TIKAPI_KEY','TIKTOK_ACCESS_TOKEN',
  'META_ACCESS_TOKEN','INSTAGRAM_BUSINESS_ID','META_GRAPH_VERSION','THREADS_ACCESS_TOKEN','X_BEARER_TOKEN'
];
const preview=process.argv.includes('--preview')||process.env.VERCEL_ENV==='preview';
const alternatives={UPSTASH_REDIS_REST_URL:'KV_REST_API_URL',UPSTASH_REDIS_REST_TOKEN:'KV_REST_API_TOKEN'};
for(const name of [...required,...optional]){
  const present=Boolean(process.env[name]?.trim());
  const alternative=alternatives[name];
  const fallback=alternative && Boolean(process.env[alternative]?.trim());
  const fromBranch=name==='CONTENT_STUDIO_REDIS_KEY' && branchPreviewKey(process.env);
  console.log(name,present?'SET':fromBranch?'SET via Preview branch configuration':fallback?'SET via '+alternative:preview&&required.includes(name)?'MISSING':'OPTIONAL / NOT CONFIGURED');
}
if(preview){
  const issues=previewIssues();
  if(issues.length){
    console.error('Konfigurasi Preview perlu diperiksa:',issues.join(', '));
    process.exitCode=1;
  }
}
