/** Hosted samples are an explicit build option; real workspace routes stay protected. */
export const demoEnabled=import.meta.env.DEV||import.meta.env.VITE_ENABLE_DEMO==='true';
export const isDemoWorkspace=()=>demoEnabled&&location.pathname.startsWith('/preview/');
