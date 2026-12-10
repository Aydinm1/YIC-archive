export const clamp = (value: number) => Math.min(1, Math.max(0, value));
export const smooth = (value: number) => { const x = clamp(value); return x * x * (3 - 2 * x); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const INTRO_DURATION = 3550;
/** A finite entrance over an already laid-out page. */
export function introFrame(elapsed: number) {
  const t = Math.max(0, elapsed);
  return {
    outline: smooth((t - 40) / 800),
    body: smooth((t - 650) / 300),
    filament: smooth((t - 850) / 500),
    point: smooth((t - 850) / 500),
    illumination: smooth((t - 1700) / 500),
    reveal: smooth((t - 1700) / 800),
    assembly: smooth((t - 2000) / 800),
    morph: smooth((t - 2000) / 800),
    dock: smooth((t - 2300) / 1050),
    headline: smooth((t - 2550) / 1000),
  };
}
export type JourneyFrame = ReturnType<typeof introFrame>;
const finalFrame = () => introFrame(INTRO_DURATION);

/** Dismissal converges from the exact visible frame, without consuming input. */
export class IntroPlayback {
  private dismissal: { at: number; from: JourneyFrame } | null = null;
  private complete: boolean;
  private pausedAt: number | null = null;
  get paused() { return this.pausedAt !== null; }
  get dismissing() { return this.dismissal !== null; }
  elapsed(now: number) { return Math.max(0, (this.pausedAt ?? now) - this.startedAt); }
  pause(now: number) { if (!this.complete && this.pausedAt === null) this.pausedAt = now; }
  resume(now: number) {
    if (this.pausedAt === null) return;
    const gap = Math.max(0, now - this.pausedAt);
    this.startedAt += gap;
    if (this.dismissal) this.dismissal.at += gap;
    this.pausedAt = null;
  }
  constructor(private startedAt: number, settled = false) { this.complete = settled; }
  dismiss(now: number) {
    now = this.pausedAt ?? now;
    if (!this.complete && !this.dismissal) this.dismissal = { at: now, from: introFrame(now - this.startedAt) };
  }
  sample(now: number, reduced = false): JourneyFrame & { running: boolean } {
    now = this.pausedAt ?? now;
    if (this.complete || reduced) { this.complete = true; return { ...finalFrame(), running: false }; }
    if (this.dismissal) {
      const p = clamp((now - this.dismissal.at) / 160), ease = smooth(p);
      const frame = { ...this.dismissal.from };
      for (const key of Object.keys(frame) as (keyof JourneyFrame)[]) frame[key] = mix(frame[key], 1, ease);
      this.complete = p === 1;
      return { ...frame, running: !this.complete };
    }
    const elapsed = now - this.startedAt;
    this.complete = elapsed >= INTRO_DURATION;
    return { ...introFrame(elapsed), running: !this.complete };
  }
}

/** Radius clears every viewport corner, even when the filament is off-centre. */
export function revealGeometry(width: number, height: number, x: number, y: number, progress: number) {
  const radius = Math.max(...[[0,0],[width,0],[0,height],[width,height]].map(([cx,cy]) => Math.hypot(cx-x,cy-y))) + 2;
  return { x, y, radius: radius * clamp(progress) };
}
export function revealContrast(x: number, y: number, aperture: {x:number;y:number;radius:number}) {
  return smooth((aperture.radius - Math.hypot(x-aperture.x,y-aperture.y) + 16) / 32);
}
/** Stable document-space section bounds; movement remains decorative and bounded. */
export function sectionParallax(top: number, height: number, scroll: number, viewportHeight: number) {
  const passage = clamp((scroll + viewportHeight - top) / (viewportHeight + height));
  return (passage - .5) * viewportHeight * .08;
}

export type Rect = { left: number; top: number; width: number; height: number };
/** Shared local frame for rendering, docking and the reveal's filament origin. */
export const IDENTITY = {
  width: 552, height: 300, yX: 22, cX: 344,
  bulbCenterX: 278, bulbWidth: 200, bulbPivotY: 150,
  filamentY: 125, assembledBulbScale: .75, baselineCorrection: 8,
} as const;
export function identityTransform(viewport: { width: number; height: number }, slot: Rect, frame: Pick<JourneyFrame, 'assembly' | 'dock'>) {
  const { width, height, assembledBulbScale, baselineCorrection } = IDENTITY;
  const stageScale = Math.min(840, viewport.width * .9, viewport.height * .5 / height * width) / width;
  const targetScale = Math.min(slot.width / width, slot.height / height);
  const scale = mix(stageScale, targetScale, frame.dock);
  const x = mix(viewport.width / 2, slot.left + slot.width / 2, frame.dock) - mix(IDENTITY.bulbCenterX, width / 2, frame.assembly) * scale;
  const heroY = mix(.58, .43, smooth(frame.assembly));
  const y = mix(viewport.height * heroY, slot.top + slot.height / 2, frame.dock) - height / 2 * scale;
  // Keep the opening close-up unchanged; reduce only as the letters assemble.
  const initialBulbScale = Math.max(1, viewport.height * (viewport.width <= 600 ? 1 : 1.1) / (height * stageScale));
  return { x, y, scale, bulbScale: mix(initialBulbScale, assembledBulbScale, frame.assembly), bulbOffsetY: baselineCorrection * frame.assembly };
}
export function filamentOrigin(transform: ReturnType<typeof identityTransform>) {
  return {
    x: transform.x + IDENTITY.bulbCenterX * transform.scale,
    y: transform.y + (IDENTITY.bulbPivotY + (IDENTITY.filamentY - IDENTITY.bulbPivotY) * transform.bulbScale + transform.bulbOffsetY) * transform.scale,
  };
}

/** Layered poster logo frame is the SVG viewBox (35,90,660,340). */
export const POSTER_IDENTITY = {
  width:660, height:340, bulbPivotX:286, bulbPivotY:205.5,
  bulbLeft:186, bulbTop:55.5, bulbScale:.85,
} as const;
export function posterIdentityTransform(viewport:{width:number;height:number},slot:Rect,frame:Pick<JourneyFrame,'assembly'|'dock'>) {
  const g=POSTER_IDENTITY;
  const stageScale=Math.min(840,viewport.width*.9,viewport.height*.5/g.height*g.width)/g.width;
  const scale=mix(stageScale,Math.min(slot.width/g.width,slot.height/g.height),frame.dock);
  const x=mix(viewport.width/2,slot.left+slot.width/2,frame.dock)-mix(g.bulbPivotX,g.width/2,frame.assembly)*scale;
  const y=mix(viewport.height*mix(.58,.43,smooth(frame.assembly)),slot.top+slot.height/2,frame.dock)-mix(g.bulbPivotY,g.height/2,frame.assembly)*scale;
  const closeUp=viewport.height*(viewport.width<=600?1:1.1)/(300*stageScale);
  return {x,y,scale,bulbScale:mix(closeUp,g.bulbScale,frame.assembly)};
}
/** The compositor follows the existing path without waiting for JavaScript on each frame. */
export function posterIdentityKeyframes(viewport:{width:number;height:number},slot:Rect):Keyframe[] {
  return Array.from({length:121},(_,index)=>{
    const offset=index/120,t=posterIdentityTransform(viewport,slot,introFrame(offset*INTRO_DURATION));
    return {offset,transform:`translate3d(${t.x}px,${t.y}px,0) scale(${t.scale})`};
  });
}
export function posterFilamentOrigin(transform:ReturnType<typeof posterIdentityTransform>) {
  return {x:transform.x+POSTER_IDENTITY.bulbPivotX*transform.scale,y:transform.y+(POSTER_IDENTITY.bulbPivotY-25*transform.bulbScale)*transform.scale};
}

/** Scroll handoffs use stable document-space bounds, never transformed/sticky rectangles. */
export function handoffProgress(top:number, scroll:number, viewportHeight:number, start=.85, end=.25) {
  const from=Math.max(0,top-viewportHeight*start);
  const to=Math.max(from+1,top-viewportHeight*end);
  return smooth((scroll-from)/(to-from));
}
export function pageHandoffs(bounds:{about:number;days:number;gallery:number},scroll:number,viewportHeight:number,reduced=false) {
  if(reduced)return {about:1,days:1,gallery:1};
  return {about:handoffProgress(bounds.about,scroll,viewportHeight,.85,.2),days:handoffProgress(bounds.days,scroll,viewportHeight,.85,.2),gallery:handoffProgress(bounds.gallery,scroll,viewportHeight,.85,.2)};
}
/** Every point of a composition shares one opaque surface transform. */
export function surfaceMotion(entry:number,exit:number,viewportHeight:number,settled=false) {
  if(settled)return {y:0,scale:1,radius:0};
  const arrived=clamp(entry),departed=clamp(exit);
  return {y:viewportHeight*.12*(1-arrived-departed),scale:1-.08*departed,radius:12*Math.max(1-arrived,departed)};
}

/** The hero's banner becomes one viewport-covering sheet, then leaves upward. */
export function goldSweep(progress:number,banner:{left:number;top:number;width:number;height:number},viewport:{width:number;height:number}) {
  const p=clamp(progress),expand=smooth(p/.4),leave=smooth((p-.4)/.6);
  return {x:mix(banner.left,-24,expand),y:mix(banner.top,-24,expand)-(viewport.height+48)*leave,
    width:mix(banner.width,viewport.width+48,expand),height:mix(banner.height,viewport.height+48,expand),rotation:mix(-1.8,0,expand),active:p>0&&p<1};
}
export function galleryMotion(progress:number,height:number,settled=false) {
  const remaining=settled?0:1-clamp(progress);
  return {left:height*.12*remaining,right:height*.16*remaining};
}
