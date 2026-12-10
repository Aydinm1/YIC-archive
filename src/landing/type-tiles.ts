import type {galleryKineticFrame} from './gallery-kinetic';
export type TypeTile={node:HTMLElement;row:number;x:number;y:number;rowWidth:number;fieldWidth:number;fieldHeight:number};
export function measureTypeTiles(field:HTMLElement,rows:HTMLElement[]):TypeTile[]{
 const box=field.getBoundingClientRect(),fieldWidth=box.width,fieldHeight=box.height;
 return rows.flatMap((row,i)=>{
  const line=row.getBoundingClientRect(),nodes=Array.from(row.querySelectorAll<HTMLElement>('span'));
  return nodes.map((node,j)=>({node,row:i,x:(fieldWidth-line.width)*.5+j*line.width/nodes.length,y:line.top-box.top,rowWidth:line.width,fieldWidth,fieldHeight}));
 });
}
/** Flatten the original field × row transforms onto each word-sized surface. */
export function typeTileTransform(tile:TypeTile,frame:ReturnType<typeof galleryKineticFrame>){
 const line=frame.rows[tile.row],radians=frame.rotation*Math.PI/180;
 const a=Math.cos(radians)*frame.scale,b=Math.sin(radians)*frame.scale;
 const x=tile.x+line.x+line.offsetPercent*.01*tile.rowWidth-tile.fieldWidth*.5,y=tile.y-tile.fieldHeight*.5;
 return `translate3d(${a*x-b*y-tile.x}px,${b*x+a*y-tile.y}px,0) rotate(${frame.rotation}deg) scale(${frame.scale})`;
}
export function drawTypeTiles(tiles:TypeTile[],frame:ReturnType<typeof galleryKineticFrame>){
 for(const tile of tiles){
  const transform=typeTileTransform(tile,frame),opacity=String(frame.rows[tile.row].opacity);
  if(tile.node.style.transform!==transform)tile.node.style.transform=transform;
  if(tile.node.style.opacity!==opacity)tile.node.style.opacity=opacity;
 }
}
