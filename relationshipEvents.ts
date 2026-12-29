import { sfx } from './audio';
import { addLog } from './engine';
import { buildArrestPipelinePopup } from './justiceEvents';
import { CharacterState, PopupRequest } from './types';
import { clamp, npcAgeOf, pick, pronounOf, rand, uid } from './utils';

type MutateFn = (
  fn: (draft: CharacterState) => void,
  popups?: PopupRequest[],
  confetti?: boolean,
) => void;

const QUALITY_ACTIVITIES = [
  'go grab lunch',
  'watch a movie together',
  'go for a hike',
  'catch up over coffee',
  'visit the museum',
];

const SPAT_TOPICS = [
  'whose turn it is to do the dishes',
  'who gets the front seat',
  'who broke the living room lamp',
  'who stole the last slice of pizza',
  'who controls the TV remote',
];

const STEPPARENT_ACTS = [
  'grounded you for no reason',
  'threw away your favorite comic books',
  'insulted your hobby at dinner',
  'blamed you for a mess they made',
];

const CHILD_TROUBLE = [
  'refused to eat their vegetables',
  'drew on the living room wall with permanent marker',
  'lied about finishing their homework',
  'got caught sneaking out past curfew',
  'started a food fight at school',
];

const COMPLIMENTS = ['the best parent ever', 'super cool', 'awesome'];

/**
 * Relationship & Family Conflict Events:
 * 1. 🕰 Quality Time
 * 2. 🗣 Spat (Sibling Feud)
 * 3. 😡 Evil Stepparents
 * 4. 😧 Behavior (Parenting Child ages 3-17 with exact taglines)
 */
