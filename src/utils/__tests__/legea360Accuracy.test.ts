import { BUDGET_RATES, SOCIAL_FLOORS, VPR_RATES, VERIFIED_THROUGH } from '../../data/pensionRates';
import {
  calculateMonthlyPension,
  calculateMonthlyPensionWithLawVersion,
  calculateNetPension,
  calculateEarlyRetirementPenalty,
  calculateEarlyRetirementScenarios,
  calculateSpecialRetirementEligibility,
  getEarlyRetirementMonthlyPenaltyRate,
  getMinimumSocialPension,
  getReferenceValue,
  PENSION_TAX_FREE_THRESHOLD,
} from '../pensionCalculations';
import {
  getReferenceAverageSalaryForMonth,
  getPillarIICorrectionFactor,
  calculateHistoricalContributionPoints,
  getCurrentAverageSalary,
  SOCIAL_INSURANCE_BUDGET_SALARIES,
} from '../../data/historicalSalaries';
import { getDefaultVPRConfig, getVPRConfig, updateCurrentVPR, resetVPRConfig } from '../../config/vprConfig';
import {
  getStandardRetirementSchedule,
  getChildrenAgeReductionMonths,
  getGroupIIAgeReductionMonths,
  getGroupIOrSpecialAgeReductionMonths,
  applyAgeReductions,
} from '../../data/retirementSchedule';
import { LAW_VERSIONS } from '../../config/lawVersionsConfig';
import { ContributionPeriod } from '../../types/pensionTypes';

