type JsonObject = Record<string, any>;
const object = (value: unknown): JsonObject => value && typeof value === 'object' && !Array.isArray(value) ? value as JsonObject : {};

export function providerPdfUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname === 'report.verifyal.com' && !url.port && !url.username && !url.password && /^\/storage\/[^/]+\.pdf$/i.test(url.pathname) ? url.href : null;
  } catch { return null; }
}

export function inspectDtcResult(raw: unknown, httpOk: boolean) {
  const root = object(raw);
  const data = object(root.data);
  const report = object(data.report_response ?? root.provider_response);
  const assets = object(object(report.response).GetCustomerAssetsResponse ?? object(root.response).GetCustomerAssetsResponse ?? root.GetCustomerAssetsResponse);
  const pdf = object(root.pdf_response ?? data.pdf_response);
  const success = httpOk && (report.success === true || root.success === true) && assets.ResponseStatus === 'Success';
  return {
    success,
    businessStatus: typeof assets.ResponseStatus === 'string' ? assets.ResponseStatus : null,
    transactionId: typeof data.transaction_uuid === 'string' ? data.transaction_uuid : typeof root.transaction_uuid === 'string' ? root.transaction_uuid : null,
    pdfUrl: pdf.generated === true && pdf.status === true ? providerPdfUrl(pdf.report_url) : null,
  };
}
