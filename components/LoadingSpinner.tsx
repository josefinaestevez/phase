export default function LoadingSpinner({ label = "Calculating..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center gap-4 py-16">
      <div
        className="h-10 w-10 rounded-full border border-arcana-gold/20 border-t-arcana-gold animate-spin"
        role="status"
        aria-label={label}
      />
      <p className="font-sans text-sm text-arcana-mist/60">{label}</p>
    </div>
  );
}
