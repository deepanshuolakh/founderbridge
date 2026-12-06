import { z } from "zod";
import type { CvModelOutput, ParsedCv } from "./schema";
import { normalizedEvidence } from "./evidence";

const lineId = z
  .string()
  .regex(/^[ps]\d+:l\d+$/)
  .max(40);
const reference = z
  .object({
    value: z.string().min(1).max(254),
    lineId,
  })
  .strict();
const optionalReference = reference.nullable();
const span = z
  .object({ startLineId: lineId, endLineId: lineId })
  .strict()
  .nullable();
export const cvPlanSchema = z
  .object({
    name: optionalReference,
    email: optionalReference,
    headline: optionalReference,
    location: optionalReference,
    bio: span,
    skills: z.array(reference).max(30),
    interests: z.array(reference).max(20),
    education: z
      .array(
        z
          .object({
            institution: reference,
            degree: optionalReference,
            fieldOfStudy: optionalReference,
          })
          .strict(),
      )
      .max(10),
    experience: z
      .array(
        z
          .object({ company: reference, title: reference, description: span })
          .strict(),
      )
      .max(10),
    projects: z
      .array(
        z
          .object({
            name: reference,
            description: span,
            url: optionalReference,
          })
          .strict(),
      )
      .max(10),
  })
  .strict();
