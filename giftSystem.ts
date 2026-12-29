import { sfx } from './audio';
import { addLog } from './engine';
import { maybeEscalateFriendToEnemy } from './friendsAndExes';
import { triggerLoverArgument } from './romanceAndParenting';
import { CharacterState, NPC, PopupRequest } from './types';
import { clamp, formatMoney, npcAgeOf, pick, pronounOf, rand, uid } from './utils';

type MutateFn = (
  fn: (draft: CharacterState) => void,
  popups?: PopupRequest[],
  confetti?: boolean,
) => void;

export type GiftTier =
  | 'VIP_PASS'
  | 'LUXURY'
  | 'THOUGHTFUL'
  | 'CHEAP_PLAIN'
  | 'VULGAR_GAG';

export interface GiftCatalogItem {
  id: string;
  name: string;
  tier: GiftTier;
  price: number;
}

const rawGift = (
  name: string,
  tier: GiftTier,
  price: number,
): GiftCatalogItem => ({
  id: `gift_${tier.toLowerCase()}_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
  name,
  tier,
  price,
});

/**
 * Step 6C: Complete categorized Gift Catalog (186 items).
 * Price brackets:
 * - VIP_PASS: $5–$15
 * - LUXURY: $250–$5,000
 * - THOUGHTFUL: $20–$200
 * - CHEAP_PLAIN: $1–$15
 * - VULGAR_GAG: $5–$50
 */
export const GIFT_CATALOG: GiftCatalogItem[] = [
  // A. VIP_PASS (Guaranteed 100% Appreciation + Instant Lover Proposal)
  rawGift('VIP Citizenship Pass', 'VIP_PASS', 10),
  rawGift('VIP Boss Mode Pass', 'VIP_PASS', 15),

  // B. LUXURY ($250–$5,000)
  rawGift('Beats headphones', 'LUXURY', 350),
  rawGift('Bose Bluetooth speaker', 'LUXURY', 290),
  rawGift('Bottle of Burberry perfume', 'LUXURY', 260),
  rawGift('Bottle of champagne', 'LUXURY', 280),
  rawGift('Bottle of Cristal', 'LUXURY', 450),
  rawGift('Bottle of Dom Perignon', 'LUXURY', 520),
  rawGift('Bottle of Versace cologne', 'LUXURY', 270),
  rawGift('Box of Cuban cigars', 'LUXURY', 680),
  rawGift('Coach sunglasses', 'LUXURY', 310),
  rawGift('Cryotherapy session', 'LUXURY', 380),
  rawGift('Dell Chromebook laptop', 'LUXURY', 650),
  rawGift('Diamond earrings', 'LUXURY', 3800),
  rawGift('DJI drone', 'LUXURY', 1200),
  rawGift('Dozen red roses', 'LUXURY', 250),
  rawGift('Dyson vacuum', 'LUXURY', 750),
  rawGift('Electronic drum kit', 'LUXURY', 1450),
  rawGift('Fossil watch', 'LUXURY', 340),
  rawGift('Gold ring', 'LUXURY', 2600),
  rawGift('Italian leather sofa', 'LUXURY', 4800),
  rawGift('Michael Kors belt', 'LUXURY', 285),
  rawGift('Molekule air purifier', 'LUXURY', 820),
  rawGift('Nintendo Switch', 'LUXURY', 360),
  rawGift('NordicTrack treadmill', 'LUXURY', 2200),
  rawGift('Paddleboard', 'LUXURY', 940),
  rawGift('Patagonia jacket', 'LUXURY', 320),
  rawGift('Pool table', 'LUXURY', 4200),
  rawGift('Portable movie projector', 'LUXURY', 620),
  rawGift('Ralph Lauren wallet', 'LUXURY', 275),
  rawGift('Roomba vacuum', 'LUXURY', 690),
  rawGift('Samsung smart TV', 'LUXURY', 1850),
  rawGift('Sonos One smart speakers', 'LUXURY', 460),
  rawGift('Vitamix blender', 'LUXURY', 590),
  rawGift('Xbox One S', 'LUXURY', 410),

  // C. THOUGHTFUL ($20–$200)
  rawGift('18-piece knife set', 'THOUGHTFUL', 140),
  rawGift('50,000-piece puzzle', 'THOUGHTFUL', 95),
  rawGift('Amazon Fire tablet', 'THOUGHTFUL', 110),
  rawGift('Amazon Fire TV stick', 'THOUGHTFUL', 45),
  rawGift('Anti-aging cream', 'THOUGHTFUL', 68),
  rawGift('Bamboo underwear', 'THOUGHTFUL', 36),
  rawGift('Bidet toilet seat', 'THOUGHTFUL', 135),
  rawGift('Blocks', 'THOUGHTFUL', 28),
  rawGift('Bottle of rum', 'THOUGHTFUL', 42),
  rawGift('Bottle of scotch', 'THOUGHTFUL', 85),
  rawGift('Bottle of tequila', 'THOUGHTFUL', 58),
  rawGift('Bottle of vodka', 'THOUGHTFUL', 38),
  rawGift('Bottle of whiskey', 'THOUGHTFUL', 64),
  rawGift('Bottle of wine', 'THOUGHTFUL', 32),
  rawGift('Bouquet of chrysanthemums', 'THOUGHTFUL', 34),
  rawGift('Bouquet of tulips', 'THOUGHTFUL', 38),
  rawGift('Bouquet of wildflowers', 'THOUGHTFUL', 26),
  rawGift('Box of chocolates', 'THOUGHTFUL', 28),
  rawGift('Braun electric razor', 'THOUGHTFUL', 120),
  rawGift('Brookstone back massager', 'THOUGHTFUL', 115),
  rawGift('Bunch of pansies', 'THOUGHTFUL', 22),
  rawGift('Camping tent', 'THOUGHTFUL', 175),
  rawGift('Canon binoculars', 'THOUGHTFUL', 155),
  rawGift('CBD oil', 'THOUGHTFUL', 55),
  rawGift('Char-Broil grill', 'THOUGHTFUL', 195),
  rawGift('Chia Pet', 'THOUGHTFUL', 22),
  rawGift('Compression eye mask', 'THOUGHTFUL', 34),
  rawGift('Cooking apron', 'THOUGHTFUL', 28),
  rawGift('Cooling eye mask', 'THOUGHTFUL', 24),
  rawGift('Corkscrew', 'THOUGHTFUL', 20),
  rawGift('Craftsman screwdriver set', 'THOUGHTFUL', 48),
  rawGift('Craftsman jigsaw', 'THOUGHTFUL', 98),
  rawGift('Crocs sandals', 'THOUGHTFUL', 52),
  rawGift('Dartboard', 'THOUGHTFUL', 65),
  rawGift('Dead Sea bath salts', 'THOUGHTFUL', 32),
  rawGift('DeWalt blower', 'THOUGHTFUL', 180),
  rawGift('Earmuffs', 'THOUGHTFUL', 24),
  rawGift('Echo Dot', 'THOUGHTFUL', 50),
  rawGift('Electric blanket', 'THOUGHTFUL', 78),
  rawGift('Electric toothbrush', 'THOUGHTFUL', 89),
  rawGift('Fabric steamer', 'THOUGHTFUL', 54),
  rawGift('Fitbit', 'THOUGHTFUL', 145),
  rawGift('Flask', 'THOUGHTFUL', 30),
  rawGift('Foot hammock', 'THOUGHTFUL', 25),
  rawGift('French press coffee maker', 'THOUGHTFUL', 44),
  rawGift('Fruit basket', 'THOUGHTFUL', 46),
  rawGift('Fuji instant camera', 'THOUGHTFUL', 92),
  rawGift('Garden gnome', 'THOUGHTFUL', 36),
  rawGift('George Foreman grill', 'THOUGHTFUL', 68),
  rawGift('Globe', 'THOUGHTFUL', 58),
  rawGift('Google Home Mini', 'THOUGHTFUL', 49),
  rawGift('Gym membership', 'THOUGHTFUL', 160),
  rawGift('Hair dye kit', 'THOUGHTFUL', 24),
  rawGift('Hard Rock t-shirt', 'THOUGHTFUL', 35),
  rawGift('Harry Potter puzzle', 'THOUGHTFUL', 32),
  rawGift('Hot dog machine', 'THOUGHTFUL', 62),
  rawGift('Instant Pot', 'THOUGHTFUL', 110),
  rawGift('Jumanji DVD case', 'THOUGHTFUL', 20),
  rawGift('Jurassic Park DVD', 'THOUGHTFUL', 22),
  rawGift('Keurig coffee maker', 'THOUGHTFUL', 130),
  rawGift('Kitten calendar', 'THOUGHTFUL', 20),
  rawGift('Knee pads', 'THOUGHTFUL', 28),
  rawGift("Levi's jean jacket", 'THOUGHTFUL', 98),
  rawGift('Lululemon tights', 'THOUGHTFUL', 118),
  rawGift('Lush bath set', 'THOUGHTFUL', 56),
  rawGift('Magnifying glass', 'THOUGHTFUL', 22),
  rawGift('Manicure set', 'THOUGHTFUL', 34),
  rawGift('Memory foam pillow', 'THOUGHTFUL', 65),
  rawGift('Mini zen garden', 'THOUGHTFUL', 29),
  rawGift('Monopoly game', 'THOUGHTFUL', 28),
  rawGift('Nalgene water bottle', 'THOUGHTFUL', 21),
  rawGift('Nest thermostat', 'THOUGHTFUL', 199),
  rawGift('NutriBullet blender', 'THOUGHTFUL', 95),
  rawGift('Oil diffuser', 'THOUGHTFUL', 40),
  rawGift('Omaha Steaks package', 'THOUGHTFUL', 149),
  rawGift('Pair of Wranglers', 'THOUGHTFUL', 52),
  rawGift('Personalized bathrobe', 'THOUGHTFUL', 82),
  rawGift('Phone charger', 'THOUGHTFUL', 25),
  rawGift('Popcorn machine', 'THOUGHTFUL', 74),
  rawGift('Puppy calendar', 'THOUGHTFUL', 20),
  rawGift("Rabbit's foot", 'THOUGHTFUL', 20),
  rawGift('Rainbow keychain', 'THOUGHTFUL', 20),
  rawGift('Rainbow t-shirt', 'THOUGHTFUL', 28),
  rawGift('Reading glasses', 'THOUGHTFUL', 30),
  rawGift('Revlon hair dryer', 'THOUGHTFUL', 48),
  rawGift('Ring video doorbell', 'THOUGHTFUL', 179),
  rawGift('Romance novel', 'THOUGHTFUL', 22),
  rawGift('Ryobi drill', 'THOUGHTFUL', 129),
  rawGift('Scarf', 'THOUGHTFUL', 34),
  rawGift('Scented candle', 'THOUGHTFUL', 28),
  rawGift('Schwinn bicycle', 'THOUGHTFUL', 200),
  rawGift('Self-help book', 'THOUGHTFUL', 24),
  rawGift('Sewing kit', 'THOUGHTFUL', 26),
  rawGift('Smart yoga mat', 'THOUGHTFUL', 88),
  rawGift('Soccer ball', 'THOUGHTFUL', 32),
  rawGift('Spice kit', 'THOUGHTFUL', 42),
  rawGift('Stanley toolbox', 'THOUGHTFUL', 76),
  rawGift('Star Wars onesie', 'THOUGHTFUL', 44),
  rawGift('Starbucks gift card', 'THOUGHTFUL', 50),
  rawGift('Stress ball', 'THOUGHTFUL', 20),
  rawGift('Teapot', 'THOUGHTFUL', 45),
  rawGift('Teeth whitening kit', 'THOUGHTFUL', 58),
  rawGift('Two-piece pajama set', 'THOUGHTFUL', 54),
  rawGift('Vase of orchids', 'THOUGHTFUL', 62),
  rawGift('Visa gift card', 'THOUGHTFUL', 100),
  rawGift('White noise machine', 'THOUGHTFUL', 46),
  rawGift('Wine decanter', 'THOUGHTFUL', 66),
  rawGift('Wool sweater', 'THOUGHTFUL', 84),
  rawGift('Wreath of assorted flowers', 'THOUGHTFUL', 52),
  rawGift('Wrinkle cream', 'THOUGHTFUL', 72),
  rawGift('Logo hoodie', 'THOUGHTFUL', 64),

  // D. CHEAP_PLAIN ($1–$15)
  rawGift('Altoids', 'CHEAP_PLAIN', 3),
  rawGift('Ashtray', 'CHEAP_PLAIN', 8),
  rawGift('Bathroom scale', 'CHEAP_PLAIN', 15),
  rawGift('Broom', 'CHEAP_PLAIN', 12),
  rawGift('Can opener', 'CHEAP_PLAIN', 7),
  rawGift('Fake desktop cactus', 'CHEAP_PLAIN', 9),
  rawGift('Fly swatter', 'CHEAP_PLAIN', 2),
  rawGift('Jar of mouthwash', 'CHEAP_PLAIN', 6),
  rawGift('Key chain', 'CHEAP_PLAIN', 4),
  rawGift('Nose trimmer', 'CHEAP_PLAIN', 11),
  rawGift('Odor-Eaters insoles', 'CHEAP_PLAIN', 8),
  rawGift('One-ply toilet paper', 'CHEAP_PLAIN', 1),
  rawGift('Onion goggles', 'CHEAP_PLAIN', 10),
  rawGift('Pill organizer', 'CHEAP_PLAIN', 6),
  rawGift('Rechargeable battery set', 'CHEAP_PLAIN', 14),
  rawGift('ShamWow set', 'CHEAP_PLAIN', 12),
  rawGift('Shake Weight', 'CHEAP_PLAIN', 15),
  rawGift('Shape sorter', 'CHEAP_PLAIN', 11),
  rawGift('Single carnation', 'CHEAP_PLAIN', 3),
  rawGift('Single red rose', 'CHEAP_PLAIN', 5),
  rawGift('SlimFast shake mix', 'CHEAP_PLAIN', 13),
  rawGift('Soap dish', 'CHEAP_PLAIN', 5),
  rawGift('Socks', 'CHEAP_PLAIN', 6),
  rawGift('Squatty Potty', 'CHEAP_PLAIN', 15),
  rawGift('Toothbrush', 'CHEAP_PLAIN', 3),
  rawGift('Wilting sunflower', 'CHEAP_PLAIN', 2),

  // E. VULGAR_GAG ($5–$50)
  rawGift('Box of cockroaches', 'VULGAR_GAG', 18),
  rawGift('Clown nose', 'VULGAR_GAG', 5),
  rawGift('Dead daisy', 'VULGAR_GAG', 6),
  rawGift('Hair regrowth product', 'VULGAR_GAG', 34),
  rawGift('Hitachi Magic Wand', 'VULGAR_GAG', 50),
  rawGift('Human skull', 'VULGAR_GAG', 48),
  rawGift('Penis enlargement pills', 'VULGAR_GAG', 29),
  rawGift('Pimple popping toy', 'VULGAR_GAG', 14),
  rawGift('Shrunken head', 'VULGAR_GAG', 32),
  rawGift('Snugger fit condoms', 'VULGAR_GAG', 12),
  rawGift('Stink bomb', 'VULGAR_GAG', 8),
  rawGift('Switchblade knife', 'VULGAR_GAG', 28),
  rawGift('Taxidermized deer', 'VULGAR_GAG', 45),
  rawGift('Yodeling pickle toy', 'VULGAR_GAG', 16),
];

/**
 * Randomly samples `count` distinct gifts from GIFT_CATALOG (Fisher-Yates shuffle).
 */
export function sampleGiftOptions(count = 7): GiftCatalogItem[] {
  const pool = [...GIFT_CATALOG];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length));
}

export function isGiftEligible(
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

function appreciationToneOf(value: number): 'good' | 'warn' | 'bad' {
  if (value >= 60) return 'good';
  if (value >= 30) return 'warn';
  return 'bad';
}

function maybeBuildHrComplaintPopup(
  s: CharacterState,
  npc: NPC,
  item: GiftCatalogItem,
  wasRejected: boolean,
  onMutate: MutateFn,
): PopupRequest | null {
  if (npc.role !== 'Coworker' || !s.work) return null;
  const prof = npc.professionalism ?? 50;
  let hrOdds = wasRejected ? 0.36 : item.tier === 'VULGAR_GAG' ? 0.65 : 0.42;
  if (prof > 65) hrOdds += 0.18;
  if (npc.isSupervisor) hrOdds += 0.15;
  hrOdds = clamp(Math.round(hrOdds * 100), 20, 88) / 100;

  if (Math.random() >= hrOdds) return null;

  const perfDrop = rand(15, 28);
  const currentPerf = s.work.performance;
  const newPerf = clamp(currentPerf - perfDrop);
  const firedRisk = newPerf <= 15 || (npc.isSupervisor && item.tier === 'VULGAR_GAG' && Math.random() < 0.55);

  if (firedRisk) {
    const jobTitle = s.work.title;
    const company = s.work.company;
    return {
      id: uid('gift_hr_fire'),
      kicker: 'HR Complaint',
      title: 'Terminated by HR!',
      tone: 'bad',
      body: `${npc.name} reported your ${wasRejected ? 'unwanted' : 'inappropriate'} gift (${item.name}) to Human Resources.\n\nFollowing an immediate review, ${company} terminated your position as ${jobTitle}.`,
      buttons: [
        {
          label: 'Leave Office',
          variant: 'danger',
          onClick: () => {
            onMutate((d) => {
              d.work = null;
              d.happiness = clamp(d.happiness - 14);
              const target = d.people.find((p) => p.id === npc.id);
              if (target) {
                target.rel = clamp(target.rel - rand(10, 18));
              }
              addLog(
                d,
                `🚨 ${npc.name} reported me to HR over the ${item.name} gift, and I was fired from ${company}!`,
                'bad',
              );
            });
          },
        },
      ],
    };
  }

  return {
    id: uid('gift_hr_warn'),
    kicker: 'HR Reprimand',
    title: 'Reported to HR',
    tone: 'bad',
    body: `${npc.name} reported your ${wasRejected ? 'unwanted' : 'inappropriate'} gift (${item.name}) to Human Resources.\n\nYou received a formal reprimand on your file and your job performance dropped. (-${perfDrop}% Performance)`,
    meters: [{ label: 'Performance', value: newPerf, tone: appreciationToneOf(newPerf) }],
    buttons: [
      {
        label: 'Acknowledge',
        variant: 'primary',
        onClick: () => {
          onMutate((d) => {
            if (d.work) {
              d.work.performance = clamp(d.work.performance - perfDrop);
            }
            d.happiness = clamp(d.happiness - 8);
            addLog(
              d,
              `⚠️ ${npc.name} reported me to HR over my ${item.name} gift. I received a formal reprimand (-${perfDrop}% Performance).`,
              'bad',
            );
          });
        },
      },
    ],
  };
}

function buildVipProposalPopup(
  s: CharacterState,
  npc: NPC,
  item: GiftCatalogItem,
  onMutate: MutateFn,
): PopupRequest {
  const pr = pronounOf(npc.gender);
  return {
    id: uid('vip_prop'),
    kicker: 'Marriage Proposal!',
    title: `💍 ${npc.name} Proposes!`,
    tone: 'award',
    body: `Overwhelmed by the ${item.name}, ${npc.name} drops down on one knee right in front of you and asks you to marry ${pr.obj}!`,
    buttons: [
      {
        label: 'Accept Proposal',
        variant: 'primary',
        onClick: () => {
          sfx.win(s.muted);
          onMutate(
            (d) => {
              const target = d.people.find((p) => p.id === npc.id);
              if (target) {
                target.engaged = true;
                target.rel = clamp(target.rel + 10);
                target.interactedThisYear = true;
              }
              d.happiness = clamp(d.happiness + 18);
              addLog(
                d,
                `💍 After I gifted ${npc.name} the ${item.name}, ${pr.sub} immediately proposed to me—and I said yes!`,
                'love',
              );
            },
            undefined,
            true,
          );
        },
      },
      {
        label: 'Say Not Yet',
        variant: 'secondary',
        onClick: () => {
          onMutate((d) => {
            const target = d.people.find((p) => p.id === npc.id);
            if (target) {
              target.rel = clamp(target.rel - rand(14, 24));
              target.interactedThisYear = true;
            }
            d.happiness = clamp(d.happiness - 6);
            addLog(
              d,
              `After receiving the ${item.name}, ${npc.name} proposed to me, but I turned ${pr.obj} down for now.`,
              'bad',
            );
          });
        },
      },
    ],
  };
}

function buildGiftArgumentPopup(
  s: CharacterState,
  npc: NPC,
  item: GiftCatalogItem,
  isVulgar: boolean,
  onMutate: MutateFn,
  followUpHr: PopupRequest | null,
): PopupRequest {
  const pr = pronounOf(npc.gender);
  return {
    id: uid('gift_arg'),
    kicker: isVulgar ? 'Immediate Argument!' : 'Argument',
    title: `😠 ${npc.name}`,
    tone: 'bad',
    body: isVulgar
      ? `${npc.name} opened the ${item.name} and exploded in anger! ${pr.Sub} demands to know what is wrong with you.\n\nHow do you handle it?`
      : `${npc.name} looked disappointed and annoyed by the ${item.name}. An argument breaks out!\n\nHow do you respond?`,
    buttons: [
      {
        label: 'Apologize',
        variant: 'secondary',
        onClick: () => {
          onMutate(
            (d) => {
              const target = d.people.find((p) => p.id === npc.id);
              if (target) {
                target.rel = clamp(target.rel + rand(2, 6));
                target.interactedThisYear = true;
              }
              d.karma = clamp(d.karma + 2);
              addLog(d, `I apologized to ${npc.name} after giving ${pr.obj} a ${item.name}.`);
            },
            followUpHr ? [followUpHr] : undefined,
          );
        },
      },
      {
        label: 'Brush It Off',
        variant: 'primary',
        onClick: () => {
          onMutate(
            (d) => {
              const target = d.people.find((p) => p.id === npc.id);
              if (target) {
                target.rel = clamp(target.rel - rand(3, 6));
                maybeEscalateFriendToEnemy(target);
              }
              addLog(d, `I shrugged off ${npc.name}'s reaction to the ${item.name}.`, 'bad');
            },
            followUpHr ? [followUpHr] : undefined,
          );
        },
      },
      {
        label: 'Argue Back',
        variant: 'danger',
        onClick: () => {
          onMutate(
            (d) => {
              const target = d.people.find((p) => p.id === npc.id);
              if (target) {
                target.rel = clamp(target.rel - rand(8, 15));
                maybeEscalateFriendToEnemy(target);
              }
              d.happiness = clamp(d.happiness - 5);
              addLog(
                d,
                `${npc.name} and I got into a heated argument after I gifted ${pr.obj} the ${item.name}.`,
                'bad',
              );
            },
            followUpHr ? [followUpHr] : undefined,
          );
        },
      },
    ],
  };
}

