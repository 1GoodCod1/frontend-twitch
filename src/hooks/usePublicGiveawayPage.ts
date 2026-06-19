import { useCallback, useEffect, useRef, useState, type SubmitEvent } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { publicGiveawayApi } from '../api/public-giveaway.api';
import type { ActivePublicGiveaway, EntryMode } from '../types/public-giveaway';
import { getErrorMessage } from '../utils/errors';
import {
  clampPublicWinnersCount,
  durationMinToSec,
  parsePublicDurationMin,
} from '../utils/publicGiveawayForm';
import {
  loadFormPrefs,
  loadStoredGiveaways,
  persistFormPrefs,
  persistGiveaways,
  type PublicGiveawayFormPrefs,
} from '../utils/publicGiveawayStorage';

function readSavedPrefs(): PublicGiveawayFormPrefs {
  return (
    loadFormPrefs() ?? {
      channel: '',
      entryMode: 'keyword',
      keyword: '',
      keyword2: '',
      doubleMode: false,
      durationMin: '',
      winnersCount: 1,
    }
  );
}

export function usePublicGiveawayPage() {
  const { t } = useTranslation();

  const [channel, setChannel] = useState(() => readSavedPrefs().channel);
  const [entryMode, setEntryMode] = useState<EntryMode>(() => readSavedPrefs().entryMode);
  const [keyword, setKeyword] = useState(() => readSavedPrefs().keyword);
  const [keyword2, setKeyword2] = useState(() => readSavedPrefs().keyword2);
  const [doubleMode, setDoubleMode] = useState(() => readSavedPrefs().doubleMode);
  const [durationMin, setDurationMin] = useState(() => readSavedPrefs().durationMin);
  const [winnersCount, setWinnersCount] = useState(() => readSavedPrefs().winnersCount);
  const [isStarting, setIsStarting] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [giveaways, setGiveaways] = useState<ActivePublicGiveaway[]>([]);
  const restoredRef = useRef(false);
  const skipFormPersistRef = useRef(true);
  const honeypotRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (skipFormPersistRef.current) {
      skipFormPersistRef.current = false;
      return;
    }
    persistFormPrefs({
      channel,
      entryMode,
      keyword,
      keyword2,
      doubleMode,
      durationMin,
      winnersCount,
    });
  }, [channel, entryMode, keyword, keyword2, doubleMode, durationMin, winnersCount]);

  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    const stored = loadStoredGiveaways();
    if (stored.length === 0) return;
    void Promise.all(
      stored.map(async (g) => {
        try {
          const view = await publicGiveawayApi.get(g.id);
          return { stored: g, view };
        } catch {
          return null;
        }
      }),
    ).then((res) => {
      const alive = res.filter((r): r is NonNullable<typeof r> => r !== null);
      const giveaways: ActivePublicGiveaway[] = alive.map(({ stored, view }) => ({
        ...stored,
        winnersCount: view.winnersCount,
        endsAt: view.endsAt,
        createdAt: view.createdAt ?? stored.createdAt,
        status: view.status,
      }));
      setGiveaways(giveaways);
      persistGiveaways(giveaways);
      const first = alive[0];
      if (first) {
        setChannel(first.view.channelLogin);
        setWinnersCount(clampPublicWinnersCount(first.view.winnersCount));
        if (first.view.endsAt && first.view.createdAt) {
          const min = Math.round((first.view.endsAt - first.view.createdAt) / 60_000);
          setDurationMin(min > 0 ? String(min) : '');
        }
        if (first.view.anyMessage) {
          setEntryMode('any');
        } else {
          setEntryMode('keyword');
          setKeyword(first.view.keywords[0] ?? first.stored.keyword);
          if (alive.length >= 2) {
            setDoubleMode(true);
            const second = alive[1];
            setKeyword2(second.view.keywords[0] ?? second.stored.keyword);
          }
        }
      }
    });
  }, []);

  const entryEndedToastedRef = useRef(new Set<string>());

  const handleEntryEnded = useCallback(
    (id: string) => {
      setGiveaways((prev) => {
        const target = prev.find((g) => g.id === id);
        if (!target || target.status === 'ended') return prev;
        const next = prev.map((g) => (g.id === id ? { ...g, status: 'ended' as const } : g));
        persistGiveaways(next);
        return next;
      });
      if (!entryEndedToastedRef.current.has(id)) {
        entryEndedToastedRef.current.add(id);
        toast.success(t('publicGiveaway.entryEndedToast'));
      }
    },
    [t],
  );

  const handleDoubleModeChange = (value: boolean) => {
    setDoubleMode(value);
    if (!value) setKeyword2('');
  };

  const syncFormAfterGiveawaysChange = (next: ActivePublicGiveaway[]) => {
    if (next.length === 0) {
      setDoubleMode(false);
      setKeyword2('');
      return;
    }
    if (next.length === 1) {
      setDoubleMode(false);
      setKeyword2('');
      const g = next[0];
      if (!g.anyMessage && g.keyword) setKeyword(g.keyword);
    }
  };

  const updateGiveaways = (next: ActivePublicGiveaway[]) => {
    setGiveaways(next);
    persistGiveaways(next);
    syncFormAfterGiveawaysChange(next);
  };

  const handleStart = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isStarting) return;

    const ch = channel.trim().replace(/^@/, '');
    if (!ch) return void toast.error(t('publicGiveaway.errChannel'));
    if (ch.length < 4 || !/^[a-zA-Z0-9_]+$/.test(ch)) {
      return void toast.error(t('publicGiveaway.errChannelFormat'));
    }

    const anyMode = entryMode === 'any';
    if (!anyMode) {
      if (!keyword.trim()) return void toast.error(t('publicGiveaway.errKeyword'));
      if (doubleMode && !keyword2.trim()) return void toast.error(t('publicGiveaway.errKeyword2'));
    }

    const durationMinParsed = parsePublicDurationMin(durationMin);
    const durationSec = durationMinToSec(durationMinParsed);
    const withDuration = durationSec > 0 ? { durationSec } : {};
    const winners = clampPublicWinnersCount(winnersCount);

    const honeypot = honeypotRef.current?.value ?? '';
    const payloads = anyMode
      ? [{ channel: ch, anyMessage: true, winnersCount: winners, _hp: honeypot, ...withDuration }]
      : (doubleMode ? [keyword.trim(), keyword2.trim()] : [keyword.trim()]).map((kw) => ({
          channel: ch,
          keyword: kw,
          winnersCount: winners,
          _hp: honeypot,
          ...withDuration,
        }));

    setIsStarting(true);
    try {
      const created = [];
      for (const p of payloads) {
        created.push(await publicGiveawayApi.create(p));
      }
      const startedAt = Date.now();
      const next: ActivePublicGiveaway[] = created.map((r) => ({
        id: r.id,
        ownerToken: r.ownerToken,
        keyword: r.keywords[0] ?? '',
        anyMessage: r.anyMessage,
        channelLogin: r.channelLogin,
        winnersCount: r.winnersCount,
        endsAt: r.endsAt,
        createdAt: startedAt,
        status: 'active',
      }));
      updateGiveaways(next);
      toast.success(t('publicGiveaway.started'));
    } catch (err) {
      toast.error(getErrorMessage(err, t('publicGiveaway.createError')));
    } finally {
      setIsStarting(false);
    }
  };

  const handleStopOne = async (g: ActivePublicGiveaway) => {
    if (isStopping) return;
    setIsStopping(true);
    try {
      await publicGiveawayApi.stop(g.id, g.ownerToken).catch(() => undefined);
      const next = giveaways.filter((x) => x.id !== g.id);
      updateGiveaways(next);
      if (next.length === 0) toast.success(t('publicGiveaway.stopped'));
    } finally {
      setIsStopping(false);
    }
  };

  const hasActive = giveaways.length > 0;
  const entryClosed =
    hasActive && giveaways.every((g) => g.status === 'ended' || (g.endsAt != null && g.endsAt <= Date.now()));

  return {
    channel,
    setChannel,
    entryMode,
    setEntryMode,
    keyword,
    setKeyword,
    keyword2,
    setKeyword2,
    doubleMode,
    handleDoubleModeChange,
    durationMin,
    setDurationMin,
    winnersCount,
    setWinnersCount,
    isStarting,
    isStopping,
    giveaways,
    hasActive,
    entryClosed,
    handleStart,
    handleStopOne,
    handleEntryEnded,
    honeypotRef,
  };
}
