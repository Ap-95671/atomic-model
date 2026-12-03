const formats = ['video/webm;codecs=vp8', 'video/mp4', 'video/webm'];

export async function captureCanvas(canvas: HTMLCanvasElement, signal: AbortSignal) {
  const mimeType=formats.find(type=>MediaRecorder.isTypeSupported(type));
  if(!mimeType)throw new Error('This browser has no supported video encoder.');
  signal.throwIfAborted();
  const stream=canvas.captureStream(24);
  try{
    const recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:2_000_000});
    return await new Promise<{video:Blob;extension:string}>((resolve,reject)=>{
      const parts:Blob[]=[];
      let timer:ReturnType<typeof setTimeout>|undefined;
      const cancel=()=>{
        clearTimeout(timer);
        if(recorder.state!=='inactive')recorder.stop();
        reject(new DOMException('Recording cancelled','AbortError'));
      };
      recorder.ondataavailable=({data})=>{if(data.size)parts.push(data);};
      recorder.onerror=()=>{
        clearTimeout(timer);signal.removeEventListener('abort',cancel);
        reject(new Error('The video encoder stopped unexpectedly.'));
      };
      recorder.onstop=()=>{
        clearTimeout(timer);signal.removeEventListener('abort',cancel);
        const video=new Blob(parts,{type:mimeType});
        if(signal.aborted)return;
        if(video.size===0){reject(new Error('The canvas produced no video frames.'));return;}
        resolve({video,extension:mimeType.includes('mp4')?'mp4':'webm'});
      };
      signal.addEventListener('abort',cancel,{once:true});
      try{
        recorder.start();
        timer=setTimeout(()=>{if(recorder.state!=='inactive')recorder.stop();},4000);
      }catch(error){signal.removeEventListener('abort',cancel);reject(error);}
    });
  }finally{for(const track of stream.getTracks())track.stop();}
}
