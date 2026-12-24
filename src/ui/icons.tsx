const icon = (path: string) => () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={path} />
  </svg>
);
export const SoundOn = icon('M4 9.5v5h4l5 4v-13l-5 4zM16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11');
export const SoundOff = icon('M4 9.5v5h4l5 4v-13l-5 4zM17 9.5l5 5M22 9.5l-5 5');
export const Lock = icon('M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3');
export const Close = icon('M6 6l12 12M18 6L6 18');
export const Help = icon('M8.5 9a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.1-1.5 2.3M12 18.5v.1');
export const Enlarge = icon('M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7');

export const Ball = ({ empty = false }: { empty?: boolean }) => (
  <svg viewBox="0 0 24 24" className={`ball ${empty ? 'ball-empty' : ''}`} aria-hidden="true">
    <circle cx="12" cy="12" r="10" className="ball-low" />
    <path d="M2 12a10 10 0 0 1 20 0z" className="ball-top" />
    <path d="M2 12h20" className="ball-line" />
    <circle cx="12" cy="12" r="10" className="ball-line" fill="none" />
    <circle cx="12" cy="12" r="3.4" className="ball-low ball-line" />
  </svg>
);
