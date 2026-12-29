import { COUNTRIES, NPC_JOBS } from './data';
import {
  AvatarConfig,
  CharacterState,
  Gender,
  NPC,
  PopupMeter,
  PopupRequest,
} from './types';
import { clamp, formatMoney, npcAgeOf, npcLabel, pick, uid } from './utils';

export type ProfileCategory =
  | 'Self'
  | 'Parents'
  | 'Siblings'
  | 'Love Interests'
  | 'Exes'
  | 'Children'
  | 'Pets'
  | 'School Faculty'
  | 'Classmates'
  | 'Supervisors'
  | 'Co-Workers';

export const COUNTRY_CODES: Record<string, string> = {
  'United States': 'USA',
  'United Kingdom': 'GBR',
  Canada: 'CAN',
  Australia: 'AUS',
  France: 'FRA',
  Germany: 'DEU',
  Spain: 'ESP',
  Italy: 'ITA',
  Ireland: 'IRL',
  Japan: 'JPN',
  'South Korea': 'KOR',
  China: 'CHN',
  Brazil: 'BRA',
  Mexico: 'MEX',
  India: 'IND',
  Russia: 'RUS',
  Nigeria: 'NGA',
  Philippines: 'PHL',
  'Saudi Arabia': 'SAU',
};

export function getCountryCode(countryName: string): string {
  if (COUNTRY_CODES[countryName]) return COUNTRY_CODES[countryName];
  return countryName.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'WLD';
}

export function getCountryFlag(countryName: string): string {
  return COUNTRIES.find((c) => c.name === countryName)?.flag ?? '🌍';
}

export function getNpcProfileCategory(npc: NPC): ProfileCategory {
  if (npc.role === 'Mother' || npc.role === 'Father') return 'Parents';
  if (npc.role === 'Sibling') return 'Siblings';
  if (npc.role === 'Partner' || npc.role === 'Fling') return 'Love Interests';
  if (npc.role === 'Ex') return 'Exes';
  if (npc.role === 'Child' || npc.role === 'Nephew') return 'Children';
  if (npc.role === 'Faculty') return 'School Faculty';
  if (npc.role === 'Classmate') return 'Classmates';
  if (npc.role === 'Coworker') return npc.isSupervisor ? 'Supervisors' : 'Co-Workers';
  if (npc.formerRole === 'Mother' || npc.formerRole === 'Father') return 'Parents';
  if (npc.formerRole === 'Sibling') return 'Siblings';
  if (npc.formerRole === 'Partner') return 'Love Interests';
  if (npc.formerRole === 'Child') return 'Children';
  return 'Co-Workers';
}

