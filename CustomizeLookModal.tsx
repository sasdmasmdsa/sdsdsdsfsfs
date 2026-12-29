import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Dices, RefreshCw } from 'lucide-react';
import { sfx } from '../game/audio';
import { AVATAR_OPTIONS } from '../game/data';
import { AvatarConfig, CharacterState, Gender } from '../game/types';
import { rand } from '../game/utils';
import { AvatarSvg, resolveAvatarIndices } from './AvatarSvg';

type AppearanceTab =
  | 'eyes'
  | 'skin'
  | 'brows'
  | 'facialHair'
  | 'hair'
  | 'colour'
  | 'mouth'
  | 'glasses'
  | 'accessory'
  | 'gender';

const TABS: Array<{ id: AppearanceTab; label: string }> = [
  { id: 'eyes', label: 'Eyes' },
  { id: 'skin', label: 'Skin' },
  { id: 'brows', label: 'Brows' },
  { id: 'facialHair', label: 'Facial Hair' },
  { id: 'hair', label: 'Hair' },
  { id: 'colour', label: 'Color' },
  { id: 'mouth', label: 'Mouth' },
  { id: 'glasses', label: 'Glasses' },
  { id: 'accessory', label: 'Extras' },
  { id: 'gender', label: 'Gender' },
];

const COLOR_LABELS: Record<'skin' | 'colour' | 'eyes', string[]> = {
  skin: ['Porcelain', 'Fair', 'Warm Peach', 'Golden Tan', 'Honey Bronze', 'Chestnut', 'Espresso', 'Deep Ebony'],
  colour: [
    'Jet Black',
    'Dark Espresso',
    'Chestnut',
    'Auburn Brown',
    'Golden Blonde',
    'Ginger Red',
    'Burgundy',
    'Silver Platinum',
    'Ash Grey',
    'Bubblegum Pink',
    'Electric Blue',
    'Royal Violet',
  ],
  eyes: ['Dark Brown', 'Amber Brown', 'Ocean Blue', 'Sky Blue', 'Emerald Green', 'Hazel', 'Slate Grey', 'Violet'],
};

interface CustomizeLookModalProps {
  state: CharacterState;
  onSave: (avatar: AvatarConfig, gender: Gender) => void;
  onCancel: () => void;
}

