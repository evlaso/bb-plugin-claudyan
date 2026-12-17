#!/usr/bin/env node
/**
 * Builds themes/claudyan.css from ordered modular sources in src/theme/*.css.
 *
 * Strips comments and redundant whitespace while preserving quoted strings,
 * data: URLs, calc() expressions, and selectors verbatim. Enforces BB's
 * 256,000-byte customCss limit.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC_DIR = path.join(ROOT, "src", "theme");
const OUT_FILE = path.join(ROOT, "themes", "claudyan.css");
const BB_THEME_MAX_BYTES = 256_000;

function minifyCss(css) {
  const tokens = [];
  const n = css.length;
  let i = 0;

  while (i < n) {
    const ch = css[i];

    // Comments
    if (ch === "/" && css[i + 1] === "*") {
      const end = css.indexOf("*/", i + 2);
      if (end === -1) throw new Error("Unterminated CSS comment");
      i = end + 2;
      tokens.push({ type: "ws", text: " " });
      continue;
    }

    // Quoted strings ("..." or '...')
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let j = i + 1;
      while (j < n) {
        if (css[j] === "\\") {
          j += 2;
          continue;
        }
        if (css[j] === quote) {
          j++;
          break;
        }
        j++;
      }
      tokens.push({ type: "raw", text: css.slice(i, j) });
      i = j;
      continue;
    }

    // url(...) — preserve verbatim if unquoted
    if (
      (ch === "u" || ch === "U") &&
      css.slice(i, i + 4).toLowerCase() === "url("
    ) {
      let j = i + 4;
      while (j < n && /\s/.test(css[j])) j++;
      if (css[j] !== '"' && css[j] !== "'") {
        let end = j;
        while (end < n && css[end] !== ")") {
          if (css[end] === "\\") end += 2;
          else end++;
        }
        const rawUrl = css.slice(j, end).trim();
        tokens.push({ type: "raw", text: `url(${rawUrl})` });
        i = end + 1;
        continue;
      }
    }

    // Whitespace
    if (/\s/.test(ch)) {
      let j = i + 1;
      while (j < n && /\s/.test(css[j])) j++;
      tokens.push({ type: "ws", text: " " });
      i = j;
      continue;
    }

    // Punctuation
    if ("{};,>~".includes(ch)) {
      tokens.push({ type: "punct", text: ch });
      i++;
      continue;
    }
    if (ch === ":") {
      tokens.push({ type: "colon", text: ":" });
      i++;
      continue;
    }

    // Plain code chunk
    let j = i + 1;
    while (
      j < n &&
      !/[\s"'/;{},>~:]/.test(css[j]) &&
      !(css[j] === "u" && css.slice(j, j + 4).toLowerCase() === "url(") &&
      !(css[j] === "U" && css.slice(j, j + 4).toLowerCase() === "url(")
    ) {
      if (css[j] === "\\" && j + 1 < n) j += 2;
      else j++;
    }
    tokens.push({ type: "code", text: css.slice(i, j) });
    i = j;
  }

  // Collapse adjacent whitespace
  const compact = [];
  for (const t of tokens) {
    if (t.type === "ws") {
      if (compact.length === 0 || compact[compact.length - 1].type === "ws") continue;
    }
    compact.push(t);
  }

  // Drop unnecessary whitespace around punctuation and after colons,
  // and drop trailing semicolons immediately before "}".
  let out = "";
  let braceDepth = 0;
  let parenDepth = 0;

  for (let k = 0; k < compact.length; k++) {
    const cur = compact[k];
    const prev = compact[k - 1];
    const next = compact[k + 1];

    if (cur.type === "ws") {
      // Drop ws adjacent to { } ; , > ~
      if (prev && prev.type === "punct") continue;
      if (next && next.type === "punct") continue;
      // Drop ws right after ":" (property: value -> property:value; never breaks selectors)
      if (prev && prev.type === "colon") continue;
      // Drop ws right before ")" or right after "("
      if (prev && prev.type === "code" && prev.text.endsWith("(")) continue;
      if (next && next.type === "code" && next.text.startsWith(")")) continue;
      out += " ";
      continue;
    }

    if (cur.type === "punct") {
      // Drop redundant ";" right before "}" (ignoring whitespace between them)
      if (cur.text === ";") {
        let look = k + 1;
        while (look < compact.length && compact[look].type === "ws") look++;
        if (compact[look] && compact[look].type === "punct" && compact[look].text === "}") {
          continue;
        }
      }
      if (cur.text === "{") braceDepth++;
      if (cur.text === "}") braceDepth--;
      out += cur.text;
      // Put a newline after top-level closing braces & @import for clean git diffs
      if ((cur.text === "}" && braceDepth === 0) || (cur.text === ";" && braceDepth === 0)) {
        out += "\n";
      }
      continue;
    }

    if (cur.type === "code") {
      for (const c of cur.text) {
        if (c === "(") parenDepth++;
        else if (c === ")") parenDepth--;
      }
    }

    out += cur.text;
  }

  if (braceDepth !== 0) {
    throw new Error(`Unbalanced braces after minification: depth=${braceDepth}`);
  }
  if (parenDepth !== 0) {
    throw new Error(`Unbalanced parentheses after minification: depth=${parenDepth}`);
  }

  return out.trimEnd() + "\n";
}

const files = fs
  .readdirSync(SRC_DIR)
  .filter((f) => f.endsWith(".css"))
  .sort();

if (files.length === 0) {
  throw new Error(`No CSS source files found in ${SRC_DIR}`);
}

const rawParts = files.map((f) => fs.readFileSync(path.join(SRC_DIR, f), "utf8"));
const rawTotal = rawParts.reduce((sum, s) => sum + Buffer.byteLength(s, "utf8"), 0);
const combined = rawParts.join("\n");
const built = minifyCss(combined);
const outBytes = Buffer.byteLength(built, "utf8");

if (outBytes > BB_THEME_MAX_BYTES) {
  console.error(
    `ERROR: themes/claudyan.css is ${outBytes.toLocaleString()} bytes, exceeding BB's ${BB_THEME_MAX_BYTES.toLocaleString()}-byte customCss limit!`
  );
  process.exit(1);
}

fs.writeFileSync(OUT_FILE, built, "utf8");
const saved = rawTotal - outBytes;
const free = BB_THEME_MAX_BYTES - outBytes;
console.log(
  `Built themes/claudyan.css from ${files.length} modules: ` +
    `${rawTotal.toLocaleString()} B -> ${outBytes.toLocaleString()} B ` +
    `(-${saved.toLocaleString()} B, ${free.toLocaleString()} B headroom under ${BB_THEME_MAX_BYTES.toLocaleString()} B limit)`
);
