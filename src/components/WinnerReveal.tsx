/**
 * Победитель между бросками (кейс, билет, лототрон): по центру, без рамок —
 * аватарка в светящемся кольце, ник и одна тихая строка. Итог всех
 * бросков показывает DrawResult.
 */
export function WinnerReveal({
  name,
  avatar,
  meta,
  place,
  tone = 'accent',
}: {
  name: string;
  avatar?: string;
  meta?: string;
  /** «Победитель 1 из 3» */
  place?: string;
  /** accent — цвет оформления, amber — тёплая гамма билета */
  tone?: 'accent' | 'amber';
}) {
  return (
    <div className={`wr wr-${tone}`}>
      {place && <div className="wr-place">{place}</div>}
      <div className="wr-pic">
        {avatar ? <img src={avatar} alt="" draggable={false} /> : <span>{name.trim().charAt(0).toUpperCase() || '?'}</span>}
      </div>
      <div className="wr-name">{name || '—'}</div>
      {meta && <div className="wr-meta">{meta}</div>}
    </div>
  );
}

/** Несколько победителей в строку: перекрывающиеся аватарки */
export function WinnerStack({ names, avatarOf }: { names: string[]; avatarOf: (name: string) => string | undefined }) {
  return (
    <div className="wr-stack">
      {names.map((n) => {
        const av = avatarOf(n);
        return (
          <span key={n} className="wr-stack-pic">
            {av ? <img src={av} alt="" draggable={false} /> : n.trim().charAt(0).toUpperCase()}
          </span>
        );
      })}
    </div>
  );
}
