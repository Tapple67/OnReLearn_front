// * Labels keep source excerpts, the learner's memos and AI-written explanations visibly apart.
const STUDY_NOTES = {
  "학습 메모": { kind: "memo", label: "학습 메모" },
  "내 메모": { kind: "memo", label: "내 메모" },
  "추가 설명": { kind: "source", label: "추가 설명 · PDF 발췌" },
  "쉽게 풀어보면": { kind: "ai", label: "쉽게 풀어보면 · AI 설명" },
};

export function parseStudyNote(line) {
  const match = line.match(/^> (학습 메모|내 메모|추가 설명|쉽게 풀어보면) · (.*)$/);
  return match ? { ...STUDY_NOTES[match[1]], text: match[2] } : null;
}

export function isMemoSummarySection(title) {
  return title.includes("메모") || title.includes("사용자");
}

export function isStudySummarySection(title) {
  return (
    title.includes("학습") ||
    title.includes("퀴즈") ||
    title.includes("시험") ||
    title.includes("출제") ||
    title.includes("복습") ||
    title.includes("쉽게") ||
    title.includes("헷갈")
  );
}

export function formatTopicChip(topic) {
  return topic.replace(/^\d+[.)]\s*/, "").trim();
}

export function getSummaryTopics(content) {
  const lines = content
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const topLevelTopics = lines
    .filter((line) => line.startsWith("## "))
    .map((line) => line.replace(/^##\s+/, ""))
    .filter((title) => title !== "학습 목표" && title !== "원문에서 확인할 쪽");

  const fallbackTopics = lines
    .filter((line) => line.startsWith("### "))
    .map((line) => line.replace(/^###\s+/, ""))
    .filter(
      (title) =>
        !isMemoSummarySection(title) && !isStudySummarySection(title),
    );

  const seen = new Set();
  return (topLevelTopics.length > 0 ? topLevelTopics : fallbackTopics)
    .filter((topic) => {
      const displayTopic = formatTopicChip(topic);
      if (!displayTopic || seen.has(displayTopic)) return false;
      seen.add(displayTopic);
      return true;
    })
    .slice(0, 8);
}

export function getSummaryLines(content) {
  let subsection = "";
  return content
    .split("\n")
    .map((raw) => {
      const leading = raw.match(/^[ \t]*/)[0].replaceAll("\t", "  ");
      const line = raw.trim().replace(/[❑❒⚫●▪◦■□]\uFE0F?/gu, " ").replace(/[ \t]{2,}/g, " ").trim();
      return { line, indent: Math.min(2, Math.floor(leading.length / 2)) };
    })
    .filter(({ line }) => line)
    .map(({ line, indent }) => {
      if (line.startsWith("# ")) subsection = "";

      if (line.startsWith("## ")) {
        const section = line.replace(/^##\s+/, "");
        subsection = /^\d+\./.test(section) ? "" : section;
      }

      if (line.startsWith("### ")) {
        subsection = line.replace(/^###\s+/, "");
      }

      return { line, depth: Math.min(3, (subsection ? 1 : 0) + indent) };
    });
}

const tableCells = (line) => line.slice(1, -1).split('|').map((cell) => cell.trim())

// * 표는 여러 줄이지만 제목 id가 줄 번호이므로 줄 목록은 그대로 두고 시작 줄 번호로 묶는다.
export function getSummaryTables(lines) {
  const isRow = (index) => index < lines.length && /^\|.*\|$/.test(lines[index].line)
  const tables = new Map()
  for (let start = 0; start < lines.length; start += 1) {
    if (!isRow(start)) continue
    let end = start
    while (isRow(end + 1)) end += 1
    const rows = lines.slice(start, end + 1).map(({ line }) => tableCells(line))
    if (rows.length >= 2 && rows.every((row) => row.length === rows[0].length)) {
      tables.set(start, { headers: rows[0], rows: rows.slice(1), end })
    }
    start = end
  }
  return tables
}

export function headingParts(heading) {
  const range = heading.match(/^(.*?)\s*·\s*([0-9]+(?:–[0-9]+)?쪽)$/)
  return range ? { title: range[1], pages: range[2] } : { title: heading, pages: '' }
}

export function isSubPoint(marker) {
  return !/^\d/.test(marker)
}

// * 핵심 보기는 저장된 글에서 줄을 숨길 뿐이라 추가 생성이 필요 없다. 메모와 쉬운 설명은 학습자가 요청한 내용이므로 남긴다.
export function isDetailLine(line) {
  return /^(?:[a-z]|[ivx]+)[.)]\s/i.test(line) || line.startsWith('> 추가 설명 · ')
}

// * 목차의 index는 getSummaryLines의 줄 번호이고, 본문 제목의 id와 같은 값을 쓴다.
export function getSummaryOutline(content) {
  const outline = []
  getSummaryLines(content).forEach(({ line }, index) => {
    const heading = line.match(/^(##|###)\s+(.+)$/)
    if (!heading) return
    outline.push({ index, level: heading[1].length - 1, ...headingParts(heading[2]) })
  })
  return outline
}

export function activeHeading(headings, viewportHeight, atBottom) {
  if (!headings.length) return null
  if (atBottom) return headings[headings.length - 1].id
  const passed = headings.filter(({ top }) => top <= viewportHeight * 0.3)
  return (passed.length ? passed[passed.length - 1] : headings[0]).id
}

const REVEAL_MARGIN = 48

// * 목차 영역 안에서만 움직인다. scrollIntoView는 모바일에서 본문까지 끌어올린다.
export function revealScrollTop({ itemTop, itemBottom, viewTop, viewBottom, scrollTop }) {
  if (itemTop < viewTop) return Math.max(0, scrollTop - (viewTop - itemTop) - REVEAL_MARGIN)
  if (itemBottom > viewBottom) return scrollTop + (itemBottom - viewBottom) + REVEAL_MARGIN
  return scrollTop
}

export function pageOfReference(reference) {
  const page = reference.match(/^\(?p\.\s*([0-9]+)/i)
  return page ? Number(page[1]) : null
}

export function recordHref({ subjectId, materialId, gradeId }, page) {
  if (!subjectId || !materialId || !page) return null
  return `/record?${new URLSearchParams({ subjectId, materialId, ...(gradeId ? { gradeId } : {}), page: String(page) })}`
}

export function parseKeywordDescription(item) {
  const boldMatch = item.match(/^\*\*([^*]+)\*\*:\s*(.+)$/);
  if (boldMatch) {
    return {
      keyword: boldMatch[1].trim(),
      description: boldMatch[2].trim(),
    };
  }

  const plainMatch = item.match(/^([^:：]{2,24})[:：]\s*(.+)$/);
  if (!plainMatch) return null;

  const keyword = plainMatch[1].trim();
  const description = plainMatch[2].trim();
  if (!keyword || !description) return null;
  if (/[.!?。]$/.test(keyword)) return null;

  return { keyword, description };
}

export function parseKeywordOnly(item) {
  const boldMatch = item.match(/^\*\*([^*]+)\*\*$/);
  if (boldMatch) return boldMatch[1].trim();

  const plainMatch = item.match(/^([^:：]{2,24})[:：]\s*$/);
  if (plainMatch) return plainMatch[1].trim();

  return null;
}
