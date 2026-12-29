import { sfx } from './audio';
import { addLog, bumpYearlyCount, getYearlyCount } from './engine';
import { triggerLoverArgument } from './romanceAndParenting';
import { CharacterState, NPC, PopupRequest } from './types';
import { clamp, npcAgeOf, pick, pronounOf, rand, uid } from './utils';

type MutateFn = (
  fn: (draft: CharacterState) => void,
  popups?: PopupRequest[],
  confetti?: boolean,
) => void;

export type Season = 'WINTER' | 'SPRING' | 'SUMMER' | 'AUTUMN';

export interface SeasonalOuting {
  activity: string;
  season: Season;
}

/**
 * Optional monetization/ad-gate toggle for bulk "Spend Time With All".
 * Disabled by default so web players enjoy smooth uninterrupted gameplay.
 */
export const SPEND_TIME_CONFIG = {
  enableAdGate: false,
};

/**
 * Adult-only outings filtered out when player.age < 18 (or < 13 for high-risk ones).
 */
const ADULT_ONLY_OUTINGS = new Set<string>([
  'Gambling',
  'Going to a bar',
  'Going to the shooting range',
  'Diving with sharks',
  'Going bungee jumping',
  'Going cliff-diving',
  'Going skydiving',
  'Going paragliding',
  'Going parasailing',
  'Going axe throwing',
]);

const TEEN_PLUS_OUTINGS = new Set<string>([
  'Ding dong ditching the neighbors',
  'Graffitiing train cars',
  'Toilet papering the neighbor\'s house',
  'Trolling people on the Internet',
  'Going white water rafting',
  'Going mountain climbing',
  'Parkouring hardcore',
  'Playing paintball',
  'Taking a self-defense class at the police station',
]);

/**
 * Step 6E: Categorized OUTING_CATALOG — Everyday Outings (normalized & deduplicated).
 */
