import {
  ContributionPeriod,
  Gender,
  PensionDetails,
  PensionTaxBreakdown,
  EarlyRetirementScenario,
  EarlyRetirementAnalysis,
  SpecialRetirementCategory,
  SpecialRetirementEligibility,
  SpecialRetirementAnalysis,
  WorkingCondition,
} from "../types/pensionTypes";
import {
  getAverageSalaryForYear,
  calculateHistoricalContributionPoints,
  CURRENT_AVERAGE_SALARY,
  roundPoints5,
  parseIsoDateParts,
} from "../data/historicalSalaries";
import {
  getStandardRetirementSchedule,
  getChildrenAgeReductionMonths,
  getGroupIIAgeReductionMonths,
  getGroupIOrSpecialAgeReductionMonths,
  applyAgeReductions,
} from "../data/retirementSchedule";
import { getCurrentVPR, getVPRConfig, VPR_2027_EFFECTIVE_UTC } from "../config/vprConfig";
import { pensionCache } from "./memoization";
import { LawCalculationParameters } from "../types/lawVersionTypes";

// Official VPR per Legea nr. 360/2023 Art. 84(2), maintained at 81 RON for 2025 (OUG 156/2024) and 2026 (Legea 141/2025)
export const REFERENCE_VALUE_2024 = 81; // Lei

// Official fiscal & social floor constants
export const MINIMUM_SOCIAL_PENSION_2026 = 1281; // Indemnizația socială 2024–2026 (RON/month)
export const MINIMUM_SOCIAL_PENSION_2027 = 1375; // Indemnizația socială de la 1 ianuarie 2027 (OUG nr. 59/2026)

/** Active minimum social pension (1,281 RON through 2026-12-31; 1,375 RON from 2027-01-01 per OUG 59/2026). */
export const getMinimumSocialPension = (now: Date = new Date()): number =>
  now.getTime() >= VPR_2027_EFFECTIVE_UTC ? MINIMUM_SOCIAL_PENSION_2027 : MINIMUM_SOCIAL_PENSION_2026;

export const MINIMUM_SOCIAL_PENSION = getMinimumSocialPension();
export const PENSION_TAX_FREE_THRESHOLD = 3000; // Plafon neimpozabil & scutire CASS (RON/month)
export const PENSION_CASS_RATE = 0.10;          // 10% CASS on amount exceeding 3,000 RON
export const PENSION_INCOME_TAX_RATE = 0.10;    // 10% income tax on amount exceeding 3,000 RON + CASS

// Dynamic VPR getter function for calculations (date-aware: 81 RON in 2026 -> 87 RON on 2027-01-01)
export const getReferenceValue = (now: Date = new Date()): number => {
  return getCurrentVPR(now);
};

// Get VPR configuration info for display
export const getVPRInfo = () => {
  const config = getVPRConfig();
  return {
    value: config.currentValue,
    year: config.currentYear,
    effectiveDate: config.effectiveDate,
  };
};

// Art. 88 (Legea nr. 360/2023): Additive monthly bonus points for working conditions
export const GROUP_II_BONUS = 0.25;            // +0.25 points/month (Group II / condiții deosebite)
export const GROUP_I_BONUS = 0.50;             // +0.50 points/month (Group I)
export const SPECIAL_CONDITIONS_BONUS = 0.50;  // +0.50 points/month (condiții speciale)

// Constants based on Article 47 (target standard values after Anexa nr. 5 phase-in)
export const MINIMUM_CONTRIBUTION_YEARS = 15;  // Stagiul minim de cotizare contributiv
export const COMPLETE_CONTRIBUTION_YEARS = 35; // Stagiul complet de cotizare contributiv
export const RETIREMENT_AGE = 65;              // Vârsta standard de pensionare

// Early Retirement Constants based on Legea nr. 360/2023 Art. 56 & Art. 58 (Tabelul nr. 4)
export const MINIMUM_EARLY_RETIREMENT_AGE = 60;      // Up to 5 years before standard 65
export const EARLY_RETIREMENT_PENALTY_PER_YEAR = 4.8; // Max Art. 58 Table 4 rate: 0.40%/month = 4.80%/year
export const MAX_EARLY_RETIREMENT_YEARS = 5;          // Maximum years allowed for early retirement

// Special Retirement Age Constants based on Legea nr. 360/2023 Art. 48 (Tabelele 1 & 2)
export const GROUP_I_RETIREMENT_AGE_REDUCTION = 10;           // Max 10 years at 20+ years (6 mo/year)
export const GROUP_II_RETIREMENT_AGE_REDUCTION = 7;           // Max 7 years at 21+ years (4 mo/year)
export const SPECIAL_CONDITIONS_RETIREMENT_AGE_REDUCTION = 10; // Max 10 years at 20+ years (6 mo/year)

// Minimum full years required in special conditions to begin receiving reduction (Tables 1 & 2 start at 1 year)
export const GROUP_I_MINIMUM_YEARS = 1;
export const GROUP_II_MINIMUM_YEARS = 1;
export const SPECIAL_CONDITIONS_MINIMUM_YEARS = 1;

