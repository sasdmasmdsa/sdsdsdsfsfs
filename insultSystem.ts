import { sfx } from './audio';
import { FIRST_NAMES, LAST_NAMES } from './data';
import { addLog } from './engine';
import { evaluateExRestrainingOrder, maybeEscalateFriendToEnemy } from './friendsAndExes';
import { triggerLoverArgument } from './romanceAndParenting';
import { CharacterState, NPC, PopupRequest, RelationshipRole } from './types';
import { clamp, npcLabel, pick, pronounOf, rand, uid } from './utils';

type MutateFn = (
  fn: (draft: CharacterState) => void,
  popups?: PopupRequest[],
  confetti?: boolean,
) => void;

export interface InsultEntry {
  text: string;
  kind: 'noun' | 'adjective';
  mature: boolean;
}

export const ACHIEVEMENT_HOOKS = {
  skeezy_achievement: {
    id: 'ACH_SKEEZY',
    triggerPhrase: 'skeezy',
    condition: 'npc_insults_player',
    description: "Get called 'Skeezy' by another person.",
  },
} as const;

/**
 * Mature flag marks strong profanity, slurs, or sexual insults so players under age 12
 * receive age-appropriate schoolyard insults instead.
 */
const MATURE_TEXTS = new Set<string>([
  'a bang hole',
  'a bastard',
  'a bitch',
  'a biznatch',
  'a biznitch',
  'a bung hole',
  'a cocksucker',
  'a crow-toed slut',
  'a c*nt',
  'a dickhead',
  'a dillhole',
  'a douchebag',
  'a douchelord',
  'a douche canoe',
  'a douche nozzle',
  'a dumbass',
  'a fatass',
  'a floozie',
  'a hoe',
  'a hoebag',
  'a hoochie',
  'a jumpoff',
  'a penis face',
  'a pussy',
  'a r*tard',
  'a rumpleforeskin',
  'a sausage jockey',
  'a sausage shark',
  'a shithole',
  'a sloot',
  'a slut',
  'a tramp',
  'a turd burglar',
  'a twat',
  'a wack-ass sucka',
  'a wanker',
  'a whore',
  'an ass clown',
  'an ass face',
  'an ass hat',
  'an asshole',
  'an inbreeder',
  'bitchy',
  'douchey',
  'numbnuts',
  'r*tarded',
  'skank',
  'slutty',
]);

export const NOUN_PHRASES: readonly string[] = [
  'a 539',
  'a bang hole',
  'a bastard',
  'a bedwetter',
  'a birdbrain',
  'a bitch',
  'a biznatch',
  'a biznitch',
  'a blockhead',
  'a bung hole',
  'a buttface',
  'a chickenhead',
  'a chump',
  'a cockalorum',
  'a cocksucker',
  'a coward',
  'a cretin',
  'a crow-toed slut',
  'a c*nt',
  'a dickhead',
  'a dimwit',
  'a dillhole',
  'a dingbat',
  'a dingleberry',
  'a dipstick',
  'a dork',
  'a douchebag',
  'a douchelord',
  'a douche canoe',
  'a douche nozzle',
  'a driggle-draggle',
  'a dumbass',
  'a dummy',
  'a dunce',
  'a fatass',
  'a floozie',
  'a freak',
  'a gas factory',
  'a goblin',
  'a hag',
  'a hoe',
  'a hoebag',
  'a hoochie',
  'a jerk',
  'a jumpoff',
  'a knuckle dragger',
  'a lamebrain',
  'a lint licker',
  'a loner',
  'a loser',
  'a maniac',
  'a moron',
  'a mouth-breather',
  'a nerd',
  'a nimrod',
  'a penis face',
  'a peon',
  'a philistine',
  'a pig',
  'a pleb',
  'a pumpkinhead',
  'a punk',
  'a pussy',
  'a putz',
  'a r*tard',
  'a rumpleforeskin',
  'a sausage jockey',
  'a sausage shark',
  'a scallywag',
  'a schmuck',
  'a shithole',
  'a simpleton',
  'a sleazeball',
  'a sloot',
  'a slut',
  'a snake',
  'a snollygoster',
  'a sucker',
  'a tart',
  'a tool',
  'a tramp',
  'a triple-chin',
  'a troublemaker',
  'a turd burglar',
  'a twat',
  'a twit',
  'a villain',
  'a vulture',
  'a wack-ass sucka',
  'a wanker',
  'a weasel',
  'a wench',
  'a weirdo',
  'a whore',
  'an abomination to mankind',
  'an airhead',
  'an ass clown',
  'an ass face',
  'an ass hat',
  'an asshole',
  'an idiot',
  'an imbecile',
  'an inbreeder',
  'an ingrate',
];

