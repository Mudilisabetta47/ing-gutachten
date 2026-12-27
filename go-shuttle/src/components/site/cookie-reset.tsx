'use client';

export function CookieReset({ label }: { label: string }) {
  return (
    <button
      type="button"
      className="btn btn-secondary mt-8"
      onClick={() => {
        document.cookie = 'gs_cookie_notice=; path=/; max-age=0';
        window.location.reload();
      }}
    >
      {label}
    </button>
  );
}
