/**
 * Official Retirement Age & Contribution Stage Schedule — Legea nr. 360/2023
 *
 * Includes:
 * - Anexa nr. 5: Phased standard retirement ages, complete contribution stages, and minimum stages
 *   by birth year/month and gender (women phase up to 65/0 and 35/0 by January 2035).
 * - Art. 48 (Tables 1 & 2): Retirement age reductions for difficult (condiții deosebite / Group II)
 *   and special (Group I / condiții speciale) working conditions.
 * - Art. 51 (Table 3): Retirement age reductions for women who raised children (6 months/child, up to 3y 6m).
 * - Art. 54: Cumulative reduction cap (11 years) and minimum reduced retirement age floors (52 women / 54 men).
 */

import { Gender } from '../types/pensionTypes';
import { parseIsoDateParts } from './historicalSalaries';

/** Compact Anexa 5 row: [birthYear, birthMonth, retAgeY, retAgeM, completeY, completeM, minY, minM] */
type Anexa5Row = readonly [number, number, number, number, number, number, number, number];

// Transition points extracted directly from Legea nr. 360/2023, Anexa nr. 5 — 1. Femei
const ANEXA5_FEMALE: readonly Anexa5Row[] = [
  [1944, 4, 57, 0, 25, 0, 10, 0],
  [1945, 4, 57, 1, 25, 1, 10, 1],
  [1945, 9, 57, 2, 25, 2, 10, 2],
  [1946, 2, 57, 3, 25, 3, 10, 3],
  [1946, 7, 57, 4, 25, 4, 10, 4],
  [1946, 12, 57, 5, 25, 5, 10, 5],
  [1947, 5, 57, 6, 25, 6, 10, 6],
  [1947, 10, 57, 7, 25, 7, 10, 7],
  [1948, 1, 57, 8, 25, 8, 10, 8],
  [1948, 4, 57, 9, 25, 9, 10, 9],
  [1948, 7, 57, 10, 25, 10, 10, 10],
  [1948, 10, 57, 11, 25, 11, 10, 11],
  [1949, 1, 58, 0, 26, 0, 11, 0],
  [1949, 4, 58, 1, 26, 2, 11, 2],
  [1949, 7, 58, 2, 26, 4, 11, 4],
  [1949, 10, 58, 3, 26, 6, 11, 6],
  [1950, 1, 58, 4, 26, 8, 11, 8],
  [1950, 4, 58, 5, 26, 10, 11, 10],
  [1950, 7, 58, 6, 27, 0, 12, 0],
  [1950, 10, 58, 7, 27, 2, 12, 2],
  [1951, 1, 58, 8, 27, 4, 12, 4],
  [1951, 4, 58, 9, 27, 6, 12, 6],
  [1951, 7, 58, 10, 27, 8, 12, 8],
  [1951, 10, 58, 11, 27, 10, 12, 10],
  [1952, 1, 59, 0, 28, 0, 13, 0],
  [1952, 4, 59, 1, 28, 2, 13, 2],
  [1952, 7, 59, 2, 28, 4, 13, 4],
  [1952, 10, 59, 3, 28, 6, 13, 6],
  [1953, 1, 59, 4, 28, 8, 13, 8],
  [1953, 4, 59, 5, 28, 10, 13, 10],
  [1953, 7, 59, 6, 29, 0, 14, 0],
  [1953, 10, 59, 7, 29, 2, 14, 2],
  [1954, 1, 59, 8, 29, 4, 14, 4],
  [1954, 4, 59, 9, 29, 6, 14, 6],
  [1954, 7, 59, 10, 29, 8, 14, 8],
  [1954, 10, 59, 11, 29, 10, 14, 10],
  [1955, 1, 60, 0, 30, 0, 15, 0],
  [1955, 4, 60, 1, 30, 1, 15, 0],
  [1955, 7, 60, 2, 30, 2, 15, 0],
  [1955, 10, 60, 3, 30, 3, 15, 0],
  [1956, 1, 60, 4, 30, 4, 15, 0],
  [1956, 4, 60, 5, 30, 5, 15, 0],
  [1956, 7, 60, 6, 30, 6, 15, 0],
  [1956, 10, 60, 7, 30, 7, 15, 0],
  [1957, 1, 60, 8, 30, 8, 15, 0],
  [1957, 4, 60, 9, 30, 9, 15, 0],
  [1957, 7, 60, 10, 30, 10, 15, 0],
  [1957, 10, 60, 11, 30, 11, 15, 0],
  [1958, 1, 61, 0, 31, 0, 15, 0],
  [1958, 4, 61, 1, 31, 1, 15, 0],
  [1958, 7, 61, 2, 31, 2, 15, 0],
  [1958, 10, 61, 3, 31, 3, 15, 0],
  [1959, 1, 61, 4, 31, 4, 15, 0],
  [1959, 4, 61, 5, 31, 5, 15, 0],
  [1959, 7, 61, 6, 31, 6, 15, 0],
  [1959, 10, 61, 7, 31, 7, 15, 0],
  [1960, 1, 61, 8, 31, 8, 15, 0],
  [1960, 4, 61, 9, 31, 9, 15, 0],
  [1960, 7, 61, 10, 31, 10, 15, 0],
  [1960, 10, 61, 11, 31, 11, 15, 0],
  [1961, 1, 62, 0, 32, 0, 15, 0],
  [1961, 3, 62, 0, 32, 1, 15, 0],
  [1961, 5, 62, 0, 32, 2, 15, 0],
  [1961, 6, 62, 1, 32, 2, 15, 0],
  [1961, 7, 62, 1, 32, 3, 15, 0],
  [1961, 9, 62, 1, 32, 4, 15, 0],
  [1961, 11, 62, 2, 32, 5, 15, 0],
  [1962, 1, 62, 2, 32, 6, 15, 0],
  [1962, 3, 62, 2, 32, 7, 15, 0],
  [1962, 4, 62, 3, 32, 7, 15, 0],
  [1962, 5, 62, 3, 32, 8, 15, 0],
  [1962, 7, 62, 3, 32, 9, 15, 0],
  [1962, 9, 62, 4, 32, 10, 15, 0],
  [1962, 11, 62, 4, 32, 11, 15, 0],
  [1963, 1, 62, 4, 33, 0, 15, 0],
  [1963, 2, 62, 5, 33, 0, 15, 0],
  [1963, 3, 62, 5, 33, 1, 15, 0],
  [1963, 5, 62, 5, 33, 2, 15, 0],
  [1963, 7, 62, 6, 33, 3, 15, 0],
  [1963, 9, 62, 6, 33, 4, 15, 0],
  [1963, 11, 62, 6, 33, 5, 15, 0],
  [1963, 12, 62, 7, 33, 5, 15, 0],
  [1964, 1, 62, 7, 33, 6, 15, 0],
  [1964, 3, 62, 7, 33, 7, 15, 0],
  [1964, 5, 62, 8, 33, 8, 15, 0],
  [1964, 7, 62, 8, 33, 9, 15, 0],
  [1964, 9, 62, 8, 33, 10, 15, 0],
  [1964, 10, 62, 9, 33, 10, 15, 0],
  [1964, 11, 62, 9, 33, 11, 15, 0],
  [1965, 1, 62, 9, 34, 0, 15, 0],
  [1965, 3, 62, 10, 34, 1, 15, 0],
  [1965, 5, 62, 10, 34, 2, 15, 0],
  [1965, 7, 62, 10, 34, 3, 15, 0],
  [1965, 9, 62, 10, 34, 4, 15, 0],
  [1965, 11, 62, 10, 34, 5, 15, 0],
  [1966, 1, 62, 10, 34, 6, 15, 0],
  [1966, 2, 62, 11, 34, 6, 15, 0],
  [1966, 3, 62, 11, 34, 7, 15, 0],
  [1966, 5, 62, 11, 34, 8, 15, 0],
  [1966, 7, 62, 11, 34, 9, 15, 0],
  [1966, 9, 62, 11, 34, 10, 15, 0],
  [1966, 11, 62, 11, 34, 11, 15, 0],
  [1967, 1, 63, 0, 35, 0, 15, 0],
  [1967, 3, 63, 1, 35, 0, 15, 0],
  [1967, 5, 63, 2, 35, 0, 15, 0],
  [1967, 7, 63, 3, 35, 0, 15, 0],
  [1967, 9, 63, 4, 35, 0, 15, 0],
  [1967, 11, 63, 5, 35, 0, 15, 0],
  [1968, 1, 63, 6, 35, 0, 15, 0],
  [1968, 3, 63, 7, 35, 0, 15, 0],
  [1968, 5, 63, 8, 35, 0, 15, 0],
  [1968, 7, 63, 9, 35, 0, 15, 0],
  [1968, 9, 63, 10, 35, 0, 15, 0],
  [1968, 11, 63, 11, 35, 0, 15, 0],
  [1969, 2, 64, 1, 35, 0, 15, 0],
  [1969, 3, 64, 2, 35, 0, 15, 0],
  [1969, 4, 64, 3, 35, 0, 15, 0],
  [1969, 5, 64, 4, 35, 0, 15, 0],
  [1969, 6, 64, 5, 35, 0, 15, 0],
  [1969, 7, 64, 6, 35, 0, 15, 0],
  [1969, 8, 64, 7, 35, 0, 15, 0],
  [1969, 9, 64, 8, 35, 0, 15, 0],
  [1969, 10, 64, 9, 35, 0, 15, 0],
  [1969, 11, 64, 10, 35, 0, 15, 0],
  [1969, 12, 64, 11, 35, 0, 15, 0],
  [1970, 1, 65, 0, 35, 0, 15, 0],
];

