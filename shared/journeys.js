// Dharanas that are a world of their own: sound, figure and, if wished, a guiding voice are composed together, and all of it
// stretches to the time a person has. What is inside them is kept on the server (server/journeys.js). Here is only what
// planning a day needs: the fewest minutes, the fewest with the voice, the most, and the usual.
export const JOURNEYS = {
  poojan: { least: 6, told: 13, most: 40, usual: 13 },
  darshan: { least: 4, told: 7, most: 40, usual: 8 },
  udaya: { least: 10, told: 19, most: 60, usual: 21 },
};
export const isJourney = (id) => Object.hasOwn(JOURNEYS, id);
export const leastOf = (st) => JOURNEYS[st.journey][st.told ? 'told' : 'least'];
// Whole minutes, never less than its words need.
export const fitJourney = (st) => ({ ...st, sec: Math.min(JOURNEYS[st.journey].most, Math.max(leastOf(st), Math.round((st.sec || 0) / 60))) * 60 });
