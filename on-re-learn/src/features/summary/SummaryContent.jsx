
import { getSummaryLines, getSummaryTables, headingParts, isDetailLine, isSubPoint, parseStudyNote } from "./summaryContent.js";
import { SummaryBulletItem } from "./SummaryBulletItem.jsx";
import { SummaryHighlightedText } from "./SummaryHighlightedText.jsx";
import styles from "./SummaryContent.module.css";


/** 정규화된 요약 줄을 제목·목록·문단 구조로 구분해 읽기 좋은 본문으로 렌더링한다. */
export default function SummaryContent({ content, pageLink, brief = false }) {
  const lines = getSummaryLines(content);
  const tables = getSummaryTables(lines);
  const tableRows = new Set();
  tables.forEach(({ end }, start) => {
    for (let index = start + 1; index <= end; index += 1) tableRows.add(index);
  });

  return (
    <article className={styles.article}>
      <div className={styles.content}>
        {lines.map(({ line, depth }, lineIndex) => {
          if (tableRows.has(lineIndex) || (brief && isDetailLine(line))) return null;
          const indentation = { "--summary-depth": depth };
          const table = tables.get(lineIndex);
          if (table) {
            return (
              <div key={lineIndex} className={styles.tableWrap} style={indentation}>
                <table className={styles.table}>
                  <thead>
                    <tr>{table.headers.map((header, index) => <th key={index} scope="col">{header}</th>)}</tr>
                  </thead>
                  <tbody>
                    {table.rows.map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        {row.map((cell, index) => <td key={index}><SummaryHighlightedText text={cell} pageLink={pageLink} /></td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }
          const headingId = `summary-${lineIndex}`;
          const note = parseStudyNote(line);
          if (note) {
            return (
              <aside key={lineIndex} className={`${styles.studyNote} ${styles[note.kind]}`} style={indentation} aria-label={note.label}>
                <strong>{note.label}</strong>
                <p><SummaryHighlightedText text={note.text} pageLink={pageLink} /></p>
              </aside>
            );
          }

          if (line.startsWith("# ")) {
            return (
              <h2 key={lineIndex} className={styles.mainHeading}>
                <SummaryHighlightedText text={line.replace(/^#\s+/, "")} />
              </h2>
            );
          }

          if (line.startsWith("## ")) {
            const { title, pages } = headingParts(line.replace(/^##\s+/, ""));
            return (
              <h3 key={lineIndex} id={headingId} className={styles.sectionHeading}>
                <SummaryHighlightedText text={title} />
                {pages && <span className={styles.headingPages}>{pages}</span>}
              </h3>
            );
          }

          if (line.startsWith("### ")) {
            const title = line.replace(/^###\s+/, "");
            return (
              <h4 key={lineIndex} id={headingId} className={styles.subsectionHeading}>
                <SummaryHighlightedText text={title} />
              </h4>
            );
          }

          if (/^[-*]\s+/.test(line)) {
            const item = line.replace(/^[-*]\s+/, "");
            return (
              <div key={lineIndex} className={styles.indentedItem} style={indentation}>
                <SummaryBulletItem item={item} pageLink={pageLink} />
              </div>
            );
          }

          const orderedMatch = line.match(/^((?:\d+|[a-z]|[ivx]+)[.)])\s+(.+)$/i);
          if (orderedMatch) {
            return (
              <div key={lineIndex} className={`${styles.orderedItem} ${isSubPoint(orderedMatch[1]) ? styles.subPoint : ""}`} style={indentation}>
                <span className={styles.orderedMarker}>{orderedMatch[1]}</span>
                <span>
                  <SummaryHighlightedText text={orderedMatch[2]} pageLink={pageLink} />
                </span>
              </div>
            );
          }

          return (
            <p key={lineIndex} className={styles.paragraph} style={indentation}>
              <SummaryHighlightedText text={line} pageLink={pageLink} />
            </p>
          );
        })}
      </div>
    </article>
  );
}