export function getMaritalStatus(s: CharacterState): string {
  const partner = s.people.find((p) => p.role === 'Partner');
  if (partner?.married) return 'Married';
  if (partner?.engaged) return 'Engaged';
  if (partner) return 'Dating';
  const lateSpouse = s.people.find((p) => p.role === 'Late' && p.formerRole === 'Partner' && p.married);
  if (lateSpouse) return 'Widowed';
  const ex = s.people.find((p) => p.role === 'Ex');
  if (ex) return 'Single (Ex)';
  return 'Single';
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Natural hair colour pool matching skin tone when no dyed hair overrides it. */
function naturalHairForSkin(skin: number, h: number): number {
  if (skin >= 6) return (h >> 4) % 2; // Jet black / Dark espresso
  if (skin >= 4) return (h >> 4) % 3; // Black / Espresso / Chestnut
  if (skin >= 2) return (h >> 4) % 5; // Black through Golden blonde
  return (h >> 4) % 7; // All natural shades (0..6)
}

/** Natural eye colour pool biased to match skin & family genetics. */
function naturalEyesForSkin(skin: number, h: number): number {
  if (skin >= 5) {
    const pool = [0, 0, 1, 1, 5]; // Mostly dark brown / amber / occasional hazel
    return pool[(h >> 6) % pool.length];
  }
  return (h >> 6) % 7;
}

/** Compute an unrelated NPC's deterministic base skin/hair/eyes. */
function unrelatedBaseTraits(h: number) {
  const skin = h % 8;
  return {
    skin,
    colour: naturalHairForSkin(skin, h),
    eyes: naturalEyesForSkin(skin, h),
  };
}

/** Deterministic layered avatar for NPCs with realistic biological family genetics & natural aging. */
export function deriveNpcAvatar(npc: NPC, age?: number, player?: CharacterState): AvatarConfig {
  const h = hashSeed(`${npc.id}:${npc.face}:${npc.name}`);
  const effectiveAge = age ?? 25;
  const fHairPool = [7, 8, 9, 10, 11, 4, 5];
  const youngMHairPool = [0, 1, 2, 3, 4, 5, 6];
  const olderMHairPool = [0, 1, 2, 3, 4, 5, 6, 12, 13];
  const mHairPool = effectiveAge >= 35 ? olderMHairPool : youngMHairPool;
  const isAuthority = npc.role === 'Faculty' || Boolean(npc.isSupervisor);
  const facialHair = (() => {
    if (npc.gender !== 'M' || effectiveAge < 16) return 0;
    if (effectiveAge < 18) return (h >> 10) % 6 === 0 ? 1 : 0; // Rare light stubble for older teens
    return (h >> 10) % 3 === 0 ? 1 + ((h >> 12) % 6) : 0;
  })();

  let { skin, colour, eyes } = unrelatedBaseTraits(h);

  if (player) {
    const baseRole = npc.role === 'Late' ? npc.formerRole : npc.role;
    const isBioParent =
      (baseRole === 'Mother' || baseRole === 'Father') && !npc.isStepParent;
    const isFullSibling =
      baseRole === 'Sibling' && !npc.isStepSibling && !npc.isHalfSibling;
    const isHalfSib = baseRole === 'Sibling' && Boolean(npc.isHalfSibling);
    const isBioChild =
      baseRole === 'Child' && !npc.isStepChild && !npc.isAdoptedChild;
    const isBioDescendantOrNiece =
      baseRole === 'Grandchild' || baseRole === 'Nephew';

    const pSkin = clamp(player.avatar.skin, 0, 7);
    const pHairIsNatural = player.avatar.colour >= 0 && player.avatar.colour <= 6;
    const pHair = pHairIsNatural
      ? player.avatar.colour
      : naturalHairForSkin(pSkin, hashSeed(player.name));
    const pEyes = clamp(player.avatar.eyes, 0, 6);
    const step = ((h >> 17) % 3) - 1; // -1, 0, or +1

    const inheritTraits = (targetSkin: number, allowWideEye = false) => {
      skin = clamp(targetSkin, 0, 7);
      // Keep family hair in the natural range matching skin tone + player family shade
      const hairCandidates =
        skin >= 5
          ? [0, 1]
          : skin >= 3
            ? [clamp(pHair - 1, 0, 2), clamp(pHair, 0, 2), 0]
            : [clamp(pHair - 1, 0, 6), pHair, clamp(pHair + 1, 0, 6)];
      colour = hairCandidates[(h >> 4) % hairCandidates.length];
      eyes =
        skin >= 5 && pEyes > 1 && !allowWideEye
          ? naturalEyesForSkin(skin, h)
          : (h >> 6) % 3 === 0
            ? naturalEyesForSkin(skin, h)
            : pEyes;
    };

    if (isBioParent || isFullSibling || isBioDescendantOrNiece) {
      inheritTraits(pSkin + step);
    } else if (isHalfSib) {
      const halfStep = ((h >> 17) % 5) - 2; // Slightly wider variation (-2..+2)
      inheritTraits(pSkin + halfStep, true);
    } else if (isBioChild) {
      const otherParent = npc.otherBioParent
        ? player.people.find((p) => p.name === npc.otherBioParent)
        : player.people.find((p) => p.role === 'Partner');
      if (otherParent) {
        const oh = hashSeed(`${otherParent.id}:${otherParent.face}:${otherParent.name}`);
        const oSkin = otherParent.role === 'Mother' || otherParent.role === 'Father'
          ? pSkin
          : unrelatedBaseTraits(oh).skin;
        const blended = Math.round((pSkin + oSkin) / 2);
        const childJitter = Math.abs(pSkin - oSkin) <= 1 ? step : ((h >> 17) % 3) - 1;
        inheritTraits(blended + childJitter, true);
      } else {
        inheritTraits(pSkin + step);
      }
    }
  }

  return {
    skin,
    hair: npc.gender === 'F' ? fHairPool[(h >> 2) % fHairPool.length] : mHairPool[(h >> 2) % mHairPool.length],
    colour,
    eyes,
    brows: npc.gender === 'F' ? ((h >> 8) % 2 === 0 ? 1 : 0) : (h >> 8) % 5,
    mouth: (h >> 9) % 2 === 0 ? 0 : 1,
    facialHair,
    glasses: isAuthority ? 1 : effectiveAge >= 8 && (h >> 13) % 5 === 0 ? 1 + ((h >> 14) % 2) : 0,
    accessory: npc.gender === 'F' && effectiveAge >= 12 && (h >> 15) % 4 === 0 ? 1 + ((h >> 16) % 2) : 0,
    extra: 0,
  };
}

export function estimateNpcStrictness(npc: NPC): number {
  if (npc.strictness != null) return clamp(npc.strictness);
  return clamp(Math.round(npc.stats.Craziness * 0.45 + npc.stats.Willpower * 0.55));
}

export function estimateNpcFertility(npc: NPC, age: number): number {
  if (age < 18) return 0;
  if (npc.gender === 'F') {
    if (age <= 29) return clamp(85 - Math.max(0, age - 22) * 2);
    if (age <= 39) return clamp(70 - (age - 29) * 5);
    if (age <= 47) return clamp(20 - (age - 39) * 2);
    return 1;
  }
  if (age <= 40) return 90;
  if (age <= 60) return clamp(90 - (age - 40) * 1.5);
  return clamp(55 - (age - 60));
}

export function getNpcRoleSubtitle(npc: NPC): string {
  if (npc.role === 'Mother' && npc.isStepParent) return 'Stepmother';
  if (npc.role === 'Father' && npc.isStepParent) return 'Stepfather';
  if (npc.role === 'Coworker' && npc.isSupervisor) return 'Supervisor';
  if (npc.role === 'Faculty') return 'School Faculty';
  if (npc.role === 'Partner') return npc.married ? 'Spouse' : npc.engaged ? 'Fiancé(e)' : 'Partner';
  if (npc.role === 'Fling') return 'Fling';
  return npcLabel(npc);
}

/**
 * Entry Point 3: Initial Encounter Card (Pre-Relationship Preview).
 * Exposes ONLY basic identity and 3 surface stat bars (Looks, Smarts, Craziness)
 * while hiding Money, Fertility, and Willpower until the player commits to interacting.
 */
export interface EncounterCandidate {
  name: string;
  gender: Gender;
  age: number;
  hint: string;
  looks: number;
  smarts: number;
  craziness: number;
}

export function buildInitialEncounterPopup(
  candidate: EncounterCandidate,
  onInteract: () => void,
  onIgnore?: () => void,
): PopupRequest {
  const genderLabel = candidate.gender === 'F' ? 'Female' : 'Male';
  return {
    id: uid('enc_card'),
    kicker: 'First Impression',
    title: candidate.name,
    body: `${candidate.hint}\n${genderLabel} · Age ${candidate.age}\n\nDeeper traits stay hidden until you choose to interact.`,
    meters: [
      { label: 'Looks', value: clamp(candidate.looks) },
      { label: 'Smarts', value: clamp(candidate.smarts) },
      { label: 'Craziness', value: clamp(candidate.craziness), tone: candidate.craziness >= 70 ? 'bad' : candidate.craziness >= 45 ? 'warn' : 'good' },
    ],
    buttons: [
      {
        label: 'Interact',
        variant: 'primary',
        onClick: onInteract,
      },
      {
        label: 'Ignore',
        variant: 'secondary',
        onClick: onIgnore,
      },
    ],
  };
}

/**
 * Role-adapted Full Profile Popup for any NPC category.
 */
export function buildFullNpcProfilePopup(s: CharacterState, npc: NPC): PopupRequest {
  const age = npcAgeOf(npc, s.age);
  const category = getNpcProfileCategory(npc);
  const subtitle = getNpcRoleSubtitle(npc);
  const kids = s.people.filter((c) => c.role === 'Child' && c.withPartner === npc.name);

  const metaLines: string[] = [
    `Category: ${category}`,
    `Gender: ${npc.gender === 'F' ? 'Female' : 'Male'} · Age ${age}`,
    `Occupation: ${age < 5 ? 'None' : age < 18 ? 'Student' : age > 66 ? 'Retired' : npc.jobTitle ?? pick(NPC_JOBS)}`,
    `Education: ${age < 5 ? 'None yet' : age < 12 ? 'Primary' : age < 18 ? 'Secondary' : npc.education ?? 'High School'}`,
  ];

  if (age >= 18) {
    metaLines.push(`Net Worth: ${formatMoney(npc.money)}`);
  }
  if (npc.role === 'Sibling' && (npc.isHalfSibling || npc.isStepSibling) && npc.otherBioParent) {
    metaLines.push(`Other Biological Parent: ${npc.otherBioParent}`);
  }
  if (npc.role === 'Partner') {
    metaLines.push(`Status: ${npc.married ? 'Married' : npc.engaged ? 'Engaged' : 'Dating'} (${Math.max(0, s.age - (npc.sinceAge ?? s.age))} yrs)`);
    metaLines.push(`Children Together: ${kids.length ? kids.map((c) => c.name).join(', ') : 'None'}`);
    if (!npc.married && npc.partnerChildren && npc.partnerChildren.length > 0) {
      metaLines.push(`Partner's Children: ${npc.partnerChildren.map((k) => k.name).join(', ')} (become Step-Children on marriage)`);
    }
  }
  if (npc.role === 'Child') {
    metaLines.push(`Discipline: ${npc.discipline ?? 50}%`);
    if (npc.abandoned) metaLines.push('Status: Estranged / Abandoned');
  }

  const meters: PopupMeter[] = [
    { label: 'Relationship', value: npc.rel },
  ];

  if (category === 'School Faculty' || category === 'Supervisors') {
    meters.push(
      { label: 'Strictness', value: estimateNpcStrictness(npc), tone: estimateNpcStrictness(npc) >= 70 ? 'bad' : 'warn' },
      { label: 'Smarts', value: npc.stats.Smarts },
      { label: 'Generosity', value: npc.stats.Generosity },
      { label: 'Willpower', value: npc.stats.Willpower },
    );
  } else if (category === 'Love Interests') {
    meters.push(
      { label: 'Looks', value: npc.stats.Looks },
      { label: 'Smarts', value: npc.stats.Smarts },
      { label: 'Health', value: npc.stats.Health },
      { label: 'Craziness', value: npc.stats.Craziness, tone: npc.stats.Craziness >= 70 ? 'bad' : undefined },
      { label: 'Generosity', value: npc.stats.Generosity },
      { label: 'Fertility', value: estimateNpcFertility(npc, age) },
      { label: 'Willpower', value: npc.stats.Willpower },
    );
  } else {
    meters.push(
      { label: 'Looks', value: npc.stats.Looks },
      { label: 'Smarts', value: npc.stats.Smarts },
      { label: 'Health', value: npc.stats.Health },
      { label: 'Craziness', value: npc.stats.Craziness, tone: npc.stats.Craziness >= 70 ? 'bad' : undefined },
      { label: 'Generosity', value: npc.stats.Generosity },
    );
    if (npc.role === 'Child') {
      meters.push({ label: 'Discipline', value: npc.discipline ?? 50 });
    }
  }

  return {
    id: uid('npc_prof'),
    kicker: subtitle,
    title: `${npc.name} (Age ${age})`,
    body: metaLines.join('\n'),
    meters,
    dismissLabel: 'Close',
  };
}
