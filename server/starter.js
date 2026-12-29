// A small first library, so the site is useful before anyone uploads. Written for Trikalay.
// It is planted once. After that it belongs to the admins, who can change or delete it.
import mongoose from 'mongoose';
import { missing } from './journeys.js';
import { Item, SAMAYAN, cleanItem } from './library.js';

const Setting = mongoose.model('Setting', new mongoose.Schema({ _id: String, at: Date }));

const reading = (title, sa, topic, summary, live, sections) => ({
  area: 'gyan', type: 'reading', title, sa, topic, summary, by: 'Trikalay', body: { live, sections: sections.map(([t, text]) => ({ title: t, text })) },
});
const practice = (title, sa, topic, summary, body) => ({ area: 'yog', type: 'practice', title, sa, topic, summary, by: 'Trikalay', body });
const conduct = (title, topic, summary, rules) => ({
  area: 'charya', type: 'conduct', title, topic, summary, by: 'Trikalay', body: { rules: rules.map(([name, text, ask], i) => ({ id: String(i + 1), name, text, ask })) },
});

const CARE = 'Keep the breath soft. If you feel dizzy, strained or short of breath, let the count go and breathe normally. If you are pregnant, or live with a heart, lung, blood pressure or other health condition, ask your doctor or teacher first, and leave out the hold.';

export const STARTER = [
  reading('What is Trika?', 'त्रिक', 'First steps', 'One word that holds the whole path.', 'Whatever I meet today is not outside consciousness.', [
    ['Three, and one', 'Trika means threefold. It is a name for a stream of Shaiva teaching that flowered in Kashmir about a thousand years ago.\n\nThe three are often named Shiva, Shakti and Nara: the still awareness, its living power, and the person who feels small and separate. Trika says these are not three things. They are one consciousness, seen from three places.'],
    ['Why this matters on an ordinary day', 'If consciousness is only in the temple, then the rest of your day is a waste of time. If it is everywhere, then the queue, the argument and the cup of tea are all doors.\n\nSo the path does not ask you to leave your life. It asks you to stop sleepwalking through it.'],
    ['How it is lived', 'Gyan is seeing it. Yog is returning to it, again and again. Charya is letting it show in what you do.\n\nOne without the others stays thin. You can know every verse and still shout at your mother. You can sit for an hour and never ask who is sitting. Take a little of all three.'],
  ]),
  reading('The gap between two breaths', 'मध्य', 'First steps', 'A practice from the Vijnana Bhairava that needs no time of its own.', 'I notice the small pause where one breath ends and the next begins.', [
    ['The door you pass all day', 'The Vijnana Bhairava is a conversation. The Goddess asks who Bhairava really is, and the answer comes as more than a hundred ways to find out for yourself.\n\nOne of the first is almost too simple. The breath goes out, and before it comes in there is a turn. It comes in, and before it goes out there is a turn. Rest your attention there.'],
    ['Do not make it longer', 'The common mistake is to hold the breath so that the gap grows. Leave the breath alone. You are not making the pause, you are noticing it.\n\nA single clear moment is enough. Then you will forget. Then you will remember, and that remembering is the practice.'],
    ['Where to try it', 'At a red light. While the kettle boils. In the second before you answer a message that made you angry.\n\nChoose one of these for today. Only one.'],
  ]),
  reading('Discipline is not a cage', 'नियम', 'First steps', 'Why a promise kept makes you lighter, not smaller.', 'I keep one small promise to myself today.', [
    ['Who is choosing?', 'The hand reaches for the phone before you decide to. The sharp word is out before you hear it. Much of a day is not chosen, it is repeated.\n\nThat is the cage. A rule you choose is a door in its wall.'],
    ['Small enough to keep', 'A large promise breaks on the first tired evening, and then you learn that your word means little. A small one, kept daily, teaches the opposite.\n\nTwo minutes of sitting that you truly do is worth more than an hour you plan.'],
    ['When you slip', 'You will. A slip tells you where you fell asleep, and that is useful. Write it down, see what came just before it, and begin again. Do not make the same mistake twice with open eyes. New ones are welcome.'],
  ]),

  practice('Watching the breath', 'श्वास दर्शन', 'Begin here', 'Sit, breathe as you are, and notice.', {
    kind: 'dhyan', sec: 600, fig: 'tide', care: '',
    how: ['Sit with your back easy and upright. A chair is fine.', 'Let the breath move on its own. Do not improve it.', 'Notice where one breath ends and the next has not begun.', 'When you find yourself thinking, return without a word of blame.'],
  }),
  practice('Even breath', 'सम वृत्ति', 'Begin here', 'Four counts in, four counts out. A calm way to arrive.', {
    kind: 'pranayam', breath: { ratio: [4, 0, 4], rounds: 24, alternate: false }, care: 'Breathe softly through the nose. If the count feels tight, let it go and breathe normally.',
    how: ['Breathe in through both nostrils for four counts.', 'Breathe out for four counts.', 'Keep the sound of the breath so soft that only you can hear it.'],
  }),
  practice('Nadi Shodhan', 'नाडी शोधन', 'Pranayam', 'Alternate nostril breath, in 1 : 4 : 2.', {
    kind: 'pranayam', breath: { ratio: [4, 16, 8], rounds: 12, alternate: true }, care: CARE,
    how: ['Close the right nostril and breathe in through the left.', 'Hold gently, without force.', 'Close the left nostril and breathe out through the right.', 'Next round, begin from the other side.'],
  }),
  practice('Light in the heart', 'ज्योति धारणा', 'Dharana', 'A quiet visualisation of a steady flame.', {
    kind: 'dhyan', sec: 900, fig: 'jyoti', care: '',
    how: ['Close your eyes and feel the centre of the chest.', 'See a small flame there, steady, as if in a room with no wind.', 'With each breath in it grows clearer. With each breath out it stays.', 'At the end let the picture go, and stay with what was seeing it.'],
  }),

  conduct('Free from the scroll', 'Everyday', 'Take your attention back from the phone.', [
    ['No phone in the first 30 minutes', 'The first part of the day is yours.', 'What did I give my first attention to?'],
    ['No doom scrolling', 'Open an app for a reason, and close it when the reason is done.', 'Why did I open it?'],
    ['Phone away while eating', 'One thing at a time.', 'Did I taste my food?'],
  ]),
  conduct('Clean food, clear mind', 'Everyday', 'Eat in a way that leaves you light.', [
    ['No junk food', 'Eat what your body thanks you for later.', 'How did I feel an hour after eating?'],
    ['Stop before I am full', 'Leave a little room.', 'Did I eat from hunger or from habit?'],
    ['A moment before the first bite', 'One breath of thanks.', 'Did I pause?'],
  ]),
  conduct('Gentle speech', 'Everyday', 'Let words help or let them rest.', [
    ['No harsh words', 'Say hard things softly.', 'Did anything I said hurt someone?'],
    ['No talk behind someone’s back', 'Say only what you could say in front of them.', 'Would I say it with them here?'],
    ['Speak what is true', 'When the truth is hard, silence is allowed.', 'Did I bend anything today?'],
  ]),
];

