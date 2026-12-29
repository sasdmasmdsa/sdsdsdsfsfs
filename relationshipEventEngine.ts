import { sfx } from './audio';
import { FIRST_NAMES, LAST_NAMES } from './data';
import { addLog, createNpc } from './engine';
import { assaultNPC, isAssaultEligible } from './assaultSystem';
import { insultNPC, isInsultEligible, pickInsultEntry } from './insultSystem';
import { CharacterState, NPC, PopupButton, PopupRequest } from './types';
import { clamp, formatMoney, npcAgeOf, npcLabel, pick, pronounOf, rand, uid } from './utils';

type MutateFn = (
  fn: (draft: CharacterState) => void,
  popups?: PopupRequest[],
  confetti?: boolean,
) => void;

export interface RelationshipEventSchemaEntry {
  id: string;
  category: string;
  target: string[];
  minAge?: number;
  prisonSafe: boolean;
}

/**
 * Step 7: Official 22-entry RELATIONSHIP_EVENTS Registry Schema.
 */
export const RELATIONSHIP_EVENTS: readonly RelationshipEventSchemaEntry[] = [
  { id: 'EVENT_UNFRIENDED', category: 'DISSOLUTION', target: ['Friend', 'BestFriend'], prisonSafe: true },
  { id: 'EVENT_BREAKUP', category: 'DISSOLUTION', target: ['Boyfriend', 'Girlfriend'], prisonSafe: true },
  { id: 'EVENT_DIVORCE', category: 'DISSOLUTION', target: ['Spouse'], prisonSafe: true },
  { id: 'EVENT_BEST_FRIEND_REQUEST', category: 'STATUS_SHIFT', target: ['Friend'], prisonSafe: false },
  { id: 'EVENT_FRIEND_BECOMES_ENEMY', category: 'STATUS_SHIFT', target: ['Friend', 'BestFriend'], prisonSafe: true },
  { id: 'EVENT_EX_STALKER_LETHAL', category: 'LETHAL_RETALIATION', target: ['Ex'], prisonSafe: false },
  { id: 'EVENT_TEEN_CRUSH_RUMOR', category: 'ROMANCE', target: ['Classmate', 'Friend'], minAge: 12, prisonSafe: false },
  { id: 'EVENT_INTIMACY_AND_VIRGINITY', category: 'ROMANCE', target: ['Boyfriend', 'Girlfriend'], prisonSafe: false },
  { id: 'EVENT_PREGNANCY', category: 'REPRODUCTION', target: ['Lover', 'Spouse'], prisonSafe: false },
  { id: 'EVENT_MISCARRIAGE_OR_STILLBIRTH', category: 'REPRODUCTION', target: ['Self', 'Partner'], prisonSafe: true },
  { id: 'EVENT_HOOKUP_STD', category: 'HEALTH', target: ['Lover', 'Hookup'], prisonSafe: false },
  { id: 'EVENT_SPOUSE_MISCONDUCT', category: 'MARRIAGE', target: ['Spouse'], prisonSafe: true },
  { id: 'EVENT_STEP_FAMILY_LINK', category: 'FAMILY_TREE', target: ['Parent', 'Spouse'], prisonSafe: true },
  { id: 'EVENT_PARENT_SPEND_TIME', category: 'FAMILY', target: ['Parent'], prisonSafe: false },
  { id: 'EVENT_SIBLING_SQUABBLE', category: 'FAMILY', target: ['Sibling', 'StepSibling'], prisonSafe: false },
  { id: 'EVENT_PARENT_DISAPPROVES_PARTNER', category: 'FAMILY', target: ['Parent'], prisonSafe: true },
  { id: 'EVENT_RELATIVE_COMING_OUT', category: 'FAMILY', target: ['Child', 'Relative'], prisonSafe: true },
  { id: 'EVENT_CHILD_MISBEHAVING', category: 'PARENTING', target: ['Child'], prisonSafe: false },
  { id: 'EVENT_CHILD_COLLEGE_TUITION', category: 'PARENTING', target: ['Child'], prisonSafe: true },
  { id: 'EVENT_FAMILY_DEATH_AND_INHERITANCE', category: 'MORTALITY', target: ['Family', 'Spouse'], prisonSafe: true },
  { id: 'EVENT_POST_CONVERSATION_DISAGREEMENT', category: 'FRICTION', target: ['AnyHuman'], prisonSafe: true },
  { id: 'EVENT_PEER_PRESSURE_DRUGS', category: 'FRICTION', target: ['Friend'], prisonSafe: false },
];

const ABORTION_RESTRICTED_COUNTRIES = new Set<string>([
  'Brazil',
  'Egypt',
  'Philippines',
  'Nigeria',
  'Poland',
  'United Arab Emirates',
  'UAE',
  'Saudi Arabia',
  'Indonesia',
  'Pakistan',
  'Chile',
  'Peru',
  'Venezuela',
  'Dominican Republic',
]);

export function isAbortionLegalInCountry(country: string): boolean {
  return !ABORTION_RESTRICTED_COUNTRIES.has(country);
}

const STI_NAMES = ['Chlamydia', 'Gonorrhea', 'Syphilis', 'Genital Herpes', 'HIV'] as const;
const DRUG_OFFERS = ['marijuana', 'molly', 'cocaine', 'LSD', 'mystery pills'] as const;
const COLLEGE_MAJORS = ['Philosophy', 'Fine Art', 'Gender Studies', 'Theater', 'Marine Biology', 'Computer Science', 'Business', 'Psychology'] as const;

function randomName(gender: 'F' | 'M'): string {
  return `${pick(FIRST_NAMES[gender])} ${pick(LAST_NAMES)}`;
}

function removeStepChildren(d: CharacterState): number {
  const before = d.people.length;
  d.people = d.people.filter((p) => !(p.role === 'Child' && p.isStepChild));
  return before - d.people.length;
}

function makeBirthChild(
  d: CharacterState,
  otherParentName: string | undefined,
  isBiologicalPlayerChild: boolean,
): NPC {
  const gender = Math.random() < 0.5 ? 'F' : 'M';
  const last = d.lastName || 'Smith';
  const child = createNpc({
    name: `${pick(FIRST_NAMES[gender])} ${last}`,
    role: 'Child',
    gender,
    rel: rand(70, 95),
    bornAt: d.age,
    sinceAge: d.age,
    otherBioParent: otherParentName,
    money: 0,
    jobTitle: 'Infant',
    education: 'None',
  });
  child.isBiologicalPlayerChild = isBiologicalPlayerChild;
  return child;
}

function rollBirthMultiplicity(): { count: number; label: string } {
  const r = Math.random();
  if (r < 0.005) return { count: 3, label: 'triplets' };
  if (r < 0.04) return { count: 2, label: 'twins' };
  return { count: 1, label: 'a baby' };
}

function giveBirthNow(
  d: CharacterState,
  otherParentName: string | undefined,
  isBiologicalPlayerChild: boolean,
): string {
  const mult = rollBirthMultiplicity();
  const names: string[] = [];
  for (let i = 0; i < mult.count; i++) {
    const child = makeBirthChild(d, otherParentName, isBiologicalPlayerChild);
    d.people.push(child);
    names.push(child.name);
    if (isBiologicalPlayerChild) {
      d.biologicalChildrenCount = (d.biologicalChildrenCount ?? 0) + 1;
    }
  }
  return mult.count === 1
    ? `${names[0]}`
    : `${mult.label} (${names.join(', ')})`;
}

