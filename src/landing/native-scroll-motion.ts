import {galleryKineticFrame} from './gallery-kinetic';
import {heroWheelFrame,wheelDayFrame,possibilityLayout,POSSIBILITY_THEMES,POSSIBILITY_WHEEL_ITEMS} from './possibility-wheel';
import {wheelReadingProgress,PAGE_RHYTHM} from './page-rhythm';

type TimelineConstructor=new(options:{source:Element;axis:'block'})=>AnimationTimeline;
const timelineConstructor=()=> (window as unknown as {ScrollTimeline?:TimelineConstructor}).ScrollTimeline;
export const supportsNativeScrollMotion=()=>typeof timelineConstructor()==='function'&&CSS.supports('animation-timeline','scroll(root)');
export type NativeScrollMotion={cancel:()=>void};

/** Samples the existing curves in document space; the browser owns their scroll clock. */
function positions(start:number,end:number,range:number,knots:number[]=[]){
 const from=Math.max(0,Math.min(range,start)),to=Math.max(from,Math.min(range,end));
 const count=Math.min(768,Math.max(1,Math.ceil((to-from)/6)));
 return [...new Set([0,range,...Array.from({length:count+1},(_,i)=>from+(to-from)*i/count),...knots.filter(y=>y>=0&&y<=range)])].sort((a,b)=>a-b);
}
/** Keep both ends of constant runs without ticking hundreds of identical samples. */
export function compactScrollKeyframes(frames:Keyframe[]):Keyframe[]{
 const equal=(a:Keyframe,b:Keyframe)=>a.transform===b.transform&&a.opacity===b.opacity;
 return frames.filter((frame,i)=>i===0||i===frames.length-1||!equal(frames[i-1],frame)||!equal(frame,frames[i+1]));
}
export function createNativeScrollMotion(options:{
 width:number;height:number;sceneHeight:number;typeTravel:number;scrollRange:number;
 bounds:{opening:number;days:number;type:number};labels:HTMLElement[];field:HTMLElement;rows:HTMLElement[];
}):NativeScrollMotion|null{
 const Timeline=timelineConstructor();
 if(!Timeline||options.scrollRange<=0)return null;
 const animations:Animation[]=[];
 try{
  const {width,height,sceneHeight,typeTravel,scrollRange:range,bounds,labels,field,rows}=options;
  const header=width<=700?72:84;
  const timeline=new Timeline({source:document.scrollingElement||document.documentElement,axis:'block'});
  const animate=(node:HTMLElement,keyframes:Keyframe[],id:string)=>{
   const animation=node.animate(compactScrollKeyframes(keyframes),{timeline,easing:'linear',fill:'both'});
   animation.id=id;animations.push(animation);
  };
  const openingKnots=[bounds.opening+height*.85,bounds.opening+height*(.85+PAGE_RHYTHM.wheelTravel),bounds.days-height*.92,bounds.days-header];
  const opening=positions(0,bounds.days+sceneHeight,range,openingKnots).map(y=>{
   const frame=heroWheelFrame(y-bounds.opening,height,sceneHeight,false,width<=700,width,true);
   const departure=wheelDayFrame(bounds.days-y,height,header,frame.wheelProgress);
   return {offset:y/range,position:wheelReadingProgress(frame.wheelProgress,POSSIBILITY_THEMES.length-1)*(POSSIBILITY_THEMES.length-1)+frame.wheelLead+departure.carry};
  });
  labels.forEach((label,i)=>{
   label.style.removeProperty('visibility');label.style.removeProperty('will-change');
   const wheelItem=POSSIBILITY_WHEEL_ITEMS[i];
   animate(label,opening.map(({offset,position})=>{
    const item=possibilityLayout(wheelItem.index,position,width,sceneHeight,wheelItem.theme);
    return {offset,transform:`translate3d(${item.x}px,${item.y}px,0) translate(-100%,-50%) rotate(${item.rotation}deg) scale(${item.scale})`,opacity:item.opacity};
   }),`yic-scroll-wheel-${i}`);
  });
  if(height>600&&typeTravel>0){
   const start=bounds.type-header;
   const typeKnots=[start,start+typeTravel*PAGE_RHYTHM.typeTurnStart-height*PAGE_RHYTHM.typeArrivalLead,start+typeTravel*PAGE_RHYTHM.typeTurnEnd,start+typeTravel*PAGE_RHYTHM.typeSweepStart,start+typeTravel*PAGE_RHYTHM.typeSweepEnd,start+typeTravel-3];
   const samples=positions(bounds.type-height,start+typeTravel+4,range,typeKnots).map(y=>({offset:y/range,frame:galleryKineticFrame(bounds.type-y,width,height,false,typeTravel)}));
   animate(field,samples.map(({offset,frame})=>({offset,transform:`translate(-50%,-50%) rotate(${frame.rotation}deg) scale(${frame.scale})`})),'yic-scroll-type-field');
   rows.forEach((row,i)=>animate(row,samples.map(({offset,frame})=>({offset,transform:`translate3d(calc(${frame.rows[i].offsetPercent}% + ${frame.rows[i].x}px),0,0)`,opacity:frame.rows[i].opacity})),`yic-scroll-type-row-${i}`));
  }
  return {cancel:()=>{for(const animation of animations)animation.cancel();}};
 }catch{
  for(const animation of animations)animation.cancel();
  return null;
 }
}