export type CvPlan = z.output<typeof cvPlanSchema>;
export function cvSourceLines(document: ParsedCv) {
  return document.blocks.flatMap((block) => {
    let offset = 0;
    return block.text.split("\n").flatMap((raw, index) => {
      const start = offset;
      offset += raw.length + 1;
      return raw.trim()
        ? [
            {
              id: `${block.id}:l${index + 1}`,
              sourceId: block.id,
              text: raw.trim(),
              start,
              end: offset - 1,
            },
          ]
        : [];
    });
  });
}
export function materializeCvPlan(plan: CvPlan, document: ParsedCv) {
  const lines = cvSourceLines(document);
  const byId = new Map(lines.map((line) => [line.id, line]));
  type Piece = { value: string; sourceId: string; start: number; end: number };
  let omitted = 0;
  function read(ref: z.output<typeof optionalReference>): Piece | null {
    if (!ref) return null;
    const line = byId.get(ref.lineId);
    if (
      !line ||
      !normalizedEvidence(line.text).includes(normalizedEvidence(ref.value))
    ) {
      omitted++;
      return null;
    }
    return { ...line, value: ref.value.trim() };
  }
  function readSpan(ref: z.output<typeof span>): Piece | null {
    if (!ref) return null;
    const first = byId.get(ref.startLineId),
      last = byId.get(ref.endLineId);
    if (
      !first ||
      !last ||
      first.sourceId !== last.sourceId ||
      last.end < first.start ||
      last.end - first.start > 500
    ) {
      omitted++;
      return null;
    }
    const block = document.blocks.find((b) => b.id === first.sourceId)!;
    const value = block.text
      .slice(first.start, last.end)
      .trim()
      .replace(/^[•●▪◦‣]\s*/, "");
    return {
      value,
      sourceId: first.sourceId,
      start: first.start,
      end: last.end,
    };
  }
  function readDescription(
    ref: z.output<typeof span>,
    anchorId: string,
  ): Piece | null {
    if (!ref) return null;
    const anchor = byId.get(anchorId),
      first = byId.get(ref.startLineId),
      last = byId.get(ref.endLineId);
    if (
      !anchor ||
      !first ||
      !last ||
      first.sourceId !== anchor.sourceId ||
      last.sourceId !== anchor.sourceId ||
      last.start < first.start
    ) {
      omitted++;
      return null;
    }
    const otherAnchors = [
      ...plan.projects.map((row) => row.name.lineId),
      ...plan.experience.map((row) => row.title.lineId),
    ]
      .map((id) => byId.get(id))
      .filter(
        (line) =>
          line &&
          line.sourceId === anchor.sourceId &&
          line.start > anchor.start,
      );
    const nextRecord = Math.min(
      ...otherAnchors.map((line) => line!.start),
      Infinity,
    );
    const candidates = lines.filter(
      (line) =>
        line.sourceId === anchor.sourceId &&
        line.start > anchor.start &&
        line.start >= first.start &&
        line.end <= last.end &&
        line.start < nextRecord,
    );
    const chosen: typeof lines = [];
    for (const line of candidates) {
      if (/^[A-Z][A-Z &/()-]{3,89}$/.test(line.text)) break;
      if (
        chosen.length &&
        (/^[•●▪◦‣]/.test(line.text) || line.start - chosen.at(-1)!.end > 2)
      )
        break;
      if (line.end - (chosen[0]?.start ?? line.start) > 500) break;
      chosen.push(line);
    }
    if (!chosen.length) {
      omitted++;
      return null;
    }
    return readSpan({
      startLineId: chosen[0].id,
      endLineId: chosen.at(-1)!.id,
    });
  }
  function record(
    required: Record<string, Piece | null>,
    optional: Record<string, Piece | null> = {},
  ) {
    const parts = Object.values(required);
    if (parts.some((part) => !part) || !parts.length) {
      return null;
    }
    const base = parts[0]!;
    let start = Math.min(...parts.map((part) => part!.start)),
      end = Math.max(...parts.map((part) => part!.end));
    if (
      parts.some((part) => part!.sourceId !== base.sourceId) ||
      end - start > 2000
    ) {
      omitted++;
      return null;
    }
    const values: Record<string, string> = Object.fromEntries(
      Object.entries(required).map(([key, piece]) => [key, piece!.value]),
    );
    for (const [key, piece] of Object.entries(optional)) {
      values[key] = "";
      if (!piece) continue;
      const nextStart = Math.min(start, piece.start),
        nextEnd = Math.max(end, piece.end);
      if (piece.sourceId !== base.sourceId || nextEnd - nextStart > 2000) {
        omitted++;
        continue;
      }
      start = nextStart;
      end = nextEnd;
      values[key] = piece.value;
    }
    return {
      values,
      sourceId: base.sourceId,
      quote: document.blocks
        .find((b) => b.id === base.sourceId)!
        .text.slice(start, end)
        .trim(),
    };
  }
  const output: CvModelOutput = {
    name: null,
    email: null,
    headline: null,
    location: null,
    bio: null,
    skills: [],
    interests: [],
    education: [],
    experience: [],
    projects: [],
  };
  for (const field of ["name", "email", "headline", "location"] as const) {
    if (!plan[field]) continue;
    const piece = read(plan[field]);
    if (piece && field === "name")
      piece.value = piece.value.split(/\s+\|\s+/)[0].trim();
    const result = record({ value: piece });
    if (result)
      output[field] = {
        value: result.values.value,
        sourceId: result.sourceId,
        quote: result.quote,
      };
  }
  if (plan.bio) {
    const piece = readSpan(plan.bio);
    const first = byId.get(plan.bio.startLineId);
    const nearby = first
      ? lines
          .filter(
            (line) =>
              line.sourceId === first.sourceId && line.start <= first.start,
          )
          .slice(-3)
          .map((line) => line.text)
          .join("\n")
      : "";
    // A header, coursework or awards list is not an introduction. Summaries
    // without an explicit section label remain for manual entry.
    if (
      piece &&
      /(?:^|\n)\s*(?:summary|profile|about(?: me)?|professional summary|objective)\s*[:\n]/i.test(
        nearby + "\n",
      )
    ) {
      const result = record({ value: piece });
      if (result)
        output.bio = {
          value: result.values.value,
          sourceId: result.sourceId,
          quote: result.quote,
        };
    } else omitted++;
  }
  for (const field of ["skills", "interests"] as const)
    for (const ref of plan[field]) {
      const piece = read(ref);
      if (!piece) continue;
      output[field].push({
        value: piece.value,
        sourceId: piece.sourceId,
        quote: document.blocks
          .find((b) => b.id === piece.sourceId)!
          .text.slice(piece.start, piece.end)
          .trim(),
      });
    }
  for (const row of plan.education) {
    const degree = read(row.degree);
    let fieldOfStudy = read(row.fieldOfStudy);
    // Split only an explicitly printed "qualification in subject"; do not
    // invent degree expansions or infer a school subject from a college header.
    const degreeParts = degree?.value.match(/^(.{2,100}?)\s+in\s+(.{2,160})$/i);
    if (degree && degreeParts) {
      if (!fieldOfStudy) fieldOfStudy = { ...degree, value: degreeParts[2] };
      degree.value = degreeParts[1];
    }
    const result = record(
      { institution: read(row.institution) },
      { degree, fieldOfStudy },
    );
    if (result)
      output.education.push({
        institution: result.values.institution,
        degree: result.values.degree,
        fieldOfStudy: result.values.fieldOfStudy,
        sourceId: result.sourceId,
        quote: result.quote,
      });
  }
  for (const row of plan.experience) {
    const result = record(
      { company: read(row.company), title: read(row.title) },
      { description: readDescription(row.description, row.title.lineId) },
    );
    if (result)
      output.experience.push({
        company: result.values.company,
        title: result.values.title,
        description: result.values.description,
        sourceId: result.sourceId,
        quote: result.quote,
      });
  }
  for (const row of plan.projects) {
    const result = record(
      { name: read(row.name) },
      {
        description: readDescription(row.description, row.name.lineId),
        url: read(row.url),
      },
    );
    if (result)
      output.projects.push({
        name: result.values.name,
        description: result.values.description,
        url: result.values.url,
        sourceId: result.sourceId,
        quote: result.quote,
      });
  }
  return { output, omitted };
}
