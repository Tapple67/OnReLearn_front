
import { getSummaryLines } from "./summaryContent.js";
import { SummaryBulletItem } from "./SummaryBulletItem.jsx";
import { SummaryHighlightedText } from "./SummaryHighlightedText.jsx";
import styles from "./SummaryContent.module.css";


/** 정규화된 요약 줄을 제목·목록·문단 구조로 구분해 읽기 좋은 본문으로 렌더링한다. */
export default function SummaryContent({ content }) {
  const lines = getSummaryLines(content);

  return (
    <article className={styles.article}>
      <div className={styles.content}>
        {lines.map(({ line, depth }, lineIndex) => {
          const indentation = { "--summary-depth": depth };
          const note = line.match(/^> (학습 메모|내 메모|추가 설명) · (.*)$/);
          if (note) {
            return (
              <aside key={lineIndex} className={styles.studyNote} style={indentation} aria-label={note[1]}>
                <strong>{note[1] === "추가 설명" ? "추가 설명 · PDF 발췌" : note[1]}</strong>
                <p><SummaryHighlightedText text={note[2]} /></p>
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
            const title = line.replace(/^##\s+/, "");
            return (
              <h3 key={lineIndex} className={styles.sectionHeading}>
                <SummaryHighlightedText text={title} />
              </h3>
            );
          }

          if (line.startsWith("### ")) {
            const title = line.replace(/^###\s+/, "");
            return (
              <h4 key={lineIndex} className={styles.subsectionHeading}>
                <SummaryHighlightedText text={title} />
              </h4>
            );
          }

          if (/^[-*]\s+/.test(line)) {
            const item = line.replace(/^[-*]\s+/, "");
            return (
              <div key={lineIndex} className={styles.indentedItem} style={indentation}>
                <SummaryBulletItem item={item} />
              </div>
            );
          }

          const orderedMatch = line.match(/^((?:\d+|[a-z]|[ivx]+)[.)])\s+(.+)$/i);
          if (orderedMatch) {
            return (
              <div key={lineIndex} className={styles.orderedItem} style={indentation}>
                <span className={styles.orderedMarker}>{orderedMatch[1]}</span>
                <span>
                  <SummaryHighlightedText text={orderedMatch[2]} />
                </span>
              </div>
            );
          }

          return (
            <p key={lineIndex} className={styles.paragraph} style={indentation}>
              <SummaryHighlightedText text={line} />
            </p>
          );
        })}
      </div>
    </article>
  );
}