export const ADJECTIVES: readonly string[] = [
  'awful',
  'bitchy',
  'brainless',
  'careless',
  'cheap',
  'daft',
  'douchey',
  'dumb',
  'evil',
  'fatty',
  'foolhardy',
  'mediocre at best',
  'mentally defective',
  'nasty',
  'numbnuts',
  'obtuse',
  'psycho',
  'putrid',
  'rancid',
  'ratchet',
  'r*tarded',
  'skank',
  'skeezy',
  'slutty',
  'smelly',
  'stinky',
  'stupid',
  'trashy',
  'troglodyte',
  'weak',
  'weaksauce',
];

export const INSULT_CATALOG: InsultEntry[] = [
  ...NOUN_PHRASES.map((text): InsultEntry => ({
    text,
    kind: 'noun',
    mature: MATURE_TEXTS.has(text),
  })),
  ...ADJECTIVES.map((text): InsultEntry => ({
    text,
    kind: 'adjective',
    mature: MATURE_TEXTS.has(text),
  })),
];

export function pickInsultEntry(playerAge: number): InsultEntry {
  const pool =
    playerAge < 12
      ? INSULT_CATALOG.filter((item) => !item.mature)
      : INSULT_CATALOG;
  return pick(pool.length > 0 ? pool : INSULT_CATALOG);
}

export function isInsultEligible(
  s: CharacterState,
  npc: NPC,
): { ok: boolean; reason?: string } {
  if (npc.role === 'Late' || npc.diedAt != null) {
    return { ok: false, reason: 'Unavailable' };
  }
  if (npc.restrainingOrder) {
    return { ok: false, reason: 'Blocked by restraining order' };
  }
  if (s.jailYears > 0) {
    return { ok: false, reason: 'Unavailable while incarcerated' };
  }
  if (s.age < 3) {
    return { ok: false, reason: 'Unlocks at age 3' };
  }
  return { ok: true };
}

function maybeUnlockSkeezy(
  s: CharacterState,
  entry: InsultEntry,
  npcName: string,
): { unlockedNow: boolean; popup?: PopupRequest } {
  if (
    !entry.text.toLowerCase().includes(ACHIEVEMENT_HOOKS.skeezy_achievement.triggerPhrase)
  ) {
    return { unlockedNow: false };
  }
  const alreadyEarned = (s.unlockedAchievements ?? []).includes(
    ACHIEVEMENT_HOOKS.skeezy_achievement.id,
  );
  if (alreadyEarned) return { unlockedNow: false };

  return {
    unlockedNow: true,
    popup: {
      id: uid('ach_skeezy'),
      kicker: 'Achievement Unlocked!',
      title: '🏆 Skeezy',
      tone: 'award',
      body: `${npcName} called you "${entry.text}"!\n\nYou unlocked the Skeezy achievement: ${ACHIEVEMENT_HOOKS.skeezy_achievement.description}`,
      dismissLabel: 'Nice!',
    },
  };
}

function applySkeezyIfNeeded(draft: CharacterState, shouldUnlock: boolean): void {
  if (!shouldUnlock) return;
  const list = draft.unlockedAchievements ?? [];
  if (!list.includes(ACHIEVEMENT_HOOKS.skeezy_achievement.id)) {
    draft.unlockedAchievements = [...list, ACHIEVEMENT_HOOKS.skeezy_achievement.id];
    addLog(draft, '🏆 Achievement unlocked: Skeezy!', 'award');
  }
}