// ============================================================================
// Category A: Roster Dissolution & Status Shifts
// ============================================================================

export function buildUnfriendedPopup(s: CharacterState, onMutate: MutateFn): PopupRequest | null {
  const candidates = s.people.filter((p) => p.role === 'Friend' && p.diedAt == null && (p.rel < 20 || Math.random() < 0.08));
  if (candidates.length === 0) return null;
  const friend = pick(candidates);
  const pr = pronounOf(friend.gender);
  const imprisoned = s.jailYears > 0;

  const buttons: PopupButton[] = [
    {
      label: 'Try to salvage friendship',
      variant: 'primary',
      onClick: () => {
        const saved = Math.random() < clamp(Math.round(32 + s.smarts * 0.35 + s.karma * 0.25), 25, 82) / 100;
        onMutate((d) => {
          const target = d.people.find((p) => p.id === friend.id);
          if (!target) return;
          if (saved) {
            target.rel = 25;
            target.interactedThisYear = true;
            addLog(d, `I convinced ${friend.name} to give our friendship another chance!`, 'milestone');
          } else {
            d.people = d.people.filter((p) => p.id !== friend.id);
            d.happiness = clamp(d.happiness - 8);
            addLog(d, `${friend.name} unfriended me despite my apology.`, 'bad');
          }
        });
      },
    },
    {
      label: 'Wish them well',
      variant: 'secondary',
      onClick: () => {
        onMutate((d) => {
          d.people = d.people.filter((p) => p.id !== friend.id);
          d.karma = clamp(d.karma + 3);
          addLog(d, `${friend.name} and I parted ways peacefully as friends.`);
        });
      },
    },
  ];

  if (!imprisoned) {
    buttons.splice(1, 0, {
      label: `Insult ${pr.obj === 'her' ? 'her' : 'him'}`,
      variant: 'danger',
      onClick: () => {
        const insult = pickInsultEntry(s.age);
        onMutate((d) => {
          d.people = d.people.filter((p) => p.id !== friend.id);
          d.karma = clamp(d.karma - 4);
          addLog(d, `After ${friend.name} unfriended me, I called ${pr.obj} "${insult.text}!"`, 'bad');
        });
      },
    });
  }

  return {
    id: uid('ev_unfriend'),
    kicker: 'Friendship Ended',
    title: `💔 Unfriended by ${friend.name}`,
    tone: 'bad',
    body: `${friend.name} says ${pr.sub} doesn't want to be friends with you anymore.\n\nHow do you respond?`,
    buttons,
  };
}

export function buildBreakupEventPopup(s: CharacterState, onMutate: MutateFn): PopupRequest | null {
  const partner = s.people.find((p) => p.role === 'Partner' && !p.married && p.diedAt == null);
  if (!partner) return null;
  const youthDrift = s.age < 18 && Math.random() < 0.14;
  if (partner.rel >= 30 && !youthDrift) return null;

  const pr = pronounOf(partner.gender);
  const imprisoned = s.jailYears > 0;

  const buttons: PopupButton[] = [
    {
      label: 'Beg to stay together',
      variant: 'primary',
      onClick: () => {
        const saved = Math.random() < clamp(Math.round(30 + partner.rel * 0.4 + s.looks * 0.2), 22, 72) / 100;
        onMutate((d) => {
          const target = d.people.find((p) => p.id === partner.id);
          if (!target) return;
          if (saved) {
            target.rel = clamp(Math.max(target.rel, 28) + 12);
            target.interactedThisYear = true;
            addLog(d, `I begged ${partner.name} to stay, and ${pr.sub} agreed to give us another chance!`, 'love');
          } else {
            target.role = 'Ex';
            target.engaged = false;
            target.rel = clamp(target.rel - 15);
            d.happiness = clamp(d.happiness - 14);
            addLog(d, `${partner.name} broke up with me even after I begged ${pr.obj} to stay.`, 'bad');
          }
        });
      },
    },
    {
      label: 'Accept breakup',
      variant: 'secondary',
      onClick: () => {
        onMutate((d) => {
          const target = d.people.find((p) => p.id === partner.id);
          if (target) {
            target.role = 'Ex';
            target.engaged = false;
          }
          d.happiness = clamp(d.happiness - 10);
          addLog(d, `${partner.name} and I broke up.`);
        });
      },
    },
  ];

  if (!imprisoned) {
    buttons.push({
      label: `Insult ${pr.obj === 'her' ? 'her' : 'him'}`,
      variant: 'danger',
      onClick: () => {
        const insult = pickInsultEntry(s.age);
        onMutate((d) => {
          const target = d.people.find((p) => p.id === partner.id);
          if (target) {
            target.role = 'Ex';
            target.engaged = false;
            target.rel = 0;
          }
          d.karma = clamp(d.karma - 5);
          d.happiness = clamp(d.happiness - 12);
          addLog(d, `${partner.name} broke up with me, so I called ${pr.obj} "${insult.text}!"`, 'bad');
        });
      },
    });
  }

  return {
    id: uid('ev_breakup'),
    kicker: 'Breakup',
    title: `💔 ${partner.name} Wants to Break Up`,
    tone: 'bad',
    body: youthDrift && partner.rel >= 30
      ? `${partner.name} says you're both young and wants to see other people.`
      : `${partner.name} says things haven't been working out and wants to break up.`,
    buttons,
  };
}

export function buildDivorceEventPopup(s: CharacterState, onMutate: MutateFn): PopupRequest | null {
  if (s.age < 18) return null;
  const spouse = s.people.find((p) => p.role === 'Partner' && p.married && p.diedAt == null);
  if (!spouse) return null;
  if (spouse.rel >= 22 && Math.random() >= 0.04) return null;

  const pr = pronounOf(spouse.gender);
  const imprisoned = s.jailYears > 0;
  const assetSplit = spouse.hasPrenup ? 0 : Math.max(0, Math.floor(s.cash * 0.45));

  const finalizeDivorce = (d: CharacterState, note: string) => {
    const target = d.people.find((p) => p.id === spouse.id);
    if (target) {
      target.role = 'Ex';
      target.married = false;
      target.engaged = false;
      target.rel = clamp(target.rel - 25);
    }
    const removedSteps = removeStepChildren(d);
    if (assetSplit > 0) d.cash = Math.max(0, d.cash - assetSplit);
    d.happiness = clamp(d.happiness - 18);
    addLog(
      d,
      `${note}${assetSplit > 0 ? ` Split ${formatMoney(assetSplit)} in assets.` : ''}${removedSteps > 0 ? ` (${removedSteps} step-child${removedSteps === 1 ? '' : 'ren'} removed from contacts.)` : ''}`,
      'bad',
    );
  };

  const buttons: PopupButton[] = [
    {
      label: 'Beg to work it out',
      variant: 'primary',
      onClick: () => {
        const odds = clamp(Math.round(14 + spouse.stats.Generosity * 0.2 + spouse.rel * 0.35), 10, 52) / 100;
        const saved = Math.random() < odds;
        onMutate((d) => {
          if (saved) {
            const target = d.people.find((p) => p.id === spouse.id);
            if (target) {
              target.rel = clamp(Math.max(target.rel, 25) + 12);
              target.interactedThisYear = true;
            }
            addLog(d, `${spouse.name} agreed to call off the divorce and work on our marriage!`, 'love');
          } else {
            finalizeDivorce(d, `${spouse.name} divorced me even after I begged to save our marriage.`);
          }
        });
      },
    },
    {
      label: 'Accept divorce',
      variant: 'secondary',
      onClick: () => {
        onMutate((d) => finalizeDivorce(d, `${spouse.name} and I got divorced.`));
      },
    },
  ];

  // Strictly hide Insult & Assault when incarcerated
  if (!imprisoned) {
    buttons.push({
      label: `Insult ${pr.obj === 'her' ? 'her' : 'him'}`,
      variant: 'danger',
      onClick: () => {
        const insult = pickInsultEntry(s.age);
        onMutate((d) => {
          finalizeDivorce(d, `${spouse.name} filed for divorce, and I called ${pr.obj} "${insult.text}!"`);
          const target = d.people.find((p) => p.id === spouse.id);
          if (target) target.rel = 0;
          d.karma = clamp(d.karma - 6);
        });
      },
    });
  }

  return {
    id: uid('ev_divorce'),
    kicker: 'Divorce',
    title: `⚖️ ${spouse.name} Wants a Divorce`,
    tone: 'bad',
    body: `${spouse.name} handed you divorce papers!${assetSplit > 0 ? `\n\nEstimated asset split: ${formatMoney(assetSplit)}.` : ''}`,
    buttons,
  };
}