// Special retirement categories configuration (Legea nr. 360/2023 Art. 48)
export const SPECIAL_RETIREMENT_CATEGORIES: SpecialRetirementCategory[] = [
  {
    workingCondition: 'groupI',
    retirementAgeReduction: GROUP_I_RETIREMENT_AGE_REDUCTION,
    minimumSpecialWorkYears: GROUP_I_MINIMUM_YEARS,
    reducedRetirementAge: RETIREMENT_AGE - GROUP_I_RETIREMENT_AGE_REDUCTION,
    displayName: 'Group I - Very Difficult Conditions',
  },
  {
    workingCondition: 'groupII',
    retirementAgeReduction: GROUP_II_RETIREMENT_AGE_REDUCTION,
    minimumSpecialWorkYears: GROUP_II_MINIMUM_YEARS,
    reducedRetirementAge: RETIREMENT_AGE - GROUP_II_RETIREMENT_AGE_REDUCTION,
    displayName: 'Group II - Difficult Conditions',
  },
  {
    workingCondition: 'specialConditions',
    retirementAgeReduction: SPECIAL_CONDITIONS_RETIREMENT_AGE_REDUCTION,
    minimumSpecialWorkYears: SPECIAL_CONDITIONS_MINIMUM_YEARS,
    reducedRetirementAge: RETIREMENT_AGE - SPECIAL_CONDITIONS_RETIREMENT_AGE_REDUCTION,
    displayName: 'Special Conditions',
  },
];

export const TIER1_START = 26;
export const TIER1_END = 30;
export const TIER2_START = 31;
export const TIER2_END = 35;
export const TIER3_START = 36;
export const TIER3_END = Infinity;

export const TIER1_POINTS = 0.50;
export const TIER2_POINTS = 0.75;
export const TIER3_POINTS = 1.00;

// Re-export for backward compatibility
export { getAverageSalaryForYear, CURRENT_AVERAGE_SALARY };

export interface PensionCalculationOptions {
  gender?: Gender;
  contributesToPillarII?: boolean;
  childrenCount?: number;
  /** Optional evaluation date (defaults to current date; switches to 2027 VPR/social floor on 2027-01-01). */
  asOfDate?: Date;
  /** Internal flag: pre-360/2023 historical law regimes used multiplicative working-condition bonuses. */
  useMultiplicativeConditions?: boolean;
}

/**
 * Calculate net monthly/yearly pension after Romanian CASS (10%) and income tax (10%)
 * on amounts exceeding the 3,000 RON tax-free threshold.
 */
export const calculateNetPension = (grossMonthly: number): PensionTaxBreakdown => {
  const gross = Math.max(0, grossMonthly);
  if (gross <= PENSION_TAX_FREE_THRESHOLD) {
    return {
      grossMonthly: gross,
      cass: 0,
      taxableAmount: 0,
      incomeTax: 0,
      netMonthly: gross,
      netYearly: gross * 12,
      taxFreeThreshold: PENSION_TAX_FREE_THRESHOLD,
    };
  }

  const excess = gross - PENSION_TAX_FREE_THRESHOLD;
  const cass = Math.round(excess * PENSION_CASS_RATE);
  const taxableAmount = Math.max(0, excess - cass);
  const incomeTax = Math.round(taxableAmount * PENSION_INCOME_TAX_RATE);
  const netMonthly = Math.max(0, gross - cass - incomeTax);

  return {
    grossMonthly: gross,
    cass,
    taxableAmount,
    incomeTax,
    netMonthly,
    netYearly: netMonthly * 12,
    taxFreeThreshold: PENSION_TAX_FREE_THRESHOLD,
  };
};

/**
 * Cached version of calculateHistoricalContributionPoints
 */
const getCachedHistoricalPoints = (
  monthlyGrossSalary: number,
  fromDate: string,
  toDate: string,
  contributesToPillarII: boolean = false,
  additiveMonthlyBonus: number = 0,
  multiplicativeBonus: number = 1
): number => {
  const cacheKey = {
    salary: monthlyGrossSalary,
    from: fromDate,
    to: toDate,
    pillarII: contributesToPillarII,
    additive: additiveMonthlyBonus,
    multiplicative: multiplicativeBonus,
  };

  if (pensionCache.historicalPoints.has(cacheKey)) {
    return pensionCache.historicalPoints.get(cacheKey)!;
  }

  const points = calculateHistoricalContributionPoints(monthlyGrossSalary, fromDate, toDate, {
    contributesToPillarII,
    additiveMonthlyBonus,
    multiplicativeBonus,
  });
  pensionCache.historicalPoints.set(cacheKey, points);
  return points;
};

/**
 * Art. 88 (Legea nr. 360/2023): Flat additive monthly bonus points for working conditions.
 * Each month in Group II / condiții deosebite adds +0.25 monthly points (= +0.25 annual points/year).
 * Each month in Group I / condiții speciale adds +0.50 monthly points (= +0.50 annual points/year).
 */
export const getWorkingConditionMonthlyBonus = (workingCondition?: string): number => {
  switch (workingCondition) {
    case 'groupII':
      return GROUP_II_BONUS;
    case 'groupI':
      return GROUP_I_BONUS;
    case 'specialConditions':
      return SPECIAL_CONDITIONS_BONUS;
    default:
      return 0;
  }
};

/**
 * Historical multiplier helper (used under pre-2024 laws like Legea 263/2010 and kept for compatibility).
 */