function maybeBuildInsultHrPopup(
  s: CharacterState,
  npc: NPC,
  insultText: string,
  onMutate: MutateFn,
): PopupRequest | null {
  if (npc.role !== 'Coworker' || !s.work) return null;
  const prof = npc.professionalism ?? 50;
  let hrOdds = 0.34;
  if (npc.isSupervisor) hrOdds += 0.24;
  if (prof > 65) hrOdds += 0.16;
  hrOdds = clamp(Math.round(hrOdds * 100), 22, 85) / 100;
  if (Math.random() >= hrOdds) return null;

  const perfDrop = rand(15, 30);
  const newPerf = clamp(s.work.performance - perfDrop);
  const fired =
    newPerf <= 15 || (Boolean(npc.isSupervisor) && Math.random() < 0.45);
  const company = s.work.company;
  const jobTitle = s.work.title;

  const pr = pronounOf(npc.gender);

  if (fired) {
    return {
      id: uid('insult_hr_fire'),
      kicker: 'HR Complaint',
      title: 'Fired for Harassment!',
      tone: 'bad',
      body: `${npc.name} reported you to Human Resources for calling ${pr.obj} "${insultText}."\n\n${company} immediately terminated your position as ${jobTitle}.`,
      buttons: [
        {
          label: 'Leave Office',
          variant: 'danger',
          onClick: () =>
            onMutate((d) => {
              d.work = null;
              d.happiness = clamp(d.happiness - 15);
              addLog(
                d,
                `🚨 ${npc.name} reported me to HR for insulting ${pr.obj} ("${insultText}"), and ${company} fired me!`,
                'bad',
              );
            }),
        },
      ],
    };
  }

  return {
    id: uid('insult_hr_warn'),
    kicker: 'HR Reprimand',
    title: 'Reported to HR',
    tone: 'bad',
    body: `${npc.name} reported you to HR for calling ${pr.obj} "${insultText}."\n\nYou received a formal reprimand.`,
    meters: [
      {
        label: 'Performance',
        value: newPerf,
        tone: newPerf >= 60 ? 'good' : newPerf >= 30 ? 'warn' : 'bad',
      },
    ],
    buttons: [
      {
        label: 'Acknowledge',
        variant: 'primary',
        onClick: () =>
          onMutate((d) => {
            if (d.work) {
              d.work.performance = clamp(d.work.performance - perfDrop);
            }
            d.happiness = clamp(d.happiness - 8);
            addLog(
              d,
              `⚠️ ${npc.name} reported me to HR after I insulted ${pr.obj} ("${insultText}").`,
              'bad',
            );
          }),
      },
    ],
  };
}

function rollRetaliationKind(npc: NPC): 'IGNORE' | 'COUNTER_INSULT' | 'ASSAULT' {
  const craziness = npc.stats.Craziness ?? 50;
  const willpower = npc.stats.Willpower ?? 50;
  const aggro = clamp(Math.round(craziness * 0.7 + (100 - willpower) * 0.3), 0, 100);

  let assaultOdds = 0.2;
  if (craziness > 75) assaultOdds += 0.22;
  else if (aggro > 65) assaultOdds += 0.1;
  else if (craziness < 25) assaultOdds -= 0.08;

  const counterOdds = 0.4;
  const r = Math.random();
  if (r < assaultOdds) return 'ASSAULT';
  if (r < assaultOdds + counterOdds) return 'COUNTER_INSULT';
  return 'IGNORE';
}

/**
 * Step 6D: Player-initiated Insult action on any eligible living human NPC.
 */