export const EVERYDAY_OUTINGS: readonly string[] = [
  'Attending a goat yoga class',
  'Attending a juggling class',
  'Blowing bubbles',
  'Bringing donuts to the police station',
  'Building a pillow fort',
  'Building a sandcastle in a sandbox at the park',
  'Catching butterflies',
  'Challenging strangers to staring contests at the grocery store',
  'Cleaning a local park',
  'Cleaning up a local beach',
  'Cleaning up a local highway',
  "Climbing the neighbor's tree",
  'Coloring a coloring book at a coffee shop',
  'Dancing in the rain',
  'Ding dong ditching the neighbors',
  'Diving with sharks',
  'Doing a puzzle at the library',
  'Doing caricature drawings of random people in a public place',
  'Doing some gardening',
  'Donating unwanted things to charity',
  'Flying a drone',
  'Flying a kite',
  'Gambling',
  'Getting cornrow braids',
  'Getting facials',
  'Getting foot massages',
  'Getting henna tattoos',
  'Getting manicures',
  'Getting pedicures',
  'Going antiquing',
  'Going axe throwing',
  'Going basket weaving',
  'Going birdwatching',
  'Going break dancing',
  'Going bowling',
  'Going bungee jumping',
  'Going camping',
  'Going canoeing',
  'Going cliff-diving',
  'Going crocheting',
  'Going deep sea fishing',
  'Going fishing',
  'Going for a bike ride',
  'Going for a hike',
  'Going for a picnic',
  'Going for a swim',
  'Going for a tandem bike ride in the country',
  'Going for a tandem bike ride in the hills',
  'Going for a tandem bike ride in the mountains',
  'Going for a walk',
  'Going geocaching',
  'Going golfing',
  'Going horseback riding along the river',
  'Going horseback riding in the country',
  'Going horseback riding in the desert',
  'Going horseback riding in the forest',
  'Going horseback riding in the mountains',
  'Going kayaking',
  'Going longboarding',
  'Going mountain climbing',
  'Going paddle boarding',
  'Going paragliding',
  'Going parasailing',
  'Going rollerblading',
  'Going shopping',
  'Going skiing',
  'Going skydiving',
  'Going snorkeling',
  'Going snowboarding',
  'Going stargazing',
  'Going surfing',
  'Going swimming',
  'Going tire swinging',
  'Going to an arcade',
  'Going to an art museum',
  'Going to an escape room',
  'Going to an indoor trampoline park',
  'Going to a bar',
  'Going to a barbeque',
  'Going to a baseball game',
  'Going to a basketball game',
  'Going to a boxing match',
  'Going to a Buddhist temple',
  'Going to a cafe',
  'Going to a cafe to play cards',
  'Going to a cake baking class',
  'Going to a carnival',
  'Going to a car show at the convention center',
  'Going to a Catholic church',
  'Going to a comic book store',
  'Going to a comic book store to buy some multiverse comic books',
  'Going to a concert',
  'Going to a cosplay convention',
  'Going to a cricket match',
  'Going to a DIY workshop at a hardware store',
  'Going to a film festival',
  'Going to a food festival',
  'Going to a football game',
  'Going to a freestyle hip-hop battle',
  'Going to a golf tournament',
  'Going to a Hindu temple',
  'Going to a hockey game',
  'Going to a hot dog eating contest',
  'Going to a Jewish synagogue',
  'Going to a meditation class',
  'Going to a Methodist church',
  'Going to a Mormon church',
  'Going to a motivational seminar',
  'Going to a music festival',
  'Going to a Muslim mosque',
  'Going to a neighborhood block party',
  'Going to a painting class',
  'Going to a park to play backgammon',
  'Going to a park to play checkers',
  'Going to a park to play Connect 4',
  'Going to a pilates class',
  'Going to a Presbyterian church',
  'Going to a Protestant church',
  'Going to a puppet-making seminar',
  'Going to a record store to check out some vinyl',
  'Going to a rodeo',
  'Going to a rugby game',
  'Going to a soccer match',
  'Going to a Shinto shrine',
  'Going to a tennis match',
  'Going to a yoga class',
  'Going to dinner',
  'Going to dinner with their friends',
  'Going to the amusement park',
  'Going to the circus',
  'Going to the country fair',
  'Going to the DJ Snake concert',
  'Going to the drive-in movie theater',
  'Going to the driving range',
  'Going to the gym',
  'Going to the J. Cole concert',
  'Going to the Kanye West concert',
  'Going to the library',
  'Going to the Maroon 5 concert',
  'Going to the movies',
  'Going to the museum',
  'Going to the New Kids On The Block concert',
  'Going to the park',
  'Going to the park to give peanut butter and jelly sandwiches to homeless people',
  'Going to the park to see fountains',
  'Going to the Pitbull concert',
  'Going to the Ricky Martin concert',
  'Going to the Shakira concert',
  'Going to the shooting range',
  'Going to the symphony',
  'Going to the water park',
  'Going to the zoo',
  'Going whale watching',
  'Going white water rafting',
  'Going yodeling',
  'Graffitiing train cars',
  'Having a bonfire at the beach',
  'Having a random dance party in a public plaza',
  'Having a water gun fight',
  'Helping an elderly neighbor do some chores',
  'Helping the neighbors move across town',
  'Holding up signs outside the TV network studio',
  'Jumping at a trampoline park',
  'Learning origami at the community college',
  'Looking at cars for sale',
  'Looking at homes for sale',
  'Making and passing out balloon animals at the park',
  'Making a safety evacuation map',
  'Making a wish while throwing a coin in a fountain',
  'Making flower arrangements',
  'Making friendship bracelets',
  'Making hand-painted T-shirts',
  'Making homemade mini pizzas',
  'Making peanut butter and jelly sandwiches for homeless people at the park',
  'Parkouring hardcore',
  'Participating in a neighborhood cleanup',
  'People watching at Walmart',
  'Planting a tree in a forest',
  'Playing a board game',
  'Playing bingo at the community center',
  'Playing Among Us together',
  'Playing our life simulator together',
  'Playing catch',
  'Playing charades',
  'Playing dominoes',
  'Playing golf',
  'Playing in the rain',
  'Playing in the sprinklers at the local park',
  'Playing laser tag',
  'Playing paintball',
  'Playing tennis',
  'Playing the floor is lava',
  'Playing video games',
  'Posting life simulator screenshots on Instagram',
  'Practicing sumo wrestling',
  'Practicing with a yo-yo in the park',
  'Rapping at an open mic night',
  'Reading poetry at an open mic night',
  'Relaxing while floating in a natural hot spring',
  'Riding bumper cars',
  'Riding the halfpipe at the skate park',
  'Scaring random people by jumping out of the bushes at a local park',
  'Scaring random people while pretending to be statues',
  'Sending postcards to distant relatives',
  'Shooting hoops',
  'Shopping at a flea market',
  'Singing at an open mic night',
  'Singing karaoke',
  'Spinning on chairs at a furniture store',
  'Strolling around town',
  'Taking a nap in a bed at a furniture store',
  'Taking a self-defense class at the police station',
  'Throwing paper planes off the bleachers at the local high school',
  "Toilet papering the neighbor's house",
  'Trolling people on the Internet',
  'Trying archery',
  'Tubing down the river',
  'Volunteering at a pet shelter',
  'Volunteering at a retirement community',
  'Volunteering in a classroom at the local middle school',
  'Watching a community play at a local theater',
  'Watching a magic show at the community center',
  'Watching a movie under the stars in the park',
  'Watching a play',
  'Watching a puppet show at the local library',
  'Watching a random trial at the municipal court',
  'Watching a rap battle contest',
  "Watching a Rubik's cube tournament at the local university",
  'Watching a spelling bee at the local elementary school',
  'Watching a solar eclipse',
  'Watching an eclipse with a high-powered telescope',
  'Watching figure skating',
  'Watching sumo wrestling',
  'Watching toy unboxing videos',
  'Watching Uranus with a high-powered telescope',
  'Working in a community garden',
  'Writing haikus',
  'Writing poems',
];