export const getWorkingConditionMultiplier = (workingCondition?: string): number => {
  switch (workingCondition) {
    case 'groupII':
      return 1 + GROUP_II_BONUS;
    case 'groupI':
      return 1 + GROUP_I_BONUS;
    case 'specialConditions':
      return 1 + SPECIAL_CONDITIONS_BONUS;
    default:
      return 1.0;
  }
};

/**
 * Get the bonus percentage for display purposes (legacy/historical laws).
 */
export const getWorkingConditionBonusPercentage = (workingCondition?: string): number => {
  switch (workingCondition) {
    case 'groupII':
      return GROUP_II_BONUS * 100;
    case 'groupI':
      return GROUP_I_BONUS * 100;
    case 'specialConditions':
      return SPECIAL_CONDITIONS_BONUS * 100;
    default:
      return 0;
  }
};

// Use the mean Gregorian month only for leftover days across disconnected jobs.
const DAYS_PER_MONTH = 365.2425 / 12;

/**
 * Measure exact inclusive calendar duration in years for an arbitrary list of date spans
 * (merging adjacent or overlapping spans so employer switches never lose a day).
 */
function measureInclusiveYears(periods: Array<{ fromDate: string; toDate: string }>): number {
  const day = 86400000;
  const spans = periods
    .filter(p => p.fromDate && p.toDate)
    .map(p => {
      const s = parseIsoDateParts(p.fromDate);
      const e = parseIsoDateParts(p.toDate);
      if (!s || !e) return [0, 0] as [number, number];
      return [
        Date.UTC(s.year, s.month, s.day),
        Date.UTC(e.year, e.month, e.day) + day,
      ] as [number, number];
    })
    .filter(([start, end]) => end > start)
    .sort(([a], [b]) => a - b);

  let months = 0;
  let days = 0;
  for (let i = 0; i < spans.length; i++) {
    const start = new Date(spans[i][0]);
    let end = spans[i][1];
    while (i + 1 < spans.length && spans[i + 1][0] <= end) {
      end = Math.max(end, spans[++i][1]);
    }
    const finish = new Date(end);
    let count = (finish.getUTCFullYear() - start.getUTCFullYear()) * 12
      + finish.getUTCMonth() - start.getUTCMonth();
    const anniversary = (n: number) => {
      const month = start.getUTCMonth() + n;
      const lastDay = new Date(Date.UTC(start.getUTCFullYear(), month + 1, 0)).getUTCDate();
      return Date.UTC(start.getUTCFullYear(), month, Math.min(lastDay, start.getUTCDate()));
    };
    if (anniversary(count) > end) count--;
    months += count;
    days += (end - anniversary(count)) / day;
  }
  return (months + days / DAYS_PER_MONTH) / 12;
}

/**
 * Calculate exact points earned by a single period (single source of truth for main engine,
 * charts, and period breakdown UI).
 */
export function calculatePeriodPoints(
  period: ContributionPeriod,
  options: {
    contributesToPillarII?: boolean;
    useMultiplicativeConditions?: boolean;
    nonContributiveRates?: { military: number; university: number; childCare: number; medical: number };
    workingConditionBonuses?: { groupII: number; groupI: number; specialConditions: number };
  } = {}
): number {
  if (!period.fromDate || !period.toDate) return 0;

  const {
    contributesToPillarII = false,
    useMultiplicativeConditions = false,
    nonContributiveRates = { military: 0.25, university: 0.25, childCare: 0.25, medical: 0.20 },
    workingConditionBonuses = {
      groupII: GROUP_II_BONUS,
      groupI: GROUP_I_BONUS,
      specialConditions: SPECIAL_CONDITIONS_BONUS,
    },
  } = options;

  if (period.nonContributiveType) {
    // Art. 86(1): Medical leave uses actual indemnity when provided
    if (period.nonContributiveType === 'medical' && (period.monthlyGrossSalary ?? 0) > 0) {
      return getCachedHistoricalPoints(period.monthlyGrossSalary!, period.fromDate, period.toDate, false, 0, 1);
    }
    const years = measureInclusiveYears([period]);
    const rate = nonContributiveRates[period.nonContributiveType] ?? 0;
    return roundPoints5(years * rate);
  }

  if (!period.monthlyGrossSalary || period.monthlyGrossSalary <= 0) return 0;

  let conditionBonus = 0;
  switch (period.workingCondition) {
    case 'groupII':
      conditionBonus = workingConditionBonuses.groupII;
      break;
    case 'groupI':
      conditionBonus = workingConditionBonuses.groupI;
      break;
    case 'specialConditions':
      conditionBonus = workingConditionBonuses.specialConditions;
      break;
  }

  if (useMultiplicativeConditions) {
    return getCachedHistoricalPoints(
      period.monthlyGrossSalary,
      period.fromDate,
      period.toDate,
      contributesToPillarII,
      0,
      1 + conditionBonus
    );
  }

  return getCachedHistoricalPoints(
    period.monthlyGrossSalary,
    period.fromDate,
    period.toDate,
    contributesToPillarII,
    conditionBonus,
    1
  );
}

/**
 * Count paid contributive years (inclusive dates, merged adjacent jobs).
 * Used for stability points (Art. 85(3)) which only count paid contributive service.
 */
export function contributiveYears(periods: ContributionPeriod[]): number {
  const paid = periods.filter(
    p => !p.nonContributiveType && (p.monthlyGrossSalary ?? 0) > 0 && p.fromDate && p.toDate
  );
  return measureInclusiveYears(paid);
}

