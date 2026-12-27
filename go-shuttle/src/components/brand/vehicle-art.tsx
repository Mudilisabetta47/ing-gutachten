/**
 * Original vehicle silhouettes in a "studio rim light" style. They depict
 * body types, not specific manufacturer models, and are placeholders until
 * licensed photography of the actual fleet is available.
 */
import { useId } from 'react';

export type Silhouette = 'sedan' | 'limousine' | 'van' | 'vipvan';

type Shape = { body: string; glass: string[]; lines: string[]; head: string; tail: string; wheels: [number, number] };

const SEDAN: Shape = {
  body: 'M72 262C68 238 80 222 110 214C170 200 250 190 318 186C370 150 420 118 478 106C540 94 640 96 700 112C750 126 790 156 826 174C870 178 920 182 936 196C948 214 950 246 942 270C938 282 925 286 900 286L832 286A72 72 0 0 0 688 286L318 286A72 72 0 0 0 174 286L100 286C84 286 74 278 72 262Z',
  glass: ['M352 182C396 148 436 122 486 114L558 110L564 176Z', 'M580 110C640 108 690 118 730 136C752 148 772 162 786 172L585 176Z'],
  lines: ['M130 236C360 222 640 214 918 220', 'M566 180L560 282', 'M372 190C366 230 368 262 378 284', 'M250 214C420 206 640 200 860 196'],
  head: 'M80 227C100 218 128 214 148 215L141 227C121 230 100 232 82 237Z',
  tail: 'M902 196L936 200L945 215L908 211Z',
  wheels: [246, 760],
};

const LIMOUSINE: Shape = {
  body: 'M52 262C48 238 60 222 90 213C150 200 232 191 296 187C348 150 396 117 456 104C525 90 660 90 732 108C786 124 830 154 866 174C910 179 948 184 960 198C972 216 974 246 966 270C962 282 949 286 924 286L868 286A72 72 0 0 0 724 286L298 286A72 72 0 0 0 154 286L80 286C64 286 54 278 52 262Z',
  glass: ['M330 183C374 148 414 121 464 112L556 108L562 176Z', 'M578 108L668 109L672 174L583 176Z', 'M688 110C726 116 752 126 776 140C796 152 812 164 824 172L690 174Z'],
  lines: ['M112 236C360 221 660 213 942 219', 'M565 180L558 282', 'M680 176L690 268', 'M350 190C344 230 346 262 356 284', 'M230 213C420 204 680 198 900 196'],
  head: 'M60 227C80 218 110 213 132 214L125 226C104 229 82 232 62 237Z',
  tail: 'M928 197L960 202L969 217L934 212Z',
  wheels: [226, 796],
};

const VAN: Shape = {
  body: 'M70 262C68 236 84 220 120 210C150 202 190 196 228 190C270 150 320 92 370 72C420 56 520 54 700 56C830 58 902 66 920 86C934 120 942 180 944 240C944 270 934 286 910 286L846 286A72 72 0 0 0 702 286L322 286A72 72 0 0 0 178 286L100 286C82 286 72 278 70 262Z',
  glass: ['M262 182C300 140 340 98 382 86L440 80L440 174Z', 'M456 80L640 80L644 170L456 174Z', 'M660 80L850 82C884 86 898 100 902 130L904 168L664 170Z'],
  lines: ['M128 228C360 218 640 212 930 214', 'M448 180L446 282', 'M652 176L652 282', 'M466 196L636 194'],
  head: 'M78 228C92 218 122 210 152 206L146 219C124 224 100 230 80 239Z',
  tail: 'M924 128L938 134L942 214L928 210Z',
  wheels: [250, 774],
};

const SHAPES: Record<Silhouette, Shape> = { sedan: SEDAN, limousine: LIMOUSINE, van: VAN, vipvan: VAN };

