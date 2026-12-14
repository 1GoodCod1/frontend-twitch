import { useMemo, useRef, useState, type ReactNode, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { GiveawayType, type GiveawayRulesDto } from '../../api/giveaways.api';
import type { GiveawayFormData } from '../../types/streamer-dashboard';
import { hudSound } from '../../utils/hudSound';
import { RULE_UNITS, bestUnit, type RuleKey, type RuleUnit } from '../../utils/ruleUnits';
import { InfoTip } from '../ui/InfoTip';
import { LuckModesInfo } from '../fairness/LuckModesInfo';
import { UnitSelect } from './UnitSelect';

const KEYWORD_PRESETS = ['+'] as const;
const LUCK_MODES = ['off', 'soft', 'standard', 'strict'] as const;

/* ---------- Иконки ---------- */

const Glyph = ({ d, className = 'h-4 w-4' }: { d: string; className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" strokeWidth={1.9} viewBox="0 0 24 24" aria-hidden>
    <path strokeLinecap="round" strokeLinejoin="round" d={d} />
  </svg>
);
const G = {
  key: 'M15 7a4 4 0 11-7.7 1.5L3 13v4h4v-2h2v-2l1.5-1.5A4 4 0 0115 7zm1 0h.01',
  chat: 'M4 5h16v10H9l-5 4V5zm4 4h8m-8 3h5',
  account: 'M12 12a4 4 0 100-8 4 4 0 000 8zm-7 9a7 7 0 0114 0',
  follow: 'M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z',
  messages: 'M4 5h16v10H9l-5 4V5z',
  watch: 'M12 7v5l3 2M12 21a9 9 0 100-18 9 9 0 000 18z',
  cooldown: 'M6 4h12M6 20h12M8 4c0 5 8 5 8 8s-8 3-8 8M16 4c0 5-8 5-8 8',
  scale: 'M12 3v18M5 7h14M5 7l-3 7a3 3 0 006 0L5 7zm14 0l-3 7a3 3 0 006 0l-3-7z',
  shield: 'M12 3l7 3v6c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V6l7-3z',
};

const PlayGlyph = () => (
  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M6 4l14 8-14 8z" />
  </svg>
);

/* ---------- Кирпичики ---------- */

function Step({ n, title, info, aside, children }: { n: string; title: string; info?: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0 font-sans">
      <div className="mb-2.5 flex min-h-6 items-center gap-2.5">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-kick-soft font-num text-[11px] font-bold text-peach">{n}</span>
        <span className="text-sm font-bold tracking-tight text-mist">{title}</span>
        {info}
        {aside && <span className="ml-auto">{aside}</span>}
      </div>
      {children}
    </div>
  );
}

/** Ряд одинаковых кнопок; на узкой ширине сам переносится в две строки */
function Choice<T extends string | number>({
  value,
  options,
  onChange,
  label,
  cols,
}: {
  value: T | null;
  options: { id: T; label: ReactNode; icon?: ReactNode }[];
  onChange: (v: T) => void;
  label: string;
  /** Классы колонок; по умолчанию — все в один ряд */
  cols?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`grid gap-1 rounded-xl bg-[var(--hud-bg-3)] p-1 ${cols ?? ''}`}
      style={cols ? undefined : { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o) => {
        const on = value === o.id;
        return (
          <button
            key={String(o.id)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => {
              onChange(o.id);
              hudSound.click();
            }}
            className={`flex h-9 min-w-0 items-center justify-center gap-2 rounded-lg px-2 text-[13px] font-semibold transition-colors ${
              on ? 'bg-kick text-[var(--stv-on-accent)]' : 'text-haze hover:bg-white/[0.04] hover:text-mist'
            }`}
          >
            {o.icon && <span className="shrink-0">{o.icon}</span>}
            <span className="truncate">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Переключатель-плитка: название, «?», тумблер справа */
function SwitchTile({ on, label, info, onChange }: { on: boolean; label: string; info: string; onChange: (v: boolean) => void }) {
  return (
    <div
      className={`flex min-h-[42px] min-w-0 items-center gap-2 rounded-xl px-3 transition-colors ${on ? 'bg-kick-soft' : 'bg-[var(--hud-bg-3)]'}`}
    >
      <span className={`min-w-0 flex-1 py-1.5 text-[13px] font-semibold leading-tight ${on ? 'text-mist' : 'text-haze'}`}>
        {label}
      </span>
      <InfoTip title={label}>{info}</InfoTip>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        onClick={() => {
          onChange(!on);
          hudSound.click();
        }}
        className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${on ? 'bg-kick' : 'bg-[var(--hud-bg-solid)]'}`}
      >
        <span
          className={`absolute top-1 h-4 w-4 rounded-full transition-all ${on ? 'left-5 bg-[var(--stv-on-accent)]' : 'left-1 bg-shade'}`}
          aria-hidden
        />
      </button>
    </div>
  );
}


interface GiveawayParamsFormProps {
  formData: GiveawayFormData;
  setFormData: React.Dispatch<React.SetStateAction<GiveawayFormData>>;
  /** Количество активных розыгрышей (0, 1 или 2). */
  activeGiveawaysCount: number;
  onHandleCreate: (e: SubmitEvent<HTMLFormElement>) => void;
}

export default function GiveawayParamsForm({
  formData,
  setFormData,
  activeGiveawaysCount,
  onHandleCreate,
}: GiveawayParamsFormProps) {
  const { t } = useTranslation();
  const formRef = useRef<HTMLFormElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [timerOn, setTimerOn] = useState(() => (formData.duration ?? 0) > 0);
  /** Выбранная единица по каждому правилу (по умолчанию — самая крупная, в которой значение целое) */
  const [ruleUnits, setRuleUnits] = useState<Partial<Record<RuleKey, RuleUnit['id']>>>({});
  const rules = formData.rules ?? {};
  const slotsFull = activeGiveawaysCount >= 2;
  /** Пока идёт розыгрыш, форма свёрнута в полоску и не отнимает место у табло. */
  const compact = activeGiveawaysCount > 0;

  const patch = (next: Partial<GiveawayFormData>) => setFormData((prev) => ({ ...prev, ...next }));
  const patchRules = (next: Partial<GiveawayRulesDto>) =>
    setFormData((prev) => ({ ...prev, rules: { ...(prev.rules ?? {}), ...next } }));

  const entryModes = useMemo(
    () => [
      { id: 'keyword' as const, label: t('giveawayForm.modeKeyword'), icon: <Glyph d={G.key} /> },
      { id: 'any_message' as const, label: t('giveawayForm.modeAnyMessage'), icon: <Glyph d={G.chat} /> },
    ],
    [t],
  );

  const numberRules = [
    { key: 'accountAgeDaysMin' as const, info: t('hud.info_account'), label: t('hud.rAccount'), start: 30, min: 1, max: 5000, icon: G.account },
    { key: 'followWithinDays' as const, info: t('hud.info_follow'), label: t('hud.rFollow'), start: 30, min: 1, max: 3650, icon: G.follow },
    { key: 'messagesMin' as const, info: t('hud.info_messages'), label: t('hud.rMessages'), start: 10, min: 1, max: 1000, icon: G.messages },
    { key: 'watchtimeMin' as const, info: t('hud.info_watchtime'), label: t('hud.rWatchtime'), start: 30, min: 1, max: 43200, icon: G.watch },
    { key: 'cooldownHours' as const, info: t('hud.info_cooldown'), label: t('hud.rCooldown'), start: 24, min: 1, max: 8760, icon: G.cooldown },
  ];

  const ruleToggles: { key: 'subOnly' | 'excludeVip' | 'excludeMod' | 'neverWonOnly'; label: string; info: string }[] = [
    { key: 'subOnly', label: t('giveawayForm.subOnly'), info: t('hud.info_subOnly') },
    { key: 'neverWonOnly', label: t('giveawayForm.neverWonOnly'), info: t('hud.info_neverWon') },
    { key: 'excludeVip', label: t('giveawayForm.excludeVip'), info: t('hud.info_excludeVip') },
    { key: 'excludeMod', label: t('giveawayForm.excludeMod'), info: t('hud.info_excludeMod') },
  ];

  const isFm = formData.type === GiveawayType.FM;
  const activeRules =
    numberRules.filter((r) => typeof rules[r.key] === 'number').length +
    ruleToggles.filter((r) => rules[r.key] === true).length +
    (isFm ? 1 : 0);

  const duration = formData.duration ?? 0;
  const kw = formData.keyword.trim();
  const luck = formData.luckBalance ?? 'standard';

  const submit = (e: SubmitEvent<HTMLFormElement>) => {
    const keywordOk = formData.entryMode !== 'keyword' || kw.length > 0;
    if (keywordOk && !slotsFull) {
      hudSound.launch();
      setExpanded(false);
    } else hudSound.deny();
    onHandleCreate(e);
  };

  /* ---------- Свёрнутая полоска, пока идёт розыгрыш ---------- */
  if (compact && (!expanded || slotsFull)) {
    return (
      <section className="hud-panel hud-panel-flat flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <span className="hud-step">+</span>
        <div className="min-w-0 flex-1">
          <div className="hud-title text-[15px]">{t('hud.newGiveaway')}</div>
          <div className={`mt-1 truncate text-[12px] ${slotsFull ? 'text-rose' : 'text-haze'}`}>
            {slotsFull ? t('hud.busyMax') : t('hud.secondFree')}
          </div>
        </div>
        {!slotsFull && (
          <button
            type="button"
            onClick={() => {
              setExpanded(true);
              hudSound.click();
            }}
            className="hud-btn hud-btn-ghost h-10 px-5 text-[14px]"
          >
            {t('hud.setupSecond')} ▾
          </button>
        )}
      </section>
    );
  }

  return (
    <section className="hud-panel @container flex w-full min-w-0 shrink-0 flex-col">
      <div className="hud-head shrink-0">
        <h2 className="hud-title text-[17px]">{t('hud.newGiveaway')}</h2>
        <span className="hud-label">/ {t('hud.setup')}</span>
        {compact && (
          <button
            type="button"
            onClick={() => {
              setExpanded(false);
              hudSound.click();
            }}
            className="hud-label ml-auto transition-colors hover:text-peach"
          >
            {t('hud.collapse')} ▴
          </button>
        )}
      </div>

      <form
        ref={formRef}
        onSubmit={submit}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            formRef.current?.requestSubmit();
          }
        }}
        className="flex flex-col font-sans"
      >
        <div className="flex flex-col gap-4 p-4 sm:p-5">
          {/* 01 — как войти */}
          <Step
            n="01"
            title={t('giveawayForm.entryMode')}
            info={<InfoTip title={t('giveawayForm.entryMode')}>{t('hud.info_entry')}</InfoTip>}
          >
            <div className={`grid gap-1.5 ${formData.entryMode === 'keyword' ? '@[32rem]:grid-cols-[minmax(0,1fr)_minmax(0,11rem)]' : ''}`}>
              <Choice
                label={t('giveawayForm.entryMode')}
                value={formData.entryMode}
                onChange={(id) => patch({ entryMode: id })}
                options={entryModes.map((m) => ({ id: m.id, label: m.label, icon: m.icon }))}
              />
              {formData.entryMode === 'keyword' && (
                <label className="flex h-11 min-w-0 items-center gap-2 rounded-xl bg-[var(--hud-bg-3)] px-3 focus-within:ring-2 focus-within:ring-[var(--color-kick)]">
                  <span className="shrink-0 text-[12px] font-medium text-shade">{t('hud.form_word')}</span>
                  <input
                    type="text"
                    value={formData.keyword}
                    onChange={(e) => patch({ keyword: e.target.value })}
                    className="min-w-0 flex-1 bg-transparent font-mono text-[16px] font-bold text-mist outline-none placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:text-shade"
                    placeholder={KEYWORD_PRESETS[0]}
                    aria-label={t('hud.keyword')}
                  />
                </label>
              )}
            </div>
          </Step>

          {/* 02 — победители и таймер (таймер — по галочке, как раньше) */}
          <Step
            n="02"
            title={t('hud.winners')}
            info={<InfoTip title={t('hud.form_winnersCount')}>{t('hud.info_winners')}</InfoTip>}
          >
            {/* Одна строка: сколько победителей + таймер по галочке; не влезает — таймер переносится */}
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="min-w-[10rem] flex-1">
                <Choice
                  label={t('giveawayForm.winnersCount')}
                  value={formData.winnerCount}
                  onChange={(n) => patch({ winnerCount: n })}
                  options={[1, 2, 3].map((n) => ({ id: n, label: <span className="font-num font-bold">{n}</span> }))}
                />
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <label
                  className={`inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-xl px-3.5 text-xs font-semibold transition-colors ${
                    timerOn ? 'bg-kick-soft text-peach' : 'bg-[var(--hud-bg-3)] text-haze hover:text-mist'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={timerOn}
                    onChange={(e) => {
                      setTimerOn(e.target.checked);
                      // Без готовых значений: включили — вводите своё число минут
                      if (!e.target.checked) patch({ duration: undefined });
                      hudSound.click();
                    }}
                  />
                  <span
                    className={`grid h-4 w-4 place-items-center rounded-[5px] text-[10px] font-bold transition-colors ${
                      timerOn ? 'bg-kick text-[var(--stv-on-accent)]' : 'bg-[var(--hud-bg-solid)] text-transparent'
                    }`}
                    aria-hidden
                  >
                    ✓
                  </span>
                  {t('hud.timerToggle')}
                  <InfoTip title={t('hud.form_timer')}>{t('hud.form_timerHint')}</InfoTip>
                </label>

                {timerOn && (
                  <label className="hud-in flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-[var(--hud-bg-3)] pl-3 pr-3 focus-within:ring-2 focus-within:ring-[var(--color-kick)]">
                    <input
                      type="number"
                      min={1}
                      autoFocus
                      aria-label={t('giveawayForm.durationMin')}
                      value={duration > 0 ? duration : ''}
                      onChange={(e) => {
                        const v = parseInt(e.target.value, 10);
                        patch({ duration: Number.isFinite(v) && v > 0 ? v : undefined });
                      }}
                      placeholder="0"
                      className="w-12 bg-transparent text-right font-num text-[15px] font-bold text-mist outline-none [appearance:textfield] placeholder:text-shade [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                    />
                    <span className="text-xs font-semibold text-shade">{t('hud.minShort')}</span>
                  </label>
                )}
              </div>
            </div>
          </Step>

          {/* 03 — шансы недавних победителей */}
          <Step
            n="03"
            title={t('hud.luck')}
            info={
              <InfoTip title={t('hud.luck')} label={t('hud.info_what')}>
                <LuckModesInfo current={luck} />
              </InfoTip>
            }
          >
            <Choice
              label={t('hud.luck')}
              value={luck}
              cols="grid-cols-2 @[30rem]:grid-cols-4"
              onChange={(m) => patch({ luckBalance: m })}
              options={LUCK_MODES.map((m) => ({ id: m, label: t(`hud.luck_${m}`) }))}
            />
          </Step>

          {/* 04 — кто может участвовать (свёрнуто по умолчанию) */}
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => {
                setRulesOpen((v) => !v);
                hudSound.click();
              }}
              aria-expanded={rulesOpen}
              className="flex w-full items-center gap-2.5 rounded-xl bg-[var(--hud-bg-3)] px-3.5 py-2.5 text-left transition-colors hover:bg-white/[0.08]"
            >
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-kick-soft font-num text-[11px] font-bold text-peach">04</span>
              <span className="min-w-0 truncate text-sm font-bold tracking-tight text-mist">{t('hud.form_who')}</span>
              <span
                className={`ml-auto shrink-0 whitespace-nowrap rounded-lg px-2 py-0.5 text-xs font-medium ${
                  activeRules > 0 ? 'bg-kick-soft text-peach' : 'bg-[var(--hud-bg-solid)] text-shade'
                }`}
              >
                {activeRules > 0 ? t('hud.rulesCount', { n: activeRules }) : t('hud.rulesNone')}
              </span>
              <svg className={`h-4 w-4 shrink-0 text-haze transition-transform ${rulesOpen ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="currentColor" aria-hidden>
                <path
                  fillRule="evenodd"
                  d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                  clipRule="evenodd"
                />
              </svg>
            </button>

            {rulesOpen && (
              <div className="hud-in mt-3 flex flex-col gap-4">
                {/* Условия с числом: включённые — строками, остальные — кнопками «+» */}
                <div>
                  <div className="mb-1.5 px-0.5 text-[12px] font-semibold text-shade">{t('hud.form_conditions')}</div>
                  <div className="flex flex-col gap-1.5">
                    {numberRules
                      .filter((f) => typeof rules[f.key] === 'number')
                      .map((f) => {
                        const value = rules[f.key] as number;
                        const units = RULE_UNITS[f.key];
                        const unit = units.find((u) => u.id === ruleUnits[f.key]) ?? bestUnit(f.key, value);
                        const shown = Math.round((value / unit.factor) * 100) / 100;
                        const setBase = (display: number | null, u: RuleUnit) =>
                          patchRules({
                            [f.key]: display == null ? undefined : Math.min(f.max, Math.max(f.min, Math.round(display * u.factor))),
                          });
                        return (
                          <div key={f.key} className="hud-in flex min-w-0 items-center gap-2 rounded-xl bg-kick-soft py-1.5 pl-2 pr-1.5">
                            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-kick text-[var(--stv-on-accent)]">
                              <Glyph d={f.icon} />
                            </span>
                            <span className="min-w-0 flex-1 text-[13px] font-semibold leading-tight text-mist">{f.label}</span>
                            <InfoTip title={f.label} label={t('hud.info_what')}>
                              {f.info}
                            </InfoTip>
                            <input
                              type="number"
                              min={0}
                              step="any"
                              value={shown}
                              onChange={(e) => setBase(e.target.value ? Number(e.target.value) : null, unit)}
                              className="h-9 w-16 shrink-0 rounded-lg bg-[var(--hud-bg-solid)] px-2 text-center font-num text-sm font-bold text-mist outline-none"
                              aria-label={f.label}
                            />
                            {units.length > 1 ? (
                              <UnitSelect
                                value={unit.id}
                                options={units.map((u) => ({ id: u.id, label: t(`hud.u_${u.id}`) }))}
                                ariaLabel={f.label}
                                onChange={(id) => {
                                  const next = units.find((u) => u.id === id) ?? units[0];
                                  setRuleUnits((prev) => ({ ...prev, [f.key]: next.id }));
                                  setBase(shown, next);
                                }}
                              />
                            ) : (
                              <span className="flex h-9 w-[4.5rem] shrink-0 items-center justify-center rounded-lg bg-[var(--hud-bg-solid)] text-xs font-semibold text-shade">
                                {t(`hud.u_${unit.id}`)}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                patchRules({ [f.key]: undefined });
                                hudSound.click();
                              }}
                              aria-label={`${f.label}: ${t('hud.form_off')}`}
                              title={t('hud.form_off')}
                              className="grid h-9 w-8 shrink-0 place-items-center rounded-lg text-haze transition-colors hover:bg-[var(--hud-bg-solid)] hover:text-mist"
                            >
                              ✕
                            </button>
                          </div>
                        );
                      })}
                    {numberRules.some((f) => typeof rules[f.key] !== 'number') && (
                      <div className="flex flex-wrap gap-1.5">
                        {numberRules
                          .filter((f) => typeof rules[f.key] !== 'number')
                          .map((f) => (
                            <button
                              key={f.key}
                              type="button"
                              onClick={() => {
                                patchRules({ [f.key]: Math.min(f.max, Math.max(f.min, f.start)) });
                                hudSound.click();
                              }}
                              title={f.info}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--hud-bg-3)] px-2.5 text-[12px] font-semibold text-haze transition-colors hover:bg-white/[0.08] hover:text-mist"
                            >
                              <span className="text-peach">+</span>
                              {f.label}
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Ограничения — тумблеры */}
                <div>
                  <div className="mb-1.5 px-0.5 text-[12px] font-semibold text-shade">{t('hud.form_limits')}</div>
                  <div className="grid gap-1.5 @[30rem]:grid-cols-2">
                    {ruleToggles.map((r) => (
                      <SwitchTile
                        key={r.key}
                        on={rules[r.key] === true}
                        label={r.label}
                        info={r.info}
                        onChange={(v) => patchRules({ [r.key]: v })}
                      />
                    ))}
                    <SwitchTile
                      on={isFm}
                      label={t('giveawayForm.typeFm')}
                      info={t('hud.info_fm')}
                      onChange={(v) => patch({ type: v ? GiveawayType.FM : GiveawayType.CHAT })}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Подвал: запуск (Ctrl+Enter тоже работает) */}
        <div className="flex shrink-0 justify-end px-4 pb-4 pt-1 sm:px-5 sm:pb-5">
          <button
            type="submit"
            disabled={slotsFull}
            title={t('hud.hotkey')}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-kick px-8 text-base font-bold text-[var(--stv-on-accent)] transition-opacity hover:opacity-90 disabled:opacity-40 sm:w-auto"
          >
            <PlayGlyph />
            {activeGiveawaysCount === 1 ? t('hud.launchSecond') : t('hud.launch')}
          </button>
        </div>
      </form>
    </section>
  );
}