/**
 * Count stage-eligibility years per Legea nr. 360/2023 Art. 47(4):
 * paid contributive service PLUS child-care leave (Art. 14(1)(e)).
 * Used for minimum (15 yr) and complete (Anexa 5) stage eligibility.
 */
export function stageEligibilityYears(periods: ContributionPeriod[]): number {
  const qualifying = periods.filter(
    p =>
      p.fromDate &&
      p.toDate &&
      ((!p.nonContributiveType && (p.monthlyGrossSalary ?? 0) > 0) ||
        p.nonContributiveType === 'childCare')
  );
  return measureInclusiveYears(qualifying);
}

function calculateCurrentAge(birthDate: string): number {
  const parts = parseIsoDateParts(birthDate);
  if (!parts) return 0;
  const today = new Date();
  let age = today.getFullYear() - parts.year;
  if (
    today.getMonth() < parts.month ||
    (today.getMonth() === parts.month && today.getDate() < parts.day)
  ) {
    age--;
  }
  return age;
}

function accumulatedPoints(
  contributionPeriods: ContributionPeriod[],
  options: {
    contributesToPillarII?: boolean;
    useMultiplicativeConditions?: boolean;
    stabilityTiersOverride?: typeof stabilityTiers;
    nonContributiveRates?: { military: number; university: number; childCare: number; medical: number };
    workingConditionBonuses?: { groupII: number; groupI: number; specialConditions: number };
  } = {}
) {
  let contributionPoints = 0;
  let nonContributivePoints = 0;
  const totalContributiveYears = contributiveYears(contributionPeriods);
  const eligYears = stageEligibilityYears(contributionPeriods);
  const stabilityPoints = roundPoints5(
    stabilityBreakdown(totalContributiveYears, options.stabilityTiersOverride).points
  );

  for (const period of contributionPeriods) {
    const pts = calculatePeriodPoints(period, options);
    if (period.nonContributiveType) {
      nonContributivePoints += pts;
    } else {
      contributionPoints += pts;
    }
  }

  contributionPoints = roundPoints5(contributionPoints);
  nonContributivePoints = roundPoints5(nonContributivePoints);
  const totalPoints = roundPoints5(contributionPoints + stabilityPoints + nonContributivePoints);

  return {
    contributionPoints,
    stabilityPoints,
    nonContributivePoints,
    totalPoints,
    totalContributiveYears,
    eligibilityYears: eligYears,
  };
}

// The interactive chart and PDF show accrued points even before pension eligibility.
export function cumulativePointsByYear(
  periods: ContributionPeriod[],
  options: { contributesToPillarII?: boolean } = {}
) {
  const valid = periods.filter(p => p.fromDate && p.toDate && Date.parse(p.fromDate) <= Date.parse(p.toDate));
  if (valid.length === 0) return [];
  const first = Math.min(...valid.map(p => parseIsoDateParts(p.fromDate)?.year ?? new Date(p.fromDate).getUTCFullYear()));
  const last = Math.max(...valid.map(p => parseIsoDateParts(p.toDate)?.year ?? new Date(p.toDate).getUTCFullYear()));
  const rows = [];
  for (let year = first; year <= last; year++) {
    const cutoff = year + '-12-31';
    const elapsed = valid
      .filter(p => p.fromDate <= cutoff)
      .map(p => (p.toDate > cutoff ? { ...p, toDate: cutoff } : p));
    const points = accumulatedPoints(elapsed, { contributesToPillarII: options.contributesToPillarII });
    rows.push({
      year,
      contributionPoints: Number(points.contributionPoints.toFixed(2)),
      stabilityPoints: Number(points.stabilityPoints.toFixed(2)),
      nonContributivePoints: Number(points.nonContributivePoints.toFixed(2)),
      totalPoints: Number(points.totalPoints.toFixed(2)),
    });
  }
  return rows;
}

/**
 * Calculate monthly pension according to Legea nr. 360/2023:
 * - Gross pension = Math.ceil(totalPoints × VPR)  (Art. 83(1)-(2))
 * - Total points = contribution + stability + assimilated/non-contributive (5 decimals, Art. 85(11))
 * - Working conditions = +0.25 / +0.50 monthly points (Art. 88)
 * - Pillar II adjustment = (CAS - Pillar II) / CAS from May 2008 (Art. 85(12))
 * - Anexa nr. 5 phased retirement age & complete stage + Art. 51 mothers' reduction
 * - Minimum social pension floor (1,281 RON) & Net pension after CASS (10%) + income tax (10%) above 3,000 RON
 */