function resolveGiftInteraction(
  s: CharacterState,
  npc: NPC,
  item: GiftCatalogItem,
  onMutate: MutateFn,
  onNotify: (pop: PopupRequest) => void,
  isEx: boolean,
): void {
  if (s.cash < item.price) {
    onNotify({
      id: uid('gift_funds'),
      kicker: 'Insufficient Funds',
      title: "Can't Afford Gift",
      tone: 'bad',
      body: `You need ${formatMoney(item.price)} to buy the ${item.name}.`,
      dismissLabel: 'OK',
    });
    return;
  }

  const pr = pronounOf(npc.gender);
  const partnerExists = isEx && s.people.some((x) => x.role === 'Partner');
  const exArgPop = partnerExists ? triggerLoverArgument(s, 'ex_contact', onMutate) : null;

  // 1. Pre-Gift Rejection check when npc.rel < 20 (can refuse even luxury / VIP items)
  if (npc.rel < 20) {
    const rejectOdds = clamp(Math.round(76 - npc.rel * 1.5), 35, 76) / 100;
    if (Math.random() < rejectOdds) {
      const loss = rand(3, 6);
      const hrPop = maybeBuildHrComplaintPopup(s, npc, item, true, onMutate);
      const followUps: PopupRequest[] = [];
      if (hrPop) followUps.push(hrPop);
      if (exArgPop) followUps.push(exArgPop);

      onNotify({
        id: uid('gift_rej'),
        kicker: 'Gift Refused',
        title: `🙅 ${npc.name}`,
        tone: 'bad',
        body: `You offered ${npc.name} the ${item.name} (${formatMoney(item.price)}), but ${pr.sub} coldly refused to accept it!`,
        meters: [{ label: 'Appreciation', value: 0, tone: 'bad' }],
        dismissLabel: 'OK',
      });

      onMutate(
        (d) => {
          if (item.price > 0) d.cash = Math.max(0, d.cash - item.price);
          const target = d.people.find((p) => p.id === npc.id);
          if (target) {
            target.rel = clamp(target.rel - loss);
            target.interactedThisYear = true;
            maybeEscalateFriendToEnemy(target);
          }
          addLog(
            d,
            `🎁 I tried to gift ${npc.name} a ${item.name} (${formatMoney(item.price)}), but ${pr.sub} refused it outright!`,
            'bad',
          );
        },
        followUps.length > 0 ? followUps : undefined,
      );
      return;
    }
  }

  // 2. Evaluate Appreciation (0–100%) and Relationship Delta by Tier
  let appreciation = 50;
  let relDelta = 0;
  let happinessDelta = 0;
  let logText = '';
  let logKind: 'normal' | 'milestone' | 'bad' | 'love' = 'normal';
  let resultTitle = `🎁 ${npc.name}`;
  let resultKicker = 'Gift';
  let resultTone: 'default' | 'good' | 'bad' | 'award' = 'default';
  let resultBody = '';
  let shouldConfetti = false;
  let shouldArgue = false;
  let isVulgarArgument = false;
  let triggerVipProposal = false;

  const generosity = npc.stats.Generosity ?? 50;
  const materialism = npc.stats.Money ?? 50; // higher wealth/money stat leans slightly more impressed by luxury
  const craziness = npc.stats.Craziness ?? 50;

  if (item.tier === 'VIP_PASS') {
    appreciation = 100;
    relDelta = rand(25, 40);
    happinessDelta = 10;
    shouldConfetti = true;
    resultKicker = 'VIP Gift!';
    resultTone = 'award';
    logKind = 'milestone';
    resultBody = `You gifted ${npc.name} the ${item.name} (${formatMoney(item.price)})!\n\n${pr.Sub} was completely blown away!`;
    logText = `🎁 I gifted ${npc.name} the ${item.name} (${formatMoney(item.price)})! ${pr.Sub} loved it!`;

    const npcAge = npcAgeOf(npc, s.age);
    if (
      npc.role === 'Partner' &&
      !npc.married &&
      !npc.engaged &&
      s.age >= 18 &&
      npcAge >= 18
    ) {
      triggerVipProposal = true;
    }
    sfx.win(s.muted);
  } else if (item.tier === 'LUXURY' || item.tier === 'THOUGHTFUL') {
    const baseApp = rand(65, 100);
    const tilt =
      item.tier === 'LUXURY'
        ? Math.round((materialism - 50) * 0.14 - (generosity - 50) * 0.06)
        : Math.round((generosity - 50) * 0.14 - (materialism - 50) * 0.05);
    appreciation = clamp(baseApp + tilt, 55, 100);

    if (appreciation >= 60) {
      relDelta = item.tier === 'LUXURY' ? rand(16, 25) : rand(12, 22);
      happinessDelta = item.tier === 'LUXURY' ? 5 : 3;
      resultKicker = item.tier === 'LUXURY' ? 'Luxury Gift' : 'Thoughtful Gift';
      resultTone = 'good';
      logKind = isEx ? 'love' : 'normal';
      resultBody =
        appreciation >= 85
          ? `You gifted ${npc.name} the ${item.name} (${formatMoney(item.price)}).\n\n${pr.Sub} adored it and couldn't stop thanking you!`
          : `You gifted ${npc.name} the ${item.name} (${formatMoney(item.price)}).\n\n${pr.Sub} genuinely appreciated the present!`;
      logText = `🎁 I gifted ${npc.name} a ${item.name} (${formatMoney(item.price)}). ${pr.Sub} really appreciated it!`;
    } else {
      relDelta = rand(4, 10);
      resultKicker = 'Gift Accepted';
      resultTone = 'default';
      resultBody = `You gifted ${npc.name} the ${item.name} (${formatMoney(item.price)}).\n\n${pr.Sub} smiled politely and thanked you.`;
      logText = `🎁 I gifted ${npc.name} a ${item.name} (${formatMoney(item.price)}). ${pr.Sub} thanked me politely.`;
    }
  } else if (item.tier === 'CHEAP_PLAIN') {
    appreciation = rand(5, 35);
    if (appreciation < 30) {
      relDelta = -rand(5, 12);
      resultKicker = 'Underwhelming';
      resultTone = 'bad';
      logKind = 'bad';
      resultBody = `You gifted ${npc.name} a ${item.name} (${formatMoney(item.price)}).\n\n${pr.Sub} looked unimpressed and a little insulted.`;
      logText = `🎁 I gifted ${npc.name} a ${item.name} (${formatMoney(item.price)}). ${pr.Sub} was not impressed.`;
      if (Math.random() < 0.45) {
        shouldArgue = true;
      }
    } else {
      relDelta = rand(-2, 2);
      resultKicker = 'Lukewarm';
      resultTone = 'default';
      resultBody = `You gifted ${npc.name} a ${item.name} (${formatMoney(item.price)}).\n\n${pr.Sub} gave a forced smile and set it aside.`;
      logText = `🎁 I gifted ${npc.name} a ${item.name} (${formatMoney(item.price)}). ${pr.Sub} gave a lukewarm thank-you.`;
    }
  } else {
    // VULGAR_GAG
    const chaoticLaugh = craziness > 85 && Math.random() < 0.28;
    if (chaoticLaugh) {
      appreciation = rand(75, 100);
      relDelta = rand(10, 20);
      happinessDelta = 6;
      resultKicker = 'Hilarious Gag!';
      resultTone = 'good';
      logKind = 'milestone';
      resultBody = `You gifted ${npc.name} the ${item.name} (${formatMoney(item.price)}).\n\nAgainst all odds, ${pr.sub} burst out laughing and thought it was hilarious!`;
      logText = `😂 I gifted ${npc.name} a ${item.name} (${formatMoney(item.price)}), and somehow ${pr.sub} thought it was hilarious!`;
    } else {
      appreciation = rand(0, 15);
      relDelta = -rand(12, 25);
      happinessDelta = -5;
      resultKicker = 'Terrible Gift!';
      resultTone = 'bad';
      logKind = 'bad';
      shouldArgue = true;
      isVulgarArgument = true;
      resultBody = `You gifted ${npc.name} the ${item.name} (${formatMoney(item.price)}).\n\n${pr.Sub} was horrified and disgusted!`;
      logText = `🤬 I gifted ${npc.name} a ${item.name} (${formatMoney(item.price)}). ${pr.Sub} was outraged!`;
    }
  }

  const hrPop =
    appreciation < 15
      ? maybeBuildHrComplaintPopup(s, npc, item, false, onMutate)
      : null;

  const proposalPop = triggerVipProposal
    ? buildVipProposalPopup(s, npc, item, onMutate)
    : null;

  const immediateFollowUps: PopupRequest[] = [];
  if (proposalPop) {
    immediateFollowUps.push(proposalPop);
  } else if (shouldArgue) {
    immediateFollowUps.push(
      buildGiftArgumentPopup(s, npc, item, isVulgarArgument, onMutate, hrPop),
    );
  } else if (hrPop) {
    immediateFollowUps.push(hrPop);
  }
  if (exArgPop) immediateFollowUps.push(exArgPop);

  onNotify({
    id: uid('gift_res'),
    kicker: resultKicker,
    title: resultTitle,
    tone: resultTone,
    body: resultBody,
    meters: [
      {
        label: 'Appreciation',
        value: appreciation,
        tone: appreciationToneOf(appreciation),
      },
    ],
    dismissLabel: 'OK',
  });

  onMutate(
    (d) => {
      if (item.price > 0) d.cash = Math.max(0, d.cash - item.price);
      const target = d.people.find((p) => p.id === npc.id);
      if (target) {
        target.rel = clamp(target.rel + relDelta);
        target.interactedThisYear = true;
        if (relDelta < 0) maybeEscalateFriendToEnemy(target);
      }
      if (happinessDelta !== 0) {
        d.happiness = clamp(d.happiness + happinessDelta);
      }
      addLog(d, logText, logKind);
    },
    immediateFollowUps.length > 0 ? immediateFollowUps : undefined,
    shouldConfetti,
  );
}

