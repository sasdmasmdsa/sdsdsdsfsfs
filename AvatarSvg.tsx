import { useId } from 'react';
import { AVATAR_OPTIONS } from '../game/data';
import { AvatarConfig, Gender } from '../game/types';

export interface AvatarSvgProps {
  avatar: AvatarConfig;
  age: number;
  className?: string;
  gender?: Gender;
  happiness?: number;
  sick?: boolean;
  inJail?: boolean;
  isStudent?: boolean;
  isEmployed?: boolean;
  isFamous?: boolean;
  bgColor?: string;
  disableMoodOverride?: boolean;
  showCollar?: boolean;
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const n = Number.parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(r: number, g: number, b: number): string {
  const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${clampByte(r).toString(16).padStart(2, '0')}${clampByte(g).toString(16).padStart(2, '0')}${clampByte(b).toString(16).padStart(2, '0')}`;
}

function shadeHex(hex: string, amount: number): string {
  const [r, g, b] = parseHex(hex);
  if (amount >= 0) {
    return toHex(r + (255 - r) * amount, g + (255 - g) * amount, b + (255 - b) * amount);
  }
  const f = 1 + amount;
  return toHex(r * f, g * f, b * f);
}

function mixHex(a: string, b: string, t: number): string {
  const [r1, g1, b1] = parseHex(a);
  const [r2, g2, b2] = parseHex(b);
  const k = Math.max(0, Math.min(1, t));
  return toHex(r1 + (r2 - r1) * k, g1 + (g2 - g1) * k, b1 + (b2 - b1) * k);
}

function luminance(hex: string): number {
  const [r, g, b] = parseHex(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function pickIndex<T>(arr: readonly T[], idx: number | undefined): number {
  const n = arr.length;
  if (n === 0) return 0;
  const raw = Math.floor(idx ?? 0);
  return ((raw % n) + n) % n;
}

export function resolveAvatarIndices(avatar: AvatarConfig) {
  const legacyExtra = avatar.extra ?? 0;
  return {
    skin: pickIndex(AVATAR_OPTIONS.skin, avatar.skin),
    hair: pickIndex(AVATAR_OPTIONS.hair, avatar.hair),
    colour: pickIndex(AVATAR_OPTIONS.colour, avatar.colour),
    eyes: pickIndex(AVATAR_OPTIONS.eyes, avatar.eyes),
    brows: pickIndex(AVATAR_OPTIONS.brows, avatar.brows ?? 0),
    mouth: pickIndex(AVATAR_OPTIONS.mouth, avatar.mouth),
    facialHair: pickIndex(
      AVATAR_OPTIONS.facialHair,
      avatar.facialHair ?? (legacyExtra === 4 ? 4 : 0),
    ),
    glasses: pickIndex(
      AVATAR_OPTIONS.glasses,
      avatar.glasses ?? (legacyExtra === 1 ? 1 : legacyExtra === 2 ? 3 : 0),
    ),
    accessory: pickIndex(
      AVATAR_OPTIONS.accessory,
      avatar.accessory ?? (legacyExtra === 3 ? 2 : 0),
    ),
  };
}

type MoodKind = 'happy' | 'neutral' | 'sad' | 'angry' | 'sick';

function getMood(happiness: number | undefined, sick: boolean | undefined, disable: boolean): MoodKind {
  if (disable) return 'neutral';
  if (sick) return 'sick';
  if (happiness === undefined) return 'neutral';
  if (happiness >= 65) return 'happy';
  if (happiness >= 38) return 'neutral';
  if (happiness >= 18) return 'sad';
  return 'angry';
}

function getOutfitColors(opts: {
  age: number;
  inJail?: boolean;
  isStudent?: boolean;
  isEmployed?: boolean;
  isFamous?: boolean;
  gender?: Gender;
  seed: number;
}) {
  if (opts.inJail) {
    return {
      kind: 'prison' as const,
      main: '#ea6c1c',
      dark: '#b84b0c',
      trim: '#fde6d1',
      tie: '#b84b0c',
    };
  }
  if (opts.age <= 3) {
    const pastel = opts.gender === 'F' ? '#f5b8cf' : '#9ad0f5';
    return {
      kind: 'onesie' as const,
      main: pastel,
      dark: shadeHex(pastel, -0.18),
      trim: '#ffffff',
      tie: pastel,
    };
  }
  if (opts.isStudent && opts.age <= 18) {
    return {
      kind: 'school' as const,
      main: '#2a4d7c',
      dark: '#1c3558',
      trim: '#f4f7fb',
      tie: '#b82e3b',
    };
  }
  if (opts.isFamous) {
    return {
      kind: 'famous' as const,
      main: '#1f232c',
      dark: '#12151b',
      trim: '#e2c574',
      tie: '#d83a52',
    };
  }
  if (opts.isEmployed) {
    const blazerPalette = ['#2c3e52', '#3a4654', '#4d3b4d', '#2d4741'];
    const main = blazerPalette[opts.seed % blazerPalette.length];
    return {
      kind: 'work' as const,
      main,
      dark: shadeHex(main, -0.25),
      trim: '#f2f5f9',
      tie: opts.gender === 'F' ? '#c95e74' : '#1d5da8',
    };
  }
  const casualPalette = ['#2d78c4', '#2e9e79', '#c9544f', '#6b5bb8', '#3c6e8f', '#d98026'];
  const main = casualPalette[opts.seed % casualPalette.length];
  return {
    kind: 'casual' as const,
    main,
    dark: shadeHex(main, -0.22),
    trim: shadeHex(main, 0.35),
    tie: main,
  };
}

export function AvatarSvg({
  avatar,
  age,
  className = 'h-12 w-12',
  gender,
  happiness,
  sick,
  inJail,
  isStudent,
  isEmployed,
  isFamous,
  bgColor,
  disableMoodOverride = false,
  showCollar = true,
}: AvatarSvgProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const idx = resolveAvatarIndices(avatar);

  const skin = AVATAR_OPTIONS.skin[idx.skin];
  const skinLum = luminance(skin);
  const skinHi = shadeHex(skin, skinLum < 0.38 ? 0.14 : 0.12);
  const skinMid = shadeHex(skin, -0.07);
  const skinShad = shadeHex(skin, skinLum < 0.38 ? -0.26 : -0.18);
  const skinDeep = shadeHex(skin, -0.32);
  const blushColor = skinLum < 0.42 ? '#b84b49' : '#e57b7b';
  const lipColor =
    skinLum < 0.38
      ? mixHex(skin, '#7b433c', 0.48)
      : mixHex(skin, '#a7776c', 0.52);
  const lipDark = shadeHex(lipColor, -0.24);
  const lipUpper = shadeHex(lipColor, -0.1);

  const baseHair = AVATAR_OPTIONS.colour[idx.colour];
  const greyAmount =
    age >= 82 ? 0.9 : age >= 72 ? 0.7 : age >= 62 ? 0.44 : age >= 54 ? 0.22 : age >= 48 ? 0.08 : 0;
  const hair = greyAmount > 0 ? mixHex(baseHair, '#cdd2da', greyAmount) : baseHair;
  const hairDark = shadeHex(hair, -0.26);
  const hairDeep = shadeHex(hair, -0.4);
  const hairHi = shadeHex(hair, luminance(hair) < 0.25 ? 0.22 : 0.16);
  const browColor = shadeHex(hair, -0.1);

  const iris = AVATAR_OPTIONS.eyes[idx.eyes];
  const irisRing = shadeHex(iris, -0.32);
  const irisGlow = shadeHex(iris, 0.24);

  const isInfant = age <= 2;
  const isChild = age <= 11;
  const isElder = age >= 60;
  const isMiddleAge = age >= 52 && age < 60;
  const isFemale = gender === 'F';

  const rawHairStyle = AVATAR_OPTIONS.hair[idx.hair];
  // Natural hairline progression: receding hairlines only appear starting in adulthood (30+)
  const hairStyle = rawHairStyle === 'Receding' && age < 30 ? 'Short' : rawHairStyle;
  const browStyle = AVATAR_OPTIONS.brows[idx.brows];
  const mouthStyle = AVATAR_OPTIONS.mouth[idx.mouth];
  // Natural facial hair progression (applied identically in editor & live game):
  // under 16: none; 16-17: at most light stubble; 18+: all styles
  const rawFacialHair = AVATAR_OPTIONS.facialHair[idx.facialHair];
  const facialHairStyle =
    age < 16
      ? 'None'
      : age < 18
        ? rawFacialHair === 'Stubble'
          ? 'Stubble'
          : 'None'
        : rawFacialHair;
  const isAdultFacial = facialHairStyle !== 'None';
  const glassesStyle = AVATAR_OPTIONS.glasses[idx.glasses];
  const accessoryStyle = AVATAR_OPTIONS.accessory[idx.accessory];

  const mood = getMood(happiness, sick, disableMoodOverride);
  const outfit = getOutfitColors({
    age,
    inJail,
    isStudent,
    isEmployed,
    isFamous,
    gender,
    seed: idx.skin * 3 + idx.colour + idx.eyes * 5,
  });

  // Hair rendering switches
  const isBald = hairStyle === 'Bald' && !isInfant;
  const showBackHair = !isInfant && (
    hairStyle === 'Long' ||
    hairStyle === 'Wavy' ||
    hairStyle === 'Bob' ||
    hairStyle === 'Ponytail' ||
    hairStyle === 'Top Bun' ||
    hairStyle === 'Afro'
  );
  const hasHat =
    accessoryStyle === 'Beanie' ||
    accessoryStyle === 'Baseball Cap' ||
    accessoryStyle === 'Fedora';

  // Effective mouth respects mood when not editing appearance
  const effectiveMouth =
    disableMoodOverride
      ? mouthStyle
      : mood === 'sick' || mood === 'sad'
        ? 'Worried'
        : mood === 'angry'
          ? 'Neutral'
          : mouthStyle;

  // Eyebrow tilt delta based on mood
  const browTilt =
    mood === 'angry' ? 4 : mood === 'sad' || mood === 'sick' ? -3.2 : mood === 'happy' ? -0.6 : 0;
  const browLift = mood === 'happy' ? -1.4 : mood === 'angry' ? 1.5 : mood === 'sad' ? 0.5 : 0;

  // Slightly softer, rounder chin for infants and female portraits
  const facePath = isInfant
    ? 'M 30 52 C 30 24, 90 24, 90 52 C 91 74, 78 89, 60 90 C 42 89, 29 74, 30 52 Z'
    : isFemale
      ? 'M 31 48 C 31 20, 89 20, 89 48 C 89 63, 85 75, 76 84 C 70 90, 64 93, 60 93 C 56 93, 50 90, 44 84 C 35 75, 31 63, 31 48 Z'
      : 'M 30 48 C 30 20, 90 20, 90 48 C 90 64, 86 76, 78 85 C 72 91, 66 93.5, 60 93.5 C 54 93.5, 48 91, 42 85 C 34 76, 30 64, 30 48 Z';

  const earY = isInfant ? 60 : 57;
  const earScale = isInfant ? 0.92 : 1;

  // Eye coordinates
  const leftEyeX = 46;
  const rightEyeX = 74;
  const eyeY = isInfant ? 59 : 55;
  const eyeRx = isInfant ? 7.8 : 7.6;
  const eyeRy = mood === 'sick' ? 4.3 : isInfant ? 5.6 : 5.1;

  // Helper to render brow path for left/right
  const renderBrow = (side: -1 | 1) => {
    const cx = side === -1 ? leftEyeX : rightEyeX;
    const innerX = cx - side * 7.2;
    const outerX = cx + side * 8.2;
    const innerY = eyeY - 9.8 + browLift + browTilt * 0.55;
    const outerY = eyeY - 8.6 + browLift - browTilt * 0.65;

    let d = '';
    let strokeW = 2.6;
    if (browStyle === 'Arched') {
      const midX = cx + side * 0.5;
      const midY = eyeY - 12.6 + browLift;
      d = `M ${innerX} ${innerY} Q ${midX} ${midY} ${outerX} ${outerY + 0.8}`;
      strokeW = 2.3;
    } else if (browStyle === 'Thick') {
      const midX = cx;
      const midY = eyeY - 11.4 + browLift;
      d = `M ${innerX} ${innerY} Q ${midX} ${midY} ${outerX} ${outerY}`;
      strokeW = 3.9;
    } else if (browStyle === 'Thin') {
      const midX = cx;
      const midY = eyeY - 11.6 + browLift;
      d = `M ${innerX} ${innerY} Q ${midX} ${midY} ${outerX} ${outerY + 0.5}`;
      strokeW = 1.6;
    } else if (browStyle === 'Straight') {
      d = `M ${innerX} ${innerY + 0.2} L ${outerX} ${outerY - 0.6}`;
      strokeW = 2.8;
    } else if (browStyle === 'Expressive') {
      const midX = cx + side * 1.4;
      const midY = eyeY - 13.8 + browLift;
      d = `M ${innerX} ${innerY + 0.4} Q ${midX} ${midY} ${outerX} ${outerY + 1.4}`;
      strokeW = 2.5;
    } else {
      // Natural
      const midX = cx + side * 0.4;
      const midY = eyeY - 11.9 + browLift;
      d = `M ${innerX} ${innerY} Q ${midX} ${midY} ${outerX} ${outerY + 0.5}`;
      strokeW = 2.7;
    }

    return (
      <path
        d={d}
        fill="none"
        stroke={browColor}
        strokeWidth={strokeW}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  };

  // Helper to render layered almond eye
  const renderEye = (cx: number, side: -1 | 1) => {
    const outerX = cx + side * eyeRx;
    const innerX = cx - side * eyeRx;
    const topY = eyeY - eyeRy;
    const botY = eyeY + eyeRy;

    const scleraPath = `M ${innerX} ${eyeY + 0.4} Q ${cx} ${topY - 2.1} ${outerX} ${eyeY - 0.2} Q ${cx} ${botY + 1.8} ${innerX} ${eyeY + 0.4} Z`;
    const upperLidPath = `M ${innerX - side * 0.3} ${eyeY + 0.3} Q ${cx} ${topY - 2.4} ${outerX + side * 0.5} ${eyeY - 0.2}`;
    const eyeClipId = `${uid}-eclip-${side === -1 ? 'l' : 'r'}`;

    return (
      <g>
        <defs>
          <clipPath id={eyeClipId}>
            <path d={scleraPath} />
          </clipPath>
        </defs>

        {/* Soft socket / upper eyelid crease */}
        <path
          d={`M ${innerX} ${eyeY - 3.6} Q ${cx} ${topY - 4.7} ${outerX} ${eyeY - 3.1}`}
          fill="none"
          stroke={skinShad}
          strokeWidth={1.1}
          strokeLinecap="round"
          opacity={0.75}
        />

        {/* Sclera */}
        <path d={scleraPath} fill="#fcfcfd" stroke={skinDeep} strokeWidth={0.5} />

        {/* Clipped iris, pupil, lid shadow */}
        <g clipPath={`url(#${eyeClipId})`}>
          {/* Iris outer + body */}
          <circle cx={cx} cy={eyeY + 0.2} r={isInfant ? 4.9 : 4.5} fill={irisRing} />
          <circle cx={cx} cy={eyeY + 0.25} r={isInfant ? 4.2 : 3.85} fill={iris} />
          {/* Lower iris glow crescent */}
          <ellipse cx={cx} cy={eyeY + 2.2} rx={2.4} ry={1.25} fill={irisGlow} opacity={0.42} />
          {/* Pupil */}
          <circle cx={cx} cy={eyeY + 0.15} r={isInfant ? 2.25 : 1.95} fill="#141315" />
          {/* Catchlight specular dots */}
          <circle cx={cx - 1.45} cy={eyeY - 1.35} r={1.25} fill="#ffffff" />
          <circle cx={cx + 1.35} cy={eyeY + 1.35} r={0.55} fill="#ffffff" opacity={0.75} />
          {/* Subtle upper sclera shadow under eyelid */}
          <path
            d={`M ${innerX - 2} ${topY - 2} Q ${cx} ${topY + 1.5} ${outerX + 2} ${topY - 1} L ${outerX + 2} ${topY - 5} L ${innerX - 2} ${topY - 5} Z`}
            fill="#1f1b24"
            opacity={mood === 'sick' ? 0.34 : 0.16}
          />
          {/* Sick / sleepy drooping upper eyelid */}
          {mood === 'sick' && (
            <path
              d={`M ${innerX - 2} ${eyeY - 1.5} Q ${cx} ${eyeY - 2.3} ${outerX + 2} ${eyeY - 1.0} L ${outerX + 2} ${topY - 5} L ${innerX - 2} ${topY - 5} Z`}
              fill={skin}
            />
          )}
        </g>

        {/* Crisp upper lash line + subtle flick for female */}
        <path
          d={
            isFemale
              ? `${upperLidPath} L ${outerX + side * 2.1} ${eyeY - 1.5}`
              : upperLidPath
          }
          fill="none"
          stroke={isFemale ? '#3a2b25' : shadeHex(skinDeep, -0.1)}
          strokeWidth={isFemale ? 1.55 : 1.15}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Lower subtle lid rim */}
        <path
          d={`M ${innerX + side * 1.4} ${eyeY + 2.6} Q ${cx} ${botY + 1.7} ${outerX - side * 0.6} ${eyeY + 1.7}`}
          fill="none"
          stroke={skinShad}
          strokeWidth={0.7}
          opacity={0.7}
        />

        {/* Tired eye bag for sick / elder */}
        {(mood === 'sick' || age >= 68) && (
          <path
            d={`M ${cx - side * 4.5} ${botY + 2.8} Q ${cx} ${botY + 4.4} ${cx + side * 5.2} ${botY + 2.5}`}
            fill="none"
            stroke={skinShad}
            strokeWidth={mood === 'sick' ? 1.15 : 0.85}
            opacity={mood === 'sick' ? 0.72 : 0.52}
            strokeLinecap="round"
          />
        )}
      </g>
    );
  };

  // Back hair layer (behind ears, neck, and shoulders)
  const renderBackHair = () => {
    if (!showBackHair) return null;
    if (hairStyle === 'Top Bun') {
      return (
        <g>
          <ellipse cx={60} cy={22} rx={21} ry={13.5} fill={hairDark} />
          <ellipse cx={60} cy={20.5} rx={19} ry={11} fill={hair} />
          <path
            d="M 45 21 Q 52 13, 60 13 Q 68 13, 75 21"
            fill="none"
            stroke={hairDeep}
            strokeWidth={1.6}
            opacity={0.55}
          />
          <path
            d="M 48 18 Q 56 12, 65 13.5"
            fill="none"
            stroke={hairHi}
            strokeWidth={1.6}
            opacity={0.45}
            strokeLinecap="round"
          />
        </g>
      );
    }
    if (hairStyle === 'Ponytail') {
      return (
        <g>
          <path
            d="M 74 34 C 90 36, 99 54, 96 76 C 95 85, 89 96, 82 100 C 86 85, 84 68, 76 54 Z"
            fill={hairDark}
          />
          <path
            d="M 75 37 C 87 40, 94 56, 91 74 C 90 80, 87 86, 83 90 C 86 76, 83 61, 76 51 Z"
            fill={hair}
          />
          {/* Elastic band */}
          <ellipse cx={76} cy={38} rx={4.2} ry={5.5} transform="rotate(-18 76 38)" fill="#d64b65" />
        </g>
      );
    }
    if (hairStyle === 'Afro') {
      return (
        <g>
          <circle cx={60} cy={43} r={39} fill={hairDark} />
          <circle cx={32} cy={46} r={16} fill={hair} />
          <circle cx={88} cy={46} r={16} fill={hair} />
          <circle cx={37} cy={27} r={17} fill={hair} />
          <circle cx={83} cy={27} r={17} fill={hair} />
          <circle cx={60} cy={20} r={19} fill={hair} />
        </g>
      );
    }
    if (hairStyle === 'Bob') {
      return (
        <g>
          <path
            d="M 21 50 C 20 20, 100 20, 99 50 L 97 83 C 96 91, 88 94, 78 94 L 42 94 C 32 94, 24 91, 23 83 Z"
            fill={hairDark}
          />
          <path
            d="M 25 50 C 24 24, 96 24, 95 50 L 93 80 C 92 86, 84 89, 76 89 L 44 89 C 36 89, 28 86, 27 80 Z"
            fill={hair}
          />
        </g>
      );
    }
    if (hairStyle === 'Wavy') {
      return (
        <g>
          <path
            d="M 21 48 C 19 18, 101 18, 99 48 C 103 64, 96 74, 100 90 C 102 100, 97 109, 90 112 L 30 112 C 23 109, 18 100, 20 90 C 24 74, 17 64, 21 48 Z"
            fill={hairDark}
          />
          <path
            d="M 25 49 C 24 24, 96 24, 95 49 C 98 63, 92 73, 95 88 C 97 97, 92 105, 86 108 L 34 108 C 28 105, 23 97, 25 88 C 28 73, 22 63, 25 49 Z"
            fill={hair}
          />
        </g>
      );
    }
    // Long
    return (
      <g>
        <path
          d="M 21 48 C 20 18, 100 18, 99 48 L 99 109 C 99 113, 92 115, 84 115 L 36 115 C 28 115, 21 113, 21 109 Z"
          fill={hairDark}
        />
        <path
          d="M 25 49 C 24 24, 96 24, 95 49 L 94 105 C 94 109, 88 111, 80 111 L 40 111 C 32 111, 26 109, 26 105 Z"
          fill={hair}
        />
      </g>
    );
  };

  // Front hair layer (14 distinct styles with depth strands & highlights)
  const renderFrontHair = () => {
    if (hasHat && hairStyle !== 'Long' && hairStyle !== 'Wavy' && hairStyle !== 'Bob') {
      return null;
    }

    if (isInfant) {
      if (hairStyle === 'Bald') return null;
      return (
        <g>
          <path
            d="M 52 30 C 49 21, 61 17, 63 26 C 65 20, 72 22, 68 30 C 64 28, 56 28, 52 30 Z"
            fill={hair}
          />
          <path
            d="M 56 27 Q 58 21, 62 24"
            fill="none"
            stroke={hairHi}
            strokeWidth={1.2}
            strokeLinecap="round"
            opacity={0.55}
          />
        </g>
      );
    }

    if (isBald) {
      return (
        <ellipse
          cx={48}
          cy={31}
          rx={10}
          ry={4.5}
          transform="rotate(-18 48 31)"
          fill="#ffffff"
          opacity={0.22}
        />
      );
    }

    if (hairStyle === 'Receding') {
      return (
        <g>
          <path
            d="M 28 53 C 25 36, 33 23, 45 22 C 42 29, 39 36, 34 43 L 31 54 Z"
            fill={hair}
          />
          <path
            d="M 92 53 C 95 36, 87 23, 75 22 C 78 29, 81 36, 86 43 L 89 54 Z"
            fill={hair}
          />
          <path
            d="M 32 45 C 33 34, 38 27, 42 25"
            fill="none"
            stroke={hairDark}
            strokeWidth={1.3}
            strokeLinecap="round"
            opacity={0.65}
          />
          <path
            d="M 88 45 C 87 34, 82 27, 78 25"
            fill="none"
            stroke={hairDark}
            strokeWidth={1.3}
            strokeLinecap="round"
            opacity={0.65}
          />
          {/* Subtle crown shine */}
          <ellipse cx={58} cy={27} rx={9} ry={3.5} fill="#ffffff" opacity={0.18} />
        </g>
      );
    }

    if (hairStyle === 'Spiky') {
      return (
        <g>
          <path
            d="M 30 56 C 27 46, 26 39, 30 34 L 28 29 L 36 28 L 35 20 L 44 23 L 48 14 L 56 20 L 63 12 L 69 20 L 79 16 L 80 24 L 89 24 L 87 32 L 94 35 C 93 43, 92 50, 90 56 L 87 50 C 86 41, 82 37, 77 35 C 71 39, 64 41, 60 36 C 55 41, 47 39, 43 35 C 38 37, 34 42, 33 50 Z"
            fill={hair}
          />
          <path
            d="M 37 29 Q 42 23, 47 26 M 51 22 Q 56 17, 61 22 M 66 21 Q 72 18, 76 24 M 44 33 Q 53 31, 60 33 Q 67 31, 76 33"
            fill="none"
            stroke={hairDark}
            strokeWidth={1.6}
            strokeLinecap="round"
            opacity={0.55}
          />
          <path
            d="M 48 18 L 54 22 M 63 16 L 67 21 M 36 25 L 41 27"
            fill="none"
            stroke={hairHi}
            strokeWidth={1.8}
            strokeLinecap="round"
            opacity={0.5}
          />
        </g>
      );
    }

    if (hairStyle === 'Top Bun') {
      return (
        <g>
          <path
            d="M 30 57 C 26 42, 30 24, 49 19 C 56 17, 64 17, 71 19 C 90 24, 94 42, 90 57 L 87 49 C 85 41, 81 37, 75 37 C 68 37, 65 39, 60 39 C 55 39, 52 37, 45 37 C 39 37, 35 41, 33 49 Z"
            fill={hair}
          />
          {/* Rich brushed texture strands like reference */}
          <path
            d="M 34 44 C 35 34, 40 27, 45 23 M 41 38 C 43 30, 48 24, 52 21 M 49 38 C 51 30, 54 24, 56 20 M 57 38 C 58 30, 59 23, 60 20 M 65 38 C 64 30, 63 23, 63 20 M 73 37 C 71 29, 68 24, 66 21 M 80 39 C 77 31, 73 25, 70 22 M 86 45 C 84 35, 80 28, 75 24"
            fill="none"
            stroke={hairDeep}
            strokeWidth={1.35}
            strokeLinecap="round"
            opacity={0.48}
          />
          <path
            d="M 44 35 C 48 30, 52 27, 56 26 M 64 26 C 68 27, 72 30, 76 35"
            fill="none"
            stroke={hairHi}
            strokeWidth={1.5}
            strokeLinecap="round"
            opacity={0.38}
          />
        </g>
      );
    }

    if (hairStyle === 'Fade') {
      return (
        <g>
          {/* Low buzzed side fade */}
          <path
            d="M 29 56 C 28 43, 30 35, 34 32 L 34 47 L 31 56 Z M 91 56 C 92 43, 90 35, 86 32 L 86 47 L 89 56 Z"
            fill={hair}
            opacity={0.42}
          />
          {/* Crisp textured top */}
          <path
            d="M 33 34 C 33 21, 44 16, 60 16 C 76 16, 87 21, 87 34 C 82 31, 74 30, 60 30 C 46 30, 38 31, 33 34 Z"
            fill={hair}
          />
          <path
            d="M 36 27 Q 48 21, 60 21 Q 72 21, 84 27"
            fill="none"
            stroke={hairHi}
            strokeWidth={1.6}
            strokeLinecap="round"
            opacity={0.42}
          />
          <path
            d="M 34 33 C 46 30, 74 30, 86 33"
            fill="none"
            stroke={hairDeep}
            strokeWidth={1.3}
            opacity={0.5}
          />
        </g>
      );
    }

    if (hairStyle === 'Curly' || hairStyle === 'Afro') {
      return (
        <g>
          <path
            d="M 29 56 C 26 42, 29 26, 42 20 C 52 15, 68 15, 78 20 C 91 26, 94 42, 91 56 L 87 48 C 85 40, 80 35, 73 35 C 67 36, 64 35, 60 34 C 56 35, 53 36, 47 35 C 40 35, 35 40, 33 48 Z"
            fill={hair}
          />
          {/* Sculpted curl puffs */}
          <circle cx={39} cy={27} r={7.5} fill={hair} />
          <circle cx={51} cy={21} r={8.2} fill={hair} />
          <circle cx={65} cy={20.5} r={8.2} fill={hair} />
          <circle cx={78} cy={25} r={7.8} fill={hair} />
          <circle cx={85} cy={35} r={6.5} fill={hair} />
          <circle cx={34} cy={36} r={6.5} fill={hair} />
          {/* Curl depth arcs */}
          <path
            d="M 42 29 A 5 5 0 0 1 48 25 M 55 24 A 5 5 0 0 1 62 22 M 69 24 A 5 5 0 0 1 76 28 M 36 37 A 4 4 0 0 1 41 33 M 78 36 A 4 4 0 0 1 83 34"
            fill="none"
            stroke={hairDark}
            strokeWidth={1.6}
            strokeLinecap="round"
            opacity={0.55}
          />
          <path
            d="M 48 18 A 5 5 0 0 1 55 18 M 62 18 A 5 5 0 0 1 69 19"
            fill="none"
            stroke={hairHi}
            strokeWidth={1.5}
            strokeLinecap="round"
            opacity={0.45}
          />
        </g>
      );
    }

    if (hairStyle === 'Side Part') {
      return (
        <g>
          <path
            d="M 29 56 C 25 38, 30 19, 51 16 C 70 13, 91 20, 91 45 C 91 50, 90 54, 89 56 L 86 48 C 84 39, 80 34, 73 32 C 63 36, 52 38, 41 33 C 36 36, 33 41, 32 49 Z"
            fill={hair}
          />
          {/* Deep side part line */}
          <path
            d="M 42 20 C 44 25, 43 30, 41 33"
            fill="none"
            stroke={hairDeep}
            strokeWidth={1.8}
            strokeLinecap="round"
            opacity={0.62}
          />
          {/* Swept wave highlights */}
          <path
            d="M 46 21 C 58 17, 74 20, 83 28 M 48 27 C 60 24, 72 26, 79 31"
            fill="none"
            stroke={hairHi}
            strokeWidth={1.7}
            strokeLinecap="round"
            opacity={0.42}
          />
          <path
            d="M 44 33 C 54 35, 65 34, 74 30"
            fill="none"
            stroke={hairDark}
            strokeWidth={1.4}
            strokeLinecap="round"
            opacity={0.48}
          />
        </g>
      );
    }

    if (hairStyle === 'Slick Back') {
      return (
        <g>
          <path
            d="M 29 56 C 25 39, 31 19, 54 16 C 74 14, 94 25, 91 56 L 87 49 C 86 38, 82 32, 74 30 C 66 28, 54 28, 46 30 C 38 32, 34 38, 33 49 Z"
            fill={hair}
          />
          <path
            d="M 38 33 C 42 24, 49 19, 55 18 M 48 31 C 52 22, 56 18, 60 17 M 60 30 C 61 22, 62 18, 63 17 M 72 31 C 70 23, 68 19, 66 18 M 82 35 C 79 26, 75 21, 71 19"
            fill="none"
            stroke={hairDeep}
            strokeWidth={1.45}
            strokeLinecap="round"
            opacity={0.46}
          />
          <path
            d="M 41 25 Q 60 19, 79 25"
            fill="none"
            stroke={hairHi}
            strokeWidth={2}
            strokeLinecap="round"
            opacity={0.38}
          />
        </g>
      );
    }

    if (hairStyle === 'Long' || hairStyle === 'Wavy' || hairStyle === 'Bob' || hairStyle === 'Ponytail') {
      return (
        <g>
          <path
            d="M 26 56 C 24 36, 30 19, 56 17 C 79 15, 96 27, 94 56 L 88 53 C 87 40, 81 33, 71 31 C 62 35, 52 38, 42 35 C 36 38, 33 44, 32 54 Z"
            fill={hair}
          />
          <path
            d="M 56 18 C 55 24, 52 29, 47 34"
            fill="none"
            stroke={hairDeep}
            strokeWidth={1.5}
            strokeLinecap="round"
            opacity={0.55}
          />
          <path
            d="M 39 24 C 46 21, 52 22, 54 24 M 62 21 C 72 21, 82 26, 86 35"
            fill="none"
            stroke={hairHi}
            strokeWidth={1.7}
            strokeLinecap="round"
            opacity={0.4}
          />
        </g>
      );
    }

    // Default: Short
    return (
      <g>
        <path
          d="M 29 56 C 25 38, 30 19, 58 17 C 83 15, 95 30, 91 56 L 87 49 C 86 39, 81 34, 73 33 C 66 36, 56 37, 46 34 C 38 35, 34 40, 33 49 Z"
          fill={hair}
        />
        <path
          d="M 35 39 C 38 29, 45 23, 52 21 M 46 33 C 51 25, 57 20, 62 19 M 61 34 C 65 26, 69 21, 72 20 M 74 32 C 77 27, 81 26, 84 29"
          fill="none"
          stroke={hairDeep}
          strokeWidth={1.3}
          strokeLinecap="round"
          opacity={0.45}
        />
        <path
          d="M 43 24 Q 58 18, 74 23"
          fill="none"
          stroke={hairHi}
          strokeWidth={1.7}
          strokeLinecap="round"
          opacity={0.4}
        />
      </g>
    );
  };

  // Facial hair layer
  const renderFacialHair = () => {
    if (facialHairStyle === 'None' || isInfant) return null;
    if (facialHairStyle === 'Stubble') {
      return (
        <path
          d="M 33 67 C 34 83, 46 93.5, 60 93.5 C 74 93.5, 86 83, 87 67 L 83 70 C 81 79, 73 86, 60 86 C 47 86, 39 79, 37 70 Z"
          fill={hairDeep}
          opacity={0.22}
        />
      );
    }
    if (facialHairStyle === 'Soul Patch') {
      return (
        <path
          d="M 55.5 81.5 C 57 83, 63 83, 64.5 81.5 C 65 86.5, 62.5 91.5, 60 92.8 C 57.5 91.5, 55 86.5, 55.5 81.5 Z"
          fill={hair}
          stroke={hairDark}
          strokeWidth={0.5}
        />
      );
    }
    if (facialHairStyle === 'Mustache') {
      return (
        <path
          d="M 45 75.2 C 48.2 70.6, 55.6 70.8, 60 72.4 C 64.4 70.8, 71.8 70.6, 75 75.2 C 72.8 76.2, 67.2 74.8, 60 74.0 C 52.8 74.8, 47.2 76.2, 45 75.2 Z"
          fill={hair}
        />
      );
    }
    if (facialHairStyle === 'Goatee') {
      return (
        <g>
          <path
            d="M 46 74.9 C 49 71.1, 55.8 71.1, 60 72.5 C 64.2 71.1, 71 71.1, 74 74.9 C 72 75.9, 66.5 74.7, 60 74.0 C 53.5 74.7, 48 75.9, 46 74.9 Z"
            fill={hair}
          />
          <path
            d="M 49.5 82.0 C 52.5 84.2, 67.5 84.2, 70.5 82.0 C 72.2 87.3, 66.8 93.2, 60 93.4 C 53.2 93.2, 47.8 87.3, 49.5 82.0 Z"
            fill={hair}
          />
        </g>
      );
    }
    if (facialHairStyle === 'Van Dyke') {
      return (
        <g>
          <path
            d="M 44.5 74.9 C 48 70.7, 55.5 70.9, 60 72.5 C 64.5 70.9, 72 70.7, 75.5 74.9 C 73 76.1, 67.2 74.8, 60 74.0 C 52.8 74.8, 47 76.1, 44.5 74.9 Z"
            fill={hair}
          />
          <path
            d="M 55 81.5 C 57 83.2, 63 83.2, 65 81.5 C 66.4 87.8, 62.5 92.5, 60 94.5 C 57.5 92.5, 53.6 87.8, 55 81.5 Z"
            fill={hair}
          />
        </g>
      );
    }
    // Full Beard (cleanly contoured hugging the upper lip & tapered jaw)
    return (
      <g>
        <path
          d="M 31.2 60 C 31.5 80.5, 42 93.8, 60 94.2 C 78 93.8, 88.5 80.5, 88.8 60 L 85.4 61.5 C 84.6 73, 78.6 80.2, 71.8 81.6 C 68 82.4, 63.8 82.8, 60 82.8 C 56.2 82.8, 52 82.4, 48.2 81.6 C 41.4 80.2, 35.4 73, 34.6 61.5 Z"
          fill={hair}
        />
        <path
          d="M 45 75.0 C 48.6 70.4, 55.6 70.8, 60 72.5 C 64.4 70.8, 71.4 70.4, 75 75.0 C 73 76.2, 67.2 74.8, 60 74.0 C 52.8 74.8, 47 76.2, 45 75.0 Z"
          fill={hairDark}
        />
        <path
          d="M 37.5 75 C 42 85.2, 50.5 91.2, 60 91.6 C 69.5 91.2, 78 85.2, 82.5 75"
          fill="none"
          stroke={hairDeep}
          strokeWidth={1.2}
          opacity={0.38}
          strokeLinecap="round"
        />
      </g>
    );
  };

  // Mouth layer
  const renderMouth = () => {
    // Cute baby pacifier for infants when not customizing appearance
    if (isInfant && !disableMoodOverride && mood !== 'sick') {
      const shield = gender === 'F' ? '#f48fb1' : '#58b3eb';
      return (
        <g>
          <path d="M 48 77 Q 60 80 72 77" fill="none" stroke={lipDark} strokeWidth={1.4} strokeLinecap="round" />
          <ellipse cx={60} cy={78.5} rx={8.5} ry={6.2} fill={shield} stroke={shadeHex(shield, -0.22)} strokeWidth={1} />
          <circle cx={60} cy={78.5} r={3.2} fill={shadeHex(shield, -0.18)} />
          <path d="M 56.5 80 A 4.2 4.2 0 1 0 63.5 80" fill="none" stroke="#ffffff" strokeWidth={1.5} opacity={0.85} />
        </g>
      );
    }

    if (effectiveMouth === 'Open Grin') {
      return (
        <g>
          {/* Lip outer base */}
          <path
            d="M 47.5 75.2 Q 55 73.6 60 74.6 Q 65 73.6 72.5 75.2 Q 69 83.2 60 83.5 Q 51 83.2 47.5 75.2 Z"
            fill={lipColor}
            stroke={lipDark}
            strokeWidth={0.75}
            strokeLinejoin="round"
          />
          {/* Crisp white upper teeth arch */}
          <path
            d="M 49.4 76.2 Q 60 75.7 70.6 76.2 Q 68.4 79.8 60 80.1 Q 51.6 79.8 49.4 76.2 Z"
            fill="#ffffff"
          />
          {/* Subtle upper lip contour */}
          <path
            d="M 47.5 75.2 Q 55.5 73.4 60 74.5 Q 64.5 73.4 72.5 75.2"
            fill="none"
            stroke={lipUpper}
            strokeWidth={1.25}
            strokeLinecap="round"
          />
        </g>
      );
    }

    if (effectiveMouth === 'Closed Smile') {
      return (
        <g>
          <path
            d="M 48.5 75.5 Q 60 82.8 71.5 75.5 Q 60 78.6 48.5 75.5 Z"
            fill={lipColor}
            opacity={0.75}
          />
          <path
            d="M 48.5 75.5 Q 60 81.8 71.5 75.5"
            fill="none"
            stroke={lipDark}
            strokeWidth={1.7}
            strokeLinecap="round"
          />
          <path
            d="M 55.5 79.8 Q 60 81.1 64.5 79.8"
            fill="none"
            stroke={lipColor}
            strokeWidth={1.1}
            strokeLinecap="round"
            opacity={0.7}
          />
        </g>
      );
    }

    if (effectiveMouth === 'Smirk') {
      return (
        <g>
          <path
            d="M 50.5 77.2 Q 61.5 78.8 70.5 73.5"
            fill="none"
            stroke={lipDark}
            strokeWidth={1.9}
            strokeLinecap="round"
          />
          <path
            d="M 56 78.8 Q 61.5 79.6 66 77.4"
            fill="none"
            stroke={lipColor}
            strokeWidth={1.1}
            strokeLinecap="round"
            opacity={0.72}
          />
        </g>
      );
    }

    if (effectiveMouth === 'Worried') {
      return (
        <g>
          <path
            d="M 50 79.8 Q 60 73.8 70 79.8"
            fill="none"
            stroke={lipDark}
            strokeWidth={1.9}
            strokeLinecap="round"
          />
          <path
            d="M 55 81.2 Q 60 79.8 65 81.2"
            fill="none"
            stroke={skinShad}
            strokeWidth={0.95}
            strokeLinecap="round"
            opacity={0.65}
          />
        </g>
      );
    }

    // Neutral
    return (
      <g>
        <path
          d="M 49.5 77 Q 60 77.6 70.5 77"
          fill="none"
          stroke={lipDark}
          strokeWidth={1.7}
          strokeLinecap="round"
        />
        <path
          d="M 54.5 79 Q 60 80 65.5 79"
          fill="none"
          stroke={lipColor}
          strokeWidth={1.2}
          strokeLinecap="round"
          opacity={0.65}
        />
      </g>
    );
  };

  // Glasses layer
  const renderGlasses = () => {
    if (glassesStyle === 'None') return null;

    if (glassesStyle === 'Classic Frames') {
      return (
        <g stroke="#222026" strokeWidth={2.2} fill="none">
          <rect x={36} y={48} width={19.5} height={13.5} rx={3.8} fill="#d9ecff" fillOpacity={0.14} />
          <rect x={64.5} y={48} width={19.5} height={13.5} rx={3.8} fill="#d9ecff" fillOpacity={0.14} />
          <path d="M 55.5 53.5 Q 60 51.8 64.5 53.5" strokeLinecap="round" />
          <path d="M 36 52.5 L 30 51 M 84 52.5 L 90 51" strokeWidth={1.8} />
          {/* Lens glare */}
          <path d="M 40 50.5 L 44 58" stroke="#ffffff" strokeWidth={1.3} opacity={0.42} strokeLinecap="round" />
          <path d="M 68.5 50.5 L 72.5 58" stroke="#ffffff" strokeWidth={1.3} opacity={0.42} strokeLinecap="round" />
        </g>
      );
    }
    if (glassesStyle === 'Round Wire') {
      return (
        <g stroke="#b89852" strokeWidth={1.6} fill="none">
          <circle cx={leftEyeX} cy={eyeY} r={9.6} fill="#e8f5ff" fillOpacity={0.14} />
          <circle cx={rightEyeX} cy={eyeY} r={9.6} fill="#e8f5ff" fillOpacity={0.14} />
          <path d="M 55.6 54.4 Q 60 52.4 64.4 54.4" strokeLinecap="round" />
          <path d="M 36.4 54 L 30.2 52.5 M 83.6 54 L 89.8 52.5" strokeWidth={1.35} />
          <path d="M 41 50.5 L 44 57" stroke="#ffffff" strokeWidth={1.1} opacity={0.45} strokeLinecap="round" />
          <path d="M 69 50.5 L 72 57" stroke="#ffffff" strokeWidth={1.1} opacity={0.45} strokeLinecap="round" />
        </g>
      );
    }
    if (glassesStyle === 'Sunglasses') {
      return (
        <g>
          <path
            d="M 34 48.5 L 57 48.5 L 56 57.5 C 55.5 62, 37.5 62, 35.5 57 Z"
            fill="#191b22"
            stroke="#0e0f14"
            strokeWidth={1.6}
          />
          <path
            d="M 63 48.5 L 86 48.5 L 84.5 57 C 82.5 62, 64.5 62, 64 57.5 Z"
            fill="#191b22"
            stroke="#0e0f14"
            strokeWidth={1.6}
          />
          <path d="M 57 50.5 Q 60 49 63 50.5" stroke="#0e0f14" strokeWidth={2.2} fill="none" />
          <path d="M 34 50.5 L 29.5 49 M 86 50.5 L 90.5 49" stroke="#0e0f14" strokeWidth={2} />
          <path d="M 39 50.5 L 44 58.5 M 44.5 50.5 L 47 55" stroke="#ffffff" strokeWidth={1.5} opacity={0.28} strokeLinecap="round" />
          <path d="M 68 50.5 L 73 58.5 M 73.5 50.5 L 76 55" stroke="#ffffff" strokeWidth={1.5} opacity={0.28} strokeLinecap="round" />
        </g>
      );
    }
    // Aviators
    return (
      <g>
        <path
          d="M 35.5 49 C 41 47.5, 51 47.5, 56 49.5 C 56.5 55.5, 53 63, 45.5 63 C 38.5 63, 35 56.5, 35.5 49 Z"
          fill="#263238"
          fillOpacity={0.86}
          stroke="#c8a85c"
          strokeWidth={1.4}
        />
        <path
          d="M 64 49.5 C 69 47.5, 79 47.5, 84.5 49 C 85 56.5, 81.5 63, 74.5 63 C 67 63, 63.5 55.5, 64 49.5 Z"
          fill="#263238"
          fillOpacity={0.86}
          stroke="#c8a85c"
          strokeWidth={1.4}
        />
        <path d="M 54 48.8 L 66 48.8 M 56 51.6 Q 60 50.4 64 51.6" stroke="#c8a85c" strokeWidth={1.4} fill="none" />
        <path d="M 39.5 51 L 44.5 60 M 68 51 L 73 60" stroke="#ffffff" strokeWidth={1.4} opacity={0.28} strokeLinecap="round" />
      </g>
    );
  };

  // Hats & Earrings / Freckles
  const renderEarAccessories = () => {
    if (accessoryStyle === 'Diamond Studs') {
      return (
        <g>
          {/* Left diamond stud (matches ref 3) */}
          <circle cx={29} cy={earY + 7.2} r={2.35} fill="#b8d9f8" stroke="#6f90b5" strokeWidth={0.55} />
          <circle cx={28.3} cy={earY + 6.5} r={1.05} fill="#ffffff" />
          {/* Right diamond stud */}
          <circle cx={91} cy={earY + 7.2} r={2.35} fill="#b8d9f8" stroke="#6f90b5" strokeWidth={0.55} />
          <circle cx={90.3} cy={earY + 6.5} r={1.05} fill="#ffffff" />
        </g>
      );
    }
    if (accessoryStyle === 'Gold Hoops') {
      return (
        <g fill="none" stroke="#e4b343" strokeWidth={2}>
          <circle cx={28.5} cy={earY + 10} r={4.2} />
          <circle cx={91.5} cy={earY + 10} r={4.2} />
        </g>
      );
    }
    return null;
  };

  const renderFreckles = () => {
    if (accessoryStyle !== 'Freckles') return null;
    const fc = shadeHex(skinShad, -0.15);
    return (
      <g fill={fc} opacity={0.55}>
        <circle cx={40} cy={63.5} r={0.95} />
        <circle cx={43.5} cy={65.2} r={0.8} />
        <circle cx={46.5} cy={63.8} r={0.9} />
        <circle cx={38.5} cy={66.2} r={0.75} />
        <circle cx={73.5} cy={63.8} r={0.9} />
        <circle cx={76.5} cy={65.2} r={0.8} />
        <circle cx={80} cy={63.5} r={0.95} />
        <circle cx={81.5} cy={66.2} r={0.75} />
      </g>
    );
  };

  const renderHat = () => {
    if (accessoryStyle === 'Beanie') {
      const main = '#2e598c';
      const dark = shadeHex(main, -0.24);
      const rib = shadeHex(main, 0.14);
      return (
        <g>
          <path d="M 27 42 C 26 14, 94 14, 93 42 Z" fill={main} />
          <rect x={25.5} y={33} width={69} height={11.5} rx={5.5} fill={dark} />
          <path
            d="M 35 34 L 35 44 M 45 34 L 45 44 M 55 34 L 55 44 M 65 34 L 65 44 M 75 34 L 75 44 M 85 34 L 85 44"
            stroke={rib}
            strokeWidth={1.3}
            opacity={0.45}
          />
          <circle cx={60} cy={13} r={5.5} fill={dark} />
        </g>
      );
    }
    if (accessoryStyle === 'Baseball Cap') {
      const main = '#c23b3b';
      const dark = shadeHex(main, -0.25);
      return (
        <g>
          <path d="M 28 38 C 28 15, 92 15, 92 38 Z" fill={main} />
          <path d="M 26 37 C 40 31, 80 31, 94 37 C 88 43, 32 43, 26 37 Z" fill={dark} />
          <circle cx={60} cy={18.5} r={2.4} fill={dark} />
          <path d="M 48 18.5 C 44 25, 42 30, 42 34 M 72 18.5 C 76 25, 78 30, 78 34" stroke={dark} strokeWidth={0.9} fill="none" opacity={0.45} />
        </g>
      );
    }
    if (accessoryStyle === 'Fedora') {
      const main = '#3c3430';
      const dark = '#241f1d';
      return (
        <g>
          <path d="M 34 32 L 38 14 C 48 11, 72 11, 82 14 L 86 32 Z" fill={main} />
          <rect x={34} y={27} width={52} height={5} fill="#8a6c45" />
          <ellipse cx={60} cy={33.5} rx={39} ry={6} fill={dark} />
          <ellipse cx={60} cy={32.4} rx={35} ry={4.2} fill={main} />
        </g>
      );
    }
    return null;
  };

  // Gradient IDs
  const skinGradId = `${uid}-skingrad`;
  const cheekLId = `${uid}-cheekl`;
  const cheekRId = `${uid}-cheekr`;
  const bgClipId = `${uid}-bgclip`;

  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      role="img"
      aria-label="Character portrait"
    >
      <defs>
        <radialGradient id={skinGradId} cx="50%" cy="40%" r="58%">
          <stop offset="0%" stopColor={skinHi} />
          <stop offset="68%" stopColor={skin} />
          <stop offset="100%" stopColor={skinMid} />
        </radialGradient>
        <radialGradient id={cheekLId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={blushColor} stopOpacity={skinLum < 0.42 ? 0.24 : 0.28} />
          <stop offset="100%" stopColor={blushColor} stopOpacity={0} />
        </radialGradient>
        <radialGradient id={cheekRId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={blushColor} stopOpacity={skinLum < 0.42 ? 0.24 : 0.28} />
          <stop offset="100%" stopColor={blushColor} stopOpacity={0} />
        </radialGradient>
        {bgColor && (
          <clipPath id={bgClipId}>
            <circle cx={60} cy={60} r={58} />
          </clipPath>
        )}
      </defs>

      {bgColor && <circle cx={60} cy={60} r={58} fill={bgColor} />}

      <g clipPath={bgColor ? `url(#${bgClipId})` : undefined}>
        {/* 1. Back Hair Layer */}
        {renderBackHair()}

        {/* 2. Neck & Dynamic Collar Shoulders */}
        {showCollar && (
          <g>
            {/* Shoulders */}
            <path
              d="M 16 122 C 18 103, 35 97, 47 96 L 73 96 C 85 97, 102 103, 104 122 Z"
              fill={outfit.main}
            />
            <path
              d="M 16 122 C 18 103, 35 97, 47 96 L 52 103 L 34 122 Z"
              fill={outfit.dark}
              opacity={0.28}
            />
            {/* Neck column */}
            <path d="M 49 84 L 71 84 L 72 100 C 66 104, 54 104, 48 100 Z" fill={skin} />
            {/* Chin cast shadow on neck */}
            <path
              d="M 48.5 85 C 52 94.5, 68 94.5, 71.5 85 L 71.5 92.5 C 67 98.5, 53 98.5, 48.5 92.5 Z"
              fill={skinDeep}
              opacity={0.28}
            />
            {/* Outfit details */}
            {(outfit.kind === 'school' || outfit.kind === 'work') && (
              <g>
                {/* Crisp white shirt V */}
                <path d="M 46 96 L 60 116 L 74 96 L 68 95 L 60 105 L 52 95 Z" fill={outfit.trim} />
                {/* Tie */}
                <path d="M 58 103 L 62 103 L 64 116 L 60 120 L 56 116 Z" fill={outfit.tie} />
                {/* Lapels */}
                <path d="M 46 96 L 56 115 L 43 108 Z" fill={outfit.dark} opacity={0.45} />
                <path d="M 74 96 L 64 115 L 77 108 Z" fill={outfit.dark} opacity={0.45} />
              </g>
            )}
            {outfit.kind === 'prison' && (
              <g>
                <path d="M 46 96 L 60 111 L 74 96" fill="none" stroke={outfit.trim} strokeWidth={2.4} />
                <path d="M 60 111 L 60 122" stroke={outfit.dark} strokeWidth={1.6} />
                <line x1={31} y1={108} x2={44} y2={108} stroke={outfit.dark} strokeWidth={1.6} opacity={0.6} />
              </g>
            )}
            {outfit.kind === 'famous' && (
              <g>
                <path d="M 46 96 L 60 115 L 74 96" fill="none" stroke={outfit.trim} strokeWidth={2.1} />
                <path d="M 52 96 L 60 112 L 68 96 Z" fill="#2c313e" />
              </g>
            )}
            {outfit.kind === 'casual' && (
              <path
                d="M 46 96 C 51 104, 69 104, 74 96"
                fill="none"
                stroke={outfit.dark}
                strokeWidth={2.2}
                opacity={0.7}
              />
            )}
            {outfit.kind === 'onesie' && (
              <g>
                <path
                  d="M 46 96 C 52 103, 68 103, 74 96"
                  fill="none"
                  stroke={outfit.trim}
                  strokeWidth={2.5}
                />
                <circle cx={60} cy={109} r={1.8} fill={outfit.trim} />
              </g>
            )}
          </g>
        )}

        {/* 3. Ears with inner concha shading */}
        <g>
          {/* Left ear */}
          <g transform={`translate(29.5 ${earY}) scale(${earScale})`}>
            <ellipse cx={0} cy={0} rx={5.3} ry={8.8} transform="rotate(-10)" fill={skinMid} stroke={skinDeep} strokeWidth={0.55} />
            <ellipse cx={0.4} cy={0.3} rx={2.9} ry={5.6} transform="rotate(-10)" fill={skinShad} opacity={0.55} />
            <path d="M -1.5 -3 C 1.2 -2.6, 1.4 2.4, -0.5 3.6" fill="none" stroke={skinDeep} strokeWidth={0.9} opacity={0.45} />
          </g>
          {/* Right ear */}
          <g transform={`translate(90.5 ${earY}) scale(${earScale})`}>
            <ellipse cx={0} cy={0} rx={5.3} ry={8.8} transform="rotate(10)" fill={skinMid} stroke={skinDeep} strokeWidth={0.55} />
            <ellipse cx={-0.4} cy={0.3} rx={2.9} ry={5.6} transform="rotate(10)" fill={skinShad} opacity={0.55} />
            <path d="M 1.5 -3 C -1.2 -2.6, -1.4 2.4, 0.5 3.6" fill="none" stroke={skinDeep} strokeWidth={0.9} opacity={0.45} />
          </g>
        </g>

        {/* Ear accessories (studs / hoops) */}
        {renderEarAccessories()}

        {/* 4. Sculpted Head Shape with Cel Shading */}
        <path d={facePath} fill={`url(#${skinGradId})`} />

        {/* Subtle jawline lower-rim shadow */}
        <path
          d={
            isInfant
              ? 'M 33 66 C 36 81, 47 89.2, 60 89.5 C 73 89.2, 84 81, 87 66 C 83 78, 72 86.2, 60 86.5 C 48 86.2, 37 78, 33 66 Z'
              : 'M 34 71 C 40 84, 50 92.8, 60 93.1 C 70 92.8, 80 84, 86 71 C 79 82, 70 89.8, 60 90.1 C 50 89.8, 41 82, 34 71 Z'
          }
          fill={skinShad}
          opacity={0.4}
        />

        {/* Soft radial cheek blush */}
        <ellipse cx={41} cy={65} rx={10} ry={6.5} fill={`url(#${cheekLId})`} />
        <ellipse cx={79} cy={65} rx={10} ry={6.5} fill={`url(#${cheekRId})`} />

        {/* Freckles */}
        {renderFreckles()}

        {/* Subtle hairline shadow under front hair */}
        {!isBald && !isInfant && !hasHat && (
          <path
            d="M 33 43 C 38 35, 49 33, 60 35 C 71 33, 82 35, 87 43 C 83 38, 71 36, 60 38 C 49 36, 37 38, 33 43 Z"
            fill={skinDeep}
            opacity={0.14}
          />
        )}

        {/* 5. Natural Age Lines (subtle from 52+, fuller at 60+ & 75+) */}
        {isMiddleAge && (
          <g fill="none" stroke={skinDeep} strokeLinecap="round" opacity={0.14}>
            <path d="M 48.5 67.5 Q 44.5 72.5 45.8 77" strokeWidth={0.85} />
            <path d="M 71.5 67.5 Q 75.5 72.5 74.2 77" strokeWidth={0.85} />
          </g>
        )}
        {isElder && (
          <g fill="none" stroke={skinDeep} strokeLinecap="round" opacity={age >= 75 ? 0.36 : 0.24}>
            {/* Forehead creases */}
            <path d="M 45 39 Q 60 37.5 75 39" strokeWidth={0.9} />
            <path d="M 48 42.3 Q 60 41.2 72 42.3" strokeWidth={0.85} />
            {/* Nasolabial laugh lines */}
            <path d="M 48.5 67 Q 43.5 73 45 79" strokeWidth={0.95} />
            <path d="M 71.5 67 Q 76.5 73 75 79" strokeWidth={0.95} />
            {/* Crow's feet */}
            <path d="M 35 53 L 38 54.5 M 35.2 57 L 38.2 56" strokeWidth={0.75} />
            <path d="M 85 53 L 82 54.5 M 84.8 57 L 81.8 56" strokeWidth={0.75} />
          </g>
        )}

        {/* 6. Eyes */}
        {renderEye(leftEyeX, -1)}
        {renderEye(rightEyeX, 1)}

        {/* 7. Eyebrows */}
        {renderBrow(-1)}
        {renderBrow(1)}

        {/* 8. Sculpted Cel-Shaded Nose */}
        <g>
          {/* Soft bridge highlight */}
          <path
            d="M 60 54.5 L 59.5 64"
            stroke={skinHi}
            strokeWidth={2.3}
            strokeLinecap="round"
            opacity={0.35}
          />
          {/* Soft shadow under nose tip */}
          <ellipse cx={60} cy={67.6} rx={5.8} ry={2.2} fill={skinDeep} opacity={0.22} />
          {/* Nose tip & nostril curves */}
          <path
            d="M 54.8 65.5 C 56 67.5, 58 68, 60 68 C 62 68, 64 67.5, 65.2 65.5"
            fill="none"
            stroke={skinShad}
            strokeWidth={1.35}
            strokeLinecap="round"
          />
          <ellipse cx={57.3} cy={66.4} rx={0.9} ry={0.5} fill={skinDeep} opacity={0.32} />
          <ellipse cx={62.7} cy={66.4} rx={0.9} ry={0.5} fill={skinDeep} opacity={0.32} />
        </g>

        {/* 9. Facial Hair (behind lips only for stubble/full beard, integrated nicely) */}
        {renderFacialHair()}

        {/* 10. Dynamic Mouth / Pacifier */}
        {renderMouth()}

        {/* Re-draw mustache accent softly over mouth corners for full beard */}
        {facialHairStyle === 'Full Beard' && isAdultFacial && !isInfant && (
          <path
            d="M 45 75.0 C 48.6 70.4, 55.6 70.8, 60 72.5 C 64.4 70.8, 71.4 70.4, 75 75.0 C 73 76.2, 67.2 74.8, 60 74.0 C 52.8 74.8, 47 76.2, 45 75.0 Z"
            fill={hairDark}
          />
        )}

        {/* 11. Front Hair Layer */}
        {renderFrontHair()}

        {/* 12. Glasses / Sunglasses */}
        {renderGlasses()}

        {/* 13. Hats */}
        {renderHat()}
      </g>
    </svg>
  );
}