export function insultNPC(
  s: CharacterState,
  npc: NPC,
  onMutate: MutateFn,
  onNotify: (pop: PopupRequest) => void,
  opts?: { isEx?: boolean },
): void {
  const eligibility = isInsultEligible(s, npc);
  if (!eligibility.ok) return;

  const pr = pronounOf(npc.gender);
  const playerInsult = pickInsultEntry(s.age);

  // Base -15 to -35 scaled slightly by NPC craziness / sensitivity
  const craziness = npc.stats.Craziness ?? 50;
  const sensitivityBonus = Math.round((craziness - 50) * 0.12);
  const baseDrop = clamp(rand(15, 35) + sensitivityBonus, 15, 35);

  const reaction = rollRetaliationKind(npc);
  const hrPop = maybeBuildInsultHrPopup(s, npc, playerInsult.text, onMutate);
  const partnerExists = Boolean(opts?.isEx && s.people.some((x) => x.role === 'Partner'));
  const exArgPop = partnerExists ? triggerLoverArgument(s, 'ex_contact', onMutate) : null;
  const roPops = opts?.isEx ? evaluateExRestrainingOrder(s, npc, false, onMutate) : [];

  const followUps: PopupRequest[] = [];
  if (hrPop) followUps.push(hrPop);
  if (exArgPop) followUps.push(exArgPop);
  if (roPops.length > 0) followUps.push(...roPops);

  if (reaction === 'IGNORE') {
    onNotify({
      id: uid('ins_ign'),
      kicker: 'Insult',
      title: `😠 ${npc.name}`,
      tone: 'bad',
      body: `You called ${npc.name} "${playerInsult.text}."\n\n${pr.Sub} glared at you and walked away without saying a word.`,
      dismissLabel: 'OK',
    });

    onMutate(
      (d) => {
        const target = d.people.find((p) => p.id === npc.id);
        if (target) {
          target.rel = clamp(target.rel - baseDrop);
          target.interactedThisYear = true;
          maybeEscalateFriendToEnemy(target);
        }
        d.karma = clamp(d.karma - 3);
        addLog(
          d,
          `🤬 I insulted ${npc.name}, calling ${pr.obj} "${playerInsult.text}." ${pr.Sub} glared and walked away.`,
          'bad',
        );
      },
      followUps.length > 0 ? followUps : undefined,
    );
    return;
  }

  if (reaction === 'COUNTER_INSULT') {
    const reply = pickInsultEntry(s.age);
    const extraDrop = rand(5, 10);
    const totalDrop = baseDrop + extraDrop;
    const skeezy = maybeUnlockSkeezy(s, reply, npc.name);
    const queue = [...followUps];
    if (skeezy.popup) queue.unshift(skeezy.popup);

    onNotify({
      id: uid('ins_cnt'),
      kicker: 'Insulted Back!',
      title: `🤬 ${npc.name}`,
      tone: 'bad',
      body: `You called ${npc.name} "${playerInsult.text}."\n\n${pr.Sub} snapped back and called you "${reply.text}!"`,
      dismissLabel: 'OK',
    });

    onMutate(
      (d) => {
        const target = d.people.find((p) => p.id === npc.id);
        if (target) {
          target.rel = clamp(target.rel - totalDrop);
          target.interactedThisYear = true;
          maybeEscalateFriendToEnemy(target);
        }
        d.happiness = clamp(d.happiness - 5);
        d.karma = clamp(d.karma - 3);
        applySkeezyIfNeeded(d, skeezy.unlockedNow);
        addLog(
          d,
          `🤬 I called ${npc.name} "${playerInsult.text}," and ${pr.sub} called me "${reply.text}" right back!`,
          'bad',
        );
      },
      queue.length > 0 ? queue : undefined,
      skeezy.unlockedNow,
    );
    return;
  }

  // PHYSICAL ASSAULT retaliation
  const dmg = rand(6, 18);
  const extraDrop = rand(5, 12);
  const totalDrop = baseDrop + extraDrop;
  sfx.damage(s.gender, s.muted);

  onNotify({
    id: uid('ins_assault'),
    kicker: 'Assaulted!',
    title: `👊 ${npc.name}`,
    tone: 'bad',
    body: `You called ${npc.name} "${playerInsult.text}."\n\n${pr.Sub} completely lost it and physically attacked you!`,
    dismissLabel: 'Ouch!',
  });

  onMutate(
    (d) => {
      const target = d.people.find((p) => p.id === npc.id);
      if (target) {
        target.rel = clamp(target.rel - totalDrop);
        target.interactedThisYear = true;
        maybeEscalateFriendToEnemy(target);
      }
      d.health = clamp(d.health - dmg);
      d.happiness = clamp(d.happiness - 8);
      d.karma = clamp(d.karma - 3);
      addLog(
        d,
        `👊 I called ${npc.name} "${playerInsult.text}," and ${pr.sub} attacked me!`,
        'bad',
      );
    },
    followUps.length > 0 ? followUps : undefined,
  );
}

