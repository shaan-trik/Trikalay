import { make } from './made.js';

onmessage = ({ data: { id, ...job } }) => {
  const made = make(job);
  postMessage({ id, made }, [made.buffer]);
};
