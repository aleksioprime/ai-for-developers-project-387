export type Finding = {
  key: string;
  page: string;
  rule: string;
  selector: string;
  impact: string;
  help: string;
};
export function marker(key: string) {
  return `<!-- calendar-audit:${encodeURIComponent(key)} -->`;
}
type Ticket = { body: string | null; pull_request?: unknown };
export function newFindings(report: Finding[], existing: Ticket[]) {
  const seen = new Set<string>();
  return report.filter((f) => {
    if (seen.has(f.key)) return false;
    seen.add(f.key);
    return !existing.some((ticket) => !ticket.pull_request && ticket.body?.includes(marker(f.key)));
  });
}