export const SEASONAL_HOLIDAY_OUTINGS: readonly SeasonalOuting[] = [
  { activity: 'Having a snowball fight', season: 'WINTER' },
  { activity: 'Sledding', season: 'WINTER' },
  { activity: 'Raking leaves into piles and jumping into them', season: 'AUTUMN' },
];

export const DYNAMIC_TEMPLATE_OUTINGS = {
  templates: [
    'Doing [Musician] karaoke',
    'Getting frozen yogurt topped with [Topping]',
    'Having a sword fight in public using [Item]',
    'Listening to a [Genre] band',
    "Listening to the local boy's choir perform [Choir]",
    'Performing in a flash mob at the [Place]',
    'Picking [Fruits]',
    'Singing [Musician] songs at karaoke night',
    'Watching [Musician] music videos',
    'Watching [Planet] with a high-powered telescope',
  ],
  tokens: {
    Musician: [
      'Taylor Swift',
      'Drake',
      'Beyonce',
      'Kendrick Lamar',
      'Eminem',
      'Rihanna',
      'Ed Sheeran',
      'Billie Eilish',
      'The Weeknd',
      'Queen',
    ],
    Topping: [
      'gummy bears',
      'crushed Oreos',
      'mochi',
      'fresh strawberries',
      'hot fudge',
      'sprinkles',
      'chopped peanuts',
      'caramel drizzle',
    ],
    Item: [
      'pool noodles',
      'cardboard tubes',
      'plastic lightsabers',
      'rolled-up newspapers',
      'foam swords',
      'baguettes',
    ],
    Genre: [
      'jazz',
      'punk rock',
      'indie folk',
      'heavy metal',
      'reggae',
      'bluegrass',
      'synthwave',
      'blues',
    ],
    Choir: [
      'classical hymns',
      'pop medleys',
      'holiday carols',
      'gospel standards',
      'movie soundtracks',
    ],
    Place: [
      'shopping mall',
      'train station',
      'town square',
      'food court',
      'public library',
      'airport terminal',
    ],
    Fruits: [
      'apples',
      'strawberries',
      'blueberries',
      'peaches',
      'cherries',
      'blackberries',
    ],
    Planet: ['Mars', 'Saturn', 'Jupiter', 'Venus', 'Mercury', 'Neptune'],
  },
} as const;

