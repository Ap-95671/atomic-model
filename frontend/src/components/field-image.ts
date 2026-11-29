export function fieldImage(canvas: HTMLCanvasElement, n: number, value: (index:number)=>number, mode: string, peak: number, amplitude?: (index:number)=>number) {
  const ctx=canvas.getContext('2d')!;
  canvas.width=n;canvas.height=n;
  const pixels=ctx.createImageData(n,n);
  for(let row=0;row<n;row++)for(let col=0;col<n;col++){
    const source=(n-row-1)*n+col, dest=(row*n+col)*4;
    const v=value(source);
    let red=0,green=0,blue=0;
    if(mode==='phase'){
      const ratio=(amplitude?.(source)??0)/peak;
      const brightness=ratio>1e-4?Math.min(1,ratio):0;
      red=brightness*(.5+.5*Math.cos(v));
      green=brightness*(.5+.5*Math.cos(v-2*Math.PI/3));
      blue=brightness*(.5+.5*Math.cos(v+2*Math.PI/3));
    }else{
      const brightness=Math.sqrt(Math.min(1,Math.abs(v)/peak));
      red=brightness*(v<0?1:.28);green=brightness*(v<0?.47:.84);blue=brightness*(v<0?.23:1);
    }
    pixels.data[dest]=red*244+7;
    pixels.data[dest+1]=green*240+10;
    pixels.data[dest+2]=blue*237+16;
    pixels.data[dest+3]=255;
  }
  ctx.putImageData(pixels,0,0);
}