// Transition points extracted directly from Legea nr. 360/2023, Anexa nr. 5 — 2. Bărbați
const ANEXA5_MALE: readonly Anexa5Row[] = [
  [1939, 1, 62, 0, 30, 0, 10, 0],
  [1940, 4, 62, 1, 30, 1, 10, 1],
  [1940, 9, 62, 2, 30, 2, 10, 2],
  [1941, 2, 62, 3, 30, 3, 10, 3],
  [1941, 7, 62, 4, 30, 4, 10, 4],
  [1941, 12, 62, 5, 30, 5, 10, 5],
  [1942, 5, 62, 6, 30, 6, 10, 6],
  [1942, 10, 62, 7, 30, 7, 10, 7],
  [1943, 1, 62, 8, 30, 8, 10, 8],
  [1943, 4, 62, 9, 30, 9, 10, 9],
  [1943, 7, 62, 10, 30, 10, 10, 10],
  [1943, 10, 62, 11, 30, 11, 10, 11],
  [1944, 1, 63, 0, 31, 0, 11, 0],
  [1944, 4, 63, 1, 31, 2, 11, 2],
  [1944, 7, 63, 2, 31, 4, 11, 4],
  [1944, 10, 63, 3, 31, 6, 11, 6],
  [1945, 1, 63, 4, 31, 8, 11, 8],
  [1945, 4, 63, 5, 31, 10, 11, 10],
  [1945, 7, 63, 6, 32, 0, 12, 0],
  [1945, 10, 63, 7, 32, 2, 12, 2],
  [1946, 1, 63, 8, 32, 4, 12, 4],
  [1946, 4, 63, 9, 32, 6, 12, 6],
  [1946, 7, 63, 10, 32, 8, 12, 8],
  [1946, 10, 63, 11, 32, 10, 12, 10],
  [1947, 1, 64, 0, 33, 0, 13, 0],
  [1947, 4, 64, 1, 33, 2, 13, 2],
  [1947, 7, 64, 2, 33, 4, 13, 4],
  [1947, 10, 64, 3, 33, 6, 13, 6],
  [1948, 1, 64, 4, 33, 8, 13, 8],
  [1948, 4, 64, 5, 33, 10, 13, 10],
  [1948, 7, 64, 6, 34, 0, 14, 0],
  [1948, 10, 64, 7, 34, 2, 14, 2],
  [1949, 1, 64, 8, 34, 4, 14, 4],
  [1949, 4, 64, 9, 34, 6, 14, 6],
  [1949, 7, 64, 10, 34, 8, 14, 8],
  [1949, 10, 64, 11, 34, 10, 14, 10],
  [1950, 1, 65, 0, 35, 0, 15, 0],
];