function Wheel({ cx, gradient }: { cx: number; gradient: string }) {
  return (
    <g className="vehicle-wheel" style={{ transformOrigin: `${cx}px 286px` }}>
      <circle cx={cx} cy={286} r={60} fill="#04070d" />
      <circle cx={cx} cy={286} r={59} fill="none" stroke={`url(#${gradient})`} strokeWidth={1.5} opacity={0.55} />
      <circle cx={cx} cy={286} r={40} fill="#0d1526" stroke="#8ea0c4" strokeOpacity={0.55} strokeWidth={2} />
      {Array.from({ length: 10 }, (_, i) => (
        <line key={i} x1={cx} y1={286} x2={cx + 36 * Math.cos((i * Math.PI) / 5)} y2={286 + 36 * Math.sin((i * Math.PI) / 5)} stroke="#aab9da" strokeOpacity={0.45} strokeWidth={3.5} />
      ))}
      <circle cx={cx} cy={286} r={9} fill="#101b30" stroke="#c7d2ec" strokeOpacity={0.7} />
    </g>
  );
}

export function VehicleArt({
  type,
  className,
  label,
  lights = true,
}: {
  type: Silhouette;
  className?: string;
  label?: string;
  lights?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const shape = SHAPES[type];
  const id = (name: string) => `${uid}-${name}`;
  return (
    <svg viewBox="0 0 1000 370" className={className} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <defs>
        <linearGradient id={id('paint')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1b2540" />
          <stop offset="0.45" stopColor="#0a101f" />
          <stop offset="0.72" stopColor="#121b31" />
          <stop offset="1" stopColor="#05080f" />
        </linearGradient>
        <linearGradient id={id('rim')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.15" />
          <stop offset="0.35" stopColor="#dbe4ff" stopOpacity="0.95" />
          <stop offset="0.65" stopColor="#5a7df7" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id={id('glass')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={type === 'vipvan' ? '#0c1324' : '#31446e'} />
          <stop offset="0.5" stopColor={type === 'vipvan' ? '#060a14' : '#111a30'} />
          <stop offset="1" stopColor={type === 'vipvan' ? '#111a2e' : '#22325a'} />
        </linearGradient>
        <linearGradient id={id('sweep')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#dbe4ff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={id('body')}>
          <path d={shape.body} />
        </clipPath>
        <radialGradient id={id('floor')}>
          <stop offset="0" stopColor="#2454f4" stopOpacity="0.35" />
          <stop offset="1" stopColor="#2454f4" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('beam')}>
          <stop offset="0" stopColor="#eef3ff" stopOpacity="0.9" />
          <stop offset="1" stopColor="#eef3ff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="505" cy="342" rx="480" ry="26" fill={`url(#${id('floor')})`} />
      {lights && <ellipse className="vehicle-beam" cx="74" cy="230" rx="72" ry="30" fill={`url(#${id('beam')})`} opacity="0.55" />}
      <path d={shape.body} fill={`url(#${id('paint')})`} />
      {shape.glass.map((d) => (
        <path key={d} d={d} fill={`url(#${id('glass')})`} stroke="#9fb2e6" strokeOpacity="0.35" strokeWidth="1.2" />
      ))}
      {shape.lines.map((d, i) => (
        <path key={d} d={d} fill="none" stroke={`url(#${id('rim')})`} strokeWidth={i === 0 ? 1.8 : 1} opacity={i === 0 ? 0.8 : 0.3} />
      ))}
      {/* Travelling studio light, parked outside the car until animated. */}
      <g clipPath={`url(#${id('body')})`}>
        <rect className="vehicle-sweep" x="-320" y="0" width="240" height="370" fill={`url(#${id('sweep')})`} transform="skewX(-14)" />
      </g>
      <path className="vehicle-rim" d={shape.body} fill="none" stroke={`url(#${id('rim')})`} strokeWidth="2.2" pathLength={1} />
      {lights && (
        <>
          <path d={shape.head} fill="#f4f7ff" />
          <path d={shape.tail} fill="#e0483c" opacity="0.9" />
        </>
      )}
      <Wheel cx={shape.wheels[0]} gradient={id('rim')} />
      <Wheel cx={shape.wheels[1]} gradient={id('rim')} />
    </svg>
  );
}
