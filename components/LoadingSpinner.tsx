export default function LoadingSpinner({ label = "Calculating..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center gap-4 py-16">
      {/* Animated ring */}
      <div
        className="h-12 w-12 rounded-full border-2 border-slate-700 border-t-amber-400 animate-spin"
        role="status"
        aria-label={label}
      />
      <p className="text-sm text-slate-400">{label}</p>
    </div>
  );
}
