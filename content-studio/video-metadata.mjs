export function mp4Duration(bytes) {
  function boxes(start,end,target){
    while(start+8<=end){
      let size=bytes.readUInt32BE(start),header=8;
      if(size===1){
        if(start+16>end)return;
        size=Number(bytes.readBigUInt64BE(start+8));header=16;
      }else if(size===0)size=end-start;
      if(!Number.isSafeInteger(size)||size<header||start+size>end)return;
      if(bytes.toString('ascii',start+4,start+8)===target)return [start+header,start+size];
      start+=size;
    }
  }
  const movie=boxes(0,bytes.length,'moov');
  const box=movie&&boxes(...movie,'mvhd');
  if(!box)return null;
  const [at,end]=box,version=bytes[at];
  if(![0,1].includes(version)||end-at<(version?32:20))return null;
  const scale=bytes.readUInt32BE(at+(version?20:12));
  const ticks=version?Number(bytes.readBigUInt64BE(at+24)):bytes.readUInt32BE(at+16);
  const ms=Math.round(ticks/scale*1000);
  return Number.isSafeInteger(ms)&&ms>0?ms:null;
}
