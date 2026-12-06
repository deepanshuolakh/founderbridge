import type { CvModelOutput, ParsedCv } from "./schema";

// Parse only explicitly labelled lists. Never promote coursework, project
// mentions or achievements into skills, and never use a technology dictionary.
const listLabel =
  /^\s*(?:technical skills|skills(?:\s+(?:and|&)\s+expertise)?|programming languages|languages|libraries(?:\s*(?:&|and)\s*frameworks?)?|frameworks?(?:\s*(?:&|and)\s*libraries)?|(?:developer\s+)?tools(?:\s*(?:&|and)\s*softwares?)?)\s*:\s*(.+)$/i;
export function explicitCvSkills(document: ParsedCv) {
  const skills: CvModelOutput["skills"] = [];
  let omitted = 0;
  const seen = new Set<string>();
  for (const block of document.blocks)
    for (const line of block.text.split("\n")) {
      const match = line.match(listLabel);
      if (!match) continue;
      for (const item of match[1]
        .split(/[,;|]/)
        .map((value) => value.trim())
        .filter(Boolean)) {
        // A long sentence after a label needs interpretation, not list splitting.
        if (item.length > 60 || /[.!?]\s/.test(item)) continue;
        const key = item.normalize("NFKC").toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        if (skills.length >= 30) {
          omitted++;
          continue;
        }
        skills.push({ value: item, quote: item, sourceId: block.id });
      }
    }
  return { skills, omitted };
}
