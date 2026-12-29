import { sfx } from './audio';
import { addLog } from './engine';
import { evaluateExRestrainingOrder, maybeEscalateFriendToEnemy } from './friendsAndExes';
import { triggerLoverArgument } from './romanceAndParenting';
import { CharacterState, Gender, NPC, PopupRequest } from './types';
import { clamp, npcAgeOf, pick, pronounOf, rand, uid } from './utils';

type MutateFn = (
  fn: (draft: CharacterState) => void,
  popups?: PopupRequest[],
  confetti?: boolean,
) => void;

export type AttackMoveType =
  | 'unarmed'
  | 'bladed_or_unarmed'
  | 'severe'
  | 'gun_only'
  | 'launcher_only';

export interface AttackMoveDef {
  move: string;
  type: AttackMoveType;
}

/**
 * Step 6F: Complete ASSAULT_CATALOG datasets (normalized spelling).
 */
export const ATTACK_MOVES: readonly AttackMoveDef[] = [
  { move: 'Backhanded', type: 'unarmed' },
  { move: 'Banged', type: 'unarmed' },
  { move: 'Bashed', type: 'unarmed' },
  { move: 'Beat', type: 'unarmed' },
  { move: 'Bit', type: 'unarmed' },
  { move: 'Blew Up', type: 'launcher_only' },
  { move: 'Bopped', type: 'unarmed' },
  { move: 'Bruised', type: 'unarmed' },
  { move: 'Burst', type: 'unarmed' },
  { move: 'Busted', type: 'unarmed' },
  { move: 'Cracked', type: 'unarmed' },
  { move: 'Cut', type: 'bladed_or_unarmed' },
  { move: 'Detached', type: 'severe' },
  { move: 'Flattened', type: 'unarmed' },
  { move: 'Fractured', type: 'unarmed' },
  { move: 'Grazed', type: 'unarmed' },
  { move: 'Hit', type: 'unarmed' },
  { move: 'Impaled', type: 'severe' },
  { move: 'Inverted', type: 'severe' },
  { move: 'Jammed', type: 'unarmed' },
  { move: 'Kicked', type: 'unarmed' },
  { move: 'Lacerated', type: 'unarmed' },
  { move: 'Loosened', type: 'unarmed' },
  { move: 'Mangled', type: 'severe' },
  { move: 'Pierced', type: 'severe' },
  { move: 'Pinched', type: 'unarmed' },
  { move: 'Poached', type: 'unarmed' },
  { move: 'Poked', type: 'unarmed' },
  { move: 'Popped', type: 'unarmed' },
  { move: 'Pounded', type: 'unarmed' },
  { move: 'Punched', type: 'unarmed' },
  { move: 'Punctured', type: 'severe' },
  { move: 'Ripped', type: 'severe' },
  { move: 'Scraped', type: 'unarmed' },
  { move: 'Severed', type: 'severe' },
  { move: 'Shot', type: 'gun_only' },
  { move: 'Slapped', type: 'unarmed' },
  { move: 'Sliced', type: 'bladed_or_unarmed' },
  { move: 'Smacked', type: 'unarmed' },
  { move: 'Spanked', type: 'unarmed' },
  { move: 'Squashed', type: 'unarmed' },
  { move: 'Squeezed', type: 'unarmed' },
  { move: 'Stabbed', type: 'bladed_or_unarmed' },
  { move: 'Stamped', type: 'unarmed' },
  { move: 'Stretched', type: 'unarmed' },
  { move: 'Trampled', type: 'unarmed' },
  { move: 'Walloped', type: 'unarmed' },
  { move: 'Whacked', type: 'unarmed' },
  { move: 'Whipped', type: 'unarmed' },
];