export function buildBestFriendRequestPopup(s: CharacterState, onMutate: MutateFn): PopupRequest | null {
  if (s.jailYears > 0) return null;
  const candidate = s.people.find(
    (p) => p.role === 'Friend' && !p.isBestFriend && p.diedAt == null && p.rel >= 80,
  );
  if (!candidate) return null;

  const existingBest = s.people.find((p) => p.role === 'Friend' && p.isBestFriend && p.diedAt == null);
  return {
    id: uid('ev_bf_req'),
    kicker: 'Best Friends',
    title: `🤝 ${candidate.name}`,
    tone: 'good',
    body: `${candidate.name} asks if you want to become Best Friends!${existingBest ? `\n\n(This will demote ${existingBest.name} back to Friend and hurt ${pronounOf(existingBest.gender).pos} feelings.)` : ''}`,
    buttons: [
      {
        label: 'Accept',
        variant: 'primary',
        onClick: () => {
          sfx.win(s.muted);
          onMutate((d) => {
            if (existingBest) {
              const oldBf = d.people.find((p) => p.id === existingBest.id);
              if (oldBf) {
                oldBf.isBestFriend = false;
                oldBf.rel = clamp(oldBf.rel - rand(15, 25));
              }
            }
            const nextBf = d.people.find((p) => p.id === candidate.id);
            if (nextBf) {
              nextBf.isBestFriend = true;
              nextBf.rel = clamp(nextBf.rel + 8);
              nextBf.interactedThisYear = true;
            }
            addLog(
              d,
              `🤝 ${candidate.name} and I became Best Friends!${existingBest ? ` (${existingBest.name} was hurt by the change.)` : ''}`,
              'milestone',
            );
          });
        },
      },
      {
        label: 'Decline',
        variant: 'secondary',
        onClick: () => {
          onMutate((d) => {
            const target = d.people.find((p) => p.id === candidate.id);
            if (target) target.rel = clamp(target.rel - 10);
            addLog(d, `I declined ${candidate.name}'s offer to become Best Friends.`);
          });
        },
      },
    ],
  };
}

export function buildFriendBecomesEnemyPopup(s: CharacterState, onMutate: MutateFn): PopupRequest | null {
  const candidates = s.people.filter(
    (p) =>
      p.role === 'Friend' &&
      p.diedAt == null &&
      (p.stats.Craziness > 80 || p.rel <= 10 || Math.random() < 0.03),
  );
  if (candidates.length === 0) return null;
  const friend = pick(candidates);
  const pr = pronounOf(friend.gender);

  return {
    id: uid('ev_f_enemy'),
    kicker: 'Betrayal!',
    title: `👿 ${friend.name} Is Now Your Enemy!`,
    tone: 'bad',
    body: `${friend.name} completely turned on you and declared ${pr.obj}self your sworn Enemy!`,
    buttons: [
      {
        label: 'OK',
        variant: 'danger',
        onClick: () => {
          onMutate((d) => {
            const target = d.people.find((p) => p.id === friend.id);
            if (target) {
              target.formerRole = 'Friend';
              target.role = 'Enemy';
              target.isBestFriend = false;
              target.rel = 0;
            }
            d.happiness = clamp(d.happiness - 10);
            addLog(d, `👿 ${friend.name} betrayed me and became my Enemy!`, 'bad');
          });
        },
      },
    ],
  };
}

/**
 * Step 7 Post-Action Hook: Escalating chance an Ex murders the player after repeated Stalk actions.
 */
export function maybeTriggerExStalkerLethal(
  s: CharacterState,
  ex: NPC,
  onMutate: MutateFn,
): PopupRequest | null {
  if (s.jailYears > 0 || ex.diedAt != null) return null;
  const stalks = (ex.exBotherCount ?? 0) + 1;
  const lethalOdds = clamp(
    Math.round((stalks * 6 + (ex.stats.Craziness > 75 ? 18 : 6))),
    5,
    55,
  ) / 100;
  if (stalks < 2 || Math.random() >= lethalOdds) return null;

  sfx.damage(s.gender, s.muted);
  onMutate((d) => {
    d.health = 0;
    d.dead = true;
    d.deathCause = 'Murdered by an ex-lover';
    addLog(d, `💀 After repeatedly stalking ${ex.name}, ${pronounOf(ex.gender).sub} murdered me!`, 'bad');
  });

  return {
    id: uid('ev_stalk_kill'),
    kicker: 'Fatal Retaliation!',
    title: '💀 Murdered!',
    tone: 'bad',
    body: `Your ex, ${ex.name}, snapped after you kept stalking ${pronounOf(ex.gender).obj} and murdered you!\n\nCause of death: Murdered by an ex-lover.`,
    dismissLabel: 'Rest in Peace',
  };
}

// ============================================================================
// Category B: Romance, Intimacy & Reproduction
// ============================================================================