export const calculateMonthlyPension = (
  contributionPeriods: ContributionPeriod[],
  birthDate: string,
  options: PensionCalculationOptions = {}
): {
  monthlyPension: number;
  details: PensionDetails;
} => {
  const { gender, contributesToPillarII = false, childrenCount = 0 } = options;

  const {
    contributionPoints,
    stabilityPoints,
    nonContributivePoints,
    totalPoints,
    totalContributiveYears,
    eligibilityYears,
  } = accumulatedPoints(contributionPeriods, { contributesToPillarII });

  const currentAge = calculateCurrentAge(birthDate);
  const schedule = getStandardRetirementSchedule(birthDate, gender);

  const hasCompleteStage = eligibilityYears >= schedule.completeContributionDecimal;
  const childrenAgeReductionMonths = getChildrenAgeReductionMonths(gender, childrenCount, hasCompleteStage);
  const effectiveAge = applyAgeReductions(
    schedule.retirementAgeYears,
    schedule.retirementAgeMonths,
    childrenAgeReductionMonths,
    gender
  );

  const yearsUntilRetirement = effectiveAge.months === 0
    ? effectiveAge.years - currentAge
    : Number((effectiveAge.decimal - currentAge).toFixed(1));

  // According to Article 47(2) & 47(4), check if minimum contribution years are met
  const minYears = schedule.minimumContributionDecimal;
  if (eligibilityYears < minYears) {
    const error = `You need ${Math.ceil(minYears - eligibilityYears)} more years to reach the minimum contribution period of ${schedule.minimumContributionYears} years`;
    return {
      monthlyPension: 0,
      details: {
        contributionPoints: 0,
        stabilityPoints: 0,
        nonContributivePoints: 0,
        totalPoints: 0,
        totalContributiveYears,
        eligibilityYears,
        monthlyPension: 0,
        netMonthlyPension: 0,
        netYearlyPension: 0,
        cassDeduction: 0,
        incomeTaxDeduction: 0,
        socialIndemnityTopUp: 0,
        effectiveGrossPension: 0,
        standardRetirementAgeYears: schedule.retirementAgeYears,
        standardRetirementAgeMonths: schedule.retirementAgeMonths,
        effectiveRetirementAgeYears: effectiveAge.years,
        effectiveRetirementAgeMonths: effectiveAge.months,
        childrenAgeReductionMonths,
        completeContributionYears: schedule.completeContributionYears,
        completeContributionMonths: schedule.completeContributionMonths,
        minimumContributionYears: schedule.minimumContributionYears,
        pillarIIApplied: contributesToPillarII,
        currentAge,
        yearsUntilRetirement,
        error,
      },
    };
  }

  // Art. 83(2): Fractions of a leu round up in favor of the pensioner
  const asOf = options.asOfDate ?? new Date();
  const vpr = getReferenceValue(asOf);
  const minimumSocialPension = getMinimumSocialPension(asOf);
  const monthlyPension = totalPoints > 0 ? Math.ceil(totalPoints * vpr) : 0;
  const socialIndemnityTopUp =
    monthlyPension > 0 && monthlyPension < minimumSocialPension
      ? minimumSocialPension - monthlyPension
      : 0;
  const effectiveGrossPension = monthlyPension + socialIndemnityTopUp;
  const tax = calculateNetPension(effectiveGrossPension);

  return {
    monthlyPension,
    details: {
      contributionPoints,
      stabilityPoints,
      nonContributivePoints,
      totalPoints,
      totalContributiveYears,
      eligibilityYears,
      monthlyPension,
      netMonthlyPension: tax.netMonthly,
      netYearlyPension: tax.netYearly,
      cassDeduction: tax.cass,
      incomeTaxDeduction: tax.incomeTax,
      socialIndemnityTopUp,
      effectiveGrossPension,
      standardRetirementAgeYears: schedule.retirementAgeYears,
      standardRetirementAgeMonths: schedule.retirementAgeMonths,
      effectiveRetirementAgeYears: effectiveAge.years,
      effectiveRetirementAgeMonths: effectiveAge.months,
      childrenAgeReductionMonths,
      completeContributionYears: schedule.completeContributionYears,
      completeContributionMonths: schedule.completeContributionMonths,
      minimumContributionYears: schedule.minimumContributionYears,
      pillarIIApplied: contributesToPillarII,
      currentAge,
      yearsUntilRetirement,
    },
  };
};

/**
 * Calculate monthly pension using specific law version parameters.
 */
