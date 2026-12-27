const icon = (path: string) => () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={path} />
  </svg>
);
export const SoundOn = icon('M4 9.5v5h4l5 4v-13l-5 4zM16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11');
export const SoundOff = icon('M4 9.5v5h4l5 4v-13l-5 4zM17 9.5l5 5M22 9.5l-5 5');
export const Chevron = icon('M5 15l7-7 7 7');
export const Lock = icon('M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3');
export const Back = icon('M14.5 5l-7 7 7 7');
export const Next = icon('M9.5 5l7 7-7 7');
export const Close = icon('M6 6l12 12M18 6L6 18');
export const Help = icon('M8.5 9a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.1-1.5 2.3M12 18.5v.1');
export const Enlarge = icon('M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7');

export const Calendar = icon('M4 5h16v15H4zM4 10h16M8 2.500v4M16 2.500v4');
export const DexBook = icon('M5 3h14v18H5zM9.500 14.500h5M9.500 17.500h5M12 6a2.300 2.300 0 1 0 .01 0');
export const Cards = icon('M4 6h10v15H4zM8.500 3H20v14.500h-2.500');
export const Gift = icon('M4 12h16v9H4zM3 7.500h18V12H3zM12 7.500V21M12 7.500C8 7.500 6.500 6 7 4.500s4-1.500 5 3c1-4.500 4.500-4.500 5-3s-1 3-5 3');
export const Trophy = icon('M7 3h10v7a5 5 0 0 1-10 0zM7 5H3.500c0 3.500 1.500 5 3.800 5M17 5h3.500c0 3.500-1.500 5-3.800 5M12 15v5M8 20.500h8');
export const Person = icon('M12 3.500a4.300 4.300 0 1 0 .01 0M4 21c.5-5 4-7 8-7s7.500 2 8 7');

export const Crown = () => <svg className="crown" viewBox="0 0 24 16" fill="currentColor" aria-hidden="true"><path d="M2 15L0.500 3l6 4.500L12 0l5.500 7.500 6-4.500L22 15z" /></svg>;
export const Star = () => <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true"><path d="M12 1.500l3.200 7 7.600.800-5.700 5.100 1.600 7.500L12 18l-6.700 3.900 1.600-7.500L1.200 9.300l7.600-.800z" /></svg>;

export const Ball = ({ empty = false }: { empty?: boolean }) => (
  <svg viewBox="0 0 24 24" className={`ball ${empty ? 'ball-empty' : ''}`} aria-hidden="true">
    <circle cx="12" cy="12" r="10" className="ball-low" />
    <path d="M2 12a10 10 0 0 1 20 0z" className="ball-top" />
    <path d="M2 12h20" className="ball-line" />
    <circle cx="12" cy="12" r="10" className="ball-line" fill="none" />
    <circle cx="12" cy="12" r="3.4" className="ball-low ball-line" />
  </svg>
);

export const Google = () => (
  <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);
