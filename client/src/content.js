export const TABS = [
  { id: 'gyan', name: 'Gyan', sa: 'ज्ञान' },
  { id: 'yog', name: 'Yog', sa: 'योग' },
  { id: 'charya', name: 'Charya', sa: 'चर्या' },
];

export const MODES = [
  { id: 'follow', name: 'Follow', about: 'Live it today' },
  { id: 'customise', name: 'Customise', about: 'Make it yours' },
  { id: 'track', name: 'Track', about: 'See how you grow' },
  { id: 'browse', name: 'Browse', about: 'Find what calls you' },
];

// What each page is for. The working pages replace these in Phase 3.
export const PAGES = {
  gyan: {
    follow: ['How present are you, right now?', 'Check in on your awareness and inner state, and mark how often you remembered each practice.'],
    customise: ['Choose what to carry through the day', 'Pick the awareness practices you want to remember. Two or three is plenty.'],
    track: ['How aware you stayed', 'See your check-ins and practices through the day and across the week.'],
    browse: ['Practices of awareness', 'Read how each practice is done, and add the ones that call you.'],
  },
  yog: {
    follow: ['Your sadhana for today', 'Start your sequence, close your eyes, and let the sound carry you from step to step.'],
    customise: ['Shape your own sequence', 'Arrange meditation, pranayam and bhakti, with your own breath ratio beside the ideal one.'],
    track: ['How your practice grows', 'See the sittings you completed, and how fully you kept them.'],
    browse: ['Meditations, pranayam and bhakti', 'Find ready-made practices and add them to your sequence.'],
  },
  charya: {
    follow: ['Before you act, remember', 'Keep your core rules close, and mark how fully you lived each one.'],
    customise: ['Choose the conduct you live by', 'Follow a ready-made Charya such as Samay, or write your own rules.'],
    track: ['How you kept your conduct', 'See each rule by level, day by day.'],
    browse: ['Ready-made conduct', 'Look through the sets of rules you can follow.'],
  },
};