export const calculateMonthlyPensionWithLawVersion = (
  contributionPeriods: ContributionPeriod[],
  birthDate: string,
  lawParams: LawCalculationParameters,
  options: PensionCalculationOptions = {}
): {
  monthlyPension: number;
  details: PensionDetails;
} => {
  const { gender, contributesToPillarII = false, childrenCount = 0 } = options;
  const useMultiplicative = !lawParams.additiveWorkingConditionBonus;

  const {
    contributionPoints,
    stabilityPoints,
    nonContributivePoints,
    totalPoints,
    totalContributiveYears,
    eligibilityYears,
  } = accumulatedPoints(contributionPeriods, {
    contributesToPillarII,
    useMultiplicativeConditions: useMultiplicative,
    stabilityTiersOverride: lawParams.stabilityTiers,
    nonContributiveRates: lawParams.nonContributiveRates,
    workingConditionBonuses: {
      groupII: lawParams.groupIIBonus,
      groupI: lawParams.groupIBonus,
      specialConditions: lawParams.specialConditionsBonus,
    },
  });

  const currentAge = calculateCurrentAge(birthDate);
  const schedule = lawParams.additiveWorkingConditionBonus
    ? getStandardRetirementSchedule(birthDate, gender)
    : {
        retirementAgeYears: lawParams.retirementAge,
        retirementAgeMonths: 0,
        retirementAgeDecimal: lawParams.retirementAge,
        completeContributionYears: lawParams.completeContributionYears,
        completeContributionMonths: 0,
        completeContributionDecimal: lawParams.completeContributionYears,
        minimumContributionYears: lawParams.minimumContributionYears,
        minimumContributionMonths: 0,
        minimumContributionDecimal: lawParams.minimumContributionYears,
      };

  const hasCompleteStage = eligibilityYears >= schedule.completeContributionDecimal;
  const childrenAgeReductionMonths = lawParams.additiveWorkingConditionBonus
    ? getChildrenAgeReductionMonths(gender, childrenCount, hasCompleteStage)
    : 0;
  const effectiveAge = applyAgeReductions(
    schedule.retirementAgeYears,
    schedule.retirementAgeMonths,
    childrenAgeReductionMonths,
    gender
  );

  const yearsUntilRetirement = effectiveAge.months === 0
    ? effectiveAge.years - currentAge
    : Number((effectiveAge.decimal - currentAge).toFixed(1));

  if (eligibilityYears < schedule.minimumContributionDecimal) {
    const error = `You need ${Math.ceil(schedule.minimumContributionDecimal - eligibilityYears)} more years to reach the minimum contribution period of ${schedule.minimumContributionYears} years`;
    return {
      monthlyPension: 0,
      details: {
        contributionPoints: 0,
        stabilityPoints: 0,
        nonContributivePoints: 0,
        totalPoints: 0,
        totalContributiveYears,
        eligibilityYears,
        monthlyPension: 0,
        netMonthlyPension: 0,
        netYearlyPension: 0,
        cassDeduction: 0,
        incomeTaxDeduction: 0,
        socialIndemnityTopUp: 0,
        effectiveGrossPension: 0,
        standardRetirementAgeYears: schedule.retirementAgeYears,
        standardRetirementAgeMonths: schedule.retirementAgeMonths,
        effectiveRetirementAgeYears: effectiveAge.years,
        effectiveRetirementAgeMonths: effectiveAge.months,
        childrenAgeReductionMonths,
        completeContributionYears: schedule.completeContributionYears,
        completeContributionMonths: schedule.completeContributionMonths,
        minimumContributionYears: schedule.minimumContributionYears,
        pillarIIApplied: contributesToPillarII,
        currentAge,
        yearsUntilRetirement,
        error,
      },
    };
  }

  const asOf = options.asOfDate ?? new Date();
  const minimumSocialPension = getMinimumSocialPension(asOf);
  const rawPension = totalPoints * lawParams.vprValue;
  const monthlyPension = lawParams.additiveWorkingConditionBonus
    ? Math.ceil(rawPension)
    : rawPension;
  const socialIndemnityTopUp =
    monthlyPension > 0 && monthlyPension < minimumSocialPension
      ? minimumSocialPension - monthlyPension
      : 0;
  const effectiveGrossPension = monthlyPension + socialIndemnityTopUp;
  const tax = calculateNetPension(effectiveGrossPension);

  return {
    monthlyPension,
    details: {
      contributionPoints,
      stabilityPoints,
      nonContributivePoints,
      totalPoints,
      totalContributiveYears,
      eligibilityYears,
      monthlyPension,
      netMonthlyPension: tax.netMonthly,
      netYearlyPension: tax.netYearly,
      cassDeduction: tax.cass,
      incomeTaxDeduction: tax.incomeTax,
      socialIndemnityTopUp,
      effectiveGrossPension,
      standardRetirementAgeYears: schedule.retirementAgeYears,
      standardRetirementAgeMonths: schedule.retirementAgeMonths,
      effectiveRetirementAgeYears: effectiveAge.years,
      effectiveRetirementAgeMonths: effectiveAge.months,
      childrenAgeReductionMonths,
      completeContributionYears: schedule.completeContributionYears,
      completeContributionMonths: schedule.completeContributionMonths,
      minimumContributionYears: schedule.minimumContributionYears,
      pillarIIApplied: contributesToPillarII,
      currentAge,
      yearsUntilRetirement,
    },
  };
};

/**
 * Calculate stability points using law-version-specific tier parameters
 */
export const calculateStabilityPointsWithLawVersion = (
  contributionPeriods: ContributionPeriod[],
  _birthDate: string,
  lawParams: LawCalculationParameters
): number =>
  stabilityBreakdown(contributiveYears(contributionPeriods), lawParams.stabilityTiers).points;

export const calculateContributionPoint = (
  monthlyGrossSalary: number,
  averageGrossSalary: number
): number => {
  return monthlyGrossSalary / averageGrossSalary;
};

const stabilityTiers = [
  { startYear: TIER1_START, endYear: TIER1_END, pointsPerYear: TIER1_POINTS },
  { startYear: TIER2_START, endYear: TIER2_END, pointsPerYear: TIER2_POINTS },
  { startYear: TIER3_START, endYear: TIER3_END, pointsPerYear: TIER3_POINTS },
];

// CNPP awards partial years at monthly and daily rates rounded to five decimals.
export function stabilityBreakdown(years: number, tiers = stabilityTiers) {
  const breakdown = tiers.map(tier => {
    const start = tier.startYear - 1;
    const yearsWorked = Math.max(0, Math.min(years, tier.endYear) - start);
    const months = Math.floor(yearsWorked * 12 + 1e-9);
    const days = Math.round((yearsWorked * 12 - months) * DAYS_PER_MONTH);
    const rate = tier.pointsPerYear;
    const pointsEarned = Math.floor(months / 12) * rate
      + (months % 12) * Number((rate / 12).toFixed(5))
      + days * Number((rate / 360).toFixed(5));
    return { ...tier, yearsWorked, pointsEarned };
  });
  return { tiers: breakdown, points: breakdown.reduce((sum, tier) => sum + tier.pointsEarned, 0) };
}