// Ready-made practices that came later. They are planted once too, also where the first library already stands.
const FORCE = 'Sit on an empty stomach. Stop at once if you feel dizzy, breathless or in pain, and breathe normally. Leave this out if you are pregnant, or live with a heart condition, high blood pressure, epilepsy, a hernia, or have had surgery lately, unless your doctor and teacher agree.';
export const LATER = [
  practice('Matra-baddha', 'मात्रा बद्ध', 'Pranayam', 'The breath bound by count. Both nostrils together, in 1 : 4 : 2.', {
    kind: 'pranayam', breath: { ratio: [4, 16, 8], rounds: 2, alternate: false }, care: CARE,
    how: ['Breathe in through both nostrils for your count.', 'Hold gently for four times as long.', 'Breathe out through both nostrils for twice as long.', 'Let the hold grow slowly, with your teacher.'],
  }),
  practice('Kapalbhati', 'कपालभाति', 'Pranayam', 'Only the breath out is work. The breath in comes by itself.', {
    kind: 'pranayam', fast: { way: 'kapalbhati', in: 0, out: 0.5, reps: 30, rounds: 3, rest: 30 }, care: FORCE,
    how: ['Sit with your back upright and your shoulders still.', 'Throw the breath out through the nose with a quick push of the belly.', 'Let the belly go, and the breath comes in by itself.', 'After each round, rest and breathe as you like.'],
  }),
  practice('Bhastrika', 'भस्त्रिका', 'Pranayam', 'Like the bellows of a smith: full force in, full force out.', {
    kind: 'pranayam', fast: { way: 'bhastrika', in: 0.5, out: 0.5, reps: 20, rounds: 3, rest: 60 }, care: FORCE,
    how: ['Sit with your back upright.', 'Breathe in through the nose with full force, and fill the lungs.', 'Breathe out through the nose with the same force, and empty them.', 'After each round, rest and breathe as you like.'],
  }),
  practice('Naag Swas', 'नाग श्वास', 'Pranayam', 'The hands rise and come down with a full, strong breath.', {
    kind: 'pranayam', fast: { way: 'naag', in: 3, out: 3, reps: 10, rounds: 3, rest: 30 }, care: FORCE,
    how: ['Hold your fists beside your shoulders.', 'Breathe in with full force as the hands go straight up and open.', 'Breathe out with full force as they come down into fists again.', 'After each round, rest and breathe as you like.'],
  }),
  practice('Pranoday', 'प्राणोदय', 'Pranayam', 'Lean and empty the whole belly, then rise as the breath returns.', {
    kind: 'pranayam', fast: { way: 'pranoday', in: 2, out: 3, reps: 10, rounds: 3, rest: 30 }, care: FORCE,
    how: ['Stand with your hands on your waist.', 'Lean forward with a straight back and force all the air out, until the belly draws in.', 'Rise up slowly. The breath comes in by itself.', 'After each round, rest and breathe as you like.'],
  }),
  practice('Naam Sumiran', 'नाम सुमिरन', 'Dharana', 'One name, always there. Nobody says it, and it never stops.', {
    kind: 'dhyan', sec: 1200, fig: 'sumiran', care: '',
    how: ['Choose one name, only one. When you make this yours, you can write it as you like.', 'Sit easily and close your eyes when you wish.', 'Do not say the name, do not count it, and do not join it to the breath.', 'It is already going on. Only listen, until the one who listens is also the name.'],
  }),
  practice('The body as open sky', 'आकाश धारणा', 'Dharana', 'Inside and outside become one open space.', {
    kind: 'dhyan', sec: 900, fig: 'sky', care: '',
    how: ['Sit still and feel the edge of your body, the skin.', 'Feel the space inside it, as wide as the space outside.', 'Let the edge grow thin, until it no longer divides the two.', 'Rest as that one open sky.'],
  }),
];
const FIGURED = [['Watching the breath', 'tide'], ['Light in the heart', 'jyoti']];
export async function plantLater() {
  try {
    await Setting.create({ _id: 'ready-made', at: new Date() });
  } catch (err) {
    if (err.code === 11000) return;
    throw err;
  }
  try {
    for (const [title, fig] of FIGURED) await Item.updateOne({ addedBy: 'trikalay', title, 'body.fig': { $exists: false } }, { $set: { 'body.fig': fig } });
    // One that an admin has already written under the same name is theirs, and stays the only one.
    const have = new Set((await Item.find({ area: 'yog' }).lean()).map((x) => x.title.trim().toLowerCase()));
    await Item.insertMany(LATER.filter((x) => !have.has(x.title.toLowerCase())).map((x, i) => ({ ...cleanItem({ ...x, live: true, order: 20 + i }), addedBy: 'trikalay' })));
  } catch (err) {
    await Setting.deleteOne({ _id: 'ready-made' });
    throw err;
  }
}

