import { z } from "zod";
const schema = z
  .object({
    subject: z.string().max(200),
    body: z.string().max(6000),
    revision: z.number().int().positive(),
  })
  .strict();
export type EditorRecovery = z.output<typeof schema>;
const key = (id: string) => `proofr.draft-edit.${id}`;
export function readEditorRecovery(storage: Storage, id: string) {
  const value = storage.getItem(key(id));
  if (!value || value.length > 32 * 1024) return null;
  try {
    const parsed = schema.safeParse(JSON.parse(value));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
export function writeEditorRecovery(
  storage: Storage,
  id: string,
  value: EditorRecovery,
) {
  storage.setItem(key(id), JSON.stringify(schema.parse(value)));
}
export function clearEditorRecovery(storage: Storage, id: string) {
  storage.removeItem(key(id));
}
