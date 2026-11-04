import {
  parseKeywordDescription,
  parseKeywordOnly,
} from "./summaryContent.js";
import { SummaryHighlightedText } from "./SummaryHighlightedText.jsx";
import styles from "./SummaryBulletItem.module.css";


export function SummaryBulletItem({ item }) {
  const keywordDescription = parseKeywordDescription(item);
  const keywordOnly = parseKeywordOnly(item);

  if (keywordDescription) {
    return (
      <div className={styles.keywordDescription}>
        <div className={styles.keyword}>
          <SummaryHighlightedText text={keywordDescription.keyword} />
        </div>
        <div className={styles.description}>
          <SummaryHighlightedText text={keywordDescription.description} />
        </div>
      </div>
    );
  }

  if (keywordOnly) {
    return (
      <div className={styles.keywordOnly}>
        <div className={styles.keywordOnlyText}>
          <SummaryHighlightedText text={keywordOnly} />
        </div>
      </div>
    );
  }

  return (
    <div className={styles.bullet}>
      <span className={styles.bulletMarker} />
      <span>
        <SummaryHighlightedText text={item} />
      </span>
    </div>
  );
}
