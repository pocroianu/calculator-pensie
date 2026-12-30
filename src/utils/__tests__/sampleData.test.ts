import { calculateMonthlyPension, calculateMonthlyPensionWithLawVersion, cumulativePointsByYear } from '../pensionCalculations';
import { LAW_VERSIONS } from '../../config/lawVersionsConfig';
import {
  createBlankInputs, createSampleInputs, hasSampleData, isOnlySampleData, refreshSample, withoutSampleData,
} from '../sampleData';
import { formatPeriodLength, getPeriodLength, isPeriodComplete } from '../periodDisplay';
import type { ContributionPeriod } from '../../types/pensionTypes';

const job: ContributionPeriod = {
  fromDate: '1990-09-01', toDate: '1995-01-01', company: 'Own Job', monthlyGrossSalary: 500, workingCondition: 'normal',
};

describe('sample data', () => {
  it('uses 30 paid years with consistent points and a plausible example estimate', () => {
    const { contributionPeriods, birthDate } = createSampleInputs();
    const result = calculateMonthlyPension(contributionPeriods, birthDate);
    expect(result.details.totalContributiveYears).toBe(30);
    expect(result.details.stabilityPoints).toBe(2.5);
    expect(result.monthlyPension).toBeGreaterThan(2000);
    expect(result.monthlyPension).toBeLessThan(3500);
    expect(calculateMonthlyPensionWithLawVersion(contributionPeriods, '1965-08-26', LAW_VERSIONS[0].parameters).details.stabilityPoints).toBe(2.5);
    const rows = cumulativePointsByYear(contributionPeriods);
    expect(rows.find(row => row.year === 2020)?.stabilityPoints).toBe(0);
    expect(rows.find(row => row.year === 2021)?.stabilityPoints).toBe(0.5);
    expect(rows[rows.length - 1]).toMatchObject({ stabilityPoints: result.details.stabilityPoints, totalPoints: Number(result.details.totalPoints.toFixed(2)) });
  });

  it('recognises the untouched example', () => {
    expect(hasSampleData(createSampleInputs())).toBe(true);
    expect(isOnlySampleData(createSampleInputs())).toBe(true);
    expect(hasSampleData(createBlankInputs())).toBe(false);
  });

  it('refreshes only untouched legacy examples', () => {
    const old = createSampleInputs();
    old.contributionPeriods = [
      { fromDate: '1990-09-01', toDate: '1994-06-30', nonContributiveType: 'university' },
      { fromDate: '1994-07-01', toDate: '2012-12-31', company: 'Exemplu Angajator 1', monthlyGrossSalary: 6000, workingCondition: 'normal' },
      { fromDate: '2013-01-01', toDate: '2025-11-05', company: 'Exemplu Angajator 2', monthlyGrossSalary: 10000, workingCondition: 'normal' },
    ];
    expect(refreshSample(old)).toEqual(createSampleInputs());
    old.contributionPeriods[1].monthlyGrossSalary = 6200;
    expect(refreshSample(old)).toBe(old);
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