// The first library had one Nadi Shodhan in 1 : 1 : 2. It is 1 : 4 : 2 now, like every Nadi Shodhan.
// Only that item is touched, once, and only while it is still as it was planted.
const FIRST = { addedBy: 'trikalay', title: 'Nadi Shodhan, first ratio', summary: 'Alternate nostril breath with a very short hold.' };
export async function evenFirstRatio() {
  const x = await Item.findOne(FIRST).lean();
  if (x?.body?.breath?.ratio?.join() !== '4,4,8') return;
  const now = STARTER.find((s) => s.title === 'Nadi Shodhan');
  await Item.updateOne({ _id: x._id, updatedAt: x.updatedAt }, { $set: { title: now.title, summary: now.summary, 'body.breath.ratio': now.body.breath.ratio } });
}

export async function plantStarter() {
  if (await Setting.exists({ _id: 'starter' })) return void (await evenFirstRatio());
  // The mark is made first, so two servers starting together cannot plant it twice.
  try {
    await Setting.create({ _id: 'starter', at: new Date() });
  } catch (err) {
    if (err.code === 11000) return;
    throw err;
  }
  try {
    await Item.insertMany(STARTER.map((x, i) => ({ ...cleanItem({ ...x, live: true, order: i + 1 }), addedBy: 'trikalay' })));
  } catch (err) {
    await Setting.deleteOne({ _id: 'starter' });
    throw err;
  }
}

