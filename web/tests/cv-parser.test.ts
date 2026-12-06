import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCv, safeFileName, validateCvFile } from "../src/lib/cv/parse";
import { MAX_CV_BYTES } from "../src/lib/cv/limits";
import { docxFixture, pdfFixture } from "./fixtures/cv";

test("PDF parser preserves page evidence and literal skills", async () => {
  const parsed = await parseCv(pdfFixture(), "PDF");
  assert.equal(parsed.pages, 1);
  assert.equal(parsed.blocks[0].id, "p1");
  assert.match(parsed.blocks[0].text, /Aarav Shah/);
  assert.match(parsed.blocks[0].text, /C\+\+/);
});
test("PDF parser rejects blank, excessive-page and damaged documents", async () => {
  await assert.rejects(parseCv(pdfFixture([]), "PDF"), /No readable text/);
  await assert.rejects(
    parseCv(pdfFixture(["Test"], 21), "PDF"),
    /at most 20 pages/,
  );
  await assert.rejects(
    parseCv(new TextEncoder().encode("%PDF-broken"), "PDF"),
    /damaged or password-protected/,
  );
});
test("DOCX parser reads headers, tables and embedded links without deleted text", async () => {
  const bytes = docxFixture(
    '<w:document xmlns:w="w" xmlns:r="r"><w:body><w:tbl><w:tr><w:tc><w:p><w:r><w:t>Campus Board</w:t></w:r><w:hyperlink r:id="link1"><w:r><w:t>Project link</w:t></w:r></w:hyperlink><w:del><w:r><w:delText>Old secret</w:delText></w:r></w:del></w:p></w:tc></w:tr></w:tbl></w:body></w:document>',
    {
      "word/header1.xml":
        '<w:hdr xmlns:w="w"><w:p><w:r><w:t>Aarav Shah</w:t></w:r></w:p></w:hdr>',
      "word/_rels/document.xml.rels":
        '<Relationships><Relationship Id="link1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://example.com/project" TargetMode="External"/></Relationships>',
    },
  );
  const parsed = await parseCv(bytes, "DOCX");
  const text = parsed.blocks.map((b) => b.text).join("\n");
  assert.match(text, /Aarav Shah/);
  assert.match(text, /Campus Board/);
  assert.match(text, /https:\/\/example.com\/project/);
  assert.doesNotMatch(text, /Old secret/);
  assert.equal(parsed.pages, null);
});
test("DOCX parser rejects macros, XML entities, oversized expansion, and excessive text", async () => {
  await assert.rejects(
    parseCv(docxFixture(undefined, { "word/vbaProject.bin": "macro" }), "DOCX"),
    /Macro-enabled/,
  );
  await assert.rejects(
    parseCv(docxFixture('<!DOCTYPE x [<!ENTITY x "x">]><w:document/>'), "DOCX"),
    /unsupported XML/,
  );
  await assert.rejects(
    parseCv(
      docxFixture(undefined, {
        "word/media/huge": new Uint8Array(9 * 1024 * 1024),
      }),
      "DOCX",
    ),
    /safe document limit/,
  );
  await assert.rejects(
    parseCv(
      docxFixture(
        `<w:document><w:p><w:r><w:t>${"a".repeat(32_001)}</w:t></w:r></w:p></w:document>`,
      ),
      "DOCX",
    ),
    /too much text/,
  );
});
test("file validation enforces size, extension, MIME and magic bytes", () => {
  assert.equal(
    validateCvFile("cv.PDF", "application/pdf", pdfFixture()),
    "PDF",
  );
  assert.equal(validateCvFile("cv.docx", "", docxFixture()), "DOCX");
  assert.throws(
    () => validateCvFile("cv.doc", "", docxFixture()),
    /PDF or DOCX/,
  );
  assert.throws(
    () => validateCvFile("cv.pdf", "application/pdf", docxFixture()),
    /matching/,
  );
  assert.throws(
    () => validateCvFile("cv.pdf", "text/html", pdfFixture()),
    /matching/,
  );
  assert.throws(
    () => validateCvFile("cv.pdf", "", new Uint8Array(MAX_CV_BYTES + 1)),
    /5 MB/,
  );
  assert.throws(() => validateCvFile("cv.pdf", "", new Uint8Array()), /empty/);
  assert.equal(safeFileName("../../a\u202e\u0000.pdf"), "a.pdf");
});
test("worker timeouts and cancellation terminate parsing", async () => {
  await assert.rejects(
    parseCv(pdfFixture(), "PDF", undefined, 1),
    /took too long/,
  );
  const abort = new AbortController();
  const pending = parseCv(pdfFixture(), "PDF", abort.signal);
  abort.abort();
  await assert.rejects(pending, /cancelled/);
  await assert.rejects(parseCv(pdfFixture(), "PDF", abort.signal), /cancelled/);
});
