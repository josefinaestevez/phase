/** A stand-in for the Supabase query builder: every call chains, awaiting it gives the next answer. */
import { vi } from "vitest";

type Answer = { data?: unknown; error?: { code?: string } | null };

export function fakeClient(...answers: (Answer | Error)[]) {
  const calls: [string, ...unknown[]][] = [];
  const next = () => {
    const answer = answers.shift() ?? {};
    return answer instanceof Error ? Promise.reject(answer) : Promise.resolve({ data: null, error: null, ...answer });
  };
  const builder: Record<string, unknown> = new Proxy(
    {},
    {
      get(_, method: string) {
        if (method === "then") {
          return (resolve: (value: unknown) => void, reject: (reason: unknown) => void) => next().then(resolve, reject);
        }
        return (...args: unknown[]) => {
          calls.push([method, ...args]);
          return builder;
        };
      },
    }
  ) as Record<string, unknown>;
  const from = vi.fn(() => builder);
  const rpc = vi.fn(() => builder);
  return { client: { from, rpc }, calls };
}
