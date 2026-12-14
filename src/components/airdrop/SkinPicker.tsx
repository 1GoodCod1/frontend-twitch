import { useEffect, useRef, useState } from 'react';
import { airdropApi, type CatalogSkin, type SkinCategory, type SkinFacets, type SkinRarity } from '../../api/airdrop.api';
import { hudSound } from '../../utils/hudSound';

const PAGE = 36;

const CATEGORIES: { id: SkinCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'knives', label: 'Ножи' },
  { id: 'gloves', label: 'Перчатки' },
  { id: 'rifles', label: 'Винтовки' },
  { id: 'pistols', label: 'Пистолеты' },
  { id: 'smgs', label: 'ПП' },
  { id: 'heavy', label: 'Тяжёлое' },
];

const RARITIES: SkinRarity[] = ['gold', 'covert', 'classified', 'restricted', 'milspec', 'industrial', 'consumer'];

/** Подбор скинов CS2 из каталога сервера: поиск, категории, оружие, редкость, подгрузка при прокрутке */
export function SkinPicker({ addedIds, onAdd }: { addedIds: Set<string>; onAdd: (skin: CatalogSkin) => void }) {
  const [facets, setFacets] = useState<SkinFacets | null>(null);
  const [query, setQuery] = useState('');
  const [q, setQ] = useState('');
  const [category, setCategory] = useState<SkinCategory | 'all'>('all');
  const [weapon, setWeapon] = useState('');
  const [rarity, setRarity] = useState<SkinRarity | ''>('');
  const [items, setItems] = useState<CatalogSkin[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(true);
  const reqId = useRef(0);
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void airdropApi.facets().then(setFacets).catch(() => {});
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => setQ(query.trim()), 300);
    return () => window.clearTimeout(id);
  }, [query]);

  const fetchPage = (offset: number) => {
    const id = ++reqId.current;
    setLoading(true);
    void airdropApi
      .skins({ q, category: category === 'all' ? null : category, weapon: weapon || null, rarity: rarity || null, offset, limit: PAGE })
      .then((res) => {
        if (id !== reqId.current) return;
        setItems((prev) => (offset === 0 ? res.items : [...prev, ...res.items]));
        setTotal(res.total);
        setReady(res.ready);
      })
      .catch(() => id === reqId.current && setReady(false))
      .finally(() => id === reqId.current && setLoading(false));
  };

  // Новые фильтры — с первой страницы
  useEffect(() => {
    fetchPage(0);
     
  }, [q, category, weapon, rarity]);

  // Долистали до конца — следующая порция
  const hasMore = items.length < total;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting && !loading) fetchPage(items.length);
    });
    io.observe(el);
    return () => io.disconnect();
     
  }, [hasMore, loading, items.length]);

  const weapons = category !== 'all' ? (facets?.weapons[category] ?? []) : [];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-2.5 border-b border-[var(--hud-line)] p-4">
        <label className="relative block">
          <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-shade" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
            <path strokeLinecap="round" d="M21 21l-5-5m2-6a8 8 0 1 1-16 0 8 8 0 0 1 16 0z" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Найти скин: AK-47 Redline, Karambit…"
            className="hud-input h-10 pl-9 text-[14px]"
          />
        </label>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => {
            const count = c.id === 'all' ? facets?.total : facets?.categories[c.id];
            const on = category === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  hudSound.click();
                  setCategory(c.id);
                  setWeapon('');
                }}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold transition-colors ${
                  on ? 'bg-[var(--color-kick)] text-[var(--stv-on-accent)]' : 'bg-[var(--hud-bg-3)] text-haze hover:text-mist'
                }`}
              >
                {c.label}
                {count != null && <span className={`text-[11px] ${on ? 'opacity-80' : 'text-shade'}`}>{count}</span>}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {weapons.length > 1 && (
            <select
              value={weapon}
              onChange={(e) => setWeapon(e.target.value)}
              className="hud-input h-8 w-auto max-w-[11rem] px-2.5 text-[13px]"
              aria-label="Оружие"
            >
              <option value="">Всё оружие</option>
              {weapons.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          )}
          {RARITIES.map((r) => {
            const meta = facets?.rarityMeta[r];
            if (!meta) return null;
            const on = rarity === r;
            return (
              <button
                key={r}
                type="button"
                title={meta.label}
                onClick={() => setRarity(on ? '' : r)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-semibold transition-colors ${
                  on ? 'text-mist' : 'bg-[var(--hud-bg-3)] text-haze hover:text-mist'
                }`}
                style={on ? { background: `${meta.color}33`, boxShadow: `inset 0 0 0 1px ${meta.color}` } : undefined}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: meta.color }} aria-hidden />
                {meta.label.replace(/^★\s*/, '')}
              </button>
            );
          })}
        </div>
        <div className="text-[12px] text-shade">
          {!ready ? 'Каталог скинов сейчас недоступен — попробуйте чуть позже' : loading && items.length === 0 ? 'Загрузка…' : `Найдено: ${total}`}
        </div>
      </div>

      <div className="vl-scroll min-h-0 flex-1 overflow-y-auto p-4">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2">
          {items.map((skin) => {
            const added = addedIds.has(skin.id);
            return (
              <button
                key={skin.id}
                type="button"
                disabled={added}
                onClick={() => {
                  hudSound.click();
                  onAdd(skin);
                }}
                title={added ? 'Уже в кейсе' : `Добавить: ${skin.name}`}
                className="group relative flex flex-col overflow-hidden rounded-xl bg-[var(--hud-bg-3)] p-2.5 text-left transition-colors hover:bg-[rgba(255,255,255,0.1)] disabled:cursor-default disabled:opacity-60"
              >
                <span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: skin.rarityColor }} aria-hidden />
                <span className="flex h-20 items-center justify-center">
                  <img src={skin.image} alt="" loading="lazy" draggable={false} className="max-h-[72px] w-full object-contain transition-transform duration-200 group-hover:scale-105" />
                </span>
                <span className="mt-1 truncate text-[11px] text-shade">{skin.weapon}</span>
                <span className="truncate text-[13px] font-semibold text-mist">{skin.skinName}</span>
                <span
                  className={`absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-md text-[14px] font-bold ${
                    added ? 'bg-[var(--hud-win)] text-black' : 'bg-black/50 text-mist opacity-0 group-hover:opacity-100'
                  }`}
                  aria-hidden
                >
                  {added ? '✓' : '+'}
                </span>
              </button>
            );
          })}
        </div>
        {hasMore && <div ref={sentinel} className="h-10" />}
        {loading && items.length > 0 && <p className="py-3 text-center text-[12px] text-shade">Загрузка…</p>}
        {!loading && ready && items.length === 0 && <p className="py-10 text-center text-[13px] text-shade">Ничего не нашлось — смените фильтры</p>}
      </div>
    </div>
  );
}