function makeTempStrangerName(): string {
  return `${pick([...FIRST_NAMES.F, ...FIRST_NAMES.M])} ${pick(LAST_NAMES)}`;
}

function resolvePlayerAssaultOutcome(
  s: CharacterState,
  offenderName: string,
  offenderId: string | null,
  defendedRelativeId: string | null,
  onMutate: MutateFn,
): void {
  const isMinor = s.age < 18;
  const injury = rand(4, 16);
  const arrested = !isMinor && Math.random() < 0.42;
  const suspended = isMinor && Boolean(s.education) && Math.random() < 0.5;
  sfx.damage(s.gender, s.muted);

  const relBoost = defendedRelativeId ? rand(15, 25) : 0;

  onMutate(
    (d) => {
      if (offenderId) {
        const off = d.people.find((p) => p.id === offenderId);
        if (off) {
          off.rel = clamp(off.rel - rand(25, 40));
          off.interactedThisYear = true;
          maybeEscalateFriendToEnemy(off);
        }
      }
      if (defendedRelativeId) {
        const relNpc = d.people.find((p) => p.id === defendedRelativeId);
        if (relNpc) {
          relNpc.rel = clamp(relNpc.rel + relBoost);
          relNpc.interactedThisYear = true;
        }
      }
      d.health = clamp(d.health - injury);
      d.karma = clamp(d.karma - 12);

      if (arrested) {
        const years = rand(1, 2);
        d.jailYears = Math.max(d.jailYears, years);
        d.criminalRecord += 1;
        d.work = null;
        addLog(
          d,
          `🚔 I attacked ${offenderName}${defendedRelativeId ? ' to defend my relative' : ''}! I was injured and arrested for ${years} year${years === 1 ? '' : 's'}!`,
          'bad',
        );
      } else if (suspended) {
        d.schoolStrikes = (d.schoolStrikes ?? 0) + 1;
        addLog(
          d,
          `🏫 I attacked ${offenderName}${defendedRelativeId ? ' to defend my relative' : ''} and got suspended from school!`,
          'bad',
        );
      } else {
        addLog(
          d,
          `👊 I fought ${offenderName}${defendedRelativeId ? ' to defend my relative' : ''}!`,
          'bad',
        );
      }
    },
    arrested
      ? [
          {
            id: uid('ins_arr'),
            kicker: 'Arrested!',
            title: '🚔 Assault Charge',
            tone: 'bad',
            body: `Police arrested you for assaulting ${offenderName}. You were sentenced to prison.`,
            dismissLabel: 'OK',
          },
        ]
      : suspended
        ? [
            {
              id: uid('ins_susp'),
              kicker: 'Suspended!',
              title: '🏫 Principal’s Office',
              tone: 'bad',
              body: `You were suspended from school for fighting ${offenderName}.`,
              dismissLabel: 'OK',
            },
          ]
        : [
            {
              id: uid('ins_fight'),
              kicker: 'Physical Fight',
              title: `👊 Brawl with ${offenderName}`,
              tone: 'bad',
              body: `You traded blows with ${offenderName} and got bruised up.${relBoost ? `\nYour relative appreciated you stepping up!` : ''}`,
              dismissLabel: 'OK',
            },
          ],
  );
}

/**
 * Step 6D: Random Incoming Insult targeting the player (yearly tick).
 */
