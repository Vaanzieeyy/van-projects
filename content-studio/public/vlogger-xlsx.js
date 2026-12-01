// Read only the worksheet values needed for outreach. Macros and formulas are never executed.
export async function zipEntries(file){
  if(file.size>8*1024*1024)throw Error('Ukuran Excel maksimal 8 MB.');
  const bytes=new Uint8Array(await file.arrayBuffer()),view=new DataView(bytes.buffer),decode=new TextDecoder();
  let end=bytes.length-22;
  while(end>=0 && view.getUint32(end,true)!==0x06054b50)end--;
  if(end<0)throw Error('Pilih workbook Excel berformat .xlsx.');
  const files=new Map();let offset=view.getUint32(end+16,true);
  for(let i=0;i<view.getUint16(end+10,true);i++){
    if(view.getUint32(offset,true)!==0x02014b50)throw Error('Direktori Excel tidak valid.');
    const len=view.getUint16(offset+28,true),extra=view.getUint16(offset+30,true),comment=view.getUint16(offset+32,true);
    const name=decode.decode(bytes.subarray(offset+46,offset+46+len));
    files.set(name,{start:view.getUint32(offset+42,true),size:view.getUint32(offset+20,true),expanded:view.getUint32(offset+24,true),method:view.getUint16(offset+10,true)});
    offset+=46+len+extra+comment;
  }
  return async name=>{
    const item=files.get(name);if(!item)return null;
    if(item.expanded>8*1024*1024 || ![0,8].includes(item.method))throw Error('Lembar Excel terlalu besar atau tidak didukung.');
    const start=item.start+30+view.getUint16(item.start+26,true)+view.getUint16(item.start+28,true);
    const blob=new Blob([bytes.subarray(start,start+item.size)]);
    const xml=item.method===8?await new Response(blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text():await blob.text();
    const document=new DOMParser().parseFromString(xml,'application/xml');
    if(document.querySelector('parsererror'))throw Error('Lembar Excel tidak dapat dibaca.');
    return document;
  };
}
export async function readVloggers(file,fields){
  const read=await zipEntries(file),book=await read('xl/workbook.xml'),rels=await read('xl/_rels/workbook.xml.rels');
  if(!book||!rels)throw Error('Struktur workbook tidak dikenali.');
  const shared=await read('xl/sharedStrings.xml');
  const strings=Array.from(shared?.getElementsByTagName('si')||[],s=>s.textContent);
  const names={creators:'Database Vlogger',outreach:'Outreach Log',contacts:'Kontak & Team'},tables={};
  const dateCols={creators:[24],outreach:[0,7],contacts:[]};
  for(const [group,name] of Object.entries(names)){
    const sheet=Array.from(book.getElementsByTagName('sheet')).find(s=>s.getAttribute('name')===name);
    const relation=Array.from(rels.getElementsByTagName('Relationship')).find(r=>r.getAttribute('Id')===sheet?.getAttribute('r:id'));
    const path=relation?.getAttribute('Target');
    const xml=path&&await read(new URL(path,'https://local.invalid/xl/').pathname.slice(1));
    if(!xml)throw Error('Lembar '+name+' tidak ditemukan.');
    tables[group]=[];
    for(const row of xml.getElementsByTagName('row')){
      const n=Number(row.getAttribute('r'));if(n<4)continue;
      const cells=Array(fields[group].length).fill('');
      for(const cell of row.getElementsByTagName('c')){
        const letters=cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0]||'';
        const col=Array.from(letters).reduce((i,c)=>i*26+c.charCodeAt(0)-64,0)-1;
        if(col<0||col>=cells.length)continue;
        const type=cell.getAttribute('t'),v=cell.getElementsByTagName('v')[0]?.textContent||'';
        let value=type==='s'?strings[Number(v)]||'':type==='inlineStr'?cell.getElementsByTagName('is')[0]?.textContent||'':v;
        if(n>4 && dateCols[group].includes(col)&&/^\d+(\.\d+)?$/.test(value))value=new Date(Date.UTC(1899,11,30)+Number(value)*86400000).toISOString().slice(0,10);
        cells[col]=value.trim();
      }
      if(n===4){
        if(cells.some((v,i)=>v.replace(/\s+/g,' ')!==fields[group][i].replace(/\s+/g,' ')))throw Error('Periksa urutan kolom pada lembar '+name+'.');
      }else if(/^keterangan/i.test(cells[0]))break;
      else if(cells[1]||(group==='contacts'&&cells[2]))tables[group].push(cells);
    }
  }
  return tables;
}
