const PATHS = {
  gyan: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  yog: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5.200" /><circle cx="12" cy="12" r="1.400" /></>,
  charya: <><path d="M12 3.500 21.500 20h-19z" /><path d="M12 11l3.600 6.200H8.400z" /></>,
  you: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.500-4 4.500-6 8-6s6.500 2 8 6" /></>,
  play: <path d="M7 4.500v15l12-7.500z" fill="currentColor" />,
  pause: <path d="M8 5v14M16 5v14" strokeWidth="3.500" />,
  back15: <><path d="M4 5v5h5" /><path d="M4.600 10A8 8 0 1 1 4 13.500" /></>,
  fwd15: <><path d="M20 5v5h-5" /><path d="M19.400 10a8 8 0 1 0 .6 3.500" /></>,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="M5 12.500l4.500 4.500L19 7.500" />,
  up: <path d="M6 14.500l6-6 6 6" />,
  down: <path d="M6 9.500l6 6 6-6" />,
  next: <path d="M5 12h14M13 6l6 6-6 6" />,
  prev: <path d="M19 12H5M11 6l-6 6 6 6" />,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400" /></>,
  moon: <path d="M20 14.500A8.500 8.500 0 1 1 9.500 4 6.800 6.800 0 0 0 20 14.500z" />,
  pin: <><path d="M9 3h6l-1 6 3.500 4h-11L10 9z" /><path d="M12 13v8" /></>,
};
export default function Icon({ name }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">{PATHS[name]}</svg>;
}