export function rollIncomingInsultPopup(
  s: CharacterState,
  onMutate: MutateFn,
): PopupRequest | null {
  if (s.age < 3 || s.jailYears > 0) return null;
  if (Math.random() >= 0.24) return null;

  const candidates = s.people.filter(
    (p) =>
      p.role !== 'Late' &&
      p.diedAt == null &&
      !p.restrainingOrder &&
      !p.abandoned &&
      ['Classmate', 'Coworker', 'Friend', 'Enemy', 'Sibling', 'Ex', 'Fling'].includes(p.role),
  );
  const chosenNpc = candidates.length > 0 && Math.random() < 0.72 ? pick(candidates) : null;
  const offenderName = chosenNpc ? chosenNpc.name : makeTempStrangerName();
  const offenderGender: 'F' | 'M' = chosenNpc ? chosenNpc.gender : Math.random() < 0.5 ? 'F' : 'M';
  const offenderPr = pronounOf(offenderGender);
  const offenderLabel = chosenNpc ? npcLabel(chosenNpc).toLowerCase() : 'stranger';
  const entry = pickInsultEntry(s.age);

  const skeezy = maybeUnlockSkeezy(s, entry, offenderName);

  // Immediately unlock the Skeezy achievement if triggered!
  if (skeezy.unlockedNow) {
    onMutate(
      (d) => applySkeezyIfNeeded(d, true),
      skeezy.popup ? [skeezy.popup] : undefined,
      true,
    );
  }

  return {
    id: uid('rand_ins'),
    kicker: 'Insulted!',
    title: `😠 ${offenderName}`,
    tone: 'bad',
    body: `Your ${offenderLabel}, ${offenderName}, walked up and called you "${entry.text}!"\n\nHow do you respond?`,
    buttons: [
      {
        label: `Insult ${offenderPr.Pos === 'Her' ? 'Her' : 'Him'} Back`,
        variant: 'primary',
        onClick: () => {
          const reply = pickInsultEntry(s.age);
          const relDrop = rand(15, 30);
          const counterAssault = Math.random() < (chosenNpc && chosenNpc.stats.Craziness > 75 ? 0.38 : 0.22);
          const dmg = counterAssault ? rand(5, 14) : 0;
          if (counterAssault) sfx.damage(s.gender, s.muted);

          onMutate(
            (d) => {
              if (chosenNpc) {
                const target = d.people.find((p) => p.id === chosenNpc.id);
                if (target) {
                  target.rel = clamp(target.rel - relDrop);
                  target.interactedThisYear = true;
                  maybeEscalateFriendToEnemy(target);
                }
              }
              if (dmg > 0) d.health = clamp(d.health - dmg);
              addLog(
                d,
                `${offenderName} called me "${entry.text}," so I called ${offenderPr.obj} "${reply.text}" back!${counterAssault ? ` ${offenderPr.Sub} attacked me!` : ''}`,
                'bad',
              );
            },
            counterAssault
              ? [
                  {
                    id: uid('ins_retal'),
                    kicker: 'Counter-Attack!',
                    title: `👊 ${offenderName}`,
                    tone: 'bad',
                    body: `You called ${offenderName} "${reply.text}," and ${offenderPr.sub} hit you back!`,
                    dismissLabel: 'Ouch!',
                  },
                ]
              : undefined,
          );
        },
      },
      {
        label: `Forgive ${offenderPr.obj === 'her' ? 'Her' : 'Him'}`,
        variant: 'secondary',
        onClick: () => {
          onMutate((d) => {
            if (chosenNpc) {
              const target = d.people.find((p) => p.id === chosenNpc.id);
              if (target) {
                target.rel = clamp(target.rel - (Math.random() < 0.5 ? 0 : 2));
                target.interactedThisYear = true;
              }
            }
            d.karma = clamp(d.karma + rand(3, 6));
            addLog(
              d,
              `${offenderName} called me "${entry.text}," but I chose to forgive ${offenderPr.obj} and keep the peace.`,
            );
          });
        },
      },
      {
        label: `Assault ${offenderPr.obj === 'her' ? 'Her' : 'Him'}`,
        variant: 'danger',
        onClick: () => {
          resolvePlayerAssaultOutcome(
            s,
            offenderName,
            chosenNpc?.id ?? null,
            null,
            onMutate,
          );
        },
      },
    ],
  };
}

const RELATIVE_ROLES: RelationshipRole[] = [
  'Mother',
  'Father',
  'Sibling',
  'Partner',
  'Child',
  'Grandchild',
  'Nephew',
];

