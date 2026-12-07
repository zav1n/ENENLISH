export interface CourseLevelMeta {
  level: '初级' | '中级' | '高级';
  label: string;
  wordRangeLabel: string;
  detailHint: string;
  badgeClass: string;
  darkBadgeClass: string;
}

export function getCourseLevelMeta(rawLevel?: string): CourseLevelMeta {
  const level = (rawLevel || '初级').trim();
  if (level === '中级') {
    return {
      level: '中级',
      label: '中级',
      wordRangeLabel: '4–8 词/句',
      detailHint: '每句 4–8 个英文单词，适合进阶日常与职场沟通',
      badgeClass: 'bg-cyan-50 text-cyan-700 border border-cyan-200/80',
      darkBadgeClass: 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30',
    };
  }
  if (level === '高级') {
    return {
      level: '高级',
      label: '高级',
      wordRangeLabel: '≥8 词长句',
      detailHint: '完整地道长句，最低 8 个英文单词起',
      badgeClass: 'bg-blue-50 text-blue-700 border border-blue-200/80',
      darkBadgeClass: 'bg-blue-500/15 text-blue-300 border border-blue-500/30',
    };
  }
  return {
    level: '初级',
    label: '初级',
    wordRangeLabel: '2–5 词/句',
    detailHint: '每句 2–5 个英文单词，短平快高频开口表达',
    badgeClass: 'bg-emerald-50 text-emerald-600 border border-emerald-200/80',
    darkBadgeClass: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
  };
}
