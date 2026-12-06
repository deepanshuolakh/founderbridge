import { parentPort, workerData } from "node:worker_threads";
import { unzipSync, strFromU8 } from "fflate";
import { XMLParser, XMLValidator } from "fast-xml-parser";

const { bytes, format, limits } = workerData;
const fail = (message) => {
  throw new Error(message);
};
const clean = (text) =>
  text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim();
function safeLink(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? value
      : "";
  } catch {
    return "";
  }
}
async function pdf() {
  const { getDocumentProxy } = await import("unpdf");
  const document = await getDocumentProxy(new Uint8Array(bytes), {
    isEvalSupported: false,
    useSystemFonts: true,
    disableFontFace: true,
    verbosity: 0,
    useWorkerFetch: false,
    isOffscreenCanvasSupported: false,
    isImageDecoderSupported: false,
    maxImageSize: 1_000_000,
  });
  try {
    if (document.numPages > limits.pages)
      fail("Use a CV with at most 20 pages.");
    const blocks = [],
      emptyPages = [];
    let count = 0;
    for (let i = 1; i <= document.numPages; i++) {
      const page = await document.getPage(i);
      const content = await page.getTextContent();
      let text = "",
        lastY;
      for (const item of content.items) {
        if (!("str" in item)) continue;
        const y = item.transform?.[5];
        if (
          lastY !== undefined &&
          y !== undefined &&
          Math.abs(y - lastY) > 3 &&
          !text.endsWith("\n")
        )
          text += "\n";
        text += item.str + (item.hasEOL ? "\n" : " ");
        lastY = y;
      }
      // Read embedded links, without fetching or opening them.
      for (const annotation of await page.getAnnotations()) {
        const link = safeLink(annotation.url);
        if (link && !text.includes(link)) text += `\nLink: ${link}`;
      }
      text = clean(text);
      if (!text) emptyPages.push(i);
      else {
        count += text.length;
        if (count > limits.text)
          fail(
            "The CV has too much text. Use a shorter CV (up to 32,000 characters).",
          );
        blocks.push({ id: `p${i}`, label: `PDF page ${i}`, text });
      }
      page.cleanup();
    }
    if (!blocks.length)
      fail(
        "No readable text was found. Export a text-based PDF or upload DOCX. Scanned or image-only CVs need OCR first.",
      );
    return {
      format: "PDF",
      pages: document.numPages,
      blocks,
      warnings: emptyPages.length
        ? [
            `No readable text on PDF pages ${emptyPages.join(", ")}. Check for missing scanned content.`,
          ]
        : [],
    };
  } finally {
    await document.loadingTask.destroy();
  }
}
function docx() {
  let entries = 0,
    expanded = 0;
  const files = unzipSync(new Uint8Array(bytes), {
    filter(entry) {
      entries++;
      expanded += entry.originalSize;
      if (
        entries > 512 ||
        expanded > 20 * 1024 * 1024 ||
        entry.originalSize > 8 * 1024 * 1024
      )
        fail(
          "This DOCX expands beyond the safe document limit. Export a simpler CV.",
        );
      if (/vbaProject\.bin$/i.test(entry.name))
        fail(
          "Macro-enabled documents are not supported. Export a plain DOCX or PDF.",
        );
      return /^(\[Content_Types\]\.xml|word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml|word\/_rels\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml\.rels)$/.test(
        entry.name,
      );
    },
  });
  if (!files["word/document.xml"] || !files["[Content_Types].xml"])
    fail("This is not a valid DOCX document. Export your CV as DOCX or PDF.");
  const parser = new XMLParser({
    preserveOrder: true,
    ignoreAttributes: false,
    removeNSPrefix: true,
    parseTagValue: false,
    trimValues: false,
    processEntities: true,
    htmlEntities: false,
  });
  function read(name) {
    if (!files[name]) return [];
    const xml = strFromU8(files[name]);
    if (/<!DOCTYPE|<!ENTITY/i.test(xml))
      fail(
        "This DOCX contains unsupported XML declarations. Export a plain DOCX or PDF.",
      );
    if (XMLValidator.validate(xml) !== true)
      fail("The DOCX contains damaged XML. Export it again.");
    return parser.parse(xml);
  }
  const blocks = [];
  let total = 0;
  const names = Object.keys(files).filter((name) =>
    /^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/.test(name),
  );
  names.sort(
    (a, b) =>
      (a.includes("header") ? 0 : a.includes("document") ? 1 : 2) -
      (b.includes("header") ? 0 : b.includes("document") ? 1 : 2),
  );
  for (const name of names) {
    const links = new Map();
    const findLinks = (nodes) => {
      for (const node of nodes) {
        if (node.Relationship) {
          const attr = node[":@"] ?? {};
          if (String(attr["@_Type"]).endsWith("/hyperlink"))
            links.set(attr["@_Id"], safeLink(attr["@_Target"]));
        }
        for (const [key, value] of Object.entries(node))
          if (key !== ":@" && Array.isArray(value)) findLinks(value);
      }
    };
    findLinks(read(name.replace("word/", "word/_rels/") + ".rels"));
    function textOf(nodes) {
      let text = "";
      for (const node of nodes)
        for (const [key, value] of Object.entries(node)) {
          if (key === ":@" || ["del", "instrText", "delText"].includes(key))
            continue;
          if (key === "#text") text += String(value);
          else if (key === "tab") text += " ";
          else if (key === "br" || key === "cr") text += "\n";
          else if (Array.isArray(value)) {
            text += textOf(value);
            if (key === "hyperlink") {
              const link = links.get(node[":@"]?.["@_id"]);
              if (link) text += ` (${link})`;
            }
            if (key === "p") text += "\n";
          }
        }
      return text;
    }
    const text = clean(textOf(read(name)));
    if (!text) continue;
    total += text.length;
    if (total > limits.text)
      fail(
        "The CV has too much text. Use a shorter CV (up to 32,000 characters).",
      );
    // Break only at paragraph boundaries where possible; retain complete source text.
    let chunk = "";
    const push = () => {
      if (chunk) {
        blocks.push({
          id: `s${blocks.length + 1}`,
          label: `DOCX ${name.split("/").pop().replace(".xml", "")} · section ${blocks.length + 1}`,
          text: chunk,
        });
        chunk = "";
      }
    };
    for (const paragraph of text.split("\n")) {
      if (chunk && chunk.length + paragraph.length > 4000) push();
      chunk += (chunk ? "\n" : "") + paragraph;
    }
    push();
  }
  if (!blocks.length)
    fail("No readable text was found in this DOCX. Export a text-based CV.");
  if (blocks.length > limits.blocks)
    fail("This DOCX has too many separate text sections. Export a simpler CV.");
  return { format: "DOCX", pages: null, blocks, warnings: [] };
}
try {
  parentPort.postMessage({ result: format === "PDF" ? await pdf() : docx() });
} catch (error) {
  // Only our fixed validation messages may cross the worker boundary.
  const message = error instanceof Error ? error.message : "";
  const safe =
    /^(Use a CV|The CV has|No readable text|This DOCX|This is not a valid DOCX|Macro-enabled|The DOCX contains)/.test(
      message,
    );
  parentPort.postMessage({
    error: safe
      ? message
      : "Could not read this CV. It may be damaged or password-protected. Export an unlocked PDF or DOCX and try again.",
  });
}