export interface RetirementSchedule {
  retirementAgeYears: number;
  retirementAgeMonths: number;
  retirementAgeDecimal: number;
  completeContributionYears: number;
  completeContributionMonths: number;
  completeContributionDecimal: number;
  minimumContributionYears: number;
  minimumContributionMonths: number;
  minimumContributionDecimal: number;
}

const DEFAULT_SCHEDULE: RetirementSchedule = {
  retirementAgeYears: 65,
  retirementAgeMonths: 0,
  retirementAgeDecimal: 65,
  completeContributionYears: 35,
  completeContributionMonths: 0,
  completeContributionDecimal: 35,
  minimumContributionYears: 15,
  minimumContributionMonths: 0,
  minimumContributionDecimal: 15,
};

function rowToSchedule(row: Anexa5Row): RetirementSchedule {
  const [, , retY, retM, compY, compM, minY, minM] = row;
  return {
    retirementAgeYears: retY,
    retirementAgeMonths: retM,
    retirementAgeDecimal: retY + retM / 12,
    completeContributionYears: compY,
    completeContributionMonths: compM,
    completeContributionDecimal: compY + compM / 12,
    minimumContributionYears: minY,
    minimumContributionMonths: minM,
    minimumContributionDecimal: minY + minM / 12,
  };
}

