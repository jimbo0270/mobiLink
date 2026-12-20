// Minimal .xlsx reader: returns the rows of one sheet as arrays of text. No dependencies.
// An .xlsx file is a zip of XML files; this reads the zip directory, inflates the parts it needs,
// and resolves shared strings. Formulas give their cached value. Enough for a plain lookup table.
"use strict";
const fs = require("fs");
const zlib = require("zlib");

function unzip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("Not an .xlsx file (no zip directory found)");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const files = {};
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("Damaged .xlsx file (bad zip directory)");
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28), extraLen = buf.readUInt16LE(p + 30), commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nameLen);
    files[name] = () => {
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      const data = buf.subarray(start, start + size);
      if (method === 0) return data.toString("utf8");
      if (method === 8) return zlib.inflateRawSync(data).toString("utf8");
      throw new Error(`Unsupported zip compression in ${name}`);
    };
    p += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

function decode(s) {
  return s.replace(/&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-f]+);/gi, (_, e) => {
    const map = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };
    if (map[e.toLowerCase()]) return map[e.toLowerCase()];
    return String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
  });
}
// Text of all <t> elements inside a fragment (rich text is split into several runs).
function textOf(xml) {
  return decode([...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(""));
}
function colIndex(ref) {
  let n = 0;
  for (const ch of ref.replace(/\d+$/, "")) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

function sheetNames(files) {
  return [...files["xl/workbook.xml"]().matchAll(/<sheet\b[^>]*\bname="([^"]*)"/g)].map((m) => decode(m[1]));
}

function readSheet(file, sheetName) {
  const files = unzip(fs.readFileSync(file));
  if (!files["xl/workbook.xml"]) throw new Error("Not an .xlsx workbook");
  const wb = files["xl/workbook.xml"]();
  let rid = null;
  for (const m of wb.matchAll(/<sheet\b([^>]*)\/?>/g)) {
    const name = decode((m[1].match(/\bname="([^"]*)"/) || [])[1] || "");
    if (name === sheetName) rid = (m[1].match(/\br:id="([^"]*)"/) || [])[1];
  }
  if (!rid) throw new Error(`No sheet called "${sheetName}". Sheets: ${sheetNames(files).join(", ")}`);
  const rels = files["xl/_rels/workbook.xml.rels"]();
  const rel = [...rels.matchAll(/<Relationship\b([^>]*)\/?>/g)].map((m) => m[1]).find((a) => a.includes(`Id="${rid}"`));
  let target = (rel.match(/Target="([^"]*)"/) || [])[1];
  target = target.startsWith("/") ? target.slice(1) : "xl/" + target;
  const shared = files["xl/sharedStrings.xml"] ? [...files["xl/sharedStrings.xml"]().matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1])) : [];

  const rows = [];
  for (const r of files[target]().matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const row = [];
    for (const c of r[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1], body = c[2] || "";
      const ref = (attrs.match(/\br="([A-Z]+\d+)"/) || [])[1];
      const type = (attrs.match(/\bt="(\w+)"/) || [])[1];
      const v = (body.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
      let val = "";
      if (type === "s") val = shared[Number(v)] ?? "";
      else if (type === "inlineStr") val = textOf(body);
      else if (v !== undefined) val = decode(v);
      row[ref ? colIndex(ref) : row.length] = val;
    }
    rows.push(Array.from(row, (x) => x ?? ""));
  }
  return rows;
}

module.exports = { readSheet, unzip, sheetNames };
