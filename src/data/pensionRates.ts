// Newest first. Only enacted rates with primary sources belong here.
// Beyond VERIFIED_THROUGH, carrying a rate forward is an estimate.
export const VERIFIED_THROUGH = '2027-12-31';

interface EnactedRate {
  status: 'enacted';
  effectiveDate: string;
  source: `https://${string}`;
  value: number;
}

const cnppVpr = 'https://www.cnpp.ro/activitati-cnpp/pensii/valoarea-punctului-de-referinta/';
const oug59 = 'https://www.senat.ro/legis/PDF/2026/26L710OG.PDF?nocache=true#page=3';
export const VPR_RATES = [
  { effectiveDate: '2027-01-01', value: 87, status: 'enacted',
    description: 'OUG nr. 59/2026, art. 1', source: oug59 },
  { effectiveDate: '2026-01-01', value: 81, status: 'enacted',
    description: 'Legea nr. 141/2025, art. XXXI', source: 'https://www.cnpp.ro/precizari-legea-bass-2026/' },
  { effectiveDate: '2025-01-01', value: 81, status: 'enacted',
    description: 'OUG nr. 156/2024', source: cnppVpr },
  { effectiveDate: '2024-09-01', value: 81, status: 'enacted',
    description: 'Legea nr. 360/2023, art. 84 alin. (2)', source: cnppVpr },
] satisfies (EnactedRate & { description: string })[];

export const SOCIAL_FLOORS = [
  { effectiveDate: '2027-01-01', value: 1375, status: 'enacted', source: oug59 },
  { effectiveDate: '2024-01-01', value: 1281, status: 'enacted',
    source: 'https://www.cnpp.ro/statistici/evolutia-indemnizatiei-sociale/' },
] satisfies EnactedRate[];

// The official monthly denominator differs from the nominal rate when the
// budget takes effect mid-month. Use the published working-day weighting.
export const BUDGET_RATES = [
  // Legea nr. 247/2026, art. 17, published in M.O. nr. 1065/29.12.2026.
  { effectiveDate: '2027-01-01', value: 9649, status: 'enacted',
    source: 'https://www.senat.ro/legis/lista.aspx?an_cls=2026&nr_cls=L727' },
  { effectiveDate: '2026-03-30', value: 9192, transitionMonth: 8672, status: 'enacted',
    source: 'https://www.cjpensiiarad.ro/informatii2026.php' },
  { effectiveDate: '2025-02-13', value: 8620, transitionMonth: 8199, status: 'enacted',
    source: 'https://br.prefectura.mai.gov.ro/wp-content/uploads/sites/29/2025/03/TEMA-nr.-3-Modificari-aduse-de-Legea-bugetului-de-asigurari-sociale-pt-anul-2025-.pdf#page=1' },
  { effectiveDate: '2024-01-01', value: 7567, status: 'enacted',
    source: 'https://www.cnpp.ro/indicatori-utilizati-in-sistemul-public-de-pensii-pentru-anul-2024/' },
] satisfies (EnactedRate & { transitionMonth?: number })[];

const dateFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Bucharest' });
export function romanianDate(date: Date): string {
  return dateFormatter.format(date);
}

// Clamp dates before the supported period to its earliest entry.
export function rateAt<T extends EnactedRate>(rates: readonly T[], date: string): T {
  return rates.find(rate => rate.status === 'enacted' && rate.effectiveDate <= date)
    ?? rates[rates.length - 1];
}
