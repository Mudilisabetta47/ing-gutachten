export function Feedback({ error, notice }: { error?: string; notice?: string }) {
  return (
    <>
      {error && (
        <p role="alert" className="mt-3 border-l-2 border-bad bg-bad/10 p-3 text-sm text-bad">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-3 border-l-2 border-ok bg-ok/10 p-3 text-sm text-ok">
          {notice}
        </p>
      )}
    </>
  );
}