export function buildTeenCrushRumorPopup(s: CharacterState, onMutate: MutateFn): PopupRequest | null {
  if (s.age < 12 || s.age >= 18 || s.jailYears > 0) return null;
  if (s.people.some((p) => p.role === 'Partner' && p.diedAt == null)) return null;

  const pool = s.people.filter(
    (p) => (p.role === 'Classmate' || p.role === 'Friend') && p.diedAt == null && !p.restrainingOrder,
  );
  if (pool.length === 0) return null;
  const crush = pick(pool);
  const pr = pronounOf(crush.gender);

  return {
    id: uid('ev_crush'),
    kicker: 'Crush Rumor',
    title: `💘 Rumor About ${crush.name}`,
    tone: 'good',
    body: `Word is going around school that ${crush.name} has a huge crush on you!\n\nWhat do you do?`,
    buttons: [
      {
        label: `Ask ${pr.obj} out`,
        variant: 'primary',
        onClick: () => {
          const accepted = Math.random() < 0.78;
          onMutate((d) => {
            const target = d.people.find((p) => p.id === crush.id);
            if (!target) return;
            if (accepted) {
              target.role = 'Partner';
              target.isSchoolRomance = true;
              target.rel = clamp(Math.max(target.rel, 65) + 15);
              target.sinceAge = d.age;
              d.happiness = clamp(d.happiness + 12);
              addLog(d, `💘 I heard ${crush.name} liked me, asked ${pr.obj} out, and we started dating!`, 'love');
            } else {
              target.rel = clamp(target.rel - 8);
              addLog(d, `I asked ${crush.name} out after hearing a rumor, and ${pr.sub} turned me down.`);
            }
          });
        },
      },
      {
        label: 'Ignore the rumor',
        variant: 'secondary',
        onClick: () => {
          onMutate((d) => addLog(d, `I ignored rumors that ${crush.name} had a crush on me.`));
        },
      },
      {
        label: `Mock ${pr.obj}`,
        variant: 'danger',
        onClick: () => {
          onMutate((d) => {
            const target = d.people.find((p) => p.id === crush.id);
            if (target) target.rel = clamp(target.rel - 20);
            d.karma = clamp(d.karma - 5);
            addLog(d, `I laughed at the rumor that ${crush.name} liked me.`, 'bad');
          });
        },
      },
    ],
  };
}

export function buildIntimacyAndVirginityPopup(s: CharacterState, onMutate: MutateFn): PopupRequest | null {
  if (s.age < 16 || s.jailYears > 0) return null;
  const partner = s.people.find((p) => p.role === 'Partner' && !p.married && p.diedAt == null);
  if (!partner) return null;
  const pr = pronounOf(partner.gender);

  const wantsToWait = partner.saveVirginityForMarriage ?? Math.random() < 0.25;

  return {
    id: uid('ev_intim'),
    kicker: 'Romance',
    title: `💕 ${partner.name}`,
    tone: 'default',
    body: `${partner.name} asks if you want to make love tonight.\n\nWhat do you say?`,
    buttons: [
      {
        label: 'Agree / Make love',
        variant: 'primary',
        onClick: () => {
          if (wantsToWait) {
            onMutate(
              (d) => {
                const target = d.people.find((p) => p.id === partner.id);
                if (target) target.saveVirginityForMarriage = true;
              },
              [
                {
                  id: uid('ev_virg'),
                  kicker: 'Waiting Until Marriage',
                  title: `💖 ${partner.name}`,
                  tone: 'good',
                  body: `${partner.name} gently stops you and says ${pr.sub} wants to save ${pr.pos} virginity until marriage.`,
                  buttons: [
                    {
                      label: `Respect ${pr.pos} boundary`,
                      variant: 'primary',
                      onClick: () => {
                        const boost = rand(25, 40);
                        onMutate((d) => {
                          const target = d.people.find((p) => p.id === partner.id);
                          if (target) {
                            target.rel = clamp(target.rel + boost);
                            target.interactedThisYear = true;
                          }
                          d.happiness = clamp(d.happiness + 8);
                          addLog(d, `💖 I respected ${partner.name}'s wish to wait until marriage.`, 'love');
                        });
                      },
                    },
                    {
                      label: 'Push the issue',
                      variant: 'danger',
                      onClick: () => {
                        onMutate((d) => {
                          const target = d.people.find((p) => p.id === partner.id);
                          if (target) target.rel = clamp(target.rel - 18);
                          d.karma = clamp(d.karma - 6);
                          addLog(d, `I pushed ${partner.name} after ${pr.sub} asked to wait until marriage.`, 'bad');
                        });
                      },
                    },
                  ],
                },
              ],
            );
            return;
          }

          onMutate((d) => {
            const target = d.people.find((p) => p.id === partner.id);
            if (target) {
              target.intimacyUnlocked = true;
              target.rel = clamp(target.rel + rand(10, 18));
              target.interactedThisYear = true;
            }
            d.happiness = clamp(d.happiness + 10);
            addLog(d, `💕 ${partner.name} and I made love.`, 'love');
          });
        },
      },
      {
        label: 'Ask to wait',
        variant: 'secondary',
        onClick: () => {
          const impatient = partner.stats.Craziness > 65 || Math.random() < 0.35;
          const loss = impatient ? rand(5, 12) : 0;
          onMutate((d) => {
            const target = d.people.find((p) => p.id === partner.id);
            if (target && loss > 0) target.rel = clamp(target.rel - loss);
            addLog(
              d,
              impatient
                ? `I asked ${partner.name} to wait before being intimate, and ${pr.sub} didn't understand.`
                : `I asked ${partner.name} to wait, and ${pr.sub} understood.`,
            );
          });
        },
      },
      {
        label: 'Refuse outright',
        variant: 'danger',
        onClick: () => {
          const loss = rand(10, 20);
          onMutate((d) => {
            const target = d.people.find((p) => p.id === partner.id);
            if (target) target.rel = clamp(target.rel - loss);
            addLog(d, `I flatly refused to make love with ${partner.name}.`, 'bad');
          });
        },
      },
    ],
  };
}

export function buildStep7PregnancyPopup(s: CharacterState, onMutate: MutateFn): PopupRequest | null {
  if (s.age < 16 || s.age > 48 || s.jailYears > 0 || s.infertile) return null;
  const partner = s.people.find((p) => p.role === 'Partner' && p.diedAt == null && !p.expecting);
  if (!partner || partner.gender === s.gender) return null;

  const pr = pronounOf(partner.gender);
  const abortionLegal = isAbortionLegalInCountry(s.country);

  return {
    id: uid('ev_preg'),
    kicker: 'Pregnancy!',
    title: '🤰 Expecting a Baby!',
    tone: 'default',
    body: s.gender === 'F'
      ? `You found out you are pregnant with ${partner.name}'s child!`
      : `${partner.name} tells you ${pr.sub}'s pregnant with your child!`,
    buttons: [
      {
        label: 'Keep the baby',
        variant: 'primary',
        onClick: () => {
          // High-craziness partner override (> 85)
          if (partner.stats.Craziness > 85 && Math.random() < 0.25) {
            onMutate((d) => {
              const target = d.people.find((p) => p.id === partner.id);
              if (target) target.rel = clamp(target.rel - 25);
              d.happiness = clamp(d.happiness - 22);
              addLog(d, `${partner.name} overruled my decision and ended the pregnancy behind my back!`, 'bad');
            });
            return;
          }
          onMutate((d) => {
            const summary = giveBirthNow(d, partner.name, true);
            d.happiness = clamp(d.happiness + 18);
            addLog(d, `👶 Welcome to the world! I had ${summary} with ${partner.name}!`, 'milestone');
          }, undefined, true);
        },
      },
      {
        label: 'Get an abortion',
        variant: 'secondary',
        onClick: () => {
          if (!abortionLegal) {
            onMutate(
              (d) => {
                const target = d.people.find((p) => p.id === partner.id);
                if (target) target.expecting = true;
                addLog(d, `Abortion is illegal in ${d.country}, so the pregnancy must continue unless I emigrate.`, 'bad');
              },
              [
                {
                  id: uid('ev_ab_ban'),
                  kicker: 'Illegal',
                  title: 'Abortion Unavailable',
                  tone: 'bad',
                  body: `Abortion is illegal in ${s.country}. You must continue the pregnancy unless you emigrate to a country where it is legal.`,
                  dismissLabel: 'OK',
                },
              ],
            );
            return;
          }
          if (partner.stats.Craziness > 85 && Math.random() < 0.14) {
            onMutate((d) => {
              const summary = giveBirthNow(d, partner.name, true);
              addLog(d, `${partner.name} refused to end the pregnancy, and we had ${summary}.`, 'bad');
            });
            return;
          }
          onMutate((d) => {
            d.happiness = clamp(d.happiness - 8);
            addLog(d, `We chose to end the pregnancy.`);
          });
        },
      },
    ],
  };
}

