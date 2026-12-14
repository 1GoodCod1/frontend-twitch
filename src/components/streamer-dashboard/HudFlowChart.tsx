export interface FlowPoint {
  day: string;
  put: number;
  out: number;
}

/** Деп и вывод по дням: две линии на одной шкале. */
export function HudFlowChart({ points, hidden }: { points: FlowPoint[]; hidden: boolean }) {
  if (points.length === 0) return null;
  const width = 640;
  const height = 168;
  const padL = 8;
  const padR = 8;
  const padT = 16;
  const padB = 22;
  const max = Math.max(1, ...points.flatMap((p) => [p.put, p.out]));
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;
  const x = (i: number) => padL + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const y = (v: number) => padT + innerH - (v / max) * innerH;
  const line = (key: 'put' | 'out') => points.map((p, i) => `${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`).join(' ');
  const area = (key: 'put' | 'out') => {
    const top = points.map((p, i) => `${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`).join(' ');
    return `${x(0).toFixed(1)},${(padT + innerH).toFixed(1)} ${top} ${x(points.length - 1).toFixed(1)},${(padT + innerH).toFixed(1)}`;
  };
  const first = points[0]?.day.slice(5) ?? '';
  const last = points[points.length - 1]?.day.slice(5) ?? '';

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-40 w-full" role="img">
      {[0.25, 0.5, 0.75, 1].map((g) => (
        <line
          key={g}
          x1={padL}
          x2={width - padR}
          y1={y(max * g)}
          y2={y(max * g)}
          stroke="rgba(255,255,255,0.08)"
        />
      ))}
      <polygon points={area('put')} fill="rgba(255,138,51,0.16)" />
      <polygon points={area('out')} fill="rgba(46,229,157,0.14)" />
      <polyline points={line('put')} fill="none" stroke="#ff8a33" strokeWidth="2" />
      <polyline points={line('out')} fill="none" stroke="#2ee59d" strokeWidth="2" />
      {points.map((p, i) => (
        <g key={p.day}>
          <circle cx={x(i)} cy={y(p.put)} r="2.5" fill="#ff8a33" />
          <circle cx={x(i)} cy={y(p.out)} r="2.5" fill="#2ee59d" />
        </g>
      ))}
      {!hidden && (
        <text x={padL} y={height - 4} fill="#8b9098" fontSize="11">
          {first}
        </text>
      )}
      {!hidden && points.length > 1 && (
        <text x={width - padR} y={height - 4} fill="#8b9098" fontSize="11" textAnchor="end">
          {last}
        </text>
      )}
    </svg>
  );
}