export const OUTING_CATALOG = {
  everyday: EVERYDAY_OUTINGS,
  seasonal: SEASONAL_HOLIDAY_OUTINGS,
  dynamic: DYNAMIC_TEMPLATE_OUTINGS,
};

export function getActiveSeason(s: CharacterState): Season {
  const m = (s.birthMonth + s.age) % 12;
  if (m === 11 || m === 0 || m === 1) return 'WINTER';
  if (m >= 2 && m <= 4) return 'SPRING';
  if (m >= 5 && m <= 7) return 'SUMMER';
  return 'AUTUMN';
}

export function resolveTemplateOuting(template: string): string {
  const replaced = template.replace(/\[([A-Za-z]+)\]/g, (match, tokenKey: string) => {
    const tokens =
      DYNAMIC_TEMPLATE_OUTINGS.tokens[
        tokenKey as keyof typeof DYNAMIC_TEMPLATE_OUTINGS.tokens
      ];
    if (!tokens) return match;
    return pick(tokens);
  });
  return replaced.replace(/\ba ([aeiou])/gi, 'an $1');
}

function isOutingAgeAppropriate(
  activity: string,
  playerAge: number,
  npcAge: number,
): boolean {
  const minAge = Math.min(playerAge, npcAge);
  if (ADULT_ONLY_OUTINGS.has(activity) && minAge < 18) return false;
  if (TEEN_PLUS_OUTINGS.has(activity) && minAge < 13) return false;
  return true;
}

export function pickOutingActivity(s: CharacterState, npc: NPC): string {
  const npcAge = npcAgeOf(npc, s.age);
  const season = getActiveSeason(s);
  const seasonalPool = SEASONAL_HOLIDAY_OUTINGS.filter((o) => o.season === season).map(
    (o) => o.activity,
  );

  // Small seasonal chance when a matching holiday/season activity is unlocked
  if (seasonalPool.length > 0 && Math.random() < 0.14) {
    return pick(seasonalPool);
  }

  // Dynamic template outings (~18% of picks)
  if (Math.random() < 0.18) {
    return resolveTemplateOuting(pick(DYNAMIC_TEMPLATE_OUTINGS.templates));
  }

  const everydayPool = EVERYDAY_OUTINGS.filter((a) =>
    isOutingAgeAppropriate(a, s.age, npcAge),
  );
  return pick(everydayPool.length > 0 ? everydayPool : EVERYDAY_OUTINGS);
}

function isSameCountry(s: CharacterState, npc: NPC): boolean {
  return !npc.locationCountry || npc.locationCountry === s.country;
}

export function isSpendTimeEligible(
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
  if (s.age < 1) {
    return { ok: false, reason: 'Unlocks at age 1' };
  }
  if (!isSameCountry(s, npc)) {
    return {
      ok: false,
      reason: `Lives in ${npc.locationCountry} — can't spend time`,
    };
  }
  return { ok: true };
}

export function getEligibleSpendTimeAllNpcs(s: CharacterState): NPC[] {
  if (s.age < 12 || s.jailYears > 0) return [];
  return s.people.filter(
    (p) =>
      p.role !== 'Late' &&
      p.diedAt == null &&
      !p.restrainingOrder &&
      !p.abandoned &&
      isSameCountry(s, p),
  );
}