export function buildMiscarriageOrStillbirthPopup(s: CharacterState, onMutate: MutateFn): PopupRequest | null {
  const expectingPartner = s.people.find((p) => p.role === 'Partner' && p.expecting && p.diedAt == null);
  if (!expectingPartner) return null;
  const isStillbirth = Math.random() < 0.18;
  const drop = rand(25, 40);

  return {
    id: uid('ev_loss'),
    kicker: isStillbirth ? 'Stillbirth' : 'Miscarriage',
    title: isStillbirth ? '😢 Stillbirth' : '😢 Miscarriage',
    tone: 'bad',
    body: isStillbirth
      ? `Tragically, the baby was stillborn. You are devastated.`
      : `Tragically, the pregnancy ended in a miscarriage.`,
    buttons: [
      {
        label: 'OK',
        variant: 'primary',
        onClick: () => {
          onMutate((d) => {
            const target = d.people.find((p) => p.id === expectingPartner.id);
            if (target) target.expecting = false;
            d.happiness = clamp(d.happiness - drop);
            addLog(
              d,
              isStillbirth
                ? `😢 I suffered the tragic loss of a stillbirth.`
                : `😢 The pregnancy ended in a miscarriage.`,
              'bad',
            );
          });
        },
      },
    ],
  };
}

/**
 * Step 7 Post-Action Hook: STD contraction & cross-transmission after hookup/unprotected intimacy.
 */
export function rollPostHookupStdPopup(
  s: CharacterState,
  partnerName: string,
  onMutate: MutateFn,
): PopupRequest | null {
  if (s.jailYears > 0 || Math.random() >= 0.16) return null;
  const sti = pick(STI_NAMES);
  if (s.illnesses.some((i) => i.name === sti)) return null;

  onMutate((d) => {
    d.illnesses.push({ name: sti, severity: sti === 'HIV' ? 16 : 6, yearsActive: 0 });
    d.health = clamp(d.health - rand(4, 10));
    addLog(d, `🦠 After hooking up with ${partnerName}, I contracted ${sti}!`, 'bad');
  });

  return {
    id: uid('ev_std'),
    kicker: 'Health Warning',
    title: `🦠 Contracted ${sti}!`,
    tone: 'bad',
    body: `After your hookup with ${partnerName}, you tested positive for ${sti}. Visit a doctor or be cautious with future partners.`,
    dismissLabel: 'OK',
  };
}

export function buildSpouseMisconductPopup(s: CharacterState, onMutate: MutateFn): PopupRequest | null {
  const spouse = s.people.find((p) => p.role === 'Partner' && p.married && p.diedAt == null);
  if (!spouse) return null;
  if (spouse.stats.Craziness < 60 && spouse.rel > 45 && Math.random() >= 0.08) return null;

  const pr = pronounOf(spouse.gender);
  const variant = pick(['steal', 'threesome', 'cheat'] as const);

  if (variant === 'steal' && s.cash >= 500) {
    const stolen = Math.max(200, Math.min(25_000, Math.round(s.cash * (0.06 + Math.random() * 0.12))));
    return {
      id: uid('ev_sp_steal'),
      kicker: 'Spouse Caught!',
      title: `💸 ${spouse.name} Stole Money`,
      tone: 'bad',
      body: `You caught ${spouse.name} secretly spending ${formatMoney(stolen)} from your bank account!`,
      buttons: [
        {
          label: `Confront ${pr.obj}`,
          variant: 'primary',
          onClick: () =>
            onMutate((d) => {
              d.cash = Math.max(0, d.cash - Math.round(stolen * 0.5));
              const t = d.people.find((p) => p.id === spouse.id);
              if (t) t.rel = clamp(t.rel - 18);
              addLog(d, `I confronted ${spouse.name} for stealing ${formatMoney(stolen)}.`, 'bad');
            }),
        },
        {
          label: `Forgive ${pr.obj}`,
          variant: 'secondary',
          onClick: () =>
            onMutate((d) => {
              d.cash = Math.max(0, d.cash - stolen);
              d.karma = clamp(d.karma + 3);
              addLog(d, `I forgave ${spouse.name} after ${pr.sub} spent ${formatMoney(stolen)} behind my back.`);
            }),
        },
        {
          label: 'File for Divorce',
          variant: 'danger',
          onClick: () =>
            onMutate((d) => {
              d.cash = Math.max(0, d.cash - stolen);
              const t = d.people.find((p) => p.id === spouse.id);
              if (t) {
                t.role = 'Ex';
                t.married = false;
                t.rel = 0;
              }
              removeStepChildren(d);
              addLog(d, `I divorced ${spouse.name} for stealing ${formatMoney(stolen)}!`, 'bad');
            }),
        },
      ],
    };
  }

  if (variant === 'threesome' && s.jailYears === 0) {
    const thirdName = randomName(Math.random() < 0.5 ? 'F' : 'M');
    return {
      id: uid('ev_sp_3'),
      kicker: 'Marriage Drama',
      title: `🔥 Threesome Proposal`,
      body: `${spouse.name} asks if you want to have a threesome with ${thirdName}.`,
      buttons: [
        {
          label: 'Agree',
          variant: 'primary',
          onClick: () => {
            const leftForThird = Math.random() < 0.28;
            onMutate((d) => {
              if (leftForThird) {
                const t = d.people.find((p) => p.id === spouse.id);
                if (t) {
                  t.role = 'Ex';
                  t.married = false;
                  t.rel = 0;
                }
                removeStepChildren(d);
                d.happiness = clamp(d.happiness - 22);
                addLog(d, `After our threesome, ${spouse.name} left me for ${thirdName}!`, 'bad');
              } else {
                d.happiness = clamp(d.happiness + 12);
                addLog(d, `${spouse.name} and I had a wild threesome with ${thirdName}.`, 'love');
              }
            });
          },
        },
        {
          label: 'Decline',
          variant: 'secondary',
          onClick: () =>
            onMutate((d) => {
              const t = d.people.find((p) => p.id === spouse.id);
              if (t) t.rel = clamp(t.rel - 6);
              addLog(d, `I declined ${spouse.name}'s threesome proposal.`);
            }),
        },
      ],
    };
  }

  // Infidelity / Affair Baby
  const affairBaby = Math.random() < 0.35;
  return {
    id: uid('ev_sp_cheat'),
    kicker: 'Infidelity!',
    title: `💔 ${spouse.name} Cheated!`,
    tone: 'bad',
    body: affairBaby
      ? `You caught ${spouse.name} cheating—and a pregnancy resulted that isn't biologically yours!`
      : `You caught ${spouse.name} cheating on you!`,
    buttons: [
      {
        label: 'Forgive & stay',
        variant: 'secondary',
        onClick: () =>
          onMutate((d) => {
            const t = d.people.find((p) => p.id === spouse.id);
            if (t) t.rel = clamp(t.rel - 25);
            if (affairBaby) {
              const child = makeBirthChild(d, spouse.name, false);
              d.people.push(child);
              addLog(d, `${spouse.name} cheated and had ${child.name} (not biologically mine). I chose to forgive ${pr.obj}.`, 'bad');
            } else {
              addLog(d, `I caught ${spouse.name} cheating but stayed together.`, 'bad');
            }
          }),
      },
      {
        label: 'Divorce immediately',
        variant: 'danger',
        onClick: () =>
          onMutate((d) => {
            const t = d.people.find((p) => p.id === spouse.id);
            if (t) {
              t.role = 'Ex';
              t.married = false;
              t.rel = 0;
            }
            removeStepChildren(d);
            d.happiness = clamp(d.happiness - 18);
            addLog(d, `I divorced ${spouse.name} after catching ${pr.obj} cheating!`, 'bad');
          }),
      },
    ],
  };
}