// Keep the public birth-date argument for existing callers.
export const calculateStabilityPoints: (periods: ContributionPeriod[], birthDate: string) => number =
  periods => stabilityBreakdown(contributiveYears(periods)).points;

/**
 * Art. 58 (Tabelul nr. 4) & Art. 56: Monthly early-retirement penalty percentage
 * based on years worked over the complete contribution stage.
 * - < 0 years over complete stage: not eligible (returns null)
 * - 0 to < 1 year over: 0.40% / month (4.80% / year)
 * - 1 to < 2 years over: 0.35% / month (4.20% / year)
 * - 2 to < 3 years over: 0.30% / month (3.60% / year)
 * - 3 to < 4 years over: 0.25% / month (3.00% / year)
 * - 4 to < 5 years over: 0.20% / month (2.40% / year)
 * - >= 5 years over: 0% (Art. 56 — penalty-free retirement up to 5 years early)
 */
export const getEarlyRetirementMonthlyPenaltyRate = (excessYearsOverComplete: number): number | null => {
  if (excessYearsOverComplete < 0) return null;
  if (excessYearsOverComplete >= 5) return 0;
  if (excessYearsOverComplete >= 4) return 0.20;
  if (excessYearsOverComplete >= 3) return 0.25;
  if (excessYearsOverComplete >= 2) return 0.30;
  if (excessYearsOverComplete >= 1) return 0.35;
  return 0.40;
};

/**
 * Calculate the penalty percentage for early retirement per Legea nr. 360/2023 Art. 58 Table 4 & Art. 56.
 * @param yearsEarly Number of years before standard retirement age (1–5)
 * @param excessYearsOverComplete Years contributed beyond the complete stage (default 0 -> 0.40%/month)
 */
export const calculateEarlyRetirementPenalty = (
  yearsEarly: number,
  excessYearsOverComplete: number = 0
): number => {
  if (yearsEarly <= 0) return 0;
  const cappedYears = Math.min(yearsEarly, MAX_EARLY_RETIREMENT_YEARS);
  const monthlyRate = getEarlyRetirementMonthlyPenaltyRate(Math.max(0, excessYearsOverComplete)) ?? 0.40;
  return Number((cappedYears * 12 * monthlyRate).toFixed(2));
};

/**
 * Calculate the reduced pension amount after applying early retirement penalty
 */
export const calculateReducedPension = (
  standardMonthlyPension: number,
  penaltyPercentage: number
): number => {
  const reductionFactor = 1 - (penaltyPercentage / 100);
  return Math.ceil(standardMonthlyPension * reductionFactor);
};

/**
 * Clear all pension calculation caches
 */
export const clearPensionCache = (): void => {
  pensionCache.clearAll();
};

export const calculateEarlyRetirementScenarios = (
  standardMonthlyPension: number,
  currentAge: number,
  totalContributiveYears: number,
  options: { birthDate?: string; gender?: Gender } = {}
): EarlyRetirementAnalysis => {
  const schedule = getStandardRetirementSchedule(options.birthDate, options.gender);
  const standardRetirementAge = schedule.retirementAgeYears;
  const completeYears = schedule.completeContributionDecimal;
  const minimumEarlyAge = standardRetirementAge - MAX_EARLY_RETIREMENT_YEARS;

  const scenarios: EarlyRetirementScenario[] = [];
  const standardYearlyPension = standardMonthlyPension * 12;

  const excessYears = totalContributiveYears - completeYears;
  const hasCompleteContribution = excessYears >= 0;
  const monthlyPenaltyRate = getEarlyRetirementMonthlyPenaltyRate(Math.max(0, excessYears)) ?? 0.40;
  const isPenaltyFree = hasCompleteContribution && excessYears >= 5;
  const annualPenaltyRate = Number((monthlyPenaltyRate * 12).toFixed(2));

  for (let yearsEarly = 1; yearsEarly <= MAX_EARLY_RETIREMENT_YEARS; yearsEarly++) {
    const retirementAge = standardRetirementAge - yearsEarly;
    const penaltyPercentage = isPenaltyFree
      ? 0
      : calculateEarlyRetirementPenalty(yearsEarly, Math.max(0, excessYears));

    let isEligible = true;
    let eligibilityReason: string | undefined;

    if (!hasCompleteContribution) {
      isEligible = false;
      eligibilityReason = 'needsCompleteContribution';
    }

    if (currentAge > retirementAge) {
      isEligible = false;
      eligibilityReason = 'alreadyPastAge';
    }

    if (retirementAge < minimumEarlyAge) {
      isEligible = false;
      eligibilityReason = 'belowMinimumAge';
    }

    const reducedMonthlyPension = isEligible
      ? calculateReducedPension(standardMonthlyPension, penaltyPercentage)
      : 0;
    const reducedYearlyPension = reducedMonthlyPension * 12;

    scenarios.push({
      yearsEarly,
      retirementAge,
      penaltyPercentage,
      reducedMonthlyPension,
      reducedYearlyPension,
      monthlyPensionLoss: Math.max(0, standardMonthlyPension - reducedMonthlyPension),
      yearlyPensionLoss: Math.max(0, standardYearlyPension - reducedYearlyPension),
      isEligible,
      eligibilityReason,
    });
  }

  const eligibleScenarios = scenarios.filter(s => s.isEligible);
  const earliestRetirementAge = eligibleScenarios.length > 0
    ? Math.min(...eligibleScenarios.map(s => s.retirementAge))
    : standardRetirementAge;

  return {
    standardRetirementAge,
    standardRetirementAgeMonths: schedule.retirementAgeMonths,
    standardMonthlyPension,
    standardYearlyPension,
    minimumEarlyRetirementAge: minimumEarlyAge,
    penaltyPerYearEarly: annualPenaltyRate,
    monthlyPenaltyRate: hasCompleteContribution ? monthlyPenaltyRate : 0.40,
    isPenaltyFree,
    excessYearsOverComplete: Math.max(0, Number(excessYears.toFixed(2))),
    completeContributionYears: schedule.completeContributionYears,
    scenarios,
    currentAge,
    canRetireEarly: hasCompleteContribution && currentAge < standardRetirementAge,
    earliestRetirementAge,
  };
};