export const BODY_PARTS = {
  universal: [
    'Anal Cavity',
    'Ankle',
    'Anus',
    'Arm',
    'Armpit',
    'Back',
    'Belly Button',
    'Booty',
    'Brain',
    'Buttocks',
    'Calf',
    'Cheek',
    'Chest',
    'Chin',
    'Coccyx',
    'Ear',
    'Elbow',
    'Eyeball',
    'Eyebrow',
    'Eyelid',
    'Face',
    'Finger',
    'Fist',
    'Foot',
    'Forehead',
    'Hair',
    'Heel',
    'Hip',
    'Jugular',
    'Knee',
    'Kneecap',
    'Knuckle',
    'Larynx',
    'Lips',
    'Mouth',
    'Nipple',
    'Nose',
    'Nostril',
    'Patella',
    'Rectum',
    'Rump',
    'Scalp',
    'Shin',
    'Spleen',
    'Spine',
    'Stomach',
    'Toenail',
    'Tooth',
    'Torso',
    'Waist',
  ],
  female_only: ['Areola', 'Breast', 'Clitoris', 'Ovaries', 'Vagina'],
  male_only: ["Adam's Apple", 'Penis', 'Scrotum', 'Testicle', 'Testicular Sack'],
} as const;

export const FAMOUS_FIGHTERS: readonly string[] = [
  'Bruce Lee',
  'Chuck Norris',
  'Jackie Chan',
  'Mike Tyson',
  'Muhammad Ali',
  'Conor McGregor',
  'Ronda Rousey',
  'Floyd Mayweather',
  'Jean-Claude Van Damme',
  'Jet Li',
];

export const ATTACK_OBJECTS: readonly string[] = [
  'Assault Rifle',
  'Automatic Rifle',
  'Baton',
  'Baseball Bat',
  'Belt',
  'Blowgun',
  'Brass Knuckles',
  'Canister of Mace',
  'Cannon',
  'Coffee Mug',
  'Crossbow',
  'Crucifix',
  'Dagger',
  'Frying Pan',
  'Grenade Launcher',
  'Guided Missile',
  'Hatchet',
  'Hunting Knife',
  'Ice Pick',
  'Knife',
  'Knuckleduster',
  'Laser Blaster',
  'Lightsaber',
  'Machine Gun',
  'Molotov',
  'Musket',
  'Pen',
  'Pepper Spray',
  'Prosthetic Leg',
  'Razor Blade',
  'Revolver',
  'Rolling Pin',
  'Scissors',
  'Scythe',
  'Shotgun',
  'Spear',
  'Spiked Mace',
  'Spoon',
  'Switchblade',
  'Sword',
];

export const ASSAULT_CATALOG = {
  moves: ATTACK_MOVES,
  bodyParts: BODY_PARTS,
  famousFighters: FAMOUS_FIGHTERS,
  objects: ATTACK_OBJECTS,
};

const CRITICAL_PARTS = new Set<string>([
  'Jugular',
  'Brain',
  'Spine',
  'Larynx',
  'Spleen',
  "Adam's Apple",
  'Penis',
  'Scrotum',
  'Testicle',
  'Testicular Sack',
  'Clitoris',
  'Ovaries',
]);

const LIGHT_PARTS = new Set<string>([
  'Toenail',
  'Hair',
  'Eyebrow',
  'Eyelid',
  'Belly Button',
  'Knuckle',
  'Finger',
  'Fist',
  'Heel',
  'Ear',
]);

function isSameCountry(s: CharacterState, npc: NPC): boolean {
  return !npc.locationCountry || npc.locationCountry === s.country;
}

export function isAssaultEligible(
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
  if (s.age < 5) {
    return { ok: false, reason: 'Unlocks at age 5' };
  }
  if (!isSameCountry(s, npc)) {
    return {
      ok: false,
      reason: `Lives in ${npc.locationCountry} — out of reach`,
    };
  }
  return { ok: true };
}

export function getAvailableAttackMoves(): AttackMoveDef[] {
  // gun_only ("Shot") and launcher_only ("Blew Up") require firearms/launchers not equipped by default.
  return ATTACK_MOVES.filter(
    (m) => m.type !== 'gun_only' && m.type !== 'launcher_only',
  );
}

