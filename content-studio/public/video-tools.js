// Select representative shots by clustering sampled frames in RGB feature space.
function representativeShots(frames, count) {
  const distance=(a,b)=>a.reduce((sum,x,i)=>sum+(x-b[i])**2,0);
  let centers=Array.from({length:count},(_,i)=>frames[Math.floor(i*frames.length/count)].features);
  const groups=new Map();
  for(let pass=0;pass<5;pass++){
    groups.clear();
    for(const frame of frames){
      const distances=centers.map(center=>distance(center,frame.features));
      const index=distances.indexOf(Math.min(...distances));
      if(!groups.has(index))groups.set(index,[]);
      groups.get(index).push(frame);
    }
    centers=centers.map((old,i)=>{
      const group=groups.get(i);
      return group?old.map((_,j)=>group.reduce((sum,f)=>sum+f.features[j],0)/group.length):old;
    });
  }
  return [...groups].map(([i,group])=>group.reduce((a,b)=>distance(a.features,centers[i])<=distance(b.features,centers[i])?a:b)).sort((a,b)=>a.start-b.start);
}

async function createHighlight(file,target,report,signal,reference){
  if(!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream || !window.AudioContext)throw Error('Browser ini belum mendukung ekspor video. Coba Chrome atau Edge desktop.');
  const video=document.createElement('video'), canvas=document.createElement('canvas');
  const source=URL.createObjectURL(file), audio=new AudioContext();
  let stream,recorder,frameId;
  video.playsInline=true;
  function waitFor(event,action,timeout=15000){
    return new Promise((resolve,reject)=>{
      const finish=(error)=>{clearTimeout(timer);video.removeEventListener(event,ok);video.removeEventListener('error',failed);signal.removeEventListener('abort',failed);error?reject(error):resolve();};
      const ok=()=>finish(),failed=()=>finish(Error('Pemrosesan dihentikan atau format video tidak didukung.'));
      const timer=setTimeout(failed,timeout);
      video.addEventListener(event,ok,{once:true});video.addEventListener('error',failed,{once:true});signal.addEventListener('abort',failed,{once:true});
      try{signal.throwIfAborted();action();}catch(e){finish(e);}
    });
  }
  let guide=null,refUrl;
  const seek=t=>Math.abs(video.currentTime-t)<0.001?Promise.resolve():waitFor('seeked',()=>{video.currentTime=t;});
  try{
    await audio.resume();
    if(reference?.size){
      refUrl=URL.createObjectURL(reference);
      await waitFor('loadeddata',()=>{video.src=refUrl;video.load();});
      if(!Number.isFinite(video.duration)||video.duration<=0)throw Error('Durasi video referensi tidak terbaca.');
      const end=Math.min(target,video.duration);
      guide={ratio:video.videoWidth/video.videoHeight,end,scenes:[]};
      canvas.width=6;canvas.height=4;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      let previous,lastCut=0;
      for(let t=0;t<end;t+=0.25){
        report('Membaca ritme referensi · '+Math.floor(t)+' detik');
        await seek(t);signal.throwIfAborted();ctx.drawImage(video,0,0,6,4);
        const rgb=Array.from(ctx.getImageData(0,0,6,4).data).filter((_,j)=>j%4!==3);
        const delta=previous?rgb.reduce((sum,x,j)=>sum+Math.abs(x-previous[j]),0)/rgb.length:0;
        if(!previous || (delta>34 && t-lastCut>=0.5 && end-t>=0.4)){
          guide.scenes.push({at:t,rgb});lastCut=t;
        }
        previous=rgb;
      }
    }
    await waitFor('loadeddata',()=>{video.src=source;video.load();});
    if(!Number.isFinite(video.duration)||video.duration<=0)throw Error('Durasi video tidak dapat dibaca.');
    const duration=video.duration, samples=Math.min(45,Math.max(1,Math.floor(duration/2)));
    const count=Math.min(samples,Math.ceil(target/4));
    const slots=Math.min(samples,Math.max(count,Math.floor(duration/(target/count))));
    const span=duration/slots, length=Math.min(span,target/count);
    canvas.width=6;canvas.height=4;
    const ctx=canvas.getContext('2d',{willReadFrequently:true}),frames=[];
    const probes=guide?Math.min(90,Math.max(3,Math.ceil(duration*2))):slots;
    for(let i=0;i<probes;i++){
      report('Menganalisis adegan '+(i+1)+' dari '+probes);
      const start=i*duration/probes;
      await seek(start+Math.min(duration/probes/2,length/2));signal.throwIfAborted();
      ctx.drawImage(video,0,0,6,4);
      frames.push({start,features:Array.from(ctx.getImageData(0,0,6,4).data).filter((_,j)=>j%4!==3)});
    }
    let shots;
    if(guide){
      const total=Math.min(duration,guide.end);
      shots=guide.scenes.map((scene,i)=>{
        const next=guide.scenes[i+1]?.at??guide.end;
        const len=(next-scene.at)*total/guide.end;
        const from=scene.at*duration/guide.end,to=Math.max(from,next*duration/guide.end-len);
        const candidates=frames.filter(f=>f.start>=from && f.start<=to);
        const score=f=>f.features.reduce((sum,x,j)=>sum+(x-scene.rgb[j])**2,0);
        const best=candidates.reduce((best,f)=>!best || score(f)<score(best)?f:best,null);
        return {start:best?.start??from,length:len};
      });
    }else shots=representativeShots(frames,count).map(shot=>({...shot,length}));
    const scale=Math.min(1,1280/Math.max(video.videoWidth,video.videoHeight));
    canvas.width=Math.max(2,2*Math.round(video.videoWidth*scale/2));canvas.height=Math.max(2,2*Math.round(video.videoHeight*scale/2));
    if(guide){
      const max=Math.max(canvas.width,canvas.height);
      canvas.width=Math.max(2,2*Math.round(max*Math.min(1,guide.ratio)/2));
      canvas.height=Math.max(2,2*Math.round(max*Math.min(1,1/guide.ratio)/2));
    }
    const cropWidth=Math.min(video.videoWidth,video.videoHeight*canvas.width/canvas.height);
    const cropHeight=Math.min(video.videoHeight,video.videoWidth*canvas.height/canvas.width);
    const paint=()=>ctx.drawImage(video,(video.videoWidth-cropWidth)/2,(video.videoHeight-cropHeight)/2,cropWidth,cropHeight,0,0,canvas.width,canvas.height);
    const output=audio.createMediaStreamDestination();
    audio.createMediaElementSource(video).connect(output);
    stream=canvas.captureStream(30);
    for(const track of output.stream.getAudioTracks())stream.addTrack(track);
    const mime=['video/webm;codecs=vp8,opus','video/mp4','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
    if(!mime)throw Error('Format ekspor tidak tersedia di browser ini.');
    recorder=new MediaRecorder(stream,{mimeType:mime});
    const chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    const draw=()=>{paint();frameId=requestAnimationFrame(draw);};
    for(const [i,shot] of shots.entries()){
      report('Merender potongan '+(i+1)+' dari '+shots.length);
      await seek(shot.start);signal.throwIfAborted();paint();
      if(!i){recorder.start();draw();}else recorder.resume();
      await video.play();
      const end=Math.min(duration,shot.start+shot.length),until=Date.now()+shot.length*1000+20000;
      while(!video.ended && video.currentTime<end){signal.throwIfAborted();if(Date.now()>until)throw Error('Video berhenti merespons. Jalankan kembali di tab aktif.');await new Promise(r=>setTimeout(r,25));}
      video.pause();
      if(i<shots.length-1)recorder.pause();
    }
    const stopped=new Promise((resolve,reject)=>{recorder.onstop=resolve;recorder.onerror=()=>reject(Error('Ekspor gagal.'));});
    recorder.stop();await stopped;
    if(!chunks.length)throw Error('Browser tidak menghasilkan video.');
    return {blob:new Blob(chunks,{type:mime}),cuts:shots.length,ext:mime.includes('mp4')?'mp4':'webm'};
  }finally{
    cancelAnimationFrame(frameId);if(recorder&&recorder.state!=='inactive')recorder.stop();
    stream?.getTracks().forEach(t=>t.stop());video.pause();video.removeAttribute('src');video.load();URL.revokeObjectURL(source);if(refUrl)URL.revokeObjectURL(refUrl);await audio.close();
  }
}
