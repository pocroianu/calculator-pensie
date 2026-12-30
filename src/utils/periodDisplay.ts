import type { ContributionPeriod } from '../types/pensionTypes';

/** Length of a period with both end dates included, so a full calendar year reads as one year. */
export const getPeriodLength = (fromDate: string, toDate: string): { years: number; months: number } | null => {
  if (!fromDate || !toDate) return null;
  const start = new Date(fromDate);
  const end = new Date(toDate);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) return null;
  end.setUTCDate(end.getUTCDate() + 1);
  let months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth();
  if (end.getUTCDate() < start.getUTCDate()) months--;
  return { years: Math.floor(months / 12), months: months % 12 };
};

/** "20 de ani", "1 year", "5 Monate": the browser knows each language's plural rules. */
export const formatUnit = (value: number, unit: 'year' | 'month', language: string): string =>
  new Intl.NumberFormat(language, { style: 'unit', unit, unitDisplay: 'long', maximumFractionDigits: 0 }).format(value);

export const formatPeriodLength = (length: { years: number; months: number }, language: string): string =>
  [
    length.years > 0 && formatUnit(length.years, 'year', language),
    length.months > 0 && formatUnit(length.months, 'month', language),
  ].filter(Boolean).join(', ');

export const formatMonth = (isoDate: string | Date, language: string): string => {
  const date = new Date(isoDate);
  return isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat(language, { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date);
};

type Translate = (key: string) => string;

export const getPeriodTitle = (period: ContributionPeriod, index: number, t: Translate): string => {
  if (period.nonContributiveType) return t(`pension.contributionPeriods.nonContributivePeriod.${period.nonContributiveType}`);
  if (period.company) return period.company;
  return isPeriodComplete(period)
    ? `${t('pension.contributionPeriods.employmentPeriod')} ${index + 1}`
    : t('guide.period.newTitle');
};

export const isPeriodComplete = (period: ContributionPeriod): boolean =>
  Boolean(period.fromDate && period.toDate && (period.nonContributiveType || (period.monthlyGrossSalary ?? 0) > 0));
