// The names of all the sounds: three designs of each practice, and everything that can play behind one.
export const DESIGNS = {
  nadi: [
    ['Moon, sun and the still point', 'Left is a midnight raga, right a morning raga. In the hold both fall silent, and you hear what sounds within.'],
    ['Two voices', 'A singer rises on the left, a bowed string on the right. One long line, no steps.'],
    ['Piano and veena', 'Left is a piano, right is a veena. A frame drum keeps every second.'],
  ],
  matrika: [
    ['The breathing hall', 'Men and women breathe one vowel with you.'],
    ['The body of letters', 'Aa as you breathe in, the sixteen vowels in the hold, Haa as you let go.'],
    ['Veena in the temple', 'A slow veena over a drum, a cello answers.'],
  ],
  even: [
    ['Flute tide', 'A flute rises with you and comes down with you.'],
    ['Cello', 'One bow, up and down, dark and close.'],
    ['Piano waves', 'Two seas of piano, one in, one out.'],
  ],
  custom: [
    ['Harp and flute', 'Bright and open, in any ratio.'],
    ['One singer', 'A single voice climbs and sinks with you.'],
    ['Glass', 'Glass bells over open fifths, one for each second.'],
  ],
  bhastrika: [
    ['The smith', 'A great drum, and a fire that grows.'],
    ['The crowd', 'A hall of men breathes out with you, without a word.'],
    ['Veena and tabla', 'A driving riff. A player joins as you go on.'],
  ],
  kapalbhati: [
    ['Shining strings', 'Each push rings one more string.'],
    ['The choir', 'Each push opens the choir for a moment.'],
    ['Piano and hands', 'A turning piano with a frame drum.'],
  ],
  naag: [
    ['The reed', 'A snake of sound goes up the spine and down.'],
    ['The bow', 'A bowed string climbs, a hall opens above it.'],
    ['Santoor run', 'A run up, a run down, tabla under it.'],
  ],
  pranoday: [
    ['Sunrise horns', 'The floor falls away, then the sun comes up.'],
    ['The singer', 'A voice falls with the breath and rises by itself.'],
    ['Piano dawn', 'Notes pour out, and come back up.'],
  ],
  own: [
    ['Drum and harp', 'Follows any speed.'],
    ['The crowd', 'Voices on every breath out.'],
    ['Veena and tabla', 'A riff at your own speed.'],
  ],
  tide: [
    ['Warm swells', 'They come when they like, and leave a gap.'],
    ['Evening cello', 'A cello says little, and waits.'],
    ['Dawn organ', 'Open pipes, and a few drops of piano.'],
  ],
  jyoti: [
    ['Lullaby', 'One voice that never flickers, with a harp.'],
    ['Glass light', 'A singer far away, small bells near you.'],
    ['Piano by a lamp', 'A turning piano, and a cello every other line.'],
  ],
  sky: [
    ['The walls go out', 'It begins small in the chest and becomes wide.'],
    ['Stars', 'Wide open air with glass far away on every side.'],
    ['One bird', 'A cello over an empty land, a string now and then.'],
  ],
  sumiran: [
    ['The unstruck sound', 'It has no beat and no beginning.'],
    ['Inside the chest', 'Close, dark and steady.'],
    ['The hum', 'Lips closed, one endless hum.'],
  ],
  light: [
    ['Bowls that open', 'Each bowl opens into voices.'],
    ['Choir of light', 'Women over a great bowl, glass on top.'],
    ['Slow piano', 'Few notes, much room, a flute.'],
  ],
  within: [
    ['Great voices', 'One world after another, and far lights.'],
    ['Veena in space', 'A lone veena, a gong, and no floor.'],
    ['The heart of it', 'A slow heart under an endless Om.'],
  ],
  yoga: [
    ['Walking harp', 'A pulse, a turning harp, a flute.'],
    ['Veena and drum', 'Earthy and strong, for a warm body.'],
    ['Flowing piano', 'Piano that never stops, a cello above it.'],
  ],
  ritual: [
    ['The great Om', 'A bowl is struck and a hall hums from it.'],
    ['Temple', 'Bells, low voices and a slow drum.'],
    ['Veena by the fire', 'A slow veena over a deep glow.'],
  ],
  bhajan: [
    ['Harmonium sway', 'Six beats, santoor, and hands that join.'],
    ['Piano and cello', 'Tender and close, eight slow beats.'],
    ['Village evening', 'Harmonium, tabla, veena and a flute that sings.'],
  ],
  timer: [
    ['Quiet harp', 'It keeps you company.'],
    ['Quiet piano', 'A few notes, much room.'],
    ['Light steps', 'Veena and brushes, to keep you moving.'],
  ],
};
// The pieces a sitting is made of can also play behind any other practice.
const pieces = (of, ids) => ids.flatMap((id) => DESIGNS[id].map(([name, about], n) => ({ id: `${id}.${n}`, name, about, of })));
const under = (of, all) => Object.entries(all).map(([id, name]) => ({ id, name, of }));
export const BEDS = [
  ...under('Calm loops', { water: 'Still water', flute: 'Evening flute', santoor: 'Soft santoor', keys: 'Slow keys', bowls: 'Singing bowls', om: 'Om', tanpura: 'Tanpura' }),
  ...pieces('Still and inward', ['tide', 'jyoti', 'light']),
  ...pieces('Wide and deep', ['sky', 'within', 'sumiran']),
  ...pieces('Sacred', ['ritual', 'bhajan']),
  ...pieces('Moving', ['yoga', 'timer']),
  ...under('Deep tones', { heart: 'Heart', choir: 'Deep choir', great: 'Great bowls', strings: 'Long strings', bees: 'Bees', drone: 'Soft drone', hum: 'Deep hum' }),
  ...under('Places', { ocean: 'Ocean', river: 'River', rain: 'Rain', storm: 'Far storm', forest: 'Forest dawn', night: 'Village night', fire: 'Sacred fire', gusts: 'Mountain wind', cave: 'Cave', wind: 'Soft wind' }),
];
export const GROUPS = [...new Set(BEDS.map((b) => b.of))];
export const bedNamed = (id) => BEDS.find((b) => b.id === id);
