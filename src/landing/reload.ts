/** Disable native scroll restoration before React creates the landing page on a reload. */
export let originalLandingRestoration:ScrollRestoration|undefined;
export function prepareLandingReload(){
  const navigation=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined;
  if(location.pathname!=='/'||new URLSearchParams(location.search).get('view')==='page'||navigation?.type!=='reload')return;
  originalLandingRestoration=history.scrollRestoration;
  history.scrollRestoration='manual';
  if(location.hash)history.replaceState(history.state,'',location.pathname+location.search);
  scrollTo({top:0,behavior:'instant'});
}