function formatOutingLower(activity: string): string {
  return activity.charAt(0).toLowerCase() + activity.slice(1);
}

function applyCoworkerSuckUpPenalty(
  d: CharacterState,
  supervisorId: string,
  minLoss: number,
  maxLoss: number,
): number {
  let affected = 0;
  d.people.forEach((other) => {
    if (
      other.id !== supervisorId &&
      other.role === 'Coworker' &&
      !other.isSupervisor &&
      other.diedAt == null &&
      isSameCountry(d, other)
    ) {
      other.rel = clamp(other.rel - rand(minLoss, maxLoss));
      affected++;
    }
  });
  return affected;
}

/**
 * Step 6E: Single-target Spend Time action.
 */
export function spendTime(
  s: CharacterState,
  npc: NPC,
  onMutate: MutateFn,
  onNotify: (pop: PopupRequest) => void,
  opts?: { isEx?: boolean },
): void {
  const pr = pronounOf(npc.gender);
  if (!isSameCountry(s, npc)) {
    onNotify({
      id: uid('st_dist'),
      kicker: 'Long Distance',
      title: `✈️ ${npc.name}`,
      tone: 'bad',
      body: `You can't spend time with ${npc.name} because ${pr.sub} lives in another country (${npc.locationCountry}).`,
      dismissLabel: 'OK',
    });
    return;
  }

  const eligibility = isSpendTimeEligible(s, npc);
  if (!eligibility.ok) return;

  const partnerExists = Boolean(opts?.isEx && s.people.some((x) => x.role === 'Partner'));
  const exArgPop = partnerExists ? triggerLoverArgument(s, 'ex_contact', onMutate) : null;

  // Low-relationship refusal check (npc.rel < 25)
  if (npc.rel < 25) {
    const refuseOdds = clamp(Math.round(70 - npc.rel * 1.8), 25, 70) / 100;
    if (Math.random() < refuseOdds) {
      const loss = rand(2, 5);
      onNotify({
        id: uid('st_ref'),
        kicker: 'Refused',
        title: `😒 ${npc.name}`,
        tone: 'bad',
        body: `You asked to spend time with ${npc.name}, but ${pr.sub} refused to hang out with you.`,
        dismissLabel: 'OK',
      });
      onMutate(
        (d) => {
          const target = d.people.find((p) => p.id === npc.id);
          if (target) {
            target.rel = clamp(target.rel - loss);
            target.interactedThisYear = true;
          }
          addLog(
            d,
            `I asked to spend time with ${npc.name}, but ${pr.sub} refused.`,
            'bad',
          );
        },
        exArgPop ? [exArgPop] : undefined,
      );
      return;
    }
  }

  const activity = pickOutingActivity(s, npc);
  const genBonus = npc.stats.Generosity > 65 ? 2 : 0;
  const relGain = clamp(rand(8, 18) + genBonus, 8, 20);
  const hapGain = rand(2, 5);
  const isSupervisor = npc.role === 'Coworker' && Boolean(npc.isSupervisor);
  const coworkerCount = isSupervisor
    ? s.people.filter(
        (x) =>
          x.id !== npc.id &&
          x.role === 'Coworker' &&
          !x.isSupervisor &&
          x.diedAt == null &&
          isSameCountry(s, x),
      ).length
    : 0;

  onNotify({
    id: uid('st_ok'),
    kicker: 'Quality Time',
    title: `🕰️ ${npc.name}`,
    tone: 'good',
    body: `You spent time with ${npc.name}: ${formatOutingLower(activity)}.\n\nYou both had a great time!${coworkerCount > 0 ? `\n\nYour coworkers think you're sucking up to your boss!` : ''}`,
    dismissLabel: 'Nice!',
  });

  onMutate(
    (d) => {
      const spendKey = `npc_spend_${npc.id}`;
      const hasEffect = getYearlyCount(d, spendKey) < 2;
      bumpYearlyCount(d, spendKey);
      const target = d.people.find((p) => p.id === npc.id);
      if (target) {
        if (hasEffect) target.rel = clamp(target.rel + relGain);
        target.interactedThisYear = true;
      }
      if (hasEffect) d.happiness = clamp(d.happiness + hapGain);

      let logMsg = `🕰️ I spent time with ${npc.name}: ${formatOutingLower(activity)}.`;
      if (isSupervisor && hasEffect) {
        const hit = applyCoworkerSuckUpPenalty(d, npc.id, 5, 12);
        if (hit > 0) {
          logMsg += ` Your coworkers think you're sucking up to your boss.`;
        }
      }
      addLog(d, logMsg, isSupervisor && coworkerCount > 0 ? 'normal' : 'milestone');
    },
    exArgPop ? [exArgPop] : undefined,
  );
}

