import React from "react";

interface FormattedAnswerProps {
  text: string;
  query?: string;
}

const HighlightText: React.FC<{ text: string; query: string }> = ({ text, query }) => {
  if (!query.trim()) return <>{text}</>;
  const safe = query.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${safe})`, "ig"));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === query.trim().toLowerCase() ? (
          <mark
            key={i}
            className="rounded-[3px] px-0.5 bg-amber-500/25 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400 font-medium"
          >
            {part}
          </mark>
        ) : (
          part
        )
      )}
    </>
  );
};

const isSpace = (ch: string | undefined) => ch === undefined || /\s/.test(ch);
const isPunct = (ch: string | undefined) => ch !== undefined && /[\p{P}\p{S}]/u.test(ch);

const isLeftFlanking = (input: string, start: number, len: number) => {
  const prev = start > 0 ? input[start - 1] : undefined;
  const next = input[start + len];
  if (isSpace(next)) return false;
  return !isPunct(next) || isSpace(prev) || isPunct(prev);
};

const isRightFlanking = (input: string, end: number, len: number) => {
  const prev = end > 0 ? input[end - 1] : undefined;
  const next = input[end + len];
  if (isSpace(prev)) return false;
  return !isPunct(prev) || isSpace(next) || isPunct(next);
};

const findClosingDelim = (input: string, from: number, len: number) => {
  let j = from;
  while (j <= input.length - len) {
    if (input[j] === "*") {
      let runEnd = j;
      while (runEnd < input.length && input[runEnd] === "*") runEnd++;
      if (runEnd - j === len && isRightFlanking(input, j, len)) return j;
      j = runEnd;
    } else {
      j++;
    }
  }
  return -1;
};

const parseInline = (input: string, query: string | undefined, prefix: string): React.ReactNode[] => {
  const nodes: React.ReactNode[] = [];
  let i = 0;
  let tokIdx = 0;

  while (i < input.length) {
    if (input[i] === "*") {
      let runEnd = i;
      while (runEnd < input.length && input[runEnd] === "*") runEnd++;
      const runLen = runEnd - i;

      if ((runLen === 3 || runLen === 2 || runLen === 1) && isLeftFlanking(input, i, runLen)) {
        const end = findClosingDelim(input, i + runLen, runLen);
        if (end > i + runLen) {
          const inner = input.slice(i + runLen, end);
          const key = `${prefix}f${tokIdx++}`;
          const children = parseInline(inner, query, `${key}-`);
          if (runLen === 3) {
            nodes.push(
              <strong className="font-bold text-gray-900 dark:text-white" key={key}>
                <em className="italic">{children}</em>
              </strong>
            );
          } else if (runLen === 2) {
            nodes.push(
              <strong className="font-bold text-gray-900 dark:text-white" key={key}>
                {children}
              </strong>
            );
          } else {
            nodes.push(
              <em className="italic" key={key}>
                {children}
              </em>
            );
          }
          i = end + runLen;
          continue;
        }
      }

      const raw = input.slice(i, runEnd);
      nodes.push(
        <span key={`${prefix}t${tokIdx++}`}>
          {query ? <HighlightText text={raw} query={query} /> : raw}
        </span>
      );
      i = runEnd;
      continue;
    }

    const nextStar = input.indexOf("*", i);
    const chunk = nextStar === -1 ? input.slice(i) : input.slice(i, nextStar);
    nodes.push(
      <span key={`${prefix}t${tokIdx++}`}>
        {query ? <HighlightText text={chunk} query={query} /> : chunk}
      </span>
    );
    i = nextStar === -1 ? input.length : nextStar;
  }

  return nodes;
};

export const renderTextWithFormatting = (text: string, query?: string) => {
  if (!text) return null;
  return parseInline(text, query, "");
};

export const FormattedAnswer: React.FC<FormattedAnswerProps> = ({ text, query }) => {
  if (!text) return null;

  const lines = text.split(/\r?\n/);
  const blocks: { type: "text" | "table"; content: string[] }[] = [];

  for (const line of lines) {
    const isTableLine = line.trim().startsWith("|") && line.trim().endsWith("|");
    if (isTableLine) {
      if (blocks.length > 0 && blocks[blocks.length - 1].type === "table") {
        blocks[blocks.length - 1].content.push(line);
      } else {
        blocks.push({ type: "table", content: [line] });
      }
    } else {
      if (blocks.length > 0 && blocks[blocks.length - 1].type === "text") {
        blocks[blocks.length - 1].content.push(line);
      } else {
        blocks.push({ type: "text", content: [line] });
      }
    }
  }

  return (
    <div className="space-y-4">
      {blocks.map((block, blockIdx) => {
        if (block.type === "table") {
          const rawRows = block.content;
          if (rawRows.length === 0) return null;

          const headerLine = rawRows[0];
          const headers = headerLine
            .split("|")
            .map((s) => s.trim())
            .filter((_, idx, arr) => idx > 0 && idx < arr.length - 1);

          const hasDivider = rawRows[1] && rawRows[1].includes("---");
          const dataStartIndex = hasDivider ? 2 : 1;

          const dataRows = rawRows.slice(dataStartIndex).map((rowStr) => {
            return rowStr
              .split("|")
              .map((s) => s.trim())
              .filter((_, idx, arr) => idx > 0 && idx < arr.length - 1);
          });

          return (
            <div key={blockIdx} className="my-4 overflow-x-auto rounded-2xl border border-gray-200/80 dark:border-white/[0.08] shadow-sm">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-white/[0.08] border-collapse">
                <thead className="bg-gray-50/75 dark:bg-white/[0.02]">
                  <tr>
                    {headers.map((h, hIdx) => (
                      <th
                        key={hIdx}
                        className="px-4 py-3 text-start text-xs font-bold text-gray-500 dark:text-neutral-400 uppercase tracking-wider border-b border-gray-200 dark:border-white/[0.08]"
                      >
                        {renderTextWithFormatting(h, query)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-150 dark:divide-white/[0.05] bg-white/40 dark:bg-neutral-900/10">
                  {dataRows.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-gray-50/40 dark:hover:bg-white/[0.01] transition-colors">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-4 py-2.5 text-sm text-gray-700 dark:text-neutral-300 align-top">
                          {renderTextWithFormatting(cell, query)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        } else {
          const textLines = block.content;
          return (
            <div key={blockIdx} className="space-y-2">
              {textLines.map((line, lineIdx) => {
                const trimmed = line.trim();
                // Check if it is a list item starting with a bullet
                if (trimmed.startsWith("•") || trimmed.startsWith("-")) {
                  const content = trimmed.substring(1).trim();
                  return (
                    <div key={lineIdx} className="flex items-start gap-2.5 pl-1.5 py-0.5">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                      <div className="text-gray-700 dark:text-neutral-300 text-[14px] leading-relaxed">
                        {renderTextWithFormatting(content, query)}
                      </div>
                    </div>
                  );
                }
                return (
                  <p key={lineIdx} className="text-gray-700 dark:text-neutral-300 text-[14px] leading-relaxed whitespace-pre-wrap">
                    {renderTextWithFormatting(line, query)}
                  </p>
                );
              })}
            </div>
          );
        }
      })}
    </div>
  );
};