function lookupTable(table: readonly Anexa5Row[], birthYear: number, birthMonth1: number): RetirementSchedule {
  const target = birthYear * 12 + birthMonth1;
  let matched = table[0];
  for (const row of table) {
    const key = row[0] * 12 + row[1];
    if (key <= target) {
      matched = row;
    } else {
      break;
    }
  }
  return rowToSchedule(matched);
}

/**
 * Look up the exact standard retirement age and contribution stages from Anexa nr. 5.
 * When gender is unspecified or birthDate is missing, defaults to 65 / 35 / 15.
 */
export function getStandardRetirementSchedule(
  birthDate?: string,
  gender?: Gender
): RetirementSchedule {
  if (!birthDate || !gender || gender === 'unspecified') {
    return DEFAULT_SCHEDULE;
  }
  const parts = parseIsoDateParts(birthDate);
  if (!parts) return DEFAULT_SCHEDULE;

  const birthMonth1 = parts.month + 1;
  if (gender === 'female') {
    return lookupTable(ANEXA5_FEMALE, parts.year, birthMonth1);
  }
  return lookupTable(ANEXA5_MALE, parts.year, birthMonth1);
}

/**
 * Art. 51 (Table 3): Women who achieved the complete contributive stage and raised children
 * up to age 16 (or adopted >= 13 years) get 6 months off per child, capped at 3 years 6 months (7+ children).
 */
export function getChildrenAgeReductionMonths(
  gender?: Gender,
  childrenCount: number = 0,
  hasCompleteContributionStage: boolean = true
): number {
  if (gender !== 'female' || !hasCompleteContributionStage || childrenCount <= 0) {
    return 0;
  }
  const capped = Math.min(7, Math.floor(childrenCount));
  return capped * 6;
}

/**
 * Art. 48 (Table 1): Difficult working conditions (condiții deosebite / Group II).
 * 4 months reduction per full year worked, capped at 7 years (84 months) at 21+ full years.
 */
export function getGroupIIAgeReductionMonths(fullYearsInGroupII: number): number {
  const years = Math.max(0, Math.floor(fullYearsInGroupII));
  if (years <= 0) return 0;
  return Math.min(21, years) * 4;
}

/**
 * Art. 48 (Table 2): Group I / Special working conditions (condiții speciale).
 * 6 months reduction per full year worked, capped at 10 years (120 months) at 20+ full years.
 */
export function getGroupIOrSpecialAgeReductionMonths(fullYearsInGroupIOrSpecial: number): number {
  const years = Math.max(0, Math.floor(fullYearsInGroupIOrSpecial));
  if (years <= 0) return 0;
  return Math.min(20, years) * 6;
}

export const MAX_CUMULATIVE_AGE_REDUCTION_MONTHS = 11 * 12; // Art. 54(2): 11 years
export const MIN_REDUCED_AGE_FEMALE_MONTHS = 52 * 12;       // Art. 54(3): 52 years
export const MIN_REDUCED_AGE_MALE_MONTHS = 54 * 12;         // Art. 54(3): 54 years

/**
 * Compute effective reduced retirement age in years & months applying Art. 54(2)-(3) caps & floors.
 */
export function applyAgeReductions(
  standardAgeYears: number,
  standardAgeMonths: number,
  totalReductionMonths: number,
  gender?: Gender
): { years: number; months: number; decimal: number; appliedReductionMonths: number } {
  const standardTotalMonths = standardAgeYears * 12 + standardAgeMonths;
  const cappedReduction = Math.min(
    Math.max(0, Math.floor(totalReductionMonths)),
    MAX_CUMULATIVE_AGE_REDUCTION_MONTHS
  );
  const floorMonths = gender === 'female' ? MIN_REDUCED_AGE_FEMALE_MONTHS : MIN_REDUCED_AGE_MALE_MONTHS;
  const effectiveMonths = Math.max(floorMonths, standardTotalMonths - cappedReduction);
  const appliedReductionMonths = Math.max(0, standardTotalMonths - effectiveMonths);

  return {
    years: Math.floor(effectiveMonths / 12),
    months: effectiveMonths % 12,
    decimal: effectiveMonths / 12,
    appliedReductionMonths,
  };
}

/**
 * Compute the exact calendar retirement year (and month) given birthDate and retirement age in years & months.
 */
export function getRetirementDate(
  birthDate: string,
  retirementAgeYears: number,
  retirementAgeMonths: number = 0
): Date | null {
  const parts = parseIsoDateParts(birthDate);
  if (!parts) return null;
  return new Date(Date.UTC(parts.year + retirementAgeYears, parts.month + retirementAgeMonths, parts.day));
}
