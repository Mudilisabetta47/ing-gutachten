import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'GO-SHUTTLE – Ihr Ziel. Unser Service.';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: '#101b30', color: 'white' }}>
        <div style={{ display: 'flex', fontSize: 36, fontWeight: 700 }}>GO-SHUTTLE</div>
        <div style={{ display: 'flex', flexDirection: 'column', fontSize: 112, fontWeight: 600, lineHeight: 0.98, letterSpacing: -5 }}>
          <span>Ihr Ziel.</span>
          <span>Unser Service.</span>
        </div>
        <div style={{ display: 'flex', borderTop: '1px solid rgba(255,255,255,0.3)', paddingTop: 24, fontSize: 28, color: '#c7d2ec' }}>Chauffeurfahrten · Flughafentransfers · Norddeutschland</div>
      </div>
    ),
    size,
  );
}
