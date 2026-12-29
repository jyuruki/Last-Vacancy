// Hold a stable pixel budget when on time. At most four quality changes
// stand between full detail and the minimum. A single shader upload must
// not keep resizing the canvas, re-laying out a panel or resetting a drag.
const scales=[.59,.678,.766,.881,1];
const top=scales.length-1;

export function renderSize(width,height,dpr,options,scale=1){
  const low=options.render==='low',high=options.render==='high';
  const factor=low?.72:high?Math.max(1.5,Math.min(dpr,2)):Math.min(dpr,1.65)*scale;
  const limit=options.power?420000:high?2140000:1280000;
  const ratio=Math.min(options.power?.76:Infinity,factor,Math.sqrt(limit/(width*height)));
  return {width:Math.max(1,Math.floor(width*ratio)),height:Math.max(1,Math.floor(height*ratio))};
}

export function useShadows(o,scale,current){
  return !o.power&&o.render!=='low'&&(o.render==='high'||scale>=(current?.74:.86));
}

export class FrameQuality{
  constructor(){
    this.level=top;
    this.samples=[];
    this.reset();
  }
  get scale(){return scales[this.level];}
  reset(){
    this.total=this.cost=this.healthy=0;
    this.cap=0;this.samples.length=0;
  }
  observe(ms,cap,adaptive,stats){
    if(this.cap!==cap||adaptive!==this.adaptive){
      this.reset();this.cap=cap;this.adaptive=adaptive;
    }
    if(ms<3||ms>=400)return false;
    const budget=1000/cap;
    this.total+=ms;
    this.cost+=Math.min(ms,2.45*budget);
    this.samples.push(ms);
    if(this.total<820||this.samples.length<10)return false;
    const n=this.samples.length,ratio=this.cost/(n*budget);
    stats.ms=this.total/n;stats.fps=Math.round(1000/stats.ms);
    this.samples.sort((a,b)=>a-b);
    stats.p95=this.samples[Math.ceil(n*.95)-1];
    this.total=this.cost=0;this.samples.length=0;
    if(!adaptive)return false;
    const prev=this.level;
    if(ratio>1.154){
      this.level=Math.max(0,this.level-(ratio>1.629?2:1));
      this.healthy=0;
    }else if(this.level<top&&ratio<1.043){
      if(++this.healthy>=5){this.level++;this.healthy=0;}
    }else this.healthy=0;
    return prev!==this.level;
  }
}