function executeBulkSpendTime(
  s: CharacterState,
  onMutate: MutateFn,
  onNotify: (pop: PopupRequest) => void,
): void {
  const eligible = getEligibleSpendTimeAllNpcs(s);
  if (eligible.length === 0) return;

  const acceptedIds: string[] = [];
  const refusedIds: string[] = [];
  const gains: Record<string, number> = {};
  const losses: Record<string, number> = {};
  let includedSupervisorId: string | null = null;

  for (const npc of eligible) {
    if (npc.rel < 25) {
      const refuseOdds = clamp(Math.round(70 - npc.rel * 1.8), 25, 70) / 100;
      if (Math.random() < refuseOdds) {
        refusedIds.push(npc.id);
        losses[npc.id] = rand(2, 5);
        continue;
      }
    }
    acceptedIds.push(npc.id);
    gains[npc.id] = rand(6, 14);
    if (npc.role === 'Coworker' && npc.isSupervisor) {
      includedSupervisorId = npc.id;
    }
  }

  const hapGain = acceptedIds.length > 0 ? rand(3, 6) : 0;
  const hasCoworkerPenalty =
    includedSupervisorId != null &&
    s.people.some(
      (x) =>
        x.id !== includedSupervisorId &&
        x.role === 'Coworker' &&
        !x.isSupervisor &&
        x.diedAt == null &&
        isSameCountry(s, x),
    );

  onNotify({
    id: uid('st_all_res'),
    kicker: 'Spend Time With All',
    title: 'Quality Time Together',
    tone: acceptedIds.length > 0 ? 'good' : 'bad',
    body:
      acceptedIds.length > 0
        ? `You spent quality time with ${acceptedIds.length} ${acceptedIds.length === 1 ? 'person' : 'people'}.${refusedIds.length > 0 ? `\n\n${refusedIds.length} refused to hang out with you.` : ''}${hasCoworkerPenalty ? `\n\nYour coworkers noticed you sucking up to your supervisor!` : ''}`
        : `Everyone you asked refused to spend time with you right now.`,
    dismissLabel: 'OK',
  });

  onMutate((d) => {
    acceptedIds.forEach((id) => {
      const npc = d.people.find((p) => p.id === id);
      if (npc) {
        npc.rel = clamp(npc.rel + (gains[id] ?? 8));
        npc.interactedThisYear = true;
      }
    });
    refusedIds.forEach((id) => {
      const npc = d.people.find((p) => p.id === id);
      if (npc) {
        npc.rel = clamp(npc.rel - (losses[id] ?? 3));
        npc.interactedThisYear = true;
      }
    });
    if (includedSupervisorId) {
      applyCoworkerSuckUpPenalty(d, includedSupervisorId, 4, 8);
    }
    if (hapGain > 0) d.happiness = clamp(d.happiness + hapGain);
    addLog(
      d,
      acceptedIds.length > 0
        ? `🕰️ You spent quality time with your family and friends (${acceptedIds.length} accepted${refusedIds.length ? `, ${refusedIds.length} refused` : ''}).${hasCoworkerPenalty ? " Your coworkers think you're sucking up to your boss." : ''}`
        : `I tried to spend time with everyone, but nobody wanted to hang out.`,
      acceptedIds.length > 0 ? 'milestone' : 'bad',
    );
  });
}