/**
 * Step 6C: Universal 7-item Gift selection flow for living human NPCs.
 * Randomly samples 7 distinct items from GIFT_CATALOG and blocks unaffordable ones.
 */
export function openGiftMenu(
  s: CharacterState,
  npc: NPC,
  onMutate: MutateFn,
  onNotify: (pop: PopupRequest) => void,
  opts?: { isEx?: boolean },
): void {
  const eligibility = isGiftEligible(s, npc);
  if (!eligibility.ok) return;

  const sampled = sampleGiftOptions(7);
  onNotify({
    id: uid('gift_menu'),
    kicker: 'Gift Shop',
    title: `🎁 Gift for ${npc.name}`,
    body: `Bank balance: ${formatMoney(s.cash)}\nPick one of today's 7 items:`,
    itemPicker: {
      label: 'Available gifts',
      items: sampled.map((item) => {
        const cantAfford = s.cash < item.price;
        return {
          id: item.id,
          label: item.name,
          priceLabel: formatMoney(item.price),
          disabled: cantAfford,
          note: cantAfford ? "Can't afford" : undefined,
          onSelect: () =>
            resolveGiftInteraction(
              s,
              npc,
              item,
              onMutate,
              onNotify,
              Boolean(opts?.isEx),
            ),
        };
      }),
      cancelLabel: 'Never mind',
    },
  });
}

/**
 * Quick helper to pick a gift item by name (exported for reuse/debugging).
 */
export function findGiftByName(name: string): GiftCatalogItem | undefined {
  return GIFT_CATALOG.find((g) => g.name === name);
}

// Re-export pick just in case future steps need gift message variations
export { pick };
