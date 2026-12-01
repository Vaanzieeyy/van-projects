import {randomInt,randomUUID,createHash} from 'node:crypto';
import {deflateSync} from 'node:zlib';
const glyphs=['111101101101111','010110010010111','111001111100111','111001011001111','101101111001001','111100111001111','111100111101111','111001010010010','111101111101111','111101111001111'];
function chunk(type,data){
  const body=Buffer.concat([Buffer.from(type),data]),out=Buffer.alloc(body.length+8);
  out.writeUInt32BE(data.length);body.copy(out,4);let crc=0xffffffff;
  for(const b of body){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
  out.writeUInt32BE((crc^0xffffffff)>>>0,body.length+4);return out;
}
function picture(code){
  const width=154,height=44,stride=width+1,pixels=Buffer.alloc(height*stride,249);
  for(let y=0;y<height;y++)pixels[y*stride]=0;
  for(let i=0;i<330;i++)pixels[randomInt(height)*stride+1+randomInt(width)]=randomInt(120,235);
  [...code].forEach((d,i)=>{
    const x=8+i*29+randomInt(4),y=4+randomInt(8),glyph=glyphs[Number(d)];
    for(let n=0;n<15;n++)if(glyph[n]==='1')for(let j=0;j<5;j++)for(let k=0;k<5;k++)pixels[(y+Math.floor(n/3)*5+j)*stride+x+n%3*5+k+1]=35;
  });
  const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;
  return 'data:image/png;base64,'+Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]).toString('base64');
}
const hash=value=>createHash('sha256').update(value).digest('hex');
export async function issueCaptcha(store){
  const id=randomUUID(),code=String(randomInt(10000,100000)),now=Date.now();
  await store.change(db=>{db.captchas=Object.fromEntries(Object.entries(db.captchas||{}).filter(([,v])=>v.exp>now).slice(-249));db.captchas[id]={exp:now+300000,digest:hash(id+code)};});
  return {id,image:picture(code)};
}
export async function checkCaptcha(store,input){
  const valid=await store.change(db=>{const id=input?.challenge;
    if(typeof id!=='string'||!Object.hasOwn(db.captchas||{},id))return false;
    const row=db.captchas[id];delete db.captchas[id];
    return row.exp>Date.now() && row.digest===hash(id+String(input.captcha));});
  if(!valid)throw Object.assign(new Error('Kode verifikasi salah atau kedaluwarsa. Masukkan kode baru.'),{status:400});
}
