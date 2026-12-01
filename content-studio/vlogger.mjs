import fields from './vlogger-fields.json' with {type:'json'};
import {randomUUID} from 'node:crypto';
const fail=(msg,status=400)=>Object.assign(new Error(msg),{status});
const head=user=>user?.role==='head'&&user.canAssign;
const makeRow=cells=>({id:randomUUID(),version:1,cells});
export function vloggerView(db,user){
  return {fields,tables:db.vloggers??null,edit:!!head(user)||db.vloggerEditor===user.id,authorized:db.vloggerEditor==='reva'};
}
export function changeVlogger(db,user,input){
  if(input?.action==='permission'){
    if(!head(user)||typeof input.allow!=='boolean')throw fail('Hanya Head yang dapat mengubah izin.',403);
    db.vloggerEditor=input.allow?'reva':null;
  }else if(input?.action==='import'){
    if(!head(user))throw fail('Hanya Head yang dapat mengimpor database.',403);
    if(db.vloggers)return {title:'Database sudah tersedia'};
    const tables=input.tables;
    if(!tables || Object.keys(tables).length!==3 || Object.entries(fields).some(([group,cols])=>
      !Array.isArray(tables[group])||tables[group].length>300||
      tables[group].some(row=>!Array.isArray(row)||row.length!==cols.length||row.some(v=>typeof v!=='string'||v.length>2000)))){
      throw fail('Kolom Excel tidak sesuai dengan format database vlogger.');
    }
    if(!tables.creators.length)throw fail('Tidak ada kreator yang dapat diimpor.');
    const normalized=v=>v.trim().toLowerCase().replace(/^@/,'').replace(/^traveler\./,'travel.').replace('familly','family');
    for(const row of tables.creators)if([row[4],row[6]].some(v=>normalized(v)==='travel.djfamily'))row[22]='Ongoing';
    db.vloggers=Object.fromEntries(Object.entries(tables).map(([group,rows])=>[group,rows.map(makeRow)]));
  }else{
    if(!head(user)&&db.vloggerEditor!==user.id)throw fail('Vanza belum memberi izin edit.',403);
    if(!db.vloggers || !Object.hasOwn(fields,input?.group??''))throw fail('Database belum tersedia.');
    const {group,cells,id,version}=input;
    if(!Array.isArray(cells)||cells.length!==fields[group].length||cells.some(v=>typeof v!=='string'||v.length>2000)||!(cells[1].trim()||(group==='contacts'&&cells[2].trim())))throw fail('Periksa nama dan kolom yang diisi.');
    const rows=db.vloggers[group],row=id?rows.find(v=>v.id===id):null;
    if(id && (!row||row.version!==version))throw fail('Data telah berubah. Buka kembali alat ini.',409);
    if(group==='creators'){
      const amounts=[5,7,9,13,14,16];
      if(amounts.some(i=>cells[i]!=='' && (!Number.isFinite(Number(cells[i]))||Number(cells[i])<0)))throw fail('Jumlah audiens, performa, dan tarif harus berupa angka positif atau nol.');
      cells[0]=row?.cells[0]||String(rows.length+1);
      const audience=[5,7,9].map(i=>Number(cells[i]));
      const total=audience.reduce((a,b)=>a+b,0);
      const hasAudience=[5,7,9].some(i=>cells[i]!=='');
      cells[10]=hasAudience?String(total):'';
      cells[11]=hasAudience?(total>=1000000?'Mega':total>=100000?'Macro':total>=10000?'Micro':'Nano'):'';
      cells[12]=hasAudience?['Instagram','TikTok','YouTube'][audience.indexOf(Math.max(...audience))]:'';
      cells[15]=Number(cells[13])>0 && cells[14]!==''?String(Number(cells[14])/Number(cells[13])):'';
      cells[17]=Number(cells[13])>0 && cells[16]!==''?String(Number(cells[16])/Number(cells[13])):'';
    }
    if(row){row.cells=cells;row.version++;}else rows.push(makeRow(cells));
  }
  return {title:input.action==='permission'?'Izin editor vlogger':input.action==='import'?'Impor database vlogger':'Simpan data vlogger'};
}