// Meditation and visualisation became one kind, Dharana. Only what we planted, and nobody has renamed since, follows.
const RENAMED = { 'ज्योति ध्यान': 'ज्योति धारणा', 'आकाश ध्यान': 'आकाश धारणा' };
export async function nameDharana() {
  await Item.updateMany({ area: 'yog', 'body.kind': 'visual' }, { $set: { 'body.kind': 'dhyan' } });
  await Item.updateMany({ addedBy: 'trikalay', area: 'yog', topic: 'Dhyan' }, { $set: { topic: 'Dharana' } });
  for (const [was, sa] of Object.entries(RENAMED)) await Item.updateMany({ addedBy: 'trikalay', sa: was }, { $set: { sa } });
}

// Matra is the count, and Matra-baddha the breath bound by it. It was first written with the word for the letters.
export async function nameMatra() {
  await Item.updateMany({ area: 'yog', title: 'Matrika-baddha' }, { $set: { title: 'Matra-baddha' } });
  await Item.updateMany({ area: 'yog', sa: 'मातृका बद्ध' }, { $set: { sa: 'मात्रा बद्ध' } });
}

// Dharanas that are a world of their own, for S-Turn Samayans. They are planted once, as soon as their files are on the server.
const MORNING = 'Do it right after waking, sitting with your back upright. Come back slowly before you stand up. If a breath or a pause is too long for you, breathe as your body wants.';
const SEATED = 'Sit with your back upright. Come back slowly before you stand up. If a breath or a chant is too long for you, breathe as your body wants.';
export const JOURNEY_ITEMS = [
  practice('Guru Poojan', 'गुरु पूजन', 'Dharana', 'The guru in the lotus above your crown, and all of you given to him, until everything dissolves in consciousness.', {
    kind: 'dhyan', journey: 'poojan', sec: 780, voiced: true, care: MORNING,
    how: ['Choose your minutes, sit, and close your eyes. The sound tells you where you are.', 'A small bell opens each part. A tone that climbs, with a bowl answering from above, means that what you gave is received.', 'At the end every sound moves away. Stay with what is left.'],
  }),
  practice('Shakti Darshan', 'शक्ति दर्शन', 'Dharana', 'The breath through the crown becomes light, coils at the seat, and opens into everything.', {
    kind: 'dhyan', journey: 'darshan', sec: 480, voiced: true, care: MORNING,
    how: ['Choose your minutes, sit, and close your eyes.', 'Between two bells nothing asks you to breathe in or out. Your own breath leads.', 'When the flute climbs and three bells ring, return and open your eyes slowly.'],
  }),
  practice('Udaya Dhyan', 'उदय ध्यान', 'Dharana', 'Guru Poojan, and out of its stillness Shakti Darshan, as one unbroken practice.', {
    kind: 'dhyan', journey: 'udaya', sec: 1260, voiced: true, care: MORNING,
    how: ['Choose your minutes, sit, and close your eyes.', 'First comes Guru Poojan. When all of it has dissolved, stay.', 'Out of that stillness the opening at the crown is found, and Shakti Darshan begins by itself.', 'When the flute climbs and three bells ring, return and open your eyes slowly.'],
  }),
  practice('Bhootshuddhi', 'भूतशुद्धि', 'Dharana', 'The five elements of your body melt, one into the next, back to the one who sees. Then they are born again, pure.', {
    kind: 'dhyan', journey: 'shuddhi', sec: 960, voiced: true, care: SEATED,
    how: ['Choose your minutes, sit, and close your eyes.', 'Earth is under you, water around the hips, fire in the chest, air around the head, akash above. Each has its own note.', 'When a bija is chanted and the note climbs, that element has melted into the finer one.', 'When only one fine line is left, rest as the one who sees. Then the elements are born again.'],
  }),
  practice('Matrika Nyas', 'मातृका न्यास', 'Dharana', 'Fifty aksharas, each placed in one part of the body by your own voice.', {
    kind: 'dhyan', journey: 'nyas', sec: 900, voiced: true, care: SEATED,
    how: ['Choose your minutes, sit, and close your eyes. More minutes give each akshara more time.', 'A touch tells you where. Take your attention there.', 'The akshara is called once. Breathe in, and chant it yourself on the open tone, until it hums in that part.', 'At the end all fifty wake together. Stay as the one who hears them.'],
  }),
];
// They came one after the other, and each group is planted once.
const PLANTED = [['journeys', ['poojan', 'darshan', 'udaya']], ['journeys.bodies', ['shuddhi', 'nyas']]];
export async function plantJourneys() {
  for (const [name, ids] of PLANTED) await plantGroup(name, ids);
  await wakeNaag();
  await wakeNaam();
  await voiceNaam();
}
async function plantGroup(name, ids) {
  if (mongoose.connection.readyState !== 1 || (await missing(ids[0])).length) return;
  try {
    await Setting.create({ _id: name, at: new Date() });
  } catch (err) {
    if (err.code === 11000) return;
    throw err;
  }
  try {
    const last = await Item.findOne({ area: 'yog', gone: null, place: { $gt: 0 } }).sort({ place: -1 }).lean();
    const items = JOURNEY_ITEMS.map((x, i) => ({ ...x, order: 40 + i })).filter((x) => ids.includes(x.body.journey));
    await Item.insertMany(items.map((x, i) => ({ ...cleanItem({ ...x, groups: [SAMAYAN], live: true }), place: (last?.place || 0) + 1 + i, addedBy: 'trikalay' })));
  } catch (err) {
    await Setting.deleteOne({ _id: name });
    throw err;
  }
}

