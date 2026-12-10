export const BULB_OUTLINE = 'M76 203C74 179 52 174 39 146C12 91 43 30 100 30C157 30 188 91 161 146C148 174 126 179 124 203Z';
export const BULB_FILAMENT = 'M76 128L79 120L82 128L85 118L88 126L91 116L94 124L97 115L100 123L103 115L106 124L109 116L112 126L115 118L118 128L121 120L124 128';
const paths = new WeakMap<SVGSVGElement, { element: SVGPathElement; template: string; from: number[]; to: number[] }[]>();
const lastMorph = new WeakMap<SVGSVGElement, number>();
const numberPattern = /-?\d*\.?\d+/g;
export function morphBulb(svg: SVGSVGElement, amount: number) {
  const progress = Math.min(1, Math.max(0, amount));
  if (lastMorph.get(svg) === progress) return;
  lastMorph.set(svg, progress);
  let parts = paths.get(svg);
  if (!parts) {
    parts = Array.from(svg.querySelectorAll<SVGPathElement>('[data-morph-to]')).map(element => ({
      element, template: element.getAttribute('d')!,
      from: element.getAttribute('d')!.match(numberPattern)!.map(Number),
      to: element.dataset.morphTo!.match(numberPattern)!.map(Number),
    }));
    paths.set(svg, parts);
  }
  svg.style.setProperty('--morph', String(progress));
  for (const { element, template, from, to } of parts) {
    let index = 0;
    element.setAttribute('d', template.replace(numberPattern, () => {
      const i = index++; return String(Number((from[i] + (to[i] - from[i]) * progress).toFixed(3)));
    }));
  }
}

/** The traditional outline becomes the actual supplied YIC mark, in place. */
export default function Bulb() {
  return <svg className="drawn-bulb" viewBox="0 0 200 300" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="glass-warmth"><stop stopColor="#e7a735" stopOpacity=".24"/><stop offset="1" stopColor="#e7a735" stopOpacity="0"/></radialGradient>
      <filter id="filament-glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="5"/></filter>
    </defs>
    <ellipse className="glass-warmth" cx="100" cy="111" rx="76" ry="90" fill="url(#glass-warmth)"/>
    <path pathLength="1" className="glass-outline" d={BULB_OUTLINE} data-morph-to="M100 187C65.758 187 38 159.242 38 125C38 90.758 65.758 63 100 63C134.242 63 162 90.758 162 125C162 159.242 134.242 187 100 187Z"/>
    <g className="classic-interior">
      <path className="glass-reflection" d="M46 132C32 99 48 59 76 48"/>
      <path className="filament-support" d="M88 202L76 128M112 202L124 128"/>
      <circle className="ignition-point" cx="76" cy="128" r="3" fill="#e7a735" filter="url(#filament-glow)"/>
      <circle className="ignition-core" cx="76" cy="128" r="1.8" fill="#fff5cd"/>
      <path pathLength="1" className="filament-halo" d={BULB_FILAMENT} filter="url(#filament-glow)"/>
      <path pathLength="1" className="filament" d={BULB_FILAMENT}/>
    </g>
    <circle className="logo-centre" cx="100" cy="125" r="26" fill="#e7a735"/>
    <path className="logo-neck" d="M100 187V209" stroke="#16332b" strokeWidth="18"/>
    <path pathLength="1" className="bulb-cap" d="M76 204H124V240L113 252H87L76 240Z"/>
    <path pathLength="1" className="cap-threads" d="M76 213L124 208M76 224L124 219M78 235L124 230" data-morph-to="M69 212L131 212M73 238L127 238M82 264L118 264"/>
    <g className="light-rays"><path className="main-rays" d="M100 4L100 14M25 33L34 43M175 33L166 43" data-morph-to="M100 12L100 36M26 43L43 61M174 43L157 61"/><path className="side-rays" d="M8 105H20M180 105H192"/></g>
  </svg>;
}
