import {randomUUID} from 'node:crypto';
import {applyChange} from './state.mjs';
import {logEvent} from './audit.mjs';

const fail=(message,status)=>Object.assign(new Error(message),{status});
const string={type:'string'};
function tool(name,description,properties,required){
  return {type:'function',function:{name,description,parameters:{type:'object',properties,required,additionalProperties:false}}};
}
export function taskTools(profile){
  const tools=[tool('cari_tugas','Cari tugas yang dapat dilihat akun aktif. Gunakan untuk pertanyaan progres dan tenggat. Pencarian kosong menampilkan tugas aktif.',{keyword:string},['keyword']),tool('ubah_status_tugas','Ubah status satu tugas atas perintah eksplisit pengguna. Gunakan judul persis. Untuk Selesai minta ringkasan hasil yang benar-benar diberikan pengguna.',
    {title:string,status:{type:'string',enum:['Terbuka','Dikerjakan','Selesai']},result:string},['title','status'])];
  if(profile?.role==='head' && profile.canAssign)tools.push(tool('berikan_tugas','Tugaskan satu pekerjaan kepada Reva atas perintah eksplisit Vanza. Tanyakan tenggat jika belum disebutkan. Kirim tanggal WIB dalam format YYYY-MM-DD.',
    {title:string,due:string,instructions:string},['title','due']));
  return tools;
}
export function executeTask(db,profile,req,requestId,operation,args){
  if(typeof requestId!=='string'|| !/^[a-f0-9-]{36}$/i.test(requestId))throw fail('Muat ulang aplikasi lalu kirim ulang perintah.',400);
  if(!taskTools(profile).some(t=>t.function.name===operation))throw fail('Akun ini tidak dapat melakukan penugasan tersebut.',403);
  const receipts=db.shaylaReceipts??={};
  const previous=receipts[profile.id]??[];
  const receipt=previous.find(r=>r.requestId===requestId);
  if(receipt)return receipt.reply;
  if(!args || typeof args.title!=='string'||!args.title.trim())throw fail('Sebutkan judul tugas yang dimaksud.',400);
  const create=operation==='berikan_tugas';
  let path='/api/tasks',input,before;
  if(create){
    input={title:args.title,due:args.due,instructions:args.instructions};
  }else{
    if(!['Terbuka','Dikerjakan','Selesai'].includes(args.status))throw fail('Pilih status Terbuka, Dikerjakan, atau Selesai.',400);
    const matches=db.tasks.filter(t=>(profile.canAssign||t.owner===profile.name)&&t.title.trim().toLowerCase()===args.title.trim().toLowerCase());
    if(matches.length!==1)throw fail(matches.length?'Ada beberapa tugas dengan judul itu. Pilih tugas melalui menu Tugas.':'Tugas belum ditemukan. Kirim judul persis seperti di menu Tugas.',409);
    const task=matches[0];
    path+='/'+task.id;
    before=task.status;
    input={...task,status:args.status,result:args.result??task.result};
  }
  const task=applyChange(db,path,create?'POST':'PUT',input,randomUUID,profile);
  logEvent(db,profile,req,create?'Buat tugas melalui Shayla':'Ubah status melalui Shayla',{group:'tasks',target:task.id,title:task.title,after:task.status,...(before?{before}:{})});
  const due=new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(task.due+'T00:00:00Z'));
  const text=create
    ? `Sudah saya tambahkan ke daftar tugas ${task.owner}: “${task.title}”. Tenggatnya ${due}.`
    : `Status “${task.title}” sudah saya ubah menjadi **${task.status}**.`;
  const reply={source:'OpenAI',taskId:task.id,text};
  receipts[profile.id]=[...previous.slice(-63),{requestId,reply}];
  return reply;
}