/**
 * Calculate inclusive years worked in a specific working condition
 */
export const calculateYearsInCondition = (
  contributionPeriods: ContributionPeriod[],
  workingCondition: WorkingCondition
): number => {
  const matching = contributionPeriods.filter(
    p => p.workingCondition === workingCondition && p.fromDate && p.toDate && !p.nonContributiveType
  );
  return measureInclusiveYears(matching);
};

/**
 * Calculate special retirement eligibility per Legea nr. 360/2023 Art. 48 (Tables 1 & 2) and Art. 54.
 * - Group II / condiții deosebite (Table 1): 4 months per full year worked, max 7 years (21+ yrs)
 * - Group I / condiții speciale (Table 2): 6 months per full year worked, max 10 years (20+ yrs)
 * - Art. 48(1) requires complete contribution stage; Art. 54 caps total reduction at 11 years and
 *   sets minimum age floors of 52 (women) / 54 (men).
 */
export const calculateSpecialRetirementEligibility = (
  contributionPeriods: ContributionPeriod[],
  birthDate: string,
  totalContributiveYears: number,
  options: { gender?: Gender; childrenCount?: number } = {}
): SpecialRetirementAnalysis => {
  const currentAge = calculateCurrentAge(birthDate);
  const schedule = getStandardRetirementSchedule(birthDate, options.gender);
  const meetsCompleteContribution = totalContributiveYears >= schedule.completeContributionDecimal;

  const hasSpecialConditionPeriods = contributionPeriods.some(
    p => p.workingCondition && p.workingCondition !== 'normal' && !p.nonContributiveType
  );

  const eligibilities: SpecialRetirementEligibility[] = SPECIAL_RETIREMENT_CATEGORIES.map(category => {
    const yearsInCondition = calculateYearsInCondition(contributionPeriods, category.workingCondition);
    const fullYears = Math.floor(yearsInCondition);
    const meetsMinimumYearsRequirement = fullYears >= category.minimumSpecialWorkYears;

    const rawReductionMonths = category.workingCondition === 'groupII'
      ? getGroupIIAgeReductionMonths(fullYears)
      : getGroupIOrSpecialAgeReductionMonths(fullYears);

    const effective = applyAgeReductions(
      schedule.retirementAgeYears,
      schedule.retirementAgeMonths,
      rawReductionMonths,
      options.gender
    );

    const eligibleRetirementAge = Number(effective.decimal.toFixed(2));
    const yearsUntilEligibility = Math.max(0, Number((effective.decimal - currentAge).toFixed(1)));
    const isCurrentlyEligible = currentAge >= effective.decimal &&
      meetsCompleteContribution &&
      fullYears >= 1;

    return {
      category: {
        ...category,
        reducedRetirementAge: schedule.retirementAgeYears - category.retirementAgeReduction,
      },
      yearsInSpecialConditions: yearsInCondition,
      meetsMinimumYearsRequirement,
      currentAge,
      eligibleRetirementAge,
      eligibleRetirementAgeYears: effective.years,
      eligibleRetirementAgeMonths: effective.months,
      ageReductionMonths: effective.appliedReductionMonths,
      yearsUntilEligibility,
      isCurrentlyEligible,
      meetsMinimumContribution: meetsCompleteContribution,
    };
  });

  const eligibleCategories = eligibilities.filter(e => e.yearsInSpecialConditions > 0);
  const earliestSpecialRetirementAge = eligibleCategories.length > 0
    ? Math.min(...eligibleCategories.map(e => e.eligibleRetirementAge))
    : null;

  const bestCategory = eligibleCategories.length > 0
    ? eligibleCategories.reduce((best, current) =>
        current.eligibleRetirementAge < best.eligibleRetirementAge ? current : best
      ).category
    : null;

  return {
    standardRetirementAge: schedule.retirementAgeYears,
    currentAge,
    totalContributiveYears,
    hasSpecialConditionPeriods,
    eligibilities,
    earliestSpecialRetirementAge,
    bestCategory,
  };
};
