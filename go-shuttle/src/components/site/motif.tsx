/** Original line-art backgrounds that give each service its own visual identity. */
export type MotifName = 'city' | 'runway' | 'office' | 'vip' | 'hotel' | 'expo' | 'event' | 'wedding' | 'highway' | 'hours' | 'commute' | 'stage' | 'custom';

const S = '#7f9cf8';

function content(name: MotifName) {
  switch (name) {
    case 'runway':
      return (
        <>
          {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M300 90 L${-260 + i * 140} 400`} stroke={S} strokeOpacity=".3" />)}
          {[130, 170, 225, 300].map((y, i) => <path key={y} d={`M${296 - i * 3} ${y}v${10 + i * 8}`} stroke="#fff" strokeOpacity=".7" strokeWidth={2 + i} />)}
          <path d="M420 60l40 6 46-30c10-5 20-4 18 3l-38 34 6 52-14 6-22-44-38 24-2 20-10 4-6-30-26-14 9-6 20 2Z" fill="none" stroke={S} />
        </>
      );
    case 'office':
      return (
        <>
          {[40, 130, 220, 330, 440].map((x, i) => (
            <g key={x} stroke={S} strokeOpacity=".35" fill="none">
              <path d={`M${x} 400V${170 - (i % 3) * 60}h70v${400 - (170 - (i % 3) * 60)}`} />
              {Array.from({ length: 8 }, (_, r) => <path key={r} d={`M${x + 12} ${200 - (i % 3) * 60 + r * 26}h46`} strokeOpacity=".6" />)}
            </g>
          ))}
        </>
      );
    case 'city':
      return (
        <>
          <path d="M0 330C90 330 90 240 180 240s90 60 180 60 90-200 240-190" fill="none" stroke={S} strokeWidth="2" />
          {[[180, 240], [360, 300], [520, 120]].map(([x, y]) => <g key={x}><circle cx={x} cy={y} r="6" fill="#fff" /><circle cx={x} cy={y} r="18" fill="none" stroke={S} strokeOpacity=".5" /></g>)}
          {Array.from({ length: 10 }, (_, i) => <path key={i} d={`M${i * 70} 0L${i * 70 - 120} 400`} stroke={S} strokeOpacity=".12" />)}
        </>
      );
    case 'vip':
      return (
        <>
          {[60, 100, 140, 180, 220].map((r) => <circle key={r} cx="430" cy="190" r={r} fill="none" stroke={S} strokeOpacity={0.45 - r / 700} />)}
          <path d="M430 150l12 26 28 3-21 19 6 28-25-14-25 14 6-28-21-19 28-3Z" fill="none" stroke="#fff" strokeOpacity=".8" />
        </>
      );
    case 'hotel':
      return (
        <g fill="none" stroke={S} strokeOpacity=".4">
          <path d="M230 400V90h250v310M230 130h250M200 400h320" />
          {Array.from({ length: 5 }, (_, r) => Array.from({ length: 5 }, (_, c) => <rect key={`${r}${c}`} x={250 + c * 45} y={150 + r * 40} width="26" height="24" />))}
          <path d="M325 400v-40h60v40" stroke="#fff" />
        </g>
      );
    case 'expo':
      return (
        <g fill="none" stroke={S} strokeOpacity=".4">
          {[0, 1, 2].map((i) => <path key={i} d={`M${80 + i * 180} 400V210q80-80 160 0v190`} />)}
          {[0, 1, 2].map((i) => <path key={i} d={`M${80 + i * 180} 240h160M${160 + i * 180} 170v230`} strokeOpacity=".6" />)}
          <path d="M0 130h600M500 130V60l50 20-50 20" stroke="#fff" strokeOpacity=".6" />
        </g>
      );
    case 'event':
      return (
        <g stroke={S} fill="none">
          {Array.from({ length: 11 }, (_, i) => <path key={i} d={`M${300 + (i - 5) * 14} 40L${i * 62} 400`} strokeOpacity=".25" />)}
          {[[110, 120], [480, 90], [420, 230], [200, 200], [540, 180], [330, 130]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="4" fill="#fff" />)}
        </g>
      );
    case 'wedding':
      return (
        <g fill="none" strokeWidth="1.5">
          <circle cx="380" cy="190" r="90" stroke="#fff" strokeOpacity=".55" />
          <circle cx="460" cy="190" r="90" stroke={S} />
          {[120, 150, 180].map((r) => <circle key={r} cx="420" cy="190" r={r} stroke={S} strokeOpacity=".15" strokeDasharray="2 8" />)}
        </g>
      );
    case 'highway':
      return (
        <g fill="none">
          <path d="M250 80C280 200 120 280 40 400M350 80C330 220 420 300 560 400" stroke={S} strokeOpacity=".6" strokeWidth="2" />
          <path d="M300 80C305 210 280 300 300 400" stroke="#fff" strokeOpacity=".7" strokeWidth="3" strokeDasharray="14 22" />
          <path d="M0 80h600" stroke={S} strokeOpacity=".3" />
        </g>
      );
    case 'hours':
      return (
        <g transform="translate(420 200)" fill="none" stroke={S}>
          <circle r="150" strokeOpacity=".3" />
          {Array.from({ length: 60 }, (_, i) => <path key={i} d="M0 -140v8" transform={`rotate(${i * 6})`} strokeOpacity={i % 5 ? 0.25 : 0.8} />)}
          <path d="M0 0V-95M0 0l70 42" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
          <path d="M0 -118A118 118 0 0 1 102 59" strokeWidth="6" />
        </g>
      );
    case 'commute':
      return (
        <g fill="none">
          <path d="M40 300H560" stroke={S} strokeOpacity=".5" strokeWidth="2" />
          {[80, 200, 320, 440, 540].map((x, i) => <g key={x}><circle cx={x} cy="300" r="8" fill="#101b30" stroke="#fff" /><path d={`M${x} 292V${250 - i * 18}`} stroke={S} strokeOpacity=".5" /><circle cx={x} cy={240 - i * 18} r="9" stroke={S} /></g>)}
        </g>
      );
    case 'stage':
      return (
        <g fill="none">
          <path d="M180 0L60 400h240L220 0M460 0L340 400h240L500 0" stroke={S} strokeOpacity=".3" fill="#7f9cf8" fillOpacity=".05" />
          <path d="M40 360h520" stroke="#fff" strokeOpacity=".5" />
        </g>
      );
    default:
      return (
        <g fill="none" stroke={S} strokeOpacity=".45">
          {[[120, 120], [300, 80], [460, 150], [220, 260], [400, 290], [540, 320]].map(([x, y], i, all) => (
            <g key={x}>
              {all.slice(i + 1, i + 3).map(([x2, y2]) => <path key={x2} d={`M${x} ${y}L${x2} ${y2}`} strokeOpacity=".3" />)}
              <circle cx={x} cy={y} r="14" />
              <circle cx={x} cy={y} r="4" fill="#fff" stroke="none" />
            </g>
          ))}
        </g>
      );
  }
}

export function Motif({ name, className }: { name: MotifName; className?: string }) {
  return (
    <svg viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      {content(name)}
    </svg>
  );
}
