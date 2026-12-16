type Row = Record<string, unknown>;

const object = (value: unknown): Row => value && typeof value === 'object' && !Array.isArray(value) ? value as Row : {};
const list = (value: unknown): Row[] => Array.isArray(value) ? value.map(object) : Object.keys(object(value)).length ? [object(value)] : [];
const text = (value: unknown): string => String(value ?? '').trim();

function dateCode(value: unknown): string | null {
  const raw = text(value);
  if (/^\d{8}$/.test(raw)) return raw;
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T+])/.exec(raw);
  if (!match) return null;
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (date.getUTCFullYear() !== Number(year) || date.getUTCMonth() + 1 !== Number(month) || date.getUTCDate() !== Number(day)) return null;
  return `${day}${month}${year}`;
}

function amount(value: unknown): string | null {
  const raw = text(value).replace(/,/g, '');
  if (!raw || !Number.isFinite(Number(raw)) || Number(raw) < 0) return null;
  return raw;
}

function paymentCode(value: unknown): string {
  const raw = text(value).toUpperCase();
  if (/^\d{1,3}$/.test(raw)) return raw.padStart(3, '0');
  if (/^[A-Z]{3}$/.test(raw)) return raw;
  throw new Error('Unsupported CIBIL V1 payment-history code');
}

function v1Assets(raw: unknown): Row | null {
  const queue: unknown[] = [raw];
  const seen = new Set<unknown>();
  while (queue.length) {
    const value = queue.shift();
    if (!value || typeof value !== 'object' || seen.has(value)) continue;
    seen.add(value);
    const row = object(value);
    if (row.GetCustomerAssetsResponse) return object(row.GetCustomerAssetsResponse);
    if (seen.size > 5000) break;
    for (const child of Object.values(row)) if (child && typeof child === 'object') queue.push(child);
  }
  return null;
}

export function adaptCibilV1Report(raw: unknown): Row | null {
  const assets = v1Assets(raw);
  if (!assets) return null;
  if (assets.ResponseStatus !== 'Success') throw new Error('CIBIL V1 response was not successful');
  const report = object(object(object(assets.GetCustomerAssetsSuccess).Asset).TrueLinkCreditReport);
  if (!Object.keys(report).length) throw new Error('CIBIL V1 report data is missing');

  const borrower = object(report.Borrower);
  const score = object(borrower.CreditScore);
  const birth = object(object(borrower.Birth).BirthDate);
  const birthDate = birth.year && birth.month && birth.day
    ? dateCode(`${birth.year}-${text(birth.month).padStart(2, '0')}-${text(birth.day).padStart(2, '0')}`) : null;
  const identifiers = list(object(borrower.IdentifierPartition).Identifier);
  const ids = identifiers.map((entry) => object(entry.ID))
    .filter((entry) => text(entry.IdentifierName).toLowerCase() === 'taxid' && text(entry.Id))
    .map((entry) => ({ idType: '01', idNumber: text(entry.Id) }));
  const telephones = list(borrower.BorrowerTelephone).map((entry) => ({
    telephoneType: text(object(entry.PhoneType).symbol),
    telephoneNumber: text(object(entry.PhoneNumber).Number),
  })).filter((entry) => entry.telephoneNumber);

  const accounts = list(report.TradeLinePartition).map((partition) => {
    const trade = object(partition.Tradeline);
    const granted = object(trade.GrantedTrade);
    const monthly = list(object(granted.PayStatusHistory).MonthlyPayStatus);
    const dates = monthly.map((entry) => dateCode(entry.date));
    const sourceDates = dates.every(Boolean) ? dates : [];
    const closure = object(trade.OpenClosed);
    const explicitlyClosed = ['C', 'CLOSED'].includes(text(closure.symbol).toUpperCase())
      || text(closure.description).toLowerCase() === 'closed';
    return {
      accountType: text(partition.accountTypeSymbol || object(granted.AccountType).symbol),
      memberShortName: text(trade.creditorName) || null,
      currentBalance: amount(trade.currentBalance),
      amountOverdue: amount(granted.amountPastDue),
      creditLimit: amount(granted.CreditLimit),
      dateOpened: dateCode(trade.dateOpened),
      dateReported: dateCode(trade.dateReported),
      dateClosed: explicitlyClosed ? dateCode(trade.dateAccountStatus) : null,
      paymentHistory: monthly.map((entry) => paymentCode(entry.status)).join(''),
      paymentStartDate: sourceDates[0] || null,
      paymentEndDate: sourceDates[sourceDates.length - 1] || null,
      paymentHistoryDates: sourceDates,
    };
  });
  const enquiries = list(report.InquiryPartition).map((partition) => {
    const inquiry = object(partition.Inquiry);
    return {
      enquiryDate: dateCode(inquiry.inquiryDate),
      enquiryPurpose: text(inquiry.inquiryType) || null,
      memberShortName: text(inquiry.subscriberName) || null,
      enquiryAmount: amount(inquiry.amount),
    };
  });
  const source = list(object(report.Sources).Source)[0] || {};
  const reportDate = dateCode(source.InquiryDate);
  return {
    sourceFormat: 'cibil_v1',
    consumerSummaryData: {},
    consumerCreditData: [{
      names: [{ name: text(object(object(borrower.BorrowerName).Name).Forename), birthDate }],
      scores: [{ score: text(score.riskScore), scoreDate: dateCode(object(score.Source).InquiryDate) || reportDate }],
      ids,
      telephones,
      accounts,
      enquiries,
      tuefHeader: { dateProcessed: reportDate },
    }],
  };
}

export function hasCibilV1Report(raw: unknown): boolean {
  const assets = v1Assets(raw);
  return Boolean(assets?.ResponseStatus === 'Success'
    && Object.keys(object(object(object(assets.GetCustomerAssetsSuccess).Asset).TrueLinkCreditReport)).length);
}