export function getBodyPartsForGender(gender: Gender): string[] {
  return gender === 'F'
    ? [...BODY_PARTS.universal, ...BODY_PARTS.female_only]
    : [...BODY_PARTS.universal, ...BODY_PARTS.male_only];
}

function moveWeight(move: AttackMoveDef): number {
  if (move.type === 'severe') return rand(28, 46);
  if (move.type === 'bladed_or_unarmed') return rand(20, 36);
  if (move.type === 'launcher_only') return rand(55, 85);
  if (move.type === 'gun_only') return rand(45, 75);
  return rand(10, 26);
}

function partMultiplier(part: string): number {
  if (CRITICAL_PARTS.has(part)) return 1.45;
  if (LIGHT_PARTS.has(part)) return 0.55;
  return 1.0;
}

function formatMoveVerb(move: string): string {
  return move.toLowerCase();
}

function resolveAssaultStrike(
  s: CharacterState,
  npc: NPC,
  openingMove: AttackMoveDef,
  openingPart: string,
  onMutate: MutateFn,
  onNotify: (pop: PopupRequest) => void,
  opts?: { isEx?: boolean },
): void {
  const pr = pronounOf(npc.gender);
  const availableMoves = getAvailableAttackMoves();
  const validParts = getBodyPartsForGender(npc.gender);

  const followCount = rand(1, 2);
  const strikes: Array<{ move: AttackMoveDef; part: string }> = [
    { move: openingMove, part: openingPart },
  ];
  for (let i = 0; i < followCount; i++) {
    strikes.push({
      move: pick(availableMoves),
      part: pick(validParts),
    });
  }

  // Famous Fighter Easter Egg (~10% roll, higher if martial/trained or high willpower)
  const martialBonus =
    (s.didThisYear['martial'] ?? 0) > 0 || (s.willpower ?? 50) >= 80 ? 0.1 : 0;
  const fighterSlot =
    Math.random() < 0.1 + martialBonus ? rand(0, strikes.length - 1) : -1;
  const fighterName = fighterSlot >= 0 ? pick(FAMOUS_FIGHTERS) : null;

  // Build narrative readout
  const partsText = strikes.map((st, idx) => {
    const partLower = st.part.toLowerCase();
    if (idx === fighterSlot && fighterName) {
      return `went ${fighterName} on ${pr.pos} ${partLower}`;
    }
    return `${formatMoveVerb(st.move.move)} ${pr.pos} ${partLower}`;
  });

  const narrative =
    partsText.length === 2
      ? `You ${partsText[0]}! Then you ${partsText[1]}!`
      : `You ${partsText[0]}! Then you ${partsText[1]} and ${partsText[2]}!`;

  // Compute damage (0–100%)
  const healthFactor = 0.65 + (s.health / 100) * 0.5;
  let rawDamage = 0;
  strikes.forEach((st) => {
    rawDamage += moveWeight(st.move) * partMultiplier(st.part);
  });
  if (fighterName) rawDamage += rand(12, 24);
  const damageDealt = clamp(Math.round(rawDamage * healthFactor), 8, 100);
  const fatal = damageDealt >= 100;

  const relDrop = rand(40, 100);
  const karmaDrop = fatal ? 60 : rand(15, 40);
  const npcAge = npcAgeOf(npc, s.age);

  const followUps: PopupRequest[] = [];

  // Counterattack & Armed Object Retaliation (if NPC survives)
  let counterDmg = 0;
  let counterKilledPlayer = false;
  let counterPopup: PopupRequest | null = null;
  let counterLog = '';

  if (!fatal) {
    const craziness = npc.stats.Craziness ?? 50;
    const willpower = npc.stats.Willpower ?? 50;
    const aggro = (craziness * 0.65 + (100 - willpower) * 0.35) / 100;
    const retaliateOdds = clamp(Math.round((0.32 + aggro * 0.45) * 100), 25, 82) / 100;

    if (Math.random() < retaliateOdds) {
      const armed = Math.random() < 0.35;
      const playerParts = getBodyPartsForGender(s.gender);
      const targetPart = pick(playerParts).toLowerCase();

      if (armed) {
        const weapon = pick(ATTACK_OBJECTS);
        counterDmg = rand(15, 65);
        counterKilledPlayer = s.health - counterDmg <= 0 && Math.random() < 0.25;
        counterLog = `⚔️ ${npc.name} retaliated with a ${weapon} and hit my ${targetPart}!`;
        counterPopup = {
          id: uid('assault_cnt_arm'),
          kicker: 'Armed Counterattack!',
          title: `⚔️ ${npc.name} Fought Back!`,
          tone: 'bad',
          body: `${npc.name} grabbed a ${weapon} and attacked your ${targetPart}!${counterKilledPlayer ? `\n\nYour injuries were fatal...` : ''}`,
          meters: [
            {
              label: 'Health',
              value: counterKilledPlayer ? 0 : clamp(s.health - counterDmg),
              tone: 'bad',
            },
          ],
          dismissLabel: counterKilledPlayer ? 'Rest in Peace' : 'Ouch!',
        };
      } else {
        const counterMove = pick(ATTACK_MOVES.filter((m) => m.type === 'unarmed')).move.toLowerCase();
        counterDmg = rand(5, 25);
        counterLog = `👊 ${npc.name} counterattacked and ${counterMove} my ${targetPart}!`;
        counterPopup = {
          id: uid('assault_cnt'),
          kicker: 'Counterattack!',
          title: `👊 ${npc.name} Struck Back!`,
          tone: 'bad',
          body: `${npc.name} retaliated and ${counterMove} your ${targetPart}!`,
          meters: [
            {
              label: 'Health',
              value: clamp(s.health - counterDmg),
              tone: clamp(s.health - counterDmg) >= 50 ? 'good' : clamp(s.health - counterDmg) >= 25 ? 'warn' : 'bad',
            },
          ],
          dismissLabel: 'OK',
        };
      }
      if (counterPopup) followUps.push(counterPopup);
    }
  }

  // Workplace firing if adult attacks a Coworker or Supervisor
  const fireFromJob =
    !counterKilledPlayer && s.age >= 18 && npc.role === 'Coworker' && Boolean(s.work);
  const firedCompany = s.work?.company ?? '';
  const firedTitle = s.work?.title ?? '';

  // Disciplinary & Legal Consequences
  let legalPopup: PopupRequest | null = null;
  let arrestYears = 0;
  let isJuvie = false;
  let schoolAction: 'none' | 'reprimand' | 'suspend' | 'expel' = 'none';
  let legalLog = '';

  if (!counterKilledPlayer) {
    if (s.age < 18) {
      const interveneOdds = fatal ? 0.95 : 0.6;
      if (Math.random() < interveneOdds) {
        if (fatal || (damageDealt >= 75 && Math.random() < 0.35)) {
          isJuvie = true;
          arrestYears = fatal ? rand(3, 8) : rand(1, 2);
          legalLog = `🚔 I was sent to juvenile detention for ${arrestYears} year${arrestYears === 1 ? '' : 's'} after assaulting ${npc.name}${fatal ? ' (Fatal)' : ''}.`;
          legalPopup = {
            id: uid('assault_juvie'),
            kicker: fatal ? 'Homicide!' : 'Juvenile Detention',
            title: '🚔 Sent to Juvie',
            tone: 'bad',
            body: `Authorities intervened after your attack on ${npc.name}${fatal ? ` resulted in ${pronounOf(npc.gender).pos} death` : ''}.\n\nYou were sentenced to ${arrestYears} year${arrestYears === 1 ? '' : 's'} in juvenile detention.`,
            dismissLabel: 'OK',
          };
        } else if (s.education) {
          const strikesAfter = (s.schoolStrikes ?? 0) + (damageDealt >= 60 ? 2 : 1);
          if (strikesAfter >= 3 && s.age >= 12) {
            schoolAction = 'expel';
            legalLog = `🏫 I was expelled from school after assaulting ${npc.name}!`;
            legalPopup = {
              id: uid('assault_expel'),
              kicker: 'Expelled!',
              title: '🏫 Principal’s Office',
              tone: 'bad',
              body: `After assaulting ${npc.name}, the school board expelled you immediately.`,
              dismissLabel: 'OK',
            };
          } else if (damageDealt >= 45 || Math.random() < 0.55) {
            schoolAction = 'suspend';
            legalLog = `🏫 I was suspended from school after assaulting ${npc.name}.`;
            legalPopup = {
              id: uid('assault_susp'),
              kicker: 'Suspended!',
              title: '🏫 Principal’s Office',
              tone: 'bad',
              body: `The principal called your guardians and suspended you for assaulting ${npc.name}.`,
              dismissLabel: 'OK',
            };
          } else {
            schoolAction = 'reprimand';
            legalLog = `🏫 The principal reprimanded me for fighting ${npc.name}.`;
            legalPopup = {
              id: uid('assault_rep'),
              kicker: 'Reprimand',
              title: '🏫 Principal’s Office',
              tone: 'bad',
              body: `You received a stern reprimand from the principal for assaulting ${npc.name}.`,
              dismissLabel: 'OK',
            };
          }
        }
      }
    } else {
      const arrestOdds = fatal ? 0.95 : 0.7;
      if (Math.random() < arrestOdds) {
        arrestYears = fatal ? rand(10, 25) : rand(1, 4);
        const charge = fatal ? 'Manslaughter / Murder' : 'Assault';
        legalLog = `🚔 Police arrested me for ${charge} after attacking ${npc.name} (${arrestYears} year sentence).`;
        legalPopup = {
          id: uid('assault_arr'),
          kicker: 'Arrested!',
          title: `🚔 ${charge}`,
          tone: 'bad',
          body: `Police arrested you following your assault on ${npc.name}${fatal ? ` — ${pronounOf(npc.gender).sub} died from ${pronounOf(npc.gender).pos} injuries` : ''}.\n\nCharge: ${charge}\nSentence: ${arrestYears} year${arrestYears === 1 ? '' : 's'} in prison.${fireFromJob ? `\n\n${firedCompany} also terminated your job as ${firedTitle}.` : ''}`,
          dismissLabel: 'Go to Prison',
        };
      } else if (fireFromJob) {
        legalLog = `💼 ${firedCompany} fired me from my job as ${firedTitle} after I assaulted ${npc.name}.`;
        legalPopup = {
          id: uid('assault_fire'),
          kicker: 'Terminated!',
          title: '💼 Fired Immediately',
          tone: 'bad',
          body: `${firedCompany} immediately terminated your position as ${firedTitle} after you assaulted ${npc.name}.`,
          dismissLabel: 'OK',
        };
      }
    }
  }

  if (legalPopup) followUps.push(legalPopup);

  // Preserve Ex lover argument & restraining order hooks if targeting an Ex
  if (opts?.isEx && !fatal && !counterKilledPlayer) {
    if (s.people.some((x) => x.role === 'Partner')) {
      const arg = triggerLoverArgument(s, 'ex_contact', onMutate);
      if (arg) followUps.push(arg);
    }
    const roPops = evaluateExRestrainingOrder(s, npc, false, onMutate);
    if (roPops.length > 0) followUps.push(...roPops);
  }

  sfx.damage(s.gender, s.muted);

  const deathLine = fatal ? `\n\n${pr.Sub} died from ${pr.pos} injuries.` : '';
  onNotify({
    id: uid('assault_res'),
    kicker: fatal ? 'Fatal Assault!' : 'Assault',
    title: fatal ? `💀 ${npc.name}` : `👊 Assaulted ${npc.name}`,
    tone: 'bad',
    body: `${narrative}${deathLine}`,
    meters: [
      {
        label: 'Damage',
        value: damageDealt,
        tone: damageDealt >= 65 ? 'bad' : damageDealt >= 35 ? 'warn' : 'good',
      },
    ],
    dismissLabel: 'OK',
  });

  onMutate(
    (d) => {
      const target = d.people.find((p) => p.id === npc.id);
      if (target) {
        target.rel = clamp(target.rel - relDrop);
        target.interactedThisYear = true;
        if (fatal) {
          target.formerRole = target.role;
          target.role = 'Late';
          target.diedAt = d.age;
          target.diedAge = npcAge;
          target.deathCause = 'Assault injuries';
        } else {
          maybeEscalateFriendToEnemy(target);
        }
      }

      d.karma = clamp(d.karma - karmaDrop);
      if (counterDmg > 0) {
        d.health = clamp(d.health - counterDmg);
      }
      if (counterKilledPlayer) {
        d.health = 0;
        d.dead = true;
        d.deathCause = `Killed during a fight with ${npc.name}`;
      }

      if (fireFromJob) {
        d.work = null;
      }

      if (arrestYears > 0) {
        d.criminalRecord += 1;
        d.work = null;
        if (isJuvie) {
          d.juvieYears = Math.max(d.juvieYears ?? 0, arrestYears);
          d.jailYears = Math.max(d.jailYears, arrestYears);
        } else {
          d.jailYears = Math.max(d.jailYears, arrestYears);
        }
      } else if (schoolAction === 'suspend') {
        d.schoolStrikes = (d.schoolStrikes ?? 0) + (damageDealt >= 60 ? 2 : 1);
      } else if (schoolAction === 'expel') {
        d.schoolStrikes = (d.schoolStrikes ?? 0) + 3;
        d.education = null;
        d.droppedOut = true;
      } else if (schoolAction === 'reprimand') {
        d.schoolStrikes = (d.schoolStrikes ?? 0) + 1;
      }

      addLog(
        d,
        `👊 ${narrative}${fatal ? ` ${pr.Sub} died from ${pr.pos} injuries!` : ''} (${damageDealt}% Damage, -${karmaDrop} Karma)`,
        'bad',
      );
      if (counterLog) addLog(d, counterLog, 'bad');
      if (legalLog) addLog(d, legalLog, 'bad');
      if (counterKilledPlayer) {
        addLog(d, `💀 I died from my injuries during a fight with ${npc.name}.`, 'bad');
      }
    },
    followUps.length > 0 ? followUps : undefined,
  );
}

