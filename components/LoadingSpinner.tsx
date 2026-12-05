import { Spinner } from "@josefinaestevez/ui";

export default function LoadingSpinner({ label = "Calculating..." }: { label?: string }) {
  return (
    <div role="status" className="flex flex-col items-center gap-4 py-16">
      <Spinner size={40} aria-hidden="true" className="text-arcana-accent" />
      <p className="font-sans text-sm text-arcana-muted">{label}</p>
    </div>
  );
}
