// Dharanas that are a world of their own: sound, figure and, if wished, a guiding voice are composed together, and all of it
// stretches to the time a person has. What is inside them is kept on the server (server/journeys.js). Here is only what
// planning a day needs: the fewest minutes, the fewest with the voice, the most, and the usual.
export const JOURNEYS = {
  poojan: { least: 6, told: 13, most: 40, usual: 13 },
  darshan: { least: 4, told: 7, most: 40, usual: 8 },
  udaya: { least: 10, told: 19, most: 60, usual: 21 },
  shuddhi: { least: 7, told: 16, most: 45, usual: 16 },
  nyas: { least: 6, told: 7, most: 45, usual: 15 },
};
export const isJourney = (id) => Object.hasOwn(JOURNEYS, id);
// Where there is a voice it guides, until someone chooses the sound alone. A part made before that choice existed, and too short
// for the words, keeps its length and its sound.
export const guided = (st) => st.told ?? st.sec >= JOURNEYS[st.journey].told * 60;
export const leastOf = (st) => JOURNEYS[st.journey][guided(st) ? 'told' : 'least'];
// Whole minutes, never less than its words need.
export const fitJourney = (st) => ({ ...st, sec: Math.min(JOURNEYS[st.journey].most, Math.max(leastOf(st), Math.round((st.sec || 0) / 60))) * 60 });
