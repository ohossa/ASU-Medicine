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
            className="rounded-[3px] px-0.5 bg-amber-200/75 text-amber-950 dark:bg-amber-500/20 dark:text-amber-400 font-medium"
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

const renderLeaf = (text: string, key: string, query?: string) => (
  <span key={key}>{query ? <HighlightText text={text} query={query} /> : text}</span>
);

/**
 * Inline markdown tokenizer supporting ***bold+italic***, **bold** (including nested *italic*),
 * and *italic* without leaving raw asterisks behind or breaking on medical species names.
 */
const parseInline = (input: string, query: string | undefined, prefix: string): React.ReactNode[] => {
  const nodes: React.ReactNode[] = [];
  let i = 0;
  let plain = "";
  let tokIdx = 0;

  const flushPlain = () => {
    if (plain) {
      nodes.push(renderLeaf(plain, `${prefix}t${tokIdx++}`, query));
      plain = "";
    }
  };

  while (i < input.length) {
    // ***bold italic***
    if (input.startsWith("***", i)) {
      const end = input.indexOf("***", i + 3);
      if (end > i + 3 && !/\s/.test(input[i + 3]) && !/\s/.test(input[end - 1])) {
        flushPlain();
        const inner = input.slice(i + 3, end);
        nodes.push(
          <strong className="font-bold text-gray-900 dark:text-white" key={`${prefix}bi${tokIdx++}`}>
            <em>{parseInline(inner, query, `${prefix}bi${tokIdx}-`)}</em>
          </strong>
        );
        i = end + 3;
        continue;
      }
    }

    // **bold** (may contain nested *italic*)
    if (input.startsWith("**", i)) {
      const end = input.indexOf("**", i + 2);
      if (end > i + 2 && !/\s/.test(input[i + 2]) && !/\s/.test(input[end - 1])) {
        flushPlain();
        const inner = input.slice(i + 2, end);
        nodes.push(
          <strong className="font-bold text-gray-900 dark:text-white" key={`${prefix}b${tokIdx++}`}>
            {parseInline(inner, query, `${prefix}b${tokIdx}-`)}
          </strong>
        );
        i = end + 2;
        continue;
      }
    }

    // *italic* (skip whitespace-padded '*' so math/bullets stay literal)
    if (input[i] === "*" && input[i + 1] !== "*" && i + 1 < input.length && !/\s/.test(input[i + 1])) {
      let end = i + 1;
      while (end < input.length) {
        if (input[end] === "*" && input[end + 1] !== "*" && input[end - 1] !== "*") {
          break;
        }
        end++;
      }
      if (end < input.length && end > i + 1 && !/\s/.test(input[end - 1])) {
        flushPlain();
        const inner = input.slice(i + 1, end);
        nodes.push(
          <em className="italic" key={`${prefix}i${tokIdx++}`}>
            {parseInline(inner, query, `${prefix}i${tokIdx}-`)}
          </em>
        );
        i = end + 1;
        continue;
      }
    }

    plain += input[i++];
  }

  flushPlain();
  return nodes;
};

export const renderTextWithFormatting = (text: string, query?: string) => {
  if (!text) return null;
  return parseInline(text, query, "");
};

const TABLE_DIVIDER_RE = /^\|(?:\s*:?-{2,}:?\s*\|)+$/;
const INDENT_CLASSES = ["pl-1.5", "pl-6", "pl-10", "pl-14"];

export const FormattedAnswer: React.FC<FormattedAnswerProps> = ({ text, query }) => {
  if (!text) return null;

  const lines = text.split(/\r?\n/);
  const blocks: { type: "text" | "table"; content: string[] }[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    const isTableLine = trimmed.startsWith("|") && trimmed.endsWith("|") && trimmed.length > 2;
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

          const hasDivider = Boolean(rawRows[1] && TABLE_DIVIDER_RE.test(rawRows[1].trim()));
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
                <tbody className="divide-y divide-gray-100 dark:divide-white/[0.05] bg-white/40 dark:bg-neutral-900/10">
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
                if (!trimmed) return null;

                const leadingSpaces = line.match(/^ */)?.[0].length ?? 0;
                const indentTier = Math.min(Math.floor(leadingSpaces / 2), INDENT_CLASSES.length - 1);
                const indentClass = INDENT_CLASSES[indentTier];

                const bulletMatch = trimmed.match(/^(?:[•\-*])\s+(.*)$/);
                if (bulletMatch) {
                  return (
                    <div key={lineIdx} className={`flex items-start gap-2.5 ${indentClass} py-0.5`}>
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                      <div className="text-gray-700 dark:text-neutral-300 text-[14px] leading-relaxed">
                        {renderTextWithFormatting(bulletMatch[1], query)}
                      </div>
                    </div>
                  );
                }

                const numMatch = trimmed.match(/^(\d+[.)])\s+(.*)$/);
                if (numMatch) {
                  return (
                    <div key={lineIdx} className={`flex items-start gap-2 ${indentClass} py-0.5`}>
                      <span className="shrink-0 min-w-[1.25rem] font-semibold text-gray-700 dark:text-neutral-200 text-[14px] leading-relaxed">
                        {numMatch[1]}
                      </span>
                      <div className="text-gray-700 dark:text-neutral-300 text-[14px] leading-relaxed">
                        {renderTextWithFormatting(numMatch[2], query)}
                      </div>
                    </div>
                  );
                }

                return (
                  <p
                    key={lineIdx}
                    className={`text-gray-700 dark:text-neutral-300 text-[14px] leading-relaxed whitespace-pre-wrap ${indentTier > 0 ? indentClass : ""}`}
                  >
                    {renderTextWithFormatting(trimmed, query)}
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
