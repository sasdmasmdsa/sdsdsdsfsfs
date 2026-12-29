import { sfx } from './audio';
import { addLog, bumpYearlyCount, getYearlyCount } from './engine';
import { maybeEscalateFriendToEnemy } from './friendsAndExes';
import { CharacterState, Gender, NPC, PopupRequest } from './types';
import { clamp, pick, pronounOf, rand, uid } from './utils';

type MutateFn = (
  fn: (draft: CharacterState) => void,
  popups?: PopupRequest[],
  confetti?: boolean,
) => void;

export const COMPLIMENT_POOL: string[] = [
  'A baller',
  'A boss',
  'A bubbly personality',
  'A champion',
  'A closer',
  'A dark horse',
  'A diamond in the rough',
  'A fighter',
  'A gem',
  'A genius',
  'A goddess',
  'A good kid',
  'A jewel',
  'A legend',
  'A mack',
  'A mack daddy',
  'A pimp',
  'A pimp daddy',
  'A player',
  'A revolutionary',
  'A smart cookie',
  'A treasure',
  'A winner',
  'A wizard',
  'A visionary',
  'Adorable',
  'Admirable',
  'An alpha male/female',
  'An eager beaver',
  'An OG',
  'Attractive',
  'Beautiful',
  'Brave',
  'Bright',
  'Brilliant',
  'Charming',
  'Chill',
  'Clever',
  'Cool',
  'Courageous',
  'Cute',
  'Dapper',
  'Dashing',
  'Delightful',
  'Dope',
  'Elite',
  'Fascinating',
  'Fearless',
  'Fine',
  'Fresh',
  'Funny',
  'Golden',
  'Good-looking',
  'Gorgeous',
  'Groovy',
  'Hilarious',
  'Hip',
  'Humorous',
  'Inspiring',
  'Intelligent',
  'Intriguing',
  'Legit',
  'Magnificent',
  'Motivating',
  'Neat',
  'Nifty',
  'One-of-a-kind',
  'Perfect 10',
  'Phenomenal',
  'Put-together',
  'Rad',
  'Smart',
  'Smooth',
  'Sparkling',
  'Spectacular',
  'Stellar',
  'Strong',
  'Stunning',
  'Stylish',
  'Suave',
  'Swell',
  'Swole',
  'Terrific',
  "The bee's knees",
  'The best',
  'The boss of it all',
  'The greatest',
  'The life of the party',
  'The man',
  'The top dog',
  'Unparalleled',
  'Unrivaled',
  'Wise',
  'Wonderful',
  'World-class',
];

export function pickComplimentPhrase(gender: Gender): string {
  const raw = pick(COMPLIMENT_POOL);
  if (raw === 'An alpha male/female') {
    return gender === 'F' ? 'An alpha female' : 'An alpha male';
  }
  return raw;
}

export type ComplimentOutcomeKind =
  | 'SUCCESS'
  | 'MUTUAL_SUCCESS'
  | 'IGNORE'
  | 'INSULT_BACK'
  | 'FACULTY_WARNING';

/**
 * Step 6A: Compliment Interaction Engine.
 * Applies role-specific modifiers (Classmate popularity, CoWorker professionalism,
 * School Faculty boundary warning, Supervisor suck-up penalty) and Mutual Compliment bonus.
 */
