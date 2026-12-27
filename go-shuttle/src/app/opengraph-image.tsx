import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'GO-SHUTTLE – Ihr Ziel. Unser Service.';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: 'linear-gradient(135deg,#101b30 60%,#1c3a8f)', color: 'white' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, fontSize: 34, letterSpacing: 4, fontWeight: 800 }}>
          <div style={{ width: 56, height: 56, borderRadius: 15, background: '#2454f4' }} />
          GO-SHUTTLE
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', fontSize: 96, fontWeight: 800, lineHeight: 1.02, letterSpacing: -3 }}>
          <span>Ihr Ziel.</span>
          <span style={{ color: '#8ea6f9' }}>Unser Service.</span>
        </div>
        <div style={{ fontSize: 30, color: '#c7d2ec' }}>Chauffeurfahrten · Flughafentransfers · Norddeutschland</div>
      </div>
    ),
    size,
  );
}