/**
 * Step 6F: Opens the Move + Target Body Part picker and launches the Assault flow.
 */
export function assaultNPC(
  s: CharacterState,
  npc: NPC,
  onMutate: MutateFn,
  onNotify: (pop: PopupRequest) => void,
  opts?: { isEx?: boolean },
): void {
  const eligibility = isAssaultEligible(s, npc);
  if (!eligibility.ok) return;

  const moves = getAvailableAttackMoves();
  const bodyParts = getBodyPartsForGender(npc.gender);

  onNotify({
    id: uid('assault_pick'),
    kicker: 'Assault',
    title: `👊 Attack ${npc.name}`,
    tone: 'bad',
    body: `Choose your opening strike and target body part. Assault carries serious injury, firing, and arrest risks.`,
    select: {
      label: 'Opening Attack Move',
      options: moves.map((m) => ({
        label: m.type === 'severe' ? `${m.move} (Severe)` : m.move,
        value: m.move,
      })),
      defaultValue: moves.find((m) => m.move === 'Punched')?.move ?? moves[0].move,
      extraSelect: {
        label: 'Target Body Part',
        options: bodyParts.map((part) => ({
          label: part,
          value: part,
        })),
        defaultValue: bodyParts.includes('Face') ? 'Face' : bodyParts[0],
      },
      actionLabel: 'Attack!',
      onConfirm: (moveName, partName) => {
        const chosenMove =
          moves.find((m) => m.move === moveName) ?? moves[0];
        const chosenPart =
          partName && bodyParts.includes(partName) ? partName : bodyParts[0];
        resolveAssaultStrike(
          s,
          npc,
          chosenMove,
          chosenPart,
          onMutate,
          onNotify,
          opts,
        );
      },
    },
  });
}
