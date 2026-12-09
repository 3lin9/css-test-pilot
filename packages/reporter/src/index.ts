export { renderHtml, writeReports } from './report'
export type { ReportCase, ReportData, ReportFailureEntry, WrittenReports } from './report'
export {
  buildSummaryData,
  renderSummaryHtml,
  writeSummaryReport,
} from './summary-report'
export type {
  SummaryCase,
  SummaryReportData,
  SummaryRunInput,
  SummaryRunPoint,
} from './summary-report'
export { classifyFromCode, classifyFailure, categoryLabel, FAILURE_CATEGORIES } from './classify'
export type { FailureCategory } from './classify'
export {
  buildNativeRunSummary,
  parseNativeCaseHeader,
  readNativeCaseHeader,
  type NativeCaseHeader,
  type NativeIngestInput,
} from './native-ingest'
export { escapeHtml } from './escape-html'
export { PERSPECTIVE_LABELS, perspectiveLabel } from './perspective'
export { buildJunitXml, escapeXml } from './junit'
export { collectHistory } from './history'
export type { HistoryPoint } from './history'
export { diffLines, extractAssertionDiff, renderAssertionDiffHtml } from './diff'
export type { AssertionDiff, DiffLine } from './diff'
export { toSummaryView } from './summary'
export type { ReportSummaryView } from './summary'
