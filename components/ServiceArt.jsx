// SVG placeholders for the services illustrations. Each one stands in for a
// WebP render in public/ (see lib/data.js) and disappears automatically once
// that file exists. Palette: cream, warm white, brand orange, soft gray, charcoal.

const C = {
  cream: '#f3e8d8',
  white: '#fffaf2',
  orange: '#e2983d',
  peach: '#f2c48d',
  gray: '#d8d2c8',
  charcoal: '#4a4540',
  shadow: 'rgba(74, 69, 64, 0.12)',
};

const Shadow = ({ cx = 100, cy = 142, rx = 62 }) => (
  <ellipse cx={cx} cy={cy} rx={rx} ry={rx * 0.16} fill={C.shadow} />
);

const ART = {
  fullstack: (
    <>
      <Shadow rx={74} />
      {/* database stack */}
      <g>
        <path d="M150 62v42c0 6 11 10 22 10s22-4 22-10V62" fill={C.gray} />
        <ellipse cx="172" cy="62" rx="22" ry="9" fill={C.white} />
        <path d="M150 76c0 6 11 10 22 10s22-4 22-10M150 90c0 6 11 10 22 10s22-4 22-10" fill="none" stroke={C.white} strokeWidth="2" />
        <circle cx="186" cy="84" r="2.4" fill={C.orange} />
      </g>
      {/* laptop */}
      <path d="M38 118h112l-10 14H48z" fill={C.gray} />
      <rect x="52" y="44" width="84" height="74" rx="6" fill={C.charcoal} />
      <rect x="58" y="50" width="72" height="62" rx="3" fill="#3a3632" />
      <g strokeLinecap="round" strokeWidth="3.5">
        <path d="M64 60h22" stroke={C.orange} />
        <path d="M70 70h34" stroke={C.peach} />
        <path d="M70 80h18M94 80h18" stroke={C.gray} />
        <path d="M64 90h28" stroke={C.orange} />
        <path d="M70 100h40" stroke={C.gray} />
      </g>
      {/* floating UI cards */}
      <g>
        <rect x="8" y="34" width="36" height="26" rx="5" fill={C.white} />
        <rect x="14" y="48" width="5" height="7" rx="1" fill={C.peach} />
        <rect x="22" y="43" width="5" height="12" rx="1" fill={C.orange} />
        <rect x="30" y="46" width="5" height="9" rx="1" fill={C.gray} />
      </g>
      <g>
        <rect x="14" y="78" width="30" height="16" rx="8" fill={C.white} />
        <circle cx="36" cy="86" r="5" fill={C.orange} />
      </g>
      <circle cx="150" cy="36" r="4" fill={C.orange} />
    </>
  ),
  ai: (
    <>
      <Shadow />
      <path d="M64 54c0-18 16-30 36-30s36 12 36 30c10 4 14 14 12 24-2 12-12 18-22 18H74c-10 0-20-6-22-18-2-10 2-20 12-24z" fill={C.cream} />
      <path d="M100 26v68M80 40c6 8 6 16 0 24M120 40c-6 8-6 16 0 24M66 70c10 0 14 6 14 12M134 70c-10 0-14 6-14 12" fill="none" stroke={C.white} strokeWidth="3" strokeLinecap="round" />
      <g stroke={C.orange} strokeWidth="1.6" opacity="0.7">
        <path d="M80 52l20 12 20-12M80 52l-6 22M120 52l6 22M100 64v18" />
      </g>
      {[[80, 52], [120, 52], [100, 64], [74, 74], [126, 74], [100, 82]].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="4.2" fill={C.orange} />
      ))}
      <rect x="26" y="40" width="12" height="12" rx="3" fill={C.white} />
      <rect x="160" y="62" width="10" height="10" rx="2.5" fill={C.peach} />
      <circle cx="168" cy="32" r="5" fill={C.gray} />
      <circle cx="36" cy="100" r="4" fill={C.orange} />
      <path d="M100 96v22M86 118h28" stroke={C.gray} strokeWidth="6" strokeLinecap="round" />
    </>
  ),
  automation: (
    <>
      <Shadow rx={70} />
      <path d="M58 58c20 0 20 30 42 30M142 58c-20 0-20 30-42 30M100 88v26" fill="none" stroke={C.gray} strokeWidth="5" strokeLinecap="round" />
      <path d="M58 58c20 0 20 30 42 30M142 58c-20 0-20 30-42 30" fill="none" stroke={C.orange} strokeWidth="2" strokeDasharray="4 6" strokeLinecap="round" />
      {[[20, 36], [122, 36], [70, 104]].map(([x, y]) => (
        <g key={`${x}${y}`}>
          <rect x={x} y={y} width="58" height="42" rx="6" fill={C.white} />
          <rect x={x} y={y} width="58" height="10" rx="5" fill={C.cream} />
          <circle cx={x + 7} cy={y + 5} r="2" fill={C.orange} />
          <path d={`M${x + 8} ${y + 20}h30M${x + 8} ${y + 28}h22`} stroke={C.gray} strokeWidth="3" strokeLinecap="round" />
        </g>
      ))}
      <circle cx="100" cy="88" r="11" fill={C.orange} />
      <path d="M95 88l4 4 7-8" fill="none" stroke={C.white} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  frontend: (
    <>
      <Shadow rx={72} />
      <rect x="34" y="28" width="110" height="74" rx="6" fill={C.charcoal} />
      <rect x="40" y="34" width="98" height="62" rx="3" fill={C.white} />
      <rect x="46" y="40" width="40" height="8" rx="2" fill={C.orange} />
      <rect x="46" y="54" width="86" height="18" rx="3" fill={C.cream} />
      <rect x="46" y="76" width="26" height="14" rx="3" fill={C.gray} />
      <rect x="76" y="76" width="26" height="14" rx="3" fill={C.gray} />
      <rect x="106" y="76" width="26" height="14" rx="3" fill={C.peach} />
      <path d="M82 102h14l4 16H78z" fill={C.gray} />
      <rect x="128" y="64" width="44" height="60" rx="6" fill={C.charcoal} />
      <rect x="132" y="68" width="36" height="52" rx="3" fill={C.white} />
      <rect x="136" y="72" width="18" height="5" rx="1.5" fill={C.orange} />
      <rect x="136" y="81" width="28" height="12" rx="2" fill={C.cream} />
      <rect x="136" y="97" width="13" height="10" rx="2" fill={C.gray} />
      <rect x="151" y="97" width="13" height="10" rx="2" fill={C.peach} />
      <rect x="22" y="74" width="26" height="48" rx="6" fill={C.charcoal} />
      <rect x="25" y="79" width="20" height="38" rx="2" fill={C.white} />
      <rect x="28" y="83" width="12" height="4" rx="1.5" fill={C.orange} />
      <rect x="28" y="90" width="14" height="10" rx="2" fill={C.cream} />
      <rect x="28" y="103" width="14" height="8" rx="2" fill={C.gray} />
    </>
  ),
  domain: (
    <>
      <Shadow rx={56} />
      <circle cx="92" cy="76" r="50" fill={C.cream} />
      <g fill="none" stroke={C.white} strokeWidth="2.5">
        <ellipse cx="92" cy="76" rx="22" ry="50" />
        <path d="M44 62h96M44 90h96M92 26v100" />
      </g>
      <path d="M58 52c18-14 46-10 60 8M66 104c16 10 40 8 54-8" fill="none" stroke={C.orange} strokeWidth="1.8" />
      {[[58, 52], [118, 60], [66, 104], [120, 96], [92, 76]].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="4.5" fill={C.orange} />
      ))}
      <g>
        <rect x="128" y="20" width="56" height="40" rx="6" fill={C.white} />
        <rect x="128" y="20" width="56" height="10" rx="5" fill={C.gray} />
        <circle cx="135" cy="25" r="2" fill={C.orange} />
        <path d="M148 46a6 6 0 0 1 0-8l3-3a6 6 0 0 1 8 8M164 38a6 6 0 0 1 0 8l-3 3a6 6 0 0 1-8-8" fill="none" stroke={C.orange} strokeWidth="2.6" strokeLinecap="round" />
      </g>
    </>
  ),
  cloud: (
    <>
      <Shadow rx={74} />
      <path d="M58 70a22 22 0 0 1 8-42 28 28 0 0 1 52-4 22 22 0 0 1 22 30 16 16 0 0 1-6 16z" fill={C.white} />
      <path d="M70 70v22M128 70v22" stroke={C.gray} strokeWidth="2.5" strokeDasharray="3 4" />
      {[50, 108].map((x) => (
        <g key={x}>
          <rect x={x} y="92" width="40" height="40" rx="5" fill={C.gray} />
          <rect x={x + 5} y="98" width="30" height="10" rx="2" fill={C.cream} />
          <rect x={x + 5} y="114" width="30" height="10" rx="2" fill={C.cream} />
          <circle cx={x + 30} cy="103" r="2" fill={C.orange} />
          <circle cx={x + 30} cy="119" r="2" fill={C.orange} />
        </g>
      ))}
      <path d="M170 76l18 6v14c0 12-8 20-18 24-10-4-18-12-18-24V82z" fill={C.orange} />
      <path d="M163 98l5 5 9-10" fill="none" stroke={C.white} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M22 96l10-26 10 26-10-6z" fill={C.peach} />
      <path d="M32 98v14" stroke={C.orange} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
};

export default function ServiceArt({ name, label, file }) {
  return (
    <div className="service-placeholder" data-placeholder-for={file}>
      <svg viewBox="0 0 200 150" role="img" aria-label={label}>
        {ART[name]}
      </svg>
      <span className="service-placeholder-label" title={`Placeholder: drop public${file} in to replace it`}>
        {file.replace('/', '')}
      </span>
    </div>
  );
}
