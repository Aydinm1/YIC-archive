import type {galleryKineticFrame} from './gallery-kinetic';
import type {TypeTile} from './type-tiles';

type Frame=ReturnType<typeof galleryKineticFrame>;
export type TypeCanvas={measure:(tiles:TypeTile[],width:number,height:number)=>void;draw:(frame:Frame)=>void;destroy:()=>void};
/** Cache the lettering once; moving it only uploads small quad coordinates. */
export function createTypeCanvas(stage:HTMLElement,onLost:()=>void):TypeCanvas|null{
 const canvas=document.createElement('canvas');
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,depth:false,stencil:false});
 if(!gl)return null;
 const shaders:WebGLShader[]=[];
 const shader=(kind:number,source:string)=>{
  const s=gl.createShader(kind)!;shaders.push(s);gl.shaderSource(s,source);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error('Type shader unavailable');return s;
 };
 let program:WebGLProgram|null=null,buffer:WebGLBuffer|null=null,texture:WebGLTexture|null=null;
 const release=()=>{if(buffer)gl.deleteBuffer(buffer);if(texture)gl.deleteTexture(texture);if(program)gl.deleteProgram(program);for(const s of shaders)gl.deleteShader(s);};
 try{
  program=gl.createProgram()!;
  gl.attachShader(program,shader(gl.VERTEX_SHADER,'attribute vec2 point;attribute vec2 uv;attribute float alpha;uniform vec2 viewport;varying vec2 texcoord;varying float opacity;void main(){gl_Position=vec4(point.x/viewport.x*2.0-1.0,1.0-point.y/viewport.y*2.0,0.0,1.0);texcoord=uv;opacity=alpha;}'));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,'precision mediump float;uniform sampler2D lettering;varying vec2 texcoord;varying float opacity;void main(){gl_FragColor=texture2D(lettering,texcoord)*opacity;}'));
  gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Type program unavailable');
  gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const [name,size,offset]of [['point',2,0],['uv',2,8],['alpha',1,16]] as const){const location=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,size,gl.FLOAT,false,20,offset);}
  texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  let tiles:TypeTile[]=[],width=0,height=0,inkWidth=0,inkHeight=0,pad=0,vertices=new Float32Array(0);
  const measure=(next:TypeTile[],w:number,h:number)=>{
   tiles=next;width=w;height=h;if(!tiles.length||w<=0||h<=0)return;
   const style=getComputedStyle(tiles[0].node),fontSize=parseFloat(style.fontSize),lineHeight=parseFloat(style.lineHeight);
   const bitmap=document.createElement('canvas'),ctx=bitmap.getContext('2d')!;
   if(!('letterSpacing' in ctx))throw Error('Type letter spacing unavailable');
   const font=`${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,text=tiles[0].node.textContent||'';
   ctx.font=font;ctx.letterSpacing=style.letterSpacing;const metrics=ctx.measureText(text);
   pad=Math.ceil(fontSize*.35);inkWidth=tiles[0].rowWidth/tiles[0].node.parentElement!.childElementCount+pad*2;inkHeight=lineHeight+pad*2;
   const raster=Math.min(1.77*Math.min(devicePixelRatio||1,2),gl.getParameter(gl.MAX_TEXTURE_SIZE)/Math.max(inkWidth,inkHeight));
   bitmap.width=Math.ceil(inkWidth*raster);bitmap.height=Math.ceil(inkHeight*raster);
   ctx.scale(raster,raster);ctx.font=font;ctx.letterSpacing=style.letterSpacing;ctx.fillStyle=style.color;
   ctx.fillText(text,pad,pad+(lineHeight+metrics.fontBoundingBoxAscent-metrics.fontBoundingBoxDescent)*.5);
   gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);
   const density=Math.min(devicePixelRatio||1,2);canvas.width=Math.ceil(w*density);canvas.height=Math.ceil(h*density);gl.viewport(0,0,canvas.width,canvas.height);
   gl.useProgram(program);gl.uniform2f(gl.getUniformLocation(program!,'viewport'),w,h);vertices=new Float32Array(tiles.length*30);
  };
  const draw=(frame:Frame)=>{
   if(!width||!height||!tiles.length||gl.isContextLost())return;
   const angle=frame.rotation*Math.PI/180,a=Math.cos(angle)*frame.scale,b=Math.sin(angle)*frame.scale;let n=0;
   for(const tile of tiles){
    const row=frame.rows[tile.row],x=tile.x+row.x+row.offsetPercent*.01*tile.rowWidth-tile.fieldWidth*.5-pad,y=tile.y-tile.fieldHeight*.5-pad;
    const points=[[width*.5+a*x-b*y,height*.5+b*x+a*y],[width*.5+a*(x+inkWidth)-b*y,height*.5+b*(x+inkWidth)+a*y],[width*.5+a*x-b*(y+inkHeight),height*.5+b*x+a*(y+inkHeight)],[width*.5+a*(x+inkWidth)-b*(y+inkHeight),height*.5+b*(x+inkWidth)+a*(y+inkHeight)]];
    if(points.every(p=>p[0]<0)||points.every(p=>p[0]>width)||points.every(p=>p[1]<0)||points.every(p=>p[1]>height))continue;
    for(const index of [0,1,2,2,1,3]){const p=points[index];vertices[n++]=p[0];vertices[n++]=p[1];vertices[n++]=index%2;vertices[n++]=index>=2?1:0;vertices[n++]=row.opacity;}
   }
   gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices.subarray(0,n),gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,n/5);
  };
  const lost=(event:Event)=>{event.preventDefault();onLost();};canvas.addEventListener('webglcontextlost',lost);
  canvas.className='gallery-type-canvas';canvas.setAttribute('aria-hidden','true');stage.append(canvas);
  return {measure,draw,destroy:()=>{canvas.removeEventListener('webglcontextlost',lost);canvas.remove();release();gl.getExtension('WEBGL_lose_context')?.loseContext();}};
 }catch{release();return null;}
}