// ============================================================================
// Category C: Family, Parenting & Generational Shifts
// ============================================================================

export function buildStepFamilyLinkPopup(s: CharacterState, onMutate: MutateFn): PopupRequest | null {
  if (s.age >= 18) return null;
  const parents = s.people.filter((p) => (p.role === 'Mother' || p.role === 'Father') && !p.isStepParent && p.diedAt == null);
  const alreadyHasStep = s.people.some((p) => p.isStepParent && p.diedAt == null);
  if (parents.length !== 1 || alreadyHasStep) return null;

  const bioParent = parents[0];
  const stepGender = bioParent.gender === 'F' ? 'M' : 'F';
  const stepName = randomName(stepGender);
  const addsSibling = Math.random() < 0.65;
  const sibGender = Math.random() < 0.5 ? 'F' : 'M';
  const sibName = randomName(sibGender);

  return {
    id: uid('ev_step_link'),
    kicker: 'New Family',
    title: '👨‍👩‍👧 Blended Family',
    tone: 'default',
    body: `Your ${npcLabel(bioParent).toLowerCase()}, ${bioParent.name}, remarried ${stepName}!${addsSibling ? ` You also gained a new step-${sibGender === 'F' ? 'sister' : 'brother'}, ${sibName}.` : ''}`,
    buttons: [
      {
        label: 'Welcome them',
        variant: 'primary',
        onClick: () => {
          onMutate((d) => {
            const sp = createNpc({
              name: stepName,
              role: stepGender === 'F' ? 'Mother' : 'Father',
              gender: stepGender,
              rel: rand(45, 70),
              ageOffset: rand(22, 34),
              sinceAge: d.age,
            });
            sp.isStepParent = true;
            sp.becameStepAt = d.age;
            d.people.push(sp);

            if (addsSibling) {
              const ss = createNpc({
                name: sibName,
                role: 'Sibling',
                gender: sibGender,
                rel: rand(40, 68),
                ageOffset: rand(-5, 5),
                sinceAge: d.age,
              });
              ss.isStepSibling = true;
              ss.becameStepAt = d.age;
              d.people.push(ss);
            }
            addLog(
              d,
              `${bioParent.name} remarried ${stepName}!${addsSibling ? ` ${sibName} joined the family as my step-sibling.` : ''}`,
              'milestone',
            );
          });
        },
      },
    ],
  };
}

export function buildParentSpendTimePopup(s: CharacterState, onMutate: MutateFn): PopupRequest | null {
  if (s.jailYears > 0) return null;
  const parents = s.people.filter((p) => (p.role === 'Mother' || p.role === 'Father') && p.diedAt == null);
  if (parents.length === 0) return null;
  const parent = pick(parents);

  return {
    id: uid('ev_p_time'),
    kicker: 'Family',
    title: `👪 ${parent.name}`,
    body: `Your ${npcLabel(parent).toLowerCase()}, ${parent.name}, asks to spend time together.`,
    buttons: [
      {
        label: 'Agree',
        variant: 'primary',
        onClick: () =>
          onMutate((d) => {
            const t = d.people.find((p) => p.id === parent.id);
            if (t) {
              t.rel = clamp(t.rel + rand(10, 18));
              t.interactedThisYear = true;
            }
            d.happiness = clamp(d.happiness + 4);
            addLog(d, `I agreed to spend quality time with ${parent.name}.`, 'milestone');
          }),
      },
      {
        label: 'Disagree',
        variant: 'secondary',
        onClick: () =>
          onMutate((d) => {
            const t = d.people.find((p) => p.id === parent.id);
            if (t) t.rel = clamp(t.rel - 5);
            addLog(d, `I declined to spend time with ${parent.name}.`);
          }),
      },
      {
        label: 'Argue',
        variant: 'danger',
        onClick: () =>
          onMutate((d) => {
            const t = d.people.find((p) => p.id === parent.id);
            if (t) t.rel = clamp(t.rel - 15);
            d.happiness = clamp(d.happiness - 6);
            addLog(d, `I argued with ${parent.name} when ${pronounOf(parent.gender).sub} asked to hang out.`, 'bad');
          }),
      },
    ],
  };
}

export function buildParentDisapprovesPartnerPopup(s: CharacterState, onMutate: MutateFn): PopupRequest | null {
  const parents = s.people.filter((p) => (p.role === 'Mother' || p.role === 'Father') && p.diedAt == null);
  const partner = s.people.find((p) => p.role === 'Partner' && !p.married && p.diedAt == null);
  if (parents.length === 0 || !partner) return null;
  if (partner.stats.Generosity > 55 && partner.stats.Craziness < 60) return null;

  const parent = pick(parents);
  return {
    id: uid('ev_p_disapp'),
    kicker: 'Family Drama',
    title: `😒 ${parent.name} Disapproves`,
    tone: 'bad',
    body: `Your ${npcLabel(parent).toLowerCase()} says ${pronounOf(parent.gender).sub} disapproves of you dating ${partner.name}!`,
    buttons: [
      {
        label: 'Defend partner',
        variant: 'primary',
        onClick: () =>
          onMutate((d) => {
            const par = d.people.find((p) => p.id === parent.id);
            const lvr = d.people.find((p) => p.id === partner.id);
            if (par) par.rel = clamp(par.rel - 16);
            if (lvr) lvr.rel = clamp(lvr.rel + 14);
            addLog(d, `I defended ${partner.name} against ${parent.name}'s disapproval.`, 'love');
          }),
      },
      {
        label: 'Break up with partner',
        variant: 'danger',
        onClick: () =>
          onMutate((d) => {
            const par = d.people.find((p) => p.id === parent.id);
            const lvr = d.people.find((p) => p.id === partner.id);
            if (par) par.rel = clamp(par.rel + 12);
            if (lvr) {
              lvr.role = 'Ex';
              lvr.engaged = false;
              lvr.rel = clamp(lvr.rel - 30);
            }
            addLog(d, `I broke up with ${partner.name} because ${parent.name} disapproved.`, 'bad');
          }),
      },
      {
        label: 'Ignore',
        variant: 'secondary',
        onClick: () =>
          onMutate((d) => addLog(d, `I ignored ${parent.name}'s complaints about ${partner.name}.`)),
      },
    ],
  };
}