/**
 * Step 6E: Bulk Spend Time With All action for the Relationships header.
 */
export function spendTimeWithAll(
  s: CharacterState,
  onMutate: MutateFn,
  onNotify: (pop: PopupRequest) => void,
): void {
  if (s.age < 12 || s.jailYears > 0) return;
  const eligible = getEligibleSpendTimeAllNpcs(s);
  if (eligible.length === 0) return;

  if (SPEND_TIME_CONFIG.enableAdGate && !s.godMode) {
    onNotify({
      id: uid('st_all_ad'),
      kicker: 'Sponsored Break',
      title: 'Spend Time With All',
      body: 'Watch a short simulated break to spend time with everyone in your country at once.',
      buttons: [
        {
          label: 'Continue',
          variant: 'primary',
          onClick: () => executeBulkSpendTime(s, onMutate, onNotify),
        },
        { label: 'Cancel', variant: 'secondary' },
      ],
    });
    return;
  }

  executeBulkSpendTime(s, onMutate, onNotify);
}

/**
 * Step 6E: Yearly random incoming hangout invitation from an in-country NPC with rel >= 65.
 */
export function rollHangoutInvitationPopup(
  s: CharacterState,
  onMutate: MutateFn,
): PopupRequest | null {
  if (s.age < 1 || s.jailYears > 0) return null;
  if (Math.random() >= 0.22) return null;

  const eligible = s.people.filter(
    (p) =>
      p.role !== 'Late' &&
      p.diedAt == null &&
      !p.restrainingOrder &&
      !p.abandoned &&
      isSameCountry(s, p) &&
      p.rel >= 65,
  );
  if (eligible.length === 0) return null;

  const npc = pick(eligible);
  const pr = pronounOf(npc.gender);
  const activity = pickOutingActivity(s, npc);
  const isSupervisor = npc.role === 'Coworker' && Boolean(npc.isSupervisor);

  return {
    id: uid('st_inv'),
    kicker: 'Invitation',
    title: `📨 ${npc.name} Invites You!`,
    tone: 'good',
    body: `${npc.name} wants to hang out with you: ${formatOutingLower(activity)}.\n\nWill you join ${pr.obj}?`,
    buttons: [
      {
        label: 'Accept Invitation',
        variant: 'primary',
        onClick: () => {
          const relGain = rand(10, 20);
          const hapGain = rand(3, 6);
          sfx.win(s.muted);
          onMutate((d) => {
            const target = d.people.find((p) => p.id === npc.id);
            if (target) {
              target.rel = clamp(target.rel + relGain);
              target.interactedThisYear = true;
            }
            d.happiness = clamp(d.happiness + hapGain);
            let msg = `🕰️ I accepted ${npc.name}'s invite: ${formatOutingLower(activity)}.`;
            if (isSupervisor) {
              const hit = applyCoworkerSuckUpPenalty(d, npc.id, 5, 12);
              if (hit > 0) msg += " Your coworkers think you're sucking up to your boss.";
            }
            addLog(d, msg, 'milestone');
          });
        },
      },
      {
        label: 'Decline Invitation',
        variant: 'secondary',
        onClick: () => {
          const loss = rand(5, 12);
          onMutate((d) => {
            const target = d.people.find((p) => p.id === npc.id);
            if (target) {
              target.rel = clamp(target.rel - loss);
              target.interactedThisYear = true;
            }
            addLog(
              d,
              `I declined ${npc.name}'s invitation (${formatOutingLower(activity)}).`,
            );
          });
        },
      },
    ],
  };
}
