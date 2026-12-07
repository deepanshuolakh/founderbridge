import { privateJson } from "../http/local";

type Kind = "CV_IMPORT" | "DRAFT";
type Active = { token: symbol; kind: Kind };
type Runtime = { active: Active | null };
// Next may bundle API routes separately. One process-wide slot prevents those
// bundles from independently competing for the same local model/GPU memory.
const key = Symbol.for("founderbridge.local-model-runtime.v1");
const registry = globalThis as typeof globalThis & {
  [key: symbol]: Runtime | undefined;
};
const runtime = () => registry[key] ?? (registry[key] = { active: null });
export class LocalModelTaskError extends Error {
  constructor(
    message: string,
    readonly status: 408 | 429,
  ) {
    super(message);
  }
}
export function localModelActivity() {
  const active = runtime().active;
  return { busy: Boolean(active), kind: active?.kind ?? null };
}
export async function withLocalModelTask<T>(
  kind: Kind,
  work: () => Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  const cancelled = () =>
    new LocalModelTaskError("Local AI request cancelled.", 408);
  if (signal?.aborted) throw cancelled();
  const state = runtime();
  if (state.active)
    throw new LocalModelTaskError(
      `Local AI is already ${state.active.kind === "CV_IMPORT" ? "extracting a CV" : "preparing a draft"}. Wait for that task to finish, then retry. Evidence-based drafting remains available.`,
      429,
    );
  const token = Symbol(kind);
  state.active = { token, kind };
  try {
    const value = await work();
    if (signal?.aborted) throw cancelled();
    return value;
  } catch (error) {
    if (signal?.aborted) throw cancelled();
    throw error;
  } finally {
    if (state.active?.token === token) state.active = null;
  }
}
export function modelTaskErrorResponse(error: unknown) {
  if (!(error instanceof LocalModelTaskError)) return null;
  const response = privateJson({ error: error.message }, error.status);
  if (error.status === 429) response.headers.set("Retry-After", "5");
  return response;
}
