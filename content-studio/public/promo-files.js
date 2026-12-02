const headers=['Model','Varian','Harga flash sale','Diskon tambahan','Harga modal','Harga akhir','Admin (Rp)','Ops (Rp)','Laba akhir','Margin (%)'];
const aliases=[['model','nama koper','nama produk','produk','nama barang','kode produk','sku'],['varian','ukuran','size','ukuran / varian'],['harga flash sale','flash sale','harga promo','harga','harga jual','rounded harga jual','harga fs','harga flashsale','harga satuan'],['diskon tambahan','diskon'],['harga modal','modal','hpp']];
const clean=s=>String(s??'').trim().toLowerCase().replace(/\s+/g,' ').replace(/\s*\(rp\)$/,'');
function columns(cells){return aliases.map(names=>cells.findIndex(c=>names.includes(clean(c))));}
const hasHeader=cells=>{const cols=columns(cells);return cols[0]>=0&&cols[2]>=0;};
const productKey=(model,variant)=>[model,variant].map(v=>clean(v).replace(/\s+/g,' ')).join('|');
function amount(s,empty=false){
  s=String(s??'').trim().replace(/^rp\.?\s*/i,'');
  if(empty && (!s||s==='—'||s==='-'))return null;
  if(/^\d{1,3}(\.\d{3})+(,00)?$/.test(s))s=s.replaceAll('.','').replace(/,00$/,'');
  if(/^\d{1,3}(,\d{3})+$/.test(s))s=s.replaceAll(',','');
  if(!/^\d+$/.test(s)||!Number.isSafeInteger(Number(s)))throw Error('Nilai rupiah tidak valid: '+s.slice(0,30));
  return Number(s);
}
export function priceRows(table,base){
  const start=table.findIndex(r=>hasHeader(r));
  if(start<0)throw Error('Kolom nama produk dan harga jual belum dikenali.');
  const header=table[start],indices=columns(header),rates=['admin (%)','operasional (%)'].map(s=>header.findIndex(c=>clean(c)===s));
  const catalog=new Map((base.rows??[]).map(r=>[productKey(r.model,r.variant),r]));
  let rows=[],admin=base.admin,ops=base.ops;
  for(const cells of table.slice(start+1)){
    if(!cells.some(c=>String(c).trim()) || hasHeader(cells))continue;
    if(/^total\b/i.test(cells.find(c=>String(c).trim())??''))break;
    const [model,size,price,discount,cost]=indices.map(i=>String(cells[i]??'').trim());
    const variant=size||'-';
    const prior=catalog.get(productKey(model,variant));
    if(!model||!variant)throw Error('Model atau varian kosong pada baris '+(rows.length+1)+'.');
    const vals=rates.map((idx,j)=>{
      if(idx<0)return j?ops:admin;
      const str=String(cells[idx]??'').trim().replace('%','').replace(',','.');
      const n=Number(str);if(!str||!Number.isFinite(n)||n<0||n>100||(rows.length&&n!==(j?ops:admin)))throw Error('Tarif biaya harus konsisten dalam satu periode.');
      return n;
    });
    [admin,ops]=vals;
    const r={model,variant,price:amount(price,true),discount:indices[3]<0?(prior?.discount??0):amount(discount),cost:indices[4]<0?(prior?.cost??null):amount(cost,true)};
    if(r.price!==null && r.discount>r.price)throw Error('Diskon melebihi harga pada '+model+' '+variant+'.');
    rows.push(r);
  }
  if(!rows.length)throw Error('Tidak ditemukan baris harga.');
  return {rows,admin,ops};
}
function csvTable(text,delimiter){
  const rows=[];let row=[],value='',quoted=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(ch==='"'){if(quoted && text[i+1]==='"'){value+='"';i++;}else quoted=!quoted;}
    else if(!quoted && ch===delimiter){row.push(value);value='';}
    else if(!quoted && /[\r\n]/.test(ch)){if(ch==='\r' && text[i+1]==='\n')i++;rows.push([...row,value]);row=[];value='';}
    else value+=ch;
  }
  if(quoted)throw Error('Tanda kutip CSV belum ditutup.');
  rows.push([...row,value]);return rows;
}
export function parseCsv(text,base){
  text=text.replace(/^\uFEFF/,'');
  for(const delimiter of [';',',','\t']){
    const table=csvTable(text,delimiter);
    if(table.some(r=>hasHeader(r)))return priceRows(table,base);
  }
  throw Error('Kolom nama produk dan harga jual belum dikenali di CSV.');
}
export async function readPdf(file,base){
  const pdfjs=await import('./vendor/pdf.js');
  pdfjs.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.js',import.meta.url).href;
  const doc=await pdfjs.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,useSystemFonts:true}).promise;
  let table=[],anchors,headerIdx;
  const loose=[['Model','Varian','Harga jual']];
  try{
    if(doc.numPages>100)throw Error('PDF maksimal 100 halaman.');
    for(let page=1;page<=doc.numPages;page++){
      const content=await (await doc.getPage(page)).getTextContent();
      if(!content.items.some(t=>t.str?.trim()))throw Error('Halaman '+page+' tidak memiliki teks yang dapat dibaca. Gunakan PDF teks atau CSV.');
      const lines=[];
      for(const t of content.items.filter(t=>t.str?.trim()).sort((a,b)=>b.transform[5]-a.transform[5])){
        const y=t.transform[5];if(!lines.length||Math.abs(lines.at(-1).y-y)>2)lines.push({y,items:[]});
        lines.at(-1).items.push(t);
      }
      for(const {items} of lines){
        items.sort((a,b)=>a.transform[4]-b.transform[4]);
        const words=items.map(t=>t.str.trim()),line=words.join(' ');
        const rates=line.match(/^Admin ([\d.,]+)%\s*\|\s*Operasional ([\d.,]+)%$/);
        if(rates){base={...base,admin:Number(rates[1].replace(',','.')),ops:Number(rates[2].replace(',','.'))};continue;}
        if(hasHeader(words)){anchors=items.map(t=>t.transform[4]);headerIdx=columns(words);table.push(words);continue;}
        if(!anchors){
          if(/\bRp\.?\s*\d/i.test(line)){
            const m=line.match(/^(.+?)\s+(\d+(?:\s*(?:inci|cm|inch|cup holder))?|XS|S|M|L|XL|XXL|-)\s+(Rp\.?\s*[\d.,]+)$/i);
            if(!m)throw Error('Harga pada halaman '+page+' perlu diperiksa: '+line.slice(0,100));
            loose.push(m.slice(1));
          }
          continue;
        }
        if(/^Halaman \d+|^Margin promo|^Periode /i.test(line))continue;
        if(/^total\b/i.test(line))return priceRows(table,base);
        const cells=anchors.map(()=> '');
        for(const [idx,t] of items.entries()){
          const col=items.length===anchors.length?idx:anchors.findLastIndex(x=>x<=t.transform[4]+2);
          if(col>=0)cells[col]=(cells[col]+' '+t.str).trim();
        }
        const prior=table.at(-1);
        if(prior && !hasHeader(prior) && cells.some(Boolean) && cells.every((v,i)=>!v||headerIdx.slice(0,2).includes(i))){
          for(const i of headerIdx.slice(0,2))if(cells[i])prior[i]+=' '+cells[i];
        }else table.push(cells);
      }
    }
    return priceRows(table.length?table:loose,base);
  }finally{await doc.destroy();}
}
function exportRows(draft,calculate){
  return draft.rows.map(r=>{
    const v=calculate(r,draft.admin,draft.ops);
    return [r.model,r.variant,r.price,r.discount,r.cost,v.final,v.fee,v.operating,v.profit,v.margin==null?'':Number(v.margin.toFixed(2))];
  });
}
export function csvReport(draft,calculate){
  const records=[[...headers,'Admin (%)','Operasional (%)'],...exportRows(draft,calculate).map(row=>[...row,draft.admin,draft.ops])];
  return '\uFEFF'+records.map(row=>row.map(v=>{
    let text=String(v??'');if(typeof v==='string' && text!=='-' && /^[\s]*[=+@-]/.test(text))text="'"+text;
    return '"'+text.replaceAll('"','""')+'"';
  }).join(';')).join('\r\n');
}
export async function downloadReport(type,month,draft,calculate){
  const name='Margin-Promo-'+month;
  if(type==='csv'){
    const url=URL.createObjectURL(new Blob([csvReport(draft,calculate)],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download=name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);return;
  }
  await import('./vendor/jspdf.js');
  const doc=new window.jspdf.jsPDF({orientation:'landscape',unit:'mm',format:'a4'});
  const positions=[10,43,77,104,134,159,184,208,232,260,291];
  function pageHead(){
    doc.setFontSize(16);doc.text('Margin promo | Metaverse Koper',10,14);
    doc.setFontSize(10);doc.text('Periode '+month,10,21);doc.text('Admin '+draft.admin+'% | Operasional '+draft.ops+'%',10,27);
    doc.setFontSize(8);headers.forEach((h,i)=>doc.text(h,positions[i],38));
    doc.line(10,40,287,40);
  }
  pageHead();let y=47;
  for(const row of exportRows(draft,calculate)){
    const cells=row.map((v,i)=>{const str=String(v??'');return i<2?doc.splitTextToSize(str,positions[i+1]-positions[i]-2):[str];});
    const height=Math.max(...cells.map(c=>c.length))*4+3;
    if(y+height>200){doc.addPage();pageHead();y=47;}
    cells.forEach((lines,i)=>doc.text(lines,positions[i],y));y+=height;
  }
  doc.save(name+'.pdf');
}