export function buildRelativeComingOutPopup(s: CharacterState, onMutate: MutateFn): PopupRequest | null {
  const candidates = s.people.filter(
    (p) =>
      ['Child', 'Sibling', 'Mother', 'Father', 'Nephew', 'Grandchild'].includes(p.role) &&
      p.diedAt == null &&
      !p.sexuality &&
      npcAgeOf(p, s.age) >= 12,
  );
  if (candidates.length === 0) return null;

  const rel = pick(candidates);
  const orientation = Math.random() < 0.6 ? 'Gay' : 'Bisexual';
  const roleName = npcLabel(rel).toLowerCase();

  if (rel.role !== 'Child') {
    return {
      id: uid('ev_comeout_note'),
      kicker: 'Coming Out',
      title: `🏳️‍🌈 ${rel.name}`,
      tone: 'default',
      body: `Your ${roleName}, ${rel.name}, came out as ${orientation}.`,
      buttons: [
        {
          label: 'OK',
          variant: 'primary',
          onClick: () =>
            onMutate((d) => {
              const target = d.people.find((p) => p.id === rel.id);
              if (target) target.sexuality = orientation;
              addLog(d, `🏳️‍🌈 My ${roleName}, ${rel.name}, came out as ${orientation}.`, 'milestone');
            }),
        },
      ],
    };
  }

  return {
    id: uid('ev_comeout'),
    kicker: 'Coming Out',
    title: `🏳️‍🌈 ${rel.name}`,
    tone: 'default',
    body: `Your ${roleName}, ${rel.name}, came out to you as ${orientation}.\n\nHow do you react?`,
    buttons: [
      {
        label: 'Accept & support',
        variant: 'primary',
        onClick: () =>
          onMutate((d) => {
            const target = d.people.find((p) => p.id === rel.id);
            if (target) {
              target.sexuality = orientation;
              target.rel = clamp(target.rel + 20);
              target.interactedThisYear = true;
            }
            d.happiness = clamp(d.happiness + 8);
            d.karma = clamp(d.karma + 6);
            addLog(d, `🏳️‍🌈 I warmly supported my ${roleName}, ${rel.name}, when ${pronounOf(rel.gender).sub} came out as ${orientation}!`, 'milestone');
          }),
      },
      {
        label: 'Remain neutral',
        variant: 'secondary',
        onClick: () =>
          onMutate((d) => {
            const target = d.people.find((p) => p.id === rel.id);
            if (target) target.sexuality = orientation;
            addLog(d, `My ${roleName}, ${rel.name}, came out as ${orientation}. I stayed neutral.`);
          }),
      },
      {
        label: `Reject ${pronounOf(rel.gender).obj}`,
        variant: 'danger',
        onClick: () =>
          onMutate((d) => {
            const target = d.people.find((p) => p.id === rel.id);
            if (target) {
              target.sexuality = orientation;
              target.rel = clamp(target.rel - 40);
            }
            d.karma = clamp(d.karma - 12);
            addLog(d, `I rejected my ${roleName}, ${rel.name}, after ${pronounOf(rel.gender).sub} came out as ${orientation}.`, 'bad');
          }),
      },
    ],
  };
}

export function buildChildCollegeTuitionPopup(s: CharacterState, onMutate: MutateFn): PopupRequest | null {
  if (s.age < 18) return null;
  const child = s.people.find(
    (p) =>
      p.role === 'Child' &&
      p.diedAt == null &&
      !p.abandoned &&
      npcAgeOf(p, s.age) === 18 &&
      !p.actionCounts['tuitionAsked'],
  );
  if (!child) return null;

  const major = pick(COLLEGE_MAJORS);
  const tuition = rand(18_000, 68_000);

  return {
    id: uid('ev_tuition'),
    kicker: 'College Tuition',
    title: `🎓 ${child.name}`,
    body: `${child.name} got into university to study ${major} and asks you to pay ${formatMoney(tuition)} in tuition.\n\nBank balance: ${formatMoney(s.cash)}`,
    buttons: [
      {
        label: `Pay (${formatMoney(tuition)})`,
        variant: 'primary',
        onClick: () => {
          if (s.cash < tuition) {
            const drop = rand(25, 35);
            onMutate((d) => {
              const t = d.people.find((p) => p.id === child.id);
              if (t) {
                t.actionCounts = { ...t.actionCounts, tuitionAsked: 1 };
                t.rel = clamp(t.rel - drop);
              }
              addLog(d, `I couldn't afford ${child.name}'s ${formatMoney(tuition)} college tuition.`, 'bad');
            });
            return;
          }
          onMutate((d) => {
            d.cash -= tuition;
            const t = d.people.find((p) => p.id === child.id);
            if (t) {
              t.actionCounts = { ...t.actionCounts, tuitionAsked: 1 };
              t.rel = clamp(t.rel + 25);
              t.education = `University (${major})`;
            }
            d.happiness = clamp(d.happiness + 8);
            addLog(d, `🎓 I paid ${formatMoney(tuition)} for ${child.name}'s ${major} degree!`, 'milestone');
          });
        },
      },
      {
        label: 'Disapprove of major',
        variant: 'secondary',
        onClick: () =>
          onMutate((d) => {
            const t = d.people.find((p) => p.id === child.id);
            if (t) {
              t.actionCounts = { ...t.actionCounts, tuitionAsked: 1 };
              t.rel = clamp(t.rel - 20);
            }
            addLog(d, `I disapproved of ${child.name}'s ${major} major and refused tuition.`, 'bad');
          }),
      },
      {
        label: 'Deny tuition',
        variant: 'danger',
        onClick: () => {
          const drop = rand(25, 35);
          onMutate((d) => {
            const t = d.people.find((p) => p.id === child.id);
            if (t) {
              t.actionCounts = { ...t.actionCounts, tuitionAsked: 1 };
              t.rel = clamp(t.rel - drop);
            }
            addLog(d, `I refused to pay ${child.name}'s college tuition.`, 'bad');
          });
        },
      },
    ],
  };
}

