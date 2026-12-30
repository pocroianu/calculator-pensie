import {
  createBlankInputs, createSampleInputs, hasSampleData, isOnlySampleData, withoutSampleData,
} from '../sampleData';
import { formatPeriodLength, getPeriodLength, isPeriodComplete } from '../periodDisplay';
import type { ContributionPeriod } from '../../types/pensionTypes';

const job: ContributionPeriod = {
  fromDate: '1990-09-01', toDate: '1995-01-01', company: 'Own Job', monthlyGrossSalary: 500, workingCondition: 'normal',
};

describe('sample data', () => {
  it('recognises the untouched example', () => {
    expect(hasSampleData(createSampleInputs())).toBe(true);
    expect(isOnlySampleData(createSampleInputs())).toBe(true);
    expect(hasSampleData(createBlankInputs())).toBe(false);
  });

  it('recognises an example saved on an earlier day', () => {
    const saved = createSampleInputs();
    saved.contributionPeriods[2].toDate = '2025-01-15';
    expect(isOnlySampleData(saved)).toBe(true);
  });

  it('removes only the example and keeps personal entries', () => {
    const sample = createSampleInputs();
    const mixed = { ...sample, birthDate: '1982-02-02', retirementYear: 2047, contributionPeriods: [...sample.contributionPeriods, job] };
    expect(isOnlySampleData(mixed)).toBe(false);
    expect(withoutSampleData(mixed)).toEqual({ birthDate: '1982-02-02', retirementYear: 2047, contributionPeriods: [job] });
  });

  it('does not keep the example birth date', () => {
    expect(withoutSampleData(createSampleInputs())).toEqual(createBlankInputs());
  });

  it('leaves personal data alone', () => {
    const own = { birthDate: '1970-08-26', retirementYear: 2035, contributionPeriods: [job] };
    expect(withoutSampleData(own)).toBe(own);
  });
});

describe('period display', () => {
  it('counts both end dates', () => {
    expect(getPeriodLength('2000-01-01', '2010-12-31')).toEqual({ years: 11, months: 0 });
    expect(getPeriodLength('1994-07-01', '2012-12-31')).toEqual({ years: 18, months: 6 });
    expect(getPeriodLength('2020-01-01', '2019-01-01')).toBeNull();
  });

  it('uses the plural rules of each language', () => {
    expect(formatPeriodLength({ years: 1, months: 2 }, 'en')).toBe('1 year, 2 months');
    expect(formatPeriodLength({ years: 20, months: 0 }, 'ro')).toBe('20 de ani');
  });

  it('needs a salary for work but not for other periods', () => {
    expect(isPeriodComplete(job)).toBe(true);
    expect(isPeriodComplete({ ...job, monthlyGrossSalary: 0 })).toBe(false);
    expect(isPeriodComplete({ fromDate: '2000-01-01', toDate: '2001-01-01', nonContributiveType: 'military' })).toBe(true);
  });
});