export function rollYearlyRelationshipEventPopup(
  s: CharacterState,
  onMutate: MutateFn,
): PopupRequest | null {
  if (s.jailYears > 0) return null;

  // 1. 😧 Child Behavior (ages 3–17)
  const kids = s.people.filter((p) => p.role === 'Child' && npcAgeOf(p, s.age) >= 3 && npcAgeOf(p, s.age) <= 17);
  if (kids.length > 0 && Math.random() < 0.25) {
    const child = pick(kids);
    const pr = pronounOf(child.gender);
    const fn = child.name.split(' ')[0];
    const trouble = pick(CHILD_TROUBLE).replace(/\btheir\b/g, pr.pos);
    return {
      id: uid('rel_cbeh'),
      kicker: 'Parenting',
      title: '😧 Behavior',
      body: `Your child, ${fn}, ${trouble}.\nWhat will you do?`,
      buttons: [
        {
          label: 'Do nothing',
          variant: 'secondary',
          onClick: () =>
            onMutate((d) => {
              const t = d.people.find((p) => p.id === child.id);
              if (t) {
                t.rel = clamp(t.rel + 5);
                t.discipline = clamp((t.discipline ?? 50) - 10);
              }
              addLog(d, `My child, ${fn}, ${trouble}. I chose to do nothing.`);
            }),
        },
        {
          label: `Ground/Spank ${pr.obj}`,
          variant: 'secondary',
          onClick: () => {
            const days = rand(3, 14);
            const rebels = Math.random() < 0.25;
            onMutate(
              (d) => {
                const t = d.people.find((p) => p.id === child.id);
                if (t) {
                  t.rel = clamp(t.rel - (rebels ? 35 : rand(15, 25)));
                  t.discipline = clamp((t.discipline ?? 50) + (rebels ? -5 : 14));
                }
                if (rebels) d.happiness = clamp(d.happiness - 10);
                addLog(
                  d,
                  rebels
                    ? `I grounded ${fn} for ${days} days, and ${pr.sub} rebelled and ran off briefly!`
                    : `I grounded ${fn} for ${days} days.`,
                  rebels ? 'bad' : 'normal',
                );
              },
              [
                {
                  id: uid('cb_gr'),
                  kicker: "You're grounded",
                  title: rebels ? 'Rebellion!' : 'Grounded',
                  tone: rebels ? 'bad' : 'default',
                  body: rebels
                    ? `You grounded ${fn} for ${days} days, and ${pr.sub} stormed out of the house briefly!`
                    : `You grounded your child for ${days} days!`,
                  dismissLabel: 'OK',
                },
              ],
            );
          },
        },
        {
          label: `Have a talk with ${pr.obj}`,
          variant: 'primary',
          onClick: () => {
            const disc = child.discipline ?? 50;
            const successOdds = clamp(Math.round(58 + (child.rel - 50) * 0.25 + (disc - 50) * 0.2), 35, 80) / 100;
            const ok = Math.random() < successOdds;
            const openTag = pick([
              'My dear child',
              "Let's chat/talk",
              'We gotta/need to talk',
              "Next time I won't be so nice",
              'Who do you think you are',
              'This is a warning',
              'This ends now',
              'Silly child',
            ]);
            const resultTag = ok
              ? pick(['Oh heck yeah', 'How nice', 'Careful now ;)'])
              : pick(['Oh hell no', 'You try to be nice...', 'Now we have a real problem', 'Losing my cool', 'Hard to swallow']);
            const outcomeLine = ok
              ? pick([
                  `${pr.Sub} apologized for ${pr.pos} actions.`,
                  `${pr.Sub} told you that ${pr.sub} loves you.`,
                  `${pr.Sub} called you ${pick(COMPLIMENTS)}.`,
                ])
              : `${pr.Sub} ignored you and talked back.`;

            onMutate(
              (d) => {
                const t = d.people.find((p) => p.id === child.id);
                if (t) {
                  t.rel = clamp(t.rel + (ok ? rand(15, 25) : -10));
                  if (ok) t.stats.Smarts = clamp(t.stats.Smarts + 4);
                }
                d.happiness = clamp(d.happiness + (ok ? 10 : -5));
                addLog(d, `I had a talk with ${fn} about ${pr.pos} behavior. ${outcomeLine}`, ok ? 'normal' : 'bad');
              },
              [
                {
                  id: uid('cb_tk'),
                  kicker: `${openTag} · ${resultTag}`,
                  title: ok ? 'Good Talk!' : 'Talk Failed',
                  tone: ok ? 'good' : 'bad',
                  body: `You had a talk with your child about ${pr.pos} behavior. (${outcomeLine})`,
                  dismissLabel: 'OK',
                },
              ],
            );
          },
        },
        {
          label: `Yell at ${pr.obj}`,
          variant: 'danger',
          onClick: () => {
            const yellTag = pick(['Stupid child', 'Take that']);
            const react = pick([
              `${pr.Sub} called you an insult under ${pr.pos} breath.`,
              `${pr.Sub} told you that ${pr.sub} hates you.`,
            ]);
            onMutate(
              (d) => {
                const t = d.people.find((p) => p.id === child.id);
                if (t) t.rel = clamp(t.rel - rand(30, 50));
                d.happiness = clamp(d.happiness - 10);
                addLog(d, `I yelled at ${fn}! ${react}`, 'bad');
              },
              [
                {
                  id: uid('cb_yl'),
                  kicker: yellTag,
                  title: 'Backfired!',
                  tone: 'bad',
                  body: `You yelled at your child! (${react})`,
                  dismissLabel: 'OK',
                },
              ],
            );
          },
        },
      ],
    };
  }

  // 2. 😡 Evil Stepparents
  const stepParent = s.people.find((p) => p.isStepParent && p.role !== 'Late');
  if (stepParent && s.age < 18 && Math.random() < 0.25) {
    const spPr = pronounOf(stepParent.gender);
    const sn = stepParent.name.split(' ')[0];
    const act = pick(STEPPARENT_ACTS).replace(/\bthey\b/g, spPr.sub);
    return {
      id: uid('rel_step'),
      kicker: 'Family',
      title: '😡 Evil Stepparents',
      body: `Your stepparent, ${sn}, ${act}.\nWhat will you do?`,
      buttons: [
        {
          label: 'Tell my parents',
          variant: 'primary',
          onClick: () => {
            const backed = Math.random() < 0.5;
            onMutate((d) => {
              const sp = d.people.find((p) => p.id === stepParent.id);
              const bio = d.people.find((p) => (p.role === 'Mother' || p.role === 'Father') && !p.isStepParent);
              const bioSub = bio ? pronounOf(bio.gender).sub : 'they';
              if (backed) {
                if (bio) bio.rel = clamp(bio.rel + 10);
                if (sp) sp.rel = clamp(sp.rel - 25);
                addLog(d, `I told my parent about ${sn} and ${bioSub} stood up for me!`);
              } else {
                if (bio) bio.rel = clamp(bio.rel - 15);
                d.happiness = clamp(d.happiness - 10);
                addLog(d, `I told my parent about ${sn}, and ${bioSub} sided with ${sn}!`, 'bad');
              }
            });
          },
        },
        {
          label: `Assault ${spPr.obj}`,
          variant: 'danger',
          onClick: () => {
            if (s.age >= 13 && Math.random() < 0.45) {
              onMutate(
                (d) => {
                  const sp = d.people.find((p) => p.id === stepParent.id);
                  if (sp) sp.rel = clamp(sp.rel - 50);
                  addLog(d, `I assaulted my stepparent, ${sn}!`, 'bad');
                },
                [buildArrestPipelinePopup(s, 'Assault', rand(1, 3), onMutate)],
              );
            } else {
              onMutate((d) => {
                const sp = d.people.find((p) => p.id === stepParent.id);
                if (sp) sp.rel = clamp(sp.rel - 50);
                d.happiness = clamp(d.happiness - 15);
                addLog(d, `I assaulted my stepparent, ${sn}, and got grounded harshly.`, 'bad');
              });
            }
          },
        },
        {
          label: `Have a talk with ${spPr.obj}`,
          variant: 'secondary',
          onClick: () => {
            const softened = Math.random() < 0.4;
            onMutate((d) => {
              const sp = d.people.find((p) => p.id === stepParent.id);
              if (sp) sp.rel = clamp(sp.rel + (softened ? 15 : -10));
              if (!softened) d.happiness = clamp(d.happiness - 15);
              addLog(
                d,
                softened
                  ? `I talked with ${sn} and ${spPr.sub} actually apologized.`
                  : `I tried talking with ${sn}, and ${spPr.sub} grounded me!`,
              );
            });
          },
        },
        {
          label: `Ignore ${spPr.obj}`,
          variant: 'secondary',
          onClick: () =>
            onMutate((d) => {
              d.happiness = clamp(d.happiness - 5);
              addLog(d, `I ignored my stepparent, ${sn}.`);
            }),
        },
      ],
    };
  }

  // 3. 🗣 Spat (Sibling Feud)
  const siblings = s.people.filter((p) => p.role === 'Sibling');
  if (siblings.length > 0 && s.age >= 6 && s.age <= 17 && Math.random() < 0.25) {
    const sib = pick(siblings);
    const sibPr = pronounOf(sib.gender);
    const fn = sib.name.split(' ')[0];
    const topic = pick(SPAT_TOPICS);
    return {
      id: uid('rel_spat'),
      kicker: 'Sibling Feud',
      title: '🗣 Spat',
      body: `You and your sibling, ${fn}, are feuding about ${topic}.\nWhat will you do?`,
      buttons: [
        {
          label: `Apologize to ${sibPr.obj}`,
          variant: 'primary',
          onClick: () =>
            onMutate((d) => {
              const t = d.people.find((p) => p.id === sib.id);
              if (t) t.rel = clamp(t.rel + 15);
              d.karma = clamp(d.karma + 5);
              addLog(d, `I apologized to ${fn} after our spat over ${topic}.`);
            }),
        },
        {
          label: 'Agree to disagree',
          variant: 'secondary',
          onClick: () =>
            onMutate((d) => {
              const t = d.people.find((p) => p.id === sib.id);
              if (t) t.rel = clamp(t.rel + 5);
              addLog(d, `${fn} and I agreed to disagree about ${topic}.`);
            }),
        },
        {
          label: 'Complain to parents',
          variant: 'secondary',
          onClick: () => {
            const sided = Math.random() < 0.6;
            onMutate((d) => {
              const t = d.people.find((p) => p.id === sib.id);
              if (sided) {
                if (t) t.rel = clamp(t.rel - 12);
                d.happiness = clamp(d.happiness + 6);
                addLog(d, `My parents sided with me against ${fn}!`);
              } else {
                d.happiness = clamp(d.happiness - 6);
                addLog(d, `My parents scolded both me and ${fn}.`, 'bad');
              }
            });
          },
        },
        {
          label: `Insult ${sibPr.obj}`,
          variant: 'danger',
          onClick: () =>
            onMutate((d) => {
              const t = d.people.find((p) => p.id === sib.id);
              if (t) t.rel = clamp(t.rel - 32);
              if (Math.random() < 0.75) d.happiness = clamp(d.happiness - 6);
              addLog(d, `I insulted ${fn} during our feud over ${topic}.`, 'bad');
            }),
        },
        {
          label: `Assault ${sibPr.obj}`,
          variant: 'danger',
          onClick: () => {
            sfx.damage(s.gender, s.muted);
            onMutate((d) => {
              const t = d.people.find((p) => p.id === sib.id);
              if (t) t.rel = clamp(t.rel - 45);
              d.happiness = clamp(d.happiness - 10);
              addLog(d, `I smacked ${fn} during our feud and got grounded!`, 'bad');
            });
          },
        },
      ],
    };
  }

  // 4. 🕰 Quality Time
  const active = s.people.filter((p) => p.role !== 'Late' && p.role !== 'Ex' && p.role !== 'Enemy');
  if (active.length > 0 && Math.random() < 0.25) {
    const person = pick(active);
    const pPr = pronounOf(person.gender);
    const fn = person.name.split(' ')[0];
    const act = pick(QUALITY_ACTIVITIES);
    return {
      id: uid('rel_qt'),
      kicker: 'Quality Time',
      title: '🕰 Quality Time',
      body: `Your ${person.role.toLowerCase()}, ${fn}, invites you to ${act}.\nWhat will you do?`,
      buttons: [
        {
          label: `Spend time with ${pPr.obj}`,
          variant: 'primary',
          onClick: () =>
            onMutate((d) => {
              const t = d.people.find((p) => p.id === person.id);
              if (t) t.rel = clamp(t.rel + rand(15, 25));
              d.happiness = clamp(d.happiness + 8);
              addLog(d, `I spent quality time with ${fn} to ${act}.`);
            }),
        },
        {
          label: `Argue with ${pPr.obj}`,
          variant: 'danger',
          onClick: () => {
            const hit = person.stats.Craziness > 70 && Math.random() < 0.2;
            const dmg = rand(8, 16);
            if (hit) sfx.damage(s.gender, s.muted);
            onMutate((d) => {
              const t = d.people.find((p) => p.id === person.id);
              if (t) t.rel = clamp(t.rel - rand(25, 40));
              if (hit) {
                d.health = clamp(d.health - dmg);
                addLog(d, `I argued with ${fn}, and ${pPr.sub} actually hit me!`, 'bad');
              } else {
                addLog(d, `I argued with ${fn} when ${pPr.sub} asked to ${act}.`, 'bad');
              }
            });
          },
        },
        {
          label: `Refuse to spend time with ${pPr.obj}`,
          variant: 'secondary',
          onClick: () =>
            onMutate((d) => {
              const t = d.people.find((p) => p.id === person.id);
              if (t) t.rel = clamp(t.rel - rand(10, 15));
              addLog(d, `I turned down ${fn}'s invite to ${act}.`);
            }),
        },
      ],
    };
  }

  return null;
}