export function runComplimentInteraction(
  s: CharacterState,
  npc: NPC,
  onMutate: MutateFn,
): PopupRequest {
  const phrase = pickComplimentPhrase(npc.gender);
  const playerPop = s.schoolPopularity ?? 50;
  const npcPop = clamp(Math.round((npc.stats.Looks + npc.stats.Smarts) / 2), 10, 98);
  const prof = npc.professionalism ?? (npc.role === 'Coworker' ? rand(25, 90) : 50);
  const cool = npc.coolness ?? rand(20, 82);
  const isSupervisor = npc.role === 'Coworker' && Boolean(npc.isSupervisor);
  const isCoworker = npc.role === 'Coworker' && !npc.isSupervisor;
  const isClassmate = npc.role === 'Classmate';
  const isFaculty = npc.role === 'Faculty';

  // Determine base failure odds
  let failOdds = npc.rel >= 40 ? 0.08 : npc.rel >= 30 ? 0.25 : 0.58;
  if (isClassmate && npcPop - playerPop > 25) failOdds += 0.32;
  if (isCoworker && prof > 70) failOdds += 0.34;
  if (isFaculty && (npc.rel < 45 || cool < 38)) failOdds += 0.45;
  failOdds = clamp(Math.round(failOdds * 100), 4, 92) / 100;

  let outcome: ComplimentOutcomeKind;
  if (Math.random() < failOdds) {
    if (isFaculty && (npc.rel < 45 || cool < 38)) {
      outcome = 'FACULTY_WARNING';
    } else if (
      (npc.rel < 25 && npc.stats.Craziness > 50) ||
      (isClassmate && npcPop - playerPop > 25 && Math.random() < 0.55) ||
      (isCoworker && prof < 35 && Math.random() < 0.65)
    ) {
      outcome = 'INSULT_BACK';
    } else {
      outcome = 'IGNORE';
    }
  } else {
    const mutualOdds =
      clamp(
        Math.round(15 + (npc.rel / 100) * 18 + (npc.stats.Generosity / 100) * 12),
        15,
        46,
      ) / 100;
    outcome = Math.random() < mutualOdds ? 'MUTUAL_SUCCESS' : 'SUCCESS';
  }

  const suckUpCount = isSupervisor
    ? s.people.filter(
        (other) =>
          other.id !== npc.id &&
          other.diedAt == null &&
          other.role === 'Coworker' &&
          !other.isSupervisor,
      ).length
    : 0;

  const applySuckUpPenalty = (d: CharacterState) => {
    if (!isSupervisor) return;
    d.people.forEach((other) => {
      if (
        other.id !== npc.id &&
        other.diedAt == null &&
        other.role === 'Coworker' &&
        !other.isSupervisor
      ) {
        other.rel = clamp(other.rel - rand(2, 5));
      }
    });
  };

  const pr = pronounOf(npc.gender);

  if (outcome === 'MUTUAL_SUCCESS') {
    const reply = pickComplimentPhrase(s.gender);
    const boost = rand(12, 20);
    const compKey = `npc_comp_${npc.id}`;
    const hasEffect = getYearlyCount(s, compKey) < 2;
    sfx.win(s.muted);
    onMutate(
      (d) => {
        bumpYearlyCount(d, compKey);
        const target = d.people.find((p) => p.id === npc.id);
        if (target) {
          if (hasEffect) target.rel = clamp(target.rel + boost);
          target.interactedThisYear = true;
        }
        if (hasEffect) {
          d.happiness = clamp(d.happiness + 8);
          applySuckUpPenalty(d);
        }
        addLog(
          d,
          `😘 I complimented ${npc.name}, calling ${pr.obj} "${phrase}." ${pr.Sub} smiled and called me "${reply}" back! It's mutual!${hasEffect && suckUpCount > 0 ? ` (${suckUpCount} coworker${suckUpCount === 1 ? '' : 's'} thought I was sucking up.)` : ''}`,
          'milestone',
        );
      },
      undefined,
      hasEffect,
    );
    return {
      id: uid('comp_mut'),
      kicker: "It's mutual",
      title: `😘 ${npc.name}`,
      tone: 'good',
      body: `You complimented ${npc.name}, calling ${pr.obj} "${phrase}."\n\n${pr.Sub} blushed and called you "${reply}" right back!${hasEffect && suckUpCount > 0 ? `\n\nYour coworkers noticed you sucking up to the boss.` : ''}`,
      dismissLabel: 'Awesome!',
    };
  }

  if (outcome === 'SUCCESS') {
    const boost = rand(5, 12);
    const compKey = `npc_comp_${npc.id}`;
    const hasEffect = getYearlyCount(s, compKey) < 2;
    onMutate((d) => {
      bumpYearlyCount(d, compKey);
      const target = d.people.find((p) => p.id === npc.id);
      if (target) {
        if (hasEffect) target.rel = clamp(target.rel + boost);
        target.interactedThisYear = true;
      }
      if (hasEffect) applySuckUpPenalty(d);
      addLog(
        d,
        `😘 I complimented ${npc.name}, calling ${pr.obj} "${phrase}." ${pr.Sub} loved it!${hasEffect && suckUpCount > 0 ? ` (${suckUpCount} coworker${suckUpCount === 1 ? '' : 's'} thought I was sucking up.)` : ''}`,
      );
    });
    return {
      id: uid('comp_ok'),
      kicker: 'Compliment',
      title: `😊 ${npc.name}`,
      tone: 'good',
      body: `You called ${npc.name} "${phrase}." ${pr.Sub} smiled and appreciated the compliment!${suckUpCount > 0 ? `\n\nYour coworkers noticed you sucking up to the boss.` : ''}`,
      dismissLabel: 'OK',
    };
  }

  if (outcome === 'FACULTY_WARNING') {
    const loss = rand(5, 10);
    onMutate((d) => {
      const target = d.people.find((p) => p.id === npc.id);
      if (target) {
        target.rel = clamp(target.rel - loss);
        target.interactedThisYear = true;
      }
      addLog(
        d,
        `I complimented ${npc.name} ("${phrase}"), and ${pr.sub} warned me that flattering faculty is inappropriate.`,
        'bad',
      );
    });
    return {
      id: uid('comp_fac'),
      kicker: 'Boundary Warning',
      title: `⚠️ ${npc.name}`,
      tone: 'bad',
      body: `You called ${npc.name} "${phrase}."\n\n${pr.Sub} frowned and warned you that flattering school faculty is inappropriate.`,
      dismissLabel: 'OK',
    };
  }

  if (outcome === 'IGNORE') {
    const loss = rand(3, 8);
    onMutate((d) => {
      const target = d.people.find((p) => p.id === npc.id);
      if (target) {
        target.rel = clamp(target.rel - loss);
        target.interactedThisYear = true;
        maybeEscalateFriendToEnemy(target);
      }
      applySuckUpPenalty(d);
      addLog(
        d,
        `I complimented ${npc.name}, calling ${pr.obj} "${phrase}," but ${pr.sub} completely ignored me.${suckUpCount > 0 ? ' (Coworkers rolled their eyes.)' : ''}`,
      );
    });
    return {
      id: uid('comp_ign'),
      kicker: 'Ignored',
      title: `😐 ${npc.name}`,
      tone: 'default',
      body: `You called ${npc.name} "${phrase}," but ${pr.sub} gave you the cold shoulder and walked away.${suckUpCount > 0 ? `\n\nYour coworkers noticed you sucking up to the boss.` : ''}`,
      dismissLabel: 'OK',
    };
  }

  // INSULT_BACK
  const loss = rand(8, 15);
  onMutate((d) => {
    const target = d.people.find((p) => p.id === npc.id);
    if (target) {
      target.rel = clamp(target.rel - loss);
      target.interactedThisYear = true;
      maybeEscalateFriendToEnemy(target);
    }
    d.happiness = clamp(d.happiness - 6);
    applySuckUpPenalty(d);
    addLog(
      d,
      `I complimented ${npc.name} ("${phrase}"), and ${pr.sub} insulted me right back!`,
      'bad',
    );
  });

  return {
    id: uid('comp_ins'),
    kicker: 'Insulted Back!',
    title: `🤬 ${npc.name}`,
    tone: 'bad',
    body: `You called ${npc.name} "${phrase}," and ${pr.sub} mocked and insulted you right back!\n\nHow will you respond?`,
    buttons: [
      {
        label: 'Forgive / Ignore',
        variant: 'secondary',
        onClick: () =>
          onMutate((d) => {
            d.karma = clamp(d.karma + 4);
            addLog(d, `I brushed off ${npc.name}'s rude comeback.`);
          }),
      },
      {
        label: 'Insult Back',
        variant: 'primary',
        onClick: () =>
          onMutate((d) => {
            const target = d.people.find((p) => p.id === npc.id);
            if (target) {
              target.rel = clamp(target.rel - rand(10, 18));
              maybeEscalateFriendToEnemy(target);
            }
            d.happiness = clamp(d.happiness + 4);
            addLog(d, `I fired an insult right back at ${npc.name}!`, 'bad');
          }),
      },
      {
        label: 'Assault',
        variant: 'danger',
        onClick: () => {
          sfx.damage(s.gender, s.muted);
          onMutate((d) => {
            const target = d.people.find((p) => p.id === npc.id);
            if (target) {
              target.rel = clamp(target.rel - rand(30, 45));
              maybeEscalateFriendToEnemy(target);
            }
            d.karma = clamp(d.karma - 15);
            d.health = clamp(d.health - rand(4, 14));
            addLog(d, `I snapped and assaulted ${npc.name} after ${pr.sub} mocked my compliment!`, 'bad');
          });
        },
      },
    ],
  };
}
