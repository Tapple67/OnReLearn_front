import styles from "./SummaryHighlightedText.module.css";


const HIGHLIGHT_PATTERN_PARTS = [
  "\\*\\*[^*]+\\*\\*",
  "\\[[0-9]+\\]",
  "\\(p\\.\\s*[0-9]+(?:\\s*[-~]\\s*[0-9]+)?\\)",
  "p\\.\\s*[0-9]+(?:\\s*[-~]\\s*[0-9]+)?",
];

const HIGHLIGHT_PATTERN = new RegExp(
  `(${HIGHLIGHT_PATTERN_PARTS.join("|")})`,
  "gi",
);

export function SummaryHighlightedText({
  text,
}) {
  const parts = text.split(HIGHLIGHT_PATTERN).filter(Boolean);

  return (
    <>
      {parts.map((part, index) => {
        if (/^\*\*[^*]+\*\*$/.test(part)) {
          return (
            <strong key={index} className={styles.strong}>
              {part.replace(/^\*\*|\*\*$/g, "")}
            </strong>
          );
        }

        if (
          /^\[[0-9]+\]$/.test(part) ||
          /^\(p\.\s*[0-9]+(?:\s*[-~]\s*[0-9]+)?\)$/i.test(part) ||
          /^p\.\s*[0-9]+(?:\s*[-~]\s*[0-9]+)?$/i.test(part)
        ) {
          return (
            <span key={index} className={styles.reference}>
              {part}
            </span>
          );
        }

        return part;
      })}
    </>
  );
}