/**
 * Step 6D: Random Relative Insulted event (yearly tick).
 */
export function rollRelativeInsultedPopup(
  s: CharacterState,
  onMutate: MutateFn,
): PopupRequest | null {
  if (s.age < 4 || s.jailYears > 0) return null;
  if (Math.random() >= 0.16) return null;

  const relatives = s.people.filter(
    (p) => p.role !== 'Late' && p.diedAt == null && !p.abandoned && RELATIVE_ROLES.includes(p.role),
  );
  if (relatives.length === 0) return null;

  const targetRel = pick(relatives);
  const relPr = pronounOf(targetRel.gender);
  const relRoleLabel = npcLabel(targetRel).toLowerCase();

  const thirdParties = s.people.filter(
    (p) =>
      p.id !== targetRel.id &&
      p.role !== 'Late' &&
      p.diedAt == null &&
      !RELATIVE_ROLES.includes(p.role) &&
      !p.restrainingOrder,
  );
  const offender = thirdParties.length > 0 && Math.random() < 0.55 ? pick(thirdParties) : null;
  const offenderName = offender ? offender.name : makeTempStrangerName();
  const entry = pickInsultEntry(s.age);

  return {
    id: uid('rel_ins'),
    kicker: 'Family Drama',
    title: `🛡️ ${targetRel.name} Insulted!`,
    tone: 'bad',
    body: `${offenderName} insulted your ${relRoleLabel}, ${targetRel.name}, calling ${relPr.obj} "${entry.text}" right in front of you!\n\nHow do you react?`,
    buttons: [
      {
        label: 'Defend Relative',
        variant: 'primary',
        onClick: () => {
          const relGain = rand(10, 20);
          const offLoss = 20;
          const retaliated = Math.random() < (offender && offender.stats.Craziness > 70 ? 0.4 : 0.2);
          const dmg = retaliated ? rand(4, 12) : 0;
          if (retaliated) sfx.damage(s.gender, s.muted);

          onMutate(
            (d) => {
              const rNpc = d.people.find((p) => p.id === targetRel.id);
              if (rNpc) {
                rNpc.rel = clamp(rNpc.rel + relGain);
                rNpc.interactedThisYear = true;
              }
              if (offender) {
                const oNpc = d.people.find((p) => p.id === offender.id);
                if (oNpc) {
                  oNpc.rel = clamp(oNpc.rel - offLoss);
                  oNpc.interactedThisYear = true;
                  maybeEscalateFriendToEnemy(oNpc);
                }
              }
              if (dmg > 0) d.health = clamp(d.health - dmg);
              addLog(
                d,
                `🛡️ I defended ${targetRel.name} after ${offenderName} called ${relPr.obj} "${entry.text}."${retaliated ? ` ${offenderName} shoved me in retaliation!` : ''}`,
                retaliated ? 'bad' : 'milestone',
              );
            },
            retaliated
              ? [
                  {
                    id: uid('rel_retal'),
                    kicker: 'Retaliation!',
                    title: `👊 ${offenderName}`,
                    tone: 'bad',
                    body: `${offenderName} didn't like you defending ${targetRel.name} and shoved you!`,
                    dismissLabel: 'OK',
                  },
                ]
              : undefined,
          );
        },
      },
      {
        label: 'Attack Offender',
        variant: 'danger',
        onClick: () => {
          resolvePlayerAssaultOutcome(
            s,
            offenderName,
            offender?.id ?? null,
            targetRel.id,
            onMutate,
          );
        },
      },
      {
        label: 'Ignore / Stay Out',
        variant: 'secondary',
        onClick: () => {
          const loss = rand(10, 20);
          onMutate((d) => {
            const rNpc = d.people.find((p) => p.id === targetRel.id);
            if (rNpc) {
              rNpc.rel = clamp(rNpc.rel - loss);
              rNpc.interactedThisYear = true;
            }
            addLog(
              d,
              `I stayed quiet when ${offenderName} called my ${relRoleLabel} (${targetRel.name}) "${entry.text}."`,
              'bad',
            );
          });
        },
      },
    ],
  };
}
