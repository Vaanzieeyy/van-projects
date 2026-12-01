import {zipEntries} from './vlogger-xlsx.js';
export async function readPromo(file){
  const read=await zipEntries(file);
  const book=await read('xl/workbook.xml'),rels=await read('xl/_rels/workbook.xml.rels');
  const sheet=[...book.getElementsByTagName('sheet')].find(s=>s.getAttribute('name')==='Daftar Harga');
  const rel=[...rels.getElementsByTagName('Relationship')].find(r=>r.getAttribute('Id')===sheet?.getAttribute('r:id'));
  if(!rel)throw Error('Lembar Daftar Harga tidak ditemukan.');
  const xml=await read(new URL(rel.getAttribute('Target'),'https://local.invalid/xl/').pathname.slice(1));
  const shared=await read('xl/sharedStrings.xml');
  const strings=Array.from(shared?.getElementsByTagName('si')??[],c=>c.textContent);
  const cells=new Map();
  for(const c of xml.getElementsByTagName('c')){
    const t=c.getAttribute('t'),v=c.querySelector('v')?.textContent;
    cells.set(c.getAttribute('r'),t==='s'?strings[Number(v)]:t==='inlineStr'?c.querySelector('is')?.textContent:v);
  }
  if(cells.get('D6')!=='Harga flash sale'||cells.get('G6')!=='Harga modal')throw Error('Periksa susunan kolom di lembar Daftar Harga.');
  function numeric(ref,optional=false){
    const value=cells.get(ref);
    if(value==null||value===''){if(optional)return null;throw Error('Nilai di '+ref+' kosong.');}
    const n=Number(value);if(!Number.isFinite(n))throw Error('Angka di '+ref+' tidak valid.');return n;
  }
  const rows=[];
  for(let i=7; /^\d+$/.test(cells.get('A'+i)??'');i++){
    rows.push({model:(cells.get('B'+i)??'').trim(),variant:(cells.get('C'+i)??'').trim(),price:numeric('D'+i),discount:numeric('E'+i),cost:numeric('G'+i,true)});
  }
  if(!rows.length)throw Error('Daftar harga kosong.');
  return {rows,admin:numeric('I4')*100,ops:numeric('K4')*100};
}
export function calculatePromo({price,discount,cost},admin,ops){
  const final=price-discount,fee=final*admin/100,operating=final*ops/100;
  const profit=cost===null?null:final-cost-fee-operating;
  return {final,fee,operating,profit,margin:profit===null||!final?null:100*profit/final};
}
const format=new Intl.NumberFormat('id-ID',{maximumFractionDigits:2});
const number=n=>n===null?'—':format.format(n);
export async function openPromo(slot,api,esc){
  const periods=await api('/api/promo');
  let month=Object.keys(periods).sort().at(-1)??'2026-11',draft;
  function selectMonth(){
    const prior=Object.keys(periods).filter(m=>m<=month).sort().at(-1);
    draft=structuredClone(periods[month]??periods[prior]??{admin:16,ops:10,rows:[]});
    draw();
  }
  function draw(){
    slot.innerHTML='<form id="promo-form"><div class="vlogger-fields"><label class="form-field">Periode harga<input type="month" name="month" required></label><label class="form-field">Admin marketplace (%)<input name="admin" type="number" min="0" max="100" step="any" required></label><label class="form-field">Biaya operasional (%)<input name="ops" type="number" min="0" max="100" step="any" required></label></div><label class="form-field">Impor harga untuk bulan ini (.xlsx)<input type="file" name="book" accept=".xlsx"></label><p>Impor memakai lembar Daftar Harga. Periksa simulasi sebelum menyimpan periode ini.</p><div class="vlogger-scroll"><table><thead><tr>'+['Model / varian','Flash sale (Rp)','Diskon (Rp)','Modal (Rp)','Harga akhir','Admin','Operasional','Laba akhir','Margin'].map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody></tbody></table></div><p class="promo-summary"></p><button class="button primary">Simpan harga bulan ini</button><p role="status"></p></form>';
    const form=slot.querySelector('form'),f=form.elements,status=form.querySelector('[role=status]');
    f.month.value=month;f.admin.value=draft.admin;f.ops.value=draft.ops;
    form.querySelector('tbody').innerHTML=draft.rows.map((r,i)=>'<tr><th scope="row">'+esc(r.model+' · '+r.variant)+'</th>'+['price','discount','cost'].map((k,j)=>'<td><input style="width:8em" type="number" min="0" step="1" '+(k==='cost'?'':'required')+' aria-label="'+esc(['Harga','Diskon','Modal'][j]+' '+r.model+' '+r.variant)+'" data-row="'+i+'" data-field="'+k+'" value="'+esc(String(r[k]??''))+'"></td>').join('')+'<td></td><td></td><td></td><td></td><td></td></tr>').join('');
    function calc(){
      let profit=0,revenue=0,count=0;
      draft.rows.forEach((r,i)=>{
        const v=calculatePromo(r,draft.admin,draft.ops);
        const cells=form.querySelector('tbody').rows[i].cells;
        [v.final,v.fee,v.operating,v.profit,v.margin].forEach((n,j)=>cells[4+j].textContent=number(n)+(j===4&&n!==null?'%':''));
        if(v.profit!==null){profit+=v.profit;revenue+=v.final;count++;}
      });
      form.querySelector('.promo-summary').textContent=count?('Simulasi 1 unit per varian · '+count+'/'+draft.rows.length+' varian bermodal · Laba Rp'+number(profit)+' · Margin gabungan '+number(revenue?profit/revenue*100:null)+(revenue?'%':'')):'Impor daftar harga atau lengkapi modal untuk menghitung laba.';
      form.querySelector('button').disabled=!draft.rows.length;
    }
    calc();
    form.oninput=e=>{
      const t=e.target;
      if(t.dataset.field)draft.rows[Number(t.dataset.row)][t.dataset.field]=t.value===''?null:t.valueAsNumber;
      else if(['ops','admin'].includes(t.name))draft[t.name]=t.valueAsNumber;else return;
      calc();status.textContent='Perubahan belum disimpan.';
    };
    f.month.onchange=()=>{if(f.month.value){month=f.month.value;selectMonth();}};
    f.book.onchange=async()=>{try{const imported=await readPromo(f.book.files[0]);if(!form.isConnected)return;draft=imported;draw();slot.querySelector('[role=status]').textContent='Harga dari Excel siap diperiksa dan disimpan.';}catch(error){status.textContent=error.message;}};
    form.onsubmit=async e=>{
      e.preventDefault();const target=month;const button=form.querySelector('button');button.disabled=true;
      try{const saved=await api('/api/promo','POST',{...draft,month:target,revision:periods[target]?.revision??0});periods[target]=saved;if(form.isConnected)status.textContent='Harga '+target+' tersimpan.';}
      catch(error){status.textContent=error.message;}finally{button.disabled=false;}
    };
  }
  selectMonth();
}