// Naag Swas had been here as a fast breath like the others. As soon as its own files are on the server it becomes a world of its
// own: once, and only the one that we planted. What people had already added follows it (`renewed`).
export const NAAG = {
  summary: 'Two snakes rise and come down with your breath. Full force in, full force out, and then a deep rest.',
  body: { fast: { way: 'naag', in: 1, out: 1, reps: 30, rounds: 3, rest: 30 }, world: 'naag', voiced: true },
  how: [
    'Sit upright. Close the throat lightly, so that the breath hisses like a snake, and take three deep breaths.',
    'Fold your arms, with a fist beside each shoulder.',
    'Breathe in with full force as the hands rise and the fists open. Breathe out with full force as they come down and close.',
    'After each round lay your palms open in your lap, close your eyes and only feel.',
    'Before the next round, one long breath in, and let it go with a smile.',
  ],
};
async function wakeNaag() {
  if (mongoose.connection.readyState !== 1 || (await missing('naag')).length) return;
  const _id = 'journeys.naag';
  if (await Setting.exists({ _id })) return;
  const { summary, how, body } = NAAG;
  const done = await Item.updateOne(
    { addedBy: 'trikalay', title: 'Naag Swas', gone: null, 'body.fast.way': 'naag', 'body.world': { $exists: false } },
    { $set: { summary, 'body.how': how, 'body.fast': body.fast, 'body.world': body.world, 'body.voiced': body.voiced }, $unset: { 'body.sound': 1, 'body.bed': 1 } },
  );
  if (done.modifiedCount) await Setting.create({ _id, at: new Date() });
}

// Naam Sumiran, in the same way. Its sound and figure are for everyone. The voice in it is for
// S-Turn Samayans.
export const NAAM = {
  summary: 'One name, made of itself without end. You fall into it, until the one who listens is also the name.',
  body: { journey: 'sumiran', sec: 1200, voiced: SAMAYAN },
  how: [
    'Choose one name, only one, and your minutes. Sit easily and close your eyes when you wish.',
    'Let the name begin in your mind by itself. Do not say it, do not count it, and do not join it to the breath. Only listen.',
    'When all sound turns dull and slides to one side, a thought has taken you. Three warm notes mean that you are home again.',
    'At the end let the name go, take a deep breath, and move your fingers a little before you open your eyes.',
  ],
};
async function wakeNaam() {
  if (mongoose.connection.readyState !== 1 || (await missing('sumiran')).length) return;
  const _id = 'journeys.naam';
  if (await Setting.exists({ _id })) return;
  const { summary, how, body } = NAAM;
  const done = await Item.updateOne(
    { addedBy: 'trikalay', title: 'Naam Sumiran', gone: null, 'body.fig': 'sumiran', 'body.journey': { $exists: false }, 'body.audio': { $exists: false } },
    { $set: { summary, 'body.how': how, 'body.journey': body.journey, 'body.sec': body.sec, 'body.voiced': body.voiced }, $unset: Object.fromEntries(['fig', 'sound', 'bed', 'music', 'sets', 'rest'].map((k) => [`body.${k}`, 1])) },
  );
  if (done.modifiedCount) await Setting.create({ _id, at: new Date() });
}
// It first came with the voice for admins only. It is opened once, and what an admin chooses in Browse after that stays.
async function voiceNaam() {
  if (mongoose.connection.readyState !== 1) return;
  const _id = 'journeys.naam.voice';
  if (await Setting.exists({ _id })) return;
  const done = await Item.updateOne({ addedBy: 'trikalay', gone: null, 'body.journey': 'sumiran' }, { $set: { 'body.voiced': NAAM.body.voiced } });
  if (done.matchedCount) await Setting.create({ _id, at: new Date() });
}
