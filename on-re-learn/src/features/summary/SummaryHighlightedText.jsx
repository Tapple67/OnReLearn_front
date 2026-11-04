import { Link } from "react-router";
import { pageOfReference } from "./summaryContent.js";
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
  pageLink,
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

        if (/^\[[0-9]+\]$/.test(part)) {
          return (
            <span key={index} className={styles.reference}>
              {part}
            </span>
          );
        }

        if (
          /^\(p\.\s*[0-9]+(?:\s*[-~]\s*[0-9]+)?\)$/i.test(part) ||
          /^p\.\s*[0-9]+(?:\s*[-~]\s*[0-9]+)?$/i.test(part)
        ) {
          // * 페이지 칩은 근거 확인 수단이다. 과목을 모르면 이동 없이 표시만 한다.
          const label = part.replace(/^\(|\)$/g, "").replace(/\s+/g, "");
          const href = pageLink?.(pageOfReference(part));
          return href ? (
            <Link key={index} className={styles.chip} to={href} aria-label={`${pageOfReference(part)}쪽 원문 보기`}>
              {label}
            </Link>
          ) : (
            <span key={index} className={styles.chip}>
              {label}
            </span>
          );
        }

        return part;
      })}
    </>
  );
}