export function buildFamilyDeathInheritancePopup(s: CharacterState, onMutate: MutateFn): PopupRequest | null {
  const candidates = s.people.filter(
    (p) =>
      ['Mother', 'Father', 'Sibling', 'Partner'].includes(p.role) &&
      p.diedAt == null &&
      (npcAgeOf(p, s.age) >= 72 || Math.random() < 0.015),
  );
  if (candidates.length === 0) return null;
  const victim = pick(candidates);
  const ageAtDeath = npcAgeOf(victim, s.age);
  const roleName = npcLabel(victim);
  const heirs = Math.max(1, s.people.filter((p) => p.role === 'Sibling' && p.diedAt == null).length + 1);
  const inheritance =
    victim.rel >= 50 && victim.money > 0 ? Math.round(victim.money / heirs) : 0;

  return {
    id: uid('ev_fdeath'),
    kicker: 'Passing',
    title: `🕯️ ${victim.name} Passed Away`,
    tone: 'bad',
    body: `Your ${roleName.toLowerCase()}, ${victim.name}, died at age ${ageAtDeath}.${inheritance > 0 ? `\n\n${pronounOf(victim.gender).Sub} left you ${formatMoney(inheritance)} in ${pronounOf(victim.gender).pos} will.` : `\n\n${pronounOf(victim.gender).Sub} left you nothing.`}`,
    buttons: [
      {
        label: 'Rest in Peace',
        variant: 'primary',
        onClick: () => {
          onMutate((d) => {
            const t = d.people.find((p) => p.id === victim.id);
            if (t) {
              t.formerRole = t.role;
              t.role = 'Late';
              t.diedAt = d.age;
              t.diedAge = ageAtDeath;
              t.deathCause = ageAtDeath >= 65 ? 'Natural causes' : 'Accident';
            }
            if (inheritance > 0) d.cash += inheritance;
            d.happiness = clamp(d.happiness - rand(14, 24));
            addLog(
              d,
              `🕯️ My ${roleName.toLowerCase()}, ${victim.name}, passed away at age ${ageAtDeath}.${inheritance > 0 ? ` Inherited ${formatMoney(inheritance)}.` : ''}`,
              'bad',
            );
          });
        },
      },
    ],
  };
}

// ============================================================================
// Category D: Social & Interpersonal Friction
// ============================================================================

/**
 * Step 7 Post-Action Hook: Disagreement triggered when a Conversation rolls poorly.
 */
export function buildPostConversationDisagreementPopup(
  s: CharacterState,
  npc: NPC,
  onMutate: MutateFn,
  onNotify: (pop: PopupRequest) => void,
): PopupRequest {
  const imprisoned = s.jailYears > 0;
  const buttons: PopupButton[] = [
    {
      label: 'Apologize',
      variant: 'primary',
      onClick: () =>
        onMutate((d) => {
          const t = d.people.find((p) => p.id === npc.id);
          if (t) {
            t.rel = clamp(t.rel + 3);
            t.interactedThisYear = true;
          }
          addLog(d, `I apologized to ${npc.name} after our conversation got heated.`);
        }),
    },
    {
      label: 'Agree to disagree',
      variant: 'secondary',
      onClick: () =>
        onMutate((d) => {
          const t = d.people.find((p) => p.id === npc.id);
          if (t) {
            t.rel = clamp(t.rel - 2);
            t.interactedThisYear = true;
          }
          addLog(d, `${npc.name} and I agreed to disagree.`);
        }),
    },
  ];

  if (!imprisoned && isInsultEligible(s, npc).ok) {
    buttons.push({
      label: `Insult ${pronounOf(npc.gender).obj}`,
      variant: 'danger',
      onClick: () => insultNPC(s, npc, onMutate, onNotify),
    });
  }
  if (!imprisoned && isAssaultEligible(s, npc).ok) {
    buttons.push({
      label: `Assault ${pronounOf(npc.gender).obj}`,
      variant: 'danger',
      onClick: () => assaultNPC(s, npc, onMutate, onNotify),
    });
  }

  return {
    id: uid('ev_disagree'),
    kicker: 'Disagreement',
    title: `🗣️ ${npc.name}`,
    tone: 'bad',
    body: `Your conversation with ${npc.name} turned into a tense disagreement!\n\nHow do you handle it?`,
    buttons,
  };
}

export function buildPeerPressureDrugsPopup(s: CharacterState, onMutate: MutateFn): PopupRequest | null {
  if (s.age < 13 || s.jailYears > 0) return null;
  const friend = s.people.find(
    (p) => p.role === 'Friend' && p.diedAt == null && p.stats.Craziness >= 75,
  );
  if (!friend) return null;
  const drug = pick(DRUG_OFFERS);

  return {
    id: uid('ev_peer_drug'),
    kicker: 'Peer Pressure',
    title: `💊 ${friend.name}`,
    tone: 'bad',
    body: `Your wild friend ${friend.name} offers to try ${drug} with you!`,
    buttons: [
      {
        label: 'Agree to try it',
        variant: 'danger',
        onClick: () => {
          const addicted = Math.random() < 0.35;
          onMutate((d) => {
            const t = d.people.find((p) => p.id === friend.id);
            if (t) t.rel = clamp(t.rel + 10);
            d.health = clamp(d.health - rand(6, 14));
            d.smarts = clamp(d.smarts - rand(2, 6));
            if (addicted && !d.illnesses.some((i) => /addiction/i.test(i.name))) {
              d.illnesses.push({ name: `${drug.charAt(0).toUpperCase() + drug.slice(1)} Addiction`, severity: 5, yearsActive: 0 });
            }
            addLog(
              d,
              `I tried ${drug} with ${friend.name}.${addicted ? ' I became addicted!' : ''}`,
              'bad',
            );
          });
        },
      },
      {
        label: 'Make an excuse',
        variant: 'secondary',
        onClick: () => {
          const dip = rand(2, 4);
          onMutate((d) => {
            const t = d.people.find((p) => p.id === friend.id);
            if (t) t.rel = clamp(t.rel - dip);
            addLog(d, `I made an excuse to turn down ${drug} from ${friend.name}.`);
          });
        },
      },
      {
        label: 'Outright decline',
        variant: 'primary',
        onClick: () => {
          const drop = rand(10, 18);
          onMutate((d) => {
            const t = d.people.find((p) => p.id === friend.id);
            if (t) t.rel = clamp(t.rel - drop);
            d.karma = clamp(d.karma + 4);
            addLog(d, `I flatly turned down ${friend.name}'s offer of ${drug}.`);
          });
        },
      },
    ],
  };
}

// ============================================================================
// Yearly Event Dispatcher (`evaluateRelationshipEvents`)
// ============================================================================

export function evaluateRelationshipEvents(
  s: CharacterState,
  onMutate: MutateFn,
): PopupRequest[] {
  const builders: Array<() => PopupRequest | null> = [
    () => buildUnfriendedPopup(s, onMutate),
    () => buildBreakupEventPopup(s, onMutate),
    () => buildDivorceEventPopup(s, onMutate),
    () => buildBestFriendRequestPopup(s, onMutate),
    () => buildFriendBecomesEnemyPopup(s, onMutate),
    () => buildTeenCrushRumorPopup(s, onMutate),
    () => buildIntimacyAndVirginityPopup(s, onMutate),
    () => buildStep7PregnancyPopup(s, onMutate),
    () => buildMiscarriageOrStillbirthPopup(s, onMutate),
    () => buildSpouseMisconductPopup(s, onMutate),
    () => buildStepFamilyLinkPopup(s, onMutate),
    () => buildParentSpendTimePopup(s, onMutate),
    () => buildParentDisapprovesPartnerPopup(s, onMutate),
    () => buildRelativeComingOutPopup(s, onMutate),
    () => buildChildCollegeTuitionPopup(s, onMutate),
    () => buildFamilyDeathInheritancePopup(s, onMutate),
    () => buildPeerPressureDrugsPopup(s, onMutate),
  ];

  // Shuffle so all lifecycle events get fair rotation across years
  for (let i = builders.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [builders[i], builders[j]] = [builders[j], builders[i]];
  }

  for (const fn of builders) {
    if (Math.random() > 0.35) continue;
    const pop = fn();
    if (pop) return [pop];
  }
  return [];
}