describe('Legea nr. 360/2023 Legal Accuracy', () => {
  describe('Official historical & budget average gross salaries', () => {
    it('uses official Anexa 7 / INS values pre-1991 converted to RON', () => {
      expect(getReferenceAverageSalaryForMonth(1990, 0)).toBeCloseTo(0.401, 4);
      expect(getReferenceAverageSalaryForMonth(1980, 5)).toBeCloseTo(0.2602, 4);
    });

    it('uses exact INS monthly realized gross salary from 1991-01 through 2024-08 (Art. 142(1))', () => {
      expect(getReferenceAverageSalaryForMonth(1991, 0)).toBeCloseTo(0.4769, 4);
      expect(getReferenceAverageSalaryForMonth(2005, 0)).toBe(951);
      expect(getReferenceAverageSalaryForMonth(2024, 0)).toBe(7976);
      expect(getReferenceAverageSalaryForMonth(2024, 7)).toBe(8443); // August 2024
    });

    it('switches to annual social insurance budget average from 2024-09 onwards (Art. 85(7))', () => {
      expect(getReferenceAverageSalaryForMonth(2024, 8)).toBe(SOCIAL_INSURANCE_BUDGET_SALARIES[2024]); // 7567
      expect(getReferenceAverageSalaryForMonth(2025, 0)).toBe(7567);
      expect(getReferenceAverageSalaryForMonth(2025, 1)).toBe(8199);
      expect(getReferenceAverageSalaryForMonth(2025, 2)).toBe(8620);
      expect(getReferenceAverageSalaryForMonth(2026, 0)).toBe(8620);
      expect(getReferenceAverageSalaryForMonth(2026, 1)).toBe(8620);
      expect(getReferenceAverageSalaryForMonth(2026, 2)).toBe(8672);
      expect(getReferenceAverageSalaryForMonth(2026, 3)).toBe(9192); // Legea 44/2026
    });

    it.each([
      ['2025-02-12', 7567], ['2025-02-13', 8620],
      ['2026-03-29', 8620], ['2026-03-30', 9192],
    ] as const)('uses the nominal budget rate on %s', (date, amount) => {
      expect(getCurrentAverageSalary(new Date(date))).toBe(amount);
    });

    it('uses the published weighted denominator for contribution points in transition months', () => {
      expect(calculateHistoricalContributionPoints(8199, '2025-02-01', '2025-02-28')).toBe(0.08333);
      expect(calculateHistoricalContributionPoints(8672, '2026-03-01', '2026-03-31')).toBe(0.08333);
    });

    it('pro-rates partial months by exact calendar days (not whole months)', () => {
      // 2-day span crossing month boundary: Jan 31 (1/31) + Feb 1 (1/28) in 2025
      const twoDays = calculateHistoricalContributionPoints(7567, '2025-01-31', '2025-02-01');
      const expected = (1 / 31 + (7567 / 8199) / 28) / 12;
      expect(twoDays).toBeCloseTo(expected, 4);
    });
  });

  describe('Pillar II adjustment (Art. 85(12))', () => {
    it('returns 1.0 prior to May 2008 and exact historical CNPP ratios thereafter', () => {
      expect(getPillarIICorrectionFactor(2008, 3)).toBe(1.0); // April 2008
      expect(getPillarIICorrectionFactor(2008, 4)).toBeCloseTo(27 / 29, 4); // May 2008 (~0.9310)
      expect(getPillarIICorrectionFactor(2010, 5)).toBeCloseTo(28.8 / 31.3, 4); // ~0.9201
      expect(getPillarIICorrectionFactor(2014, 9)).toBeCloseTo(21.8 / 26.3, 4); // Oct 2014 (~0.8289)
      expect(getPillarIICorrectionFactor(2018, 0)).toBeCloseTo(0.85, 5); // 21.25 / 25
      expect(getPillarIICorrectionFactor(2024, 0)).toBeCloseTo(0.81, 5); // 20.25 / 25
      expect(getPillarIICorrectionFactor(2026, 5)).toBeCloseTo(0.81, 5);
    });

    it('reduces Pillar I contribution points by 19% for 2024+ periods when enabled', () => {
      const periods: ContributionPeriod[] = [
        { fromDate: '2010-01-01', toDate: '2023-12-31', monthlyGrossSalary: 5000, workingCondition: 'normal' },
        { fromDate: '2024-01-01', toDate: '2025-12-31', monthlyGrossSalary: 8620, workingCondition: 'normal' },
      ];
      const withoutP2 = calculateMonthlyPension(periods, '1980-01-01', { contributesToPillarII: false });
      const withP2 = calculateMonthlyPension(periods, '1980-01-01', { contributesToPillarII: true });

      expect(withP2.details.pillarIIApplied).toBe(true);
      expect(withP2.details.contributionPoints).toBeLessThan(withoutP2.details.contributionPoints);
      // March–December 2025 includes ten full months with a denominator of 8620.
      const pts2025NoP2 = calculateHistoricalContributionPoints(8620, '2025-03-01', '2025-12-31', { contributesToPillarII: false });
      const pts2025P2 = calculateHistoricalContributionPoints(8620, '2025-03-01', '2025-12-31', { contributesToPillarII: true });
      expect(pts2025NoP2).toBeCloseTo(10 / 12, 5);
      expect(pts2025P2).toBeCloseTo(0.81 * 10 / 12, 5);
    });
  });

  describe('Anexa nr. 5 phased retirement age & Art. 51 mothers reduction', () => {
    it('looks up exact Anexa nr. 5 phased ages and complete stages for women', () => {
      const woman1961Jan = getStandardRetirementSchedule('1961-01-15', 'female');
      expect(woman1961Jan.retirementAgeYears).toBe(62);
      expect(woman1961Jan.retirementAgeMonths).toBe(0);
      expect(woman1961Jan.completeContributionYears).toBe(32);
      expect(woman1961Jan.completeContributionMonths).toBe(0);

      const woman1967Jan = getStandardRetirementSchedule('1967-01-10', 'female');
      expect(woman1967Jan.retirementAgeYears).toBe(63);
      expect(woman1967Jan.retirementAgeMonths).toBe(0);
      expect(woman1967Jan.completeContributionYears).toBe(35);

      const woman1970Jan = getStandardRetirementSchedule('1970-01-05', 'female');
      expect(woman1970Jan.retirementAgeYears).toBe(65);
      expect(woman1970Jan.retirementAgeMonths).toBe(0);
      expect(woman1970Jan.completeContributionYears).toBe(35);
    });

    it('applies Art. 51 mothers age reduction (6 months per child, capped at 3y 6m) when complete stage is met', () => {
      expect(getChildrenAgeReductionMonths('female', 1, true)).toBe(6);
      expect(getChildrenAgeReductionMonths('female', 2, true)).toBe(12);
      expect(getChildrenAgeReductionMonths('female', 7, true)).toBe(42);
      expect(getChildrenAgeReductionMonths('female', 10, true)).toBe(42); // capped at 7+
      expect(getChildrenAgeReductionMonths('female', 3, false)).toBe(0); // requires complete stage
      expect(getChildrenAgeReductionMonths('male', 3, true)).toBe(0);
    });

    it('enforces Art. 54 cumulative cap (11 years) and minimum age floors (52 women / 54 men)', () => {
      const cappedFemale = applyAgeReductions(62, 0, 150, 'female');
      expect(cappedFemale.years).toBe(52);
      expect(cappedFemale.months).toBe(0);

      const cappedMale = applyAgeReductions(65, 0, 180, 'male');
      expect(cappedMale.years).toBe(54);
      expect(cappedMale.months).toBe(0);
    });
  });

  describe('Early retirement penalties (Art. 56 & Art. 58 Table 4)', () => {
    it('follows exact Table 4 monthly rates and Art. 56 penalty-free rule', () => {
      expect(getEarlyRetirementMonthlyPenaltyRate(-1)).toBeNull();
      expect(getEarlyRetirementMonthlyPenaltyRate(0)).toBe(0.40);
      expect(getEarlyRetirementMonthlyPenaltyRate(1.5)).toBe(0.35);
      expect(getEarlyRetirementMonthlyPenaltyRate(2.5)).toBe(0.30);
      expect(getEarlyRetirementMonthlyPenaltyRate(3.5)).toBe(0.25);
      expect(getEarlyRetirementMonthlyPenaltyRate(4.5)).toBe(0.20);
      expect(getEarlyRetirementMonthlyPenaltyRate(5)).toBe(0);

      // 1 year early at 0 yrs over complete stage = 12 * 0.40% = 4.8%
      expect(calculateEarlyRetirementPenalty(1, 0)).toBe(4.8);
      // 5 years early at 4.5 yrs over complete stage = 60 * 0.20% = 12%
      expect(calculateEarlyRetirementPenalty(5, 4.5)).toBe(12);
      // 5+ yrs over complete stage -> 0% penalty (Art. 56)
      const penaltyFree = calculateEarlyRetirementScenarios(3000, 58, 40, { birthDate: '1968-01-01', gender: 'male' });
      expect(penaltyFree.isPenaltyFree).toBe(true);
      expect(penaltyFree.scenarios[0].penaltyPercentage).toBe(0);
      expect(penaltyFree.scenarios[0].reducedMonthlyPension).toBe(3000);
    });
  });

  describe('Special working conditions retirement age reductions (Art. 48 Tables 1 & 2)', () => {
    it('computes exact Table 1 (4 mo/yr, max 7y) and Table 2 (6 mo/yr, max 10y) reductions', () => {
      expect(getGroupIIAgeReductionMonths(3)).toBe(12);  // 1 year
      expect(getGroupIIAgeReductionMonths(21)).toBe(84); // 7 years max
      expect(getGroupIIAgeReductionMonths(30)).toBe(84);

      expect(getGroupIOrSpecialAgeReductionMonths(4)).toBe(24);  // 2 years
      expect(getGroupIOrSpecialAgeReductionMonths(20)).toBe(120); // 10 years max
      expect(getGroupIOrSpecialAgeReductionMonths(25)).toBe(120);

      const periods: ContributionPeriod[] = [
        { fromDate: '1990-01-01', toDate: '2009-12-31', monthlyGrossSalary: 2000, workingCondition: 'normal' },
        { fromDate: '2010-01-01', toDate: '2025-12-31', monthlyGrossSalary: 5000, workingCondition: 'groupI' },
      ];
      const analysis = calculateSpecialRetirementEligibility(periods, '1968-01-01', 36, { gender: 'male' });
      const groupI = analysis.eligibilities.find(e => e.category.workingCondition === 'groupI')!;
      // 16 full years in Group I -> 16 * 6 = 96 months = 8 years off 65 -> age 57
      expect(groupI.ageReductionMonths).toBe(96);
      expect(groupI.eligibleRetirementAgeYears).toBe(57);
      expect(groupI.eligibleRetirementAgeMonths).toBe(0);
    });
  });

  describe('Net pension (CASS + 10% income tax) & Minimum social pension', () => {
    it('exempts pensions up to 3,000 RON from CASS and income tax', () => {
      const below = calculateNetPension(PENSION_TAX_FREE_THRESHOLD);
      expect(below.cass).toBe(0);
      expect(below.incomeTax).toBe(0);
      expect(below.netMonthly).toBe(3000);
    });

    it('calculates exact CASS (10%) and income tax (10%) on excess above 3,000 RON (4,000 -> 3,810)', () => {
      const result = calculateNetPension(4000);
      expect(result.cass).toBe(100);
      expect(result.taxableAmount).toBe(900);
      expect(result.incomeTax).toBe(90);
      expect(result.netMonthly).toBe(3810);
      expect(result.netYearly).toBe(3810 * 12);
    });

    it.each([
      ['2026-12-31', 1281],
      ['2027-01-01', 1375],
    ] as const)('tops up a low pension on %s to the verified social floor', (date, floor) => {
      const lowPeriods: ContributionPeriod[] = [
        { fromDate: '2010-01-01', toDate: '2024-12-31', monthlyGrossSalary: 1200, workingCondition: 'normal' },
      ];
      const result = calculateMonthlyPension(lowPeriods, '1970-01-01', { asOfDate: new Date(date) });
      expect(result.monthlyPension).toBeGreaterThan(0);
      expect(result.monthlyPension).toBeLessThan(floor);
      expect(result.details.socialIndemnityTopUp).toBe(floor - result.monthlyPension);
      expect(result.details.effectiveGrossPension).toBe(floor);
      expect(result.details.netMonthlyPension).toBe(floor);
    });
  });

  describe('Childcare stage eligibility (Art. 47(4)) vs stability points (Art. 85(3))', () => {
    it('counts childCare toward the 15-year minimum stage but NOT toward stability points', () => {
      const periods: ContributionPeriod[] = [
        { fromDate: '2010-01-01', toDate: '2023-12-31', monthlyGrossSalary: 5000, workingCondition: 'normal' }, // 14 yrs paid
        { fromDate: '2024-01-01', toDate: '2025-12-31', nonContributiveType: 'childCare' }, // 2 yrs childCare -> 16 yrs eligibility
      ];
      const result = calculateMonthlyPension(periods, '1980-01-01');
      expect(result.details.error).toBeUndefined();
      expect(result.details.totalContributiveYears).toBe(14);
      expect(result.details.eligibilityYears).toBe(16);
      expect(result.monthlyPension).toBeGreaterThan(0);
      expect(result.details.stabilityPoints).toBe(0);
    });
  });

  describe('Historical law version comparison retains multiplicative bonus for Legea 263/2010', () => {
    it('uses multiplicative bonus for Legea 263/2010 and additive Art. 88 bonus for Legea 360/2023', () => {
      const periods: ContributionPeriod[] = [
        { fromDate: '2000-01-01', toDate: '2019-12-31', monthlyGrossSalary: 8000, workingCondition: 'groupI' },
      ];
      const normalPeriods: ContributionPeriod[] = [
        { fromDate: '2000-01-01', toDate: '2019-12-31', monthlyGrossSalary: 8000, workingCondition: 'normal' },
      ];
      const law263 = LAW_VERSIONS.find(v => v.id === 'legea_263_2010')!;
      const law360 = LAW_VERSIONS.find(v => v.id === 'legea_360_2023')!;

      const r263Normal = calculateMonthlyPensionWithLawVersion(normalPeriods, '1970-01-01', law263.parameters);
      const r263GroupI = calculateMonthlyPensionWithLawVersion(periods, '1970-01-01', law263.parameters);
      expect(r263GroupI.details.contributionPoints / r263Normal.details.contributionPoints).toBeCloseTo(1.5, 2);

      const r360Normal = calculateMonthlyPensionWithLawVersion(normalPeriods, '1970-01-01', law360.parameters);
      const r360GroupI = calculateMonthlyPensionWithLawVersion(periods, '1970-01-01', law360.parameters);
      expect(r360GroupI.details.contributionPoints - r360Normal.details.contributionPoints).toBeCloseTo(10.0, 2);
    });
  });

  it('only ships enacted schedules with official sources and ordered effective dates', () => {
    for (const schedule of [BUDGET_RATES, SOCIAL_FLOORS, VPR_RATES]) {
      schedule.forEach((rate, index) => {
        expect(rate.status).toBe('enacted');
        expect(['www.senat.ro', 'www.cnpp.ro', 'br.prefectura.mai.gov.ro', 'www.cjpensiiarad.ro']).toContain(new URL(rate.source).hostname);
        expect(new Date(rate.effectiveDate).toISOString().slice(0, 10)).toBe(rate.effectiveDate);
        expect(rate.effectiveDate <= VERIFIED_THROUGH).toBe(true);
        if (index) expect(rate.effectiveDate < schedule[index - 1].effectiveDate).toBe(true);
      });
    }
    for (const rate of BUDGET_RATES) {
      if (!rate.effectiveDate.endsWith('-01')) expect(rate.transitionMonth).toBeDefined();
    }
  });

  it('applies changes at midnight in Romania', () => {
    expect(getCurrentAverageSalary(new Date('2026-03-29T20:59:59Z'))).toBe(8620);
    expect(getCurrentAverageSalary(new Date('2026-03-29T21:00:00Z'))).toBe(9192);
    expect(getDefaultVPRConfig(new Date('2025-12-31T21:59:59Z')).currentYear).toBe(2025);
    expect(getDefaultVPRConfig(new Date('2025-12-31T22:00:00Z')).currentYear).toBe(2026);
  });

  describe('OUG 59/2026 and Legea 247/2026', () => {
    afterEach(() => {
      localStorage.clear();
    });

    it('switches the three enacted 2027 rates at Romanian midnight', () => {
      const endOf2026 = new Date('2026-12-31T23:59:59+02:00');
      const startOf2027 = new Date('2027-01-01T00:00:00+02:00');

      expect(getDefaultVPRConfig(startOf2027).effectiveDate).toBe('2027-01-01');
      expect(SOCIAL_INSURANCE_BUDGET_SALARIES[2027]).toBe(9649);
      expect(getDefaultVPRConfig(endOf2026).currentValue).toBe(81);
      expect(getDefaultVPRConfig(startOf2027).currentValue).toBe(87);
      expect(getReferenceValue(endOf2026)).toBe(81);
      expect(getReferenceValue(startOf2027)).toBe(87);

      expect(getMinimumSocialPension(endOf2026)).toBe(1281);
      expect(getMinimumSocialPension(startOf2027)).toBe(1375);

      expect(getCurrentAverageSalary(endOf2026)).toBe(9192);
      expect(getCurrentAverageSalary(startOf2027)).toBe(9649);
      expect(getReferenceAverageSalaryForMonth(2027, 0)).toBe(9649);

      const periods: ContributionPeriod[] = [
        { fromDate: '2010-01-01', toDate: '2025-12-31', monthlyGrossSalary: 5000, workingCondition: 'normal' },
      ];
      const in2026 = calculateMonthlyPension(periods, '1970-01-01', { asOfDate: endOf2026 });
      const in2027 = calculateMonthlyPension(periods, '1970-01-01', { asOfDate: startOf2027 });
      expect(in2026.details.currentAge).toBe(56);
      expect(in2027.details.currentAge).toBe(57);
      expect(in2026.monthlyPension).toBe(Math.ceil(in2026.details.totalPoints * 81));
      expect(in2027.monthlyPension).toBe(Math.ceil(in2027.details.totalPoints * 87));
      expect(in2027.monthlyPension).toBeGreaterThan(in2026.monthlyPension);
    });

    it('carries forward the last verified rates as estimates without adding draft years', () => {
      const next = new Date('2028-01-01T00:00:00+02:00');
      expect(getDefaultVPRConfig(next).effectiveDate).toBe('2027-01-01');
      expect(getMinimumSocialPension(next)).toBe(1375);
      expect(SOCIAL_INSURANCE_BUDGET_SALARIES[2028]).toBeUndefined();
      expect(getReferenceAverageSalaryForMonth(2028, 0)).toBe(9649);
    });

    it('preserves user-customized VPR while keeping system defaults auto-updating', () => {
      const startOf2027 = new Date('2027-01-01T00:00:00+02:00');
      localStorage.setItem('vpr_config', JSON.stringify({
        ...getDefaultVPRConfig(), currentValue: 81.03, currentYear: 2026, effectiveDate: '2026-01-01',
      }));
      expect(getVPRConfig(startOf2027).currentValue).toBe(87);
      updateCurrentVPR(2026, 81, '2026-01-01', 'Manual rate', 'user');
      expect(getVPRConfig(startOf2027).currentValue).toBe(81);
      resetVPRConfig();
      expect(getVPRConfig(startOf2027).currentValue).toBe(87);

      updateCurrentVPR(2026, 95, '2026-06-01', 'Custom test VPR', 'user');
      expect(getVPRConfig(startOf2027).currentValue).toBe(95);
    });
  });
});