export function CustomizeLookModal({ state, onSave, onCancel }: CustomizeLookModalProps) {
  const initialIdx = resolveAvatarIndices(state.avatar);
  const [draft, setDraft] = useState<AvatarConfig>({
    ...state.avatar,
    ...initialIdx,
    extra: 0,
  });
  const [draftGender, setDraftGender] = useState<Gender>(state.gender);
  const [activeTab, setActiveTab] = useState<AppearanceTab>('hair');
  const tabScrollRef = useRef<HTMLDivElement | null>(null);

  const isOptionLocked = (tab: AppearanceTab, idx: number): boolean => {
    if (tab === 'facialHair') {
      if (state.age < 16) return idx !== 0;
      if (state.age < 18) return idx > 1; // Only None & Stubble allowed at 16-17
    }
    if (tab === 'hair' && state.age < 30 && AVATAR_OPTIONS.hair[idx] === 'Receding') {
      return true;
    }
    return false;
  };

  const selectTab = (tab: AppearanceTab, el?: HTMLButtonElement | null) => {
    sfx.row();
    setActiveTab(tab);
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  };

  const cycleOption = (delta: 1 | -1) => {
    if (activeTab === 'gender') {
      sfx.row();
      setDraftGender((g) => (g === 'F' ? 'M' : 'F'));
      return;
    }
    const list = AVATAR_OPTIONS[activeTab];
    const len = list.length;
    setDraft((prev) => {
      const cur = prev[activeTab] ?? 0;
      let next = cur;
      for (let step = 1; step <= len; step += 1) {
        const candidate = (cur + delta * step + len * 2) % len;
        if (!isOptionLocked(activeTab, candidate)) {
          next = candidate;
          break;
        }
      }
      if (next === cur) sfx.bounds();
      else sfx.row();
      return { ...prev, [activeTab]: next };
    });
  };

  const setOptionIndex = (key: Exclude<AppearanceTab, 'gender'>, idx: number) => {
    if (isOptionLocked(key, idx)) {
      sfx.bounds();
      return;
    }
    sfx.row();
    setDraft((prev) => ({ ...prev, [key]: idx }));
  };

  const handleRandomize = () => {
    sfx.tap();
    const isFemale = draftGender === 'F';
    const hairPool = AVATAR_OPTIONS.hair
      .map((_, i) => i)
      .filter((i) => !isOptionLocked('hair', i) && (state.age >= 30 || AVATAR_OPTIONS.hair[i] !== 'Bald'));
    const facialHair = (() => {
      if (isFemale || state.age < 16) return 0;
      if (state.age < 18) return Math.random() < 0.25 ? 1 : 0;
      return Math.random() < 0.5 ? rand(1, AVATAR_OPTIONS.facialHair.length - 1) : 0;
    })();
    setDraft({
      skin: rand(0, AVATAR_OPTIONS.skin.length - 1),
      hair: hairPool[rand(0, hairPool.length - 1)] ?? 0,
      colour: rand(0, 8),
      eyes: rand(0, AVATAR_OPTIONS.eyes.length - 1),
      brows: rand(0, AVATAR_OPTIONS.brows.length - 1),
      mouth: rand(0, AVATAR_OPTIONS.mouth.length - 1),
      facialHair,
      glasses: state.age >= 6 && Math.random() < 0.3 ? rand(1, AVATAR_OPTIONS.glasses.length - 1) : 0,
      accessory: state.age >= 8 && Math.random() < 0.35 ? rand(1, AVATAR_OPTIONS.accessory.length - 1) : 0,
      extra: 0,
    });
  };

  const handleReset = () => {
    sfx.row();
    const resetIdx = resolveAvatarIndices(state.avatar);
    setDraft({ ...state.avatar, ...resetIdx, extra: 0 });
    setDraftGender(state.gender);
  };

  const activeLabel = (() => {
    if (activeTab === 'gender') return draftGender === 'F' ? 'Female' : 'Male';
    if (activeTab === 'skin' || activeTab === 'colour' || activeTab === 'eyes') {
      const idx = draft[activeTab] ?? 0;
      return COLOR_LABELS[activeTab][idx] ?? `Option ${idx + 1}`;
    }
    const rawIdx = draft[activeTab] ?? 0;
    const safeIdx = isOptionLocked(activeTab, rawIdx) ? 0 : rawIdx;
    return AVATAR_OPTIONS[activeTab][safeIdx] ?? '';
  })();

  const isSwatchTab = activeTab === 'skin' || activeTab === 'colour' || activeTab === 'eyes';

  return (
    <div
      className="animate-sheet-in absolute inset-0 z-40 flex flex-col justify-between bg-[#0c1118]/92 px-4 pb-5 pt-3.5 text-white backdrop-blur-[6px]"
      role="dialog"
      aria-modal="true"
      aria-label="Appearance"
    >
      {/* Top Action Row */}
      <div className="flex shrink-0 items-center justify-between">
        <button
          type="button"
          onClick={() => {
            sfx.row();
            onCancel();
          }}
          aria-label="Cancel and go back"
          className="flex h-9 w-9 items-center justify-center rounded-full border-[2px] border-white/85 bg-white/5 text-white transition-transform hover:bg-white/15 active:scale-90"
        >
          <ChevronLeft className="h-5 w-5 stroke-[2.6]" />
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRandomize}
            aria-label="Randomize appearance"
            title="Randomize look"
            className="flex h-9 items-center gap-1.5 rounded-full border-[2px] border-white/75 bg-white/5 px-3 text-[12px] font-bold text-white transition-transform hover:bg-white/15 active:scale-95"
          >
            <Dices className="h-4 w-4" />
            <span>Randomize</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset changes"
            title="Reset to saved look"
            className="flex h-9 w-9 items-center justify-center rounded-full border-[2px] border-white/75 bg-white/5 text-white transition-transform hover:bg-white/15 active:scale-90"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Header & Category Tabs */}
      <div className="mt-2 shrink-0 text-center">
        <h2 className="font-display flex items-center justify-center gap-1.5 text-[25px] font-black tracking-tight text-white">
          <span aria-hidden="true">⚡</span>
          <span>Appearance</span>
        </h2>
        <p className="mt-0.5 text-[14px] font-medium text-white/85">Select your appearance!</p>

        <div className="mt-3.5 border-t border-white/25 pt-2.5">
          <div
            ref={tabScrollRef}
            className="no-scrollbar flex items-center gap-4 overflow-x-auto px-2 pb-1"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={(e) => selectTab(tab.id, e.currentTarget)}
                  className={`shrink-0 whitespace-nowrap pb-1 text-[15px] font-extrabold tracking-tight transition-colors ${
                    isActive
                      ? 'border-b-2 border-[#f6d31e] text-[#f6d31e]'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Sticky Centered Avatar Preview with Flanking < > Steppers */}
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 py-2">
        <div className="flex w-full items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => cycleOption(-1)}
            aria-label="Previous option"
            className="flex h-12 w-10 shrink-0 items-center justify-center rounded-xl text-white/60 transition-colors hover:bg-white/10 hover:text-white active:scale-90"
          >
            <ChevronLeft className="h-9 w-9 stroke-[2.8]" />
          </button>

          <div className="relative flex h-[170px] w-[170px] shrink-0 items-center justify-center rounded-3xl bg-white/[0.04] p-1 shadow-inner ring-1 ring-white/10">
            <AvatarSvg
              avatar={draft}
              age={state.age}
              gender={draftGender}
              inJail={state.jailYears > 0}
              isStudent={Boolean(state.education)}
              isEmployed={Boolean(state.work || state.activeFilm)}
              isFamous={state.fame >= 40}
              disableMoodOverride
              showCollar
              className="h-full w-full drop-shadow-[0_10px_22px_rgba(0,0,0,0.45)]"
            />
          </div>

          <button
            type="button"
            onClick={() => cycleOption(1)}
            aria-label="Next option"
            className="flex h-12 w-10 shrink-0 items-center justify-center rounded-xl text-white/60 transition-colors hover:bg-white/10 hover:text-white active:scale-90"
          >
            <ChevronRight className="h-9 w-9 stroke-[2.8]" />
          </button>
        </div>

        {/* Active Option Stepper Label */}
        <div className="flex w-full max-w-[290px] items-center justify-between rounded-2xl border border-white/15 bg-white/[0.07] px-2 py-1.5">
          <button
            type="button"
            onClick={() => cycleOption(-1)}
            aria-label="Previous choice"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20 active:scale-90"
          >
            <ChevronLeft className="h-5 w-5 stroke-[2.6]" />
          </button>
          <span className="truncate px-3 text-[14px] font-bold text-white">{activeLabel}</span>
          <button
            type="button"
            onClick={() => cycleOption(1)}
            aria-label="Next choice"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20 active:scale-90"
          >
            <ChevronRight className="h-5 w-5 stroke-[2.6]" />
          </button>
        </div>

        {/* Context-Aware Picker Grid */}
        <div className="w-full max-w-[320px] px-1">
          {isSwatchTab ? (
            <div className="flex flex-wrap items-center justify-center gap-2.5 py-1">
              {AVATAR_OPTIONS[activeTab].map((hex, idx) => {
                const selected = (draft[activeTab] ?? 0) === idx;
                return (
                  <button
                    key={`${activeTab}-${hex}-${idx}`}
                    type="button"
                    onClick={() => setOptionIndex(activeTab, idx)}
                    title={COLOR_LABELS[activeTab][idx]}
                    aria-label={COLOR_LABELS[activeTab][idx]}
                    style={{ backgroundColor: hex }}
                    className={`h-9 w-9 rounded-full transition-transform active:scale-90 ${
                      selected
                        ? 'scale-110 ring-[3px] ring-[#f6d31e] ring-offset-2 ring-offset-[#121822]'
                        : 'border-2 border-white/40 hover:scale-105'
                    }`}
                  />
                );
              })}
            </div>
          ) : activeTab === 'gender' ? (
            <div className="grid grid-cols-2 gap-2.5 py-1">
              {(['F', 'M'] as const).map((g) => {
                const selected = draftGender === g;
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      sfx.row();
                      setDraftGender(g);
                    }}
                    className={`rounded-xl border-2 py-2.5 text-[14px] font-extrabold transition-all active:scale-95 ${
                      selected
                        ? 'border-[#f6d31e] bg-[#f6d31e]/20 text-[#f6d31e]'
                        : 'border-white/20 bg-white/5 text-white/80 hover:bg-white/10'
                    }`}
                  >
                    {g === 'F' ? 'Female' : 'Male'}
                  </button>
                );
              })}
            </div>
          ) : (
            <div>
              {activeTab === 'facialHair' && state.age < 18 && (
                <p className="mb-1.5 text-center text-[11px] font-semibold text-white/65">
                  {state.age < 16
                    ? 'Facial hair unlocks at age 16 (stubble) & 18 (full styles).'
                    : 'Full facial hair unlocks at age 18.'}
                </p>
              )}
              <div className="no-scrollbar grid max-h-[144px] grid-cols-3 gap-1.5 overflow-y-auto py-0.5">
                {AVATAR_OPTIONS[activeTab].map((label, idx) => {
                  const locked = isOptionLocked(activeTab, idx);
                  const currentIdx = isOptionLocked(activeTab, draft[activeTab] ?? 0) ? 0 : (draft[activeTab] ?? 0);
                  const selected = currentIdx === idx;
                  return (
                    <button
                      key={`${activeTab}-${label}`}
                      type="button"
                      disabled={locked}
                      onClick={() => setOptionIndex(activeTab, idx)}
                      className={`truncate rounded-lg border px-2 py-1.5 text-[11.5px] font-bold transition-colors active:scale-95 ${
                        locked
                          ? 'cursor-not-allowed border-white/10 bg-white/[0.02] text-white/30'
                          : selected
                            ? 'border-[#f6d31e] bg-[#f6d31e]/20 text-[#f6d31e]'
                            : 'border-white/15 bg-white/[0.06] text-white/80 hover:bg-white/15'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Glossy Rounded Green Save Button (BitLife signature style) */}
      <div className="shrink-0 pt-2">
        <button
          type="button"
          onClick={() => {
            sfx.tap();
            onSave(draft, draftGender);
          }}
          className="w-full rounded-full border-[3px] border-white bg-gradient-to-b from-[#0ec927] to-[#009c17] py-3 text-[18px] font-black tracking-wide text-white shadow-[0_6px_0_#006d10,0_12px_24px_rgba(0,0,0,0.45)] transition-transform hover:brightness-105 active:translate-y-[2px] active:shadow-[0_3px_0_#006d10]"
        >
          Save
        </button>
      </div>
    </div>
  );
}
