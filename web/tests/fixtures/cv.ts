import { zipSync, strToU8 } from "fflate";
export const cvLines = [
  "Aarav Shah",
  "aarav.shah@example.com",
  "Software Engineering Student",
  "Bengaluru, India",
  "Summary: I build accessible web applications.",
  "Skills: TypeScript, Python, C++",
  "Education: Example Institute of Technology",
  "Degree: Bachelor of Technology",
  "Field: Computer Science",
  "Experience: Example Labs",
  "Role: Engineering Intern",
  "Built an accessible dashboard.",
  "Project: Campus Board",
  "Created a student events platform.",
  "https://example.com/campus-board",
  "Interests: Chess, Open source",
];
export function pdfFixture(lines = cvLines, pages = 1) {
  const objects: string[] = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  const kids: string[] = [];
  for (let p = 0; p < pages; p++) {
    const pageId = objects.length + 1,
      contentId = pageId + 1;
    kids.push(`${pageId} 0 R`);
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`,
    );
    const commands =
      "BT /F1 12 Tf 40 740 Td " +
      lines
        .map(
          (s, i) =>
            `${i ? "0 -22 Td " : ""}(${s.replace(/([\\()])/g, "\\$1")}) Tj`,
        )
        .join("\n") +
      " ET";
    objects.push(
      `<< /Length ${Buffer.byteLength(commands)} >>\nstream\n${commands}\nendstream`,
    );
  }
  objects[1] = `<< /Type /Pages /Count ${pages} /Kids [${kids.join(" ")}] >>`;
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const start = Buffer.byteLength(pdf);
  pdf +=
    `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` +
    offsets
      .slice(1)
      .map((o) => `${String(o).padStart(10, "0")} 00000 n \n`)
      .join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  return new Uint8Array(Buffer.from(pdf));
}
export function docxFixture(
  body?: string,
  extra: Record<string, string | Uint8Array> = {},
) {
  const escape = (s: string) =>
    s.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
  const contents: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    ),
    "word/document.xml": strToU8(
      body ??
        `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${cvLines.map((line) => `<w:p><w:r><w:t>${escape(line)}</w:t></w:r></w:p>`).join("")}</w:body></w:document>`,
    ),
  };
  for (const [key, value] of Object.entries(extra))
    contents[key] = typeof value === "string" ? strToU8(value) : value;
  return zipSync(contents);
}
