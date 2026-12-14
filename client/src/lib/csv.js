// CSV report of a send. Cells that start with = + - @ would be executed as formulas when the file is opened in
// Excel (CSV injection), so they get a leading apostrophe. (Covered by the server's security tests.)
const q = (v) => `"${String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;

export function reportCsv(job) {
  const lines = ['email,status,error', ...job.results.map((r) => [q(r.email), q(r.status), q(r.error)].join(','))];
  return lines.join('\n');
}
