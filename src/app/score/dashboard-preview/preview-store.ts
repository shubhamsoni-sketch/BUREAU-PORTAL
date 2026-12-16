export const previewStorageKey = 'credittrust-score-local-preview-reports-v3';

export type PreviewReport = {
  id: string;
  createdAt: string;
  score: number;
  requestId?: string;
};

export function readPreviewReports(): PreviewReport[] {
  try {
    const value = JSON.parse(localStorage.getItem(previewStorageKey) || '[]');
    if (!Array.isArray(value)) return [];
    return value.filter(
      (report): report is PreviewReport =>
        typeof report?.id === 'string' &&
        typeof report?.createdAt === 'string' &&
        typeof report?.score === 'number'
    );
  } catch {
    return [];
  }
}

export function addPreviewReport() {
  const report: PreviewReport = {
    id: `CT-LOCAL-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    createdAt: new Date().toISOString(),
    score: 691,
  };
  localStorage.setItem(previewStorageKey, JSON.stringify([report, ...readPreviewReports()].slice(0, 10)));
  return report;
}
