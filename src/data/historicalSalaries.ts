/**
 * Official historical average gross salaries in Romania (1938 – 2026)
 *
 * Legal basis (Legea nr. 360/2023):
 * - 1938 – 1990 (Anexa nr. 7): Official INS annual average gross salaries
 * - 1991-01 – 2024-08 (Art. 142(1) & Anexa nr. 7): Official INS monthly realized gross average salaries
 * - 2024-09 onwards (Art. 85(7)): Average gross salary used to substantiate the state social insurance budget
 *   (2024: 7,567 RON - Legea 422/2023; 2025: 8,620 RON - Legea 10/2025; 2026: 9,192 RON - Legea 44/2026)
 *
 * Currency note: All pre-2005 ROL values are converted to RON (1 RON = 10,000 ROL, redenomination of July 1, 2005).
 */

import { pensionCache } from '../utils/memoization';

export interface HistoricalSalaryData {
  [year: number]: number;
}

/**
 * Official annual average gross salaries in Romania (in RON).
 * 1938–1990: Anexa 7 / INS annual series (converted to RON).
 * 1991–2023: Annual mean of INS official monthly gross series (converted to RON pre-2005).
 * 2024–2026: Annual social insurance budget gross average (CNPP Art. 85(7)).
 */
export const HISTORICAL_AVERAGE_SALARIES: HistoricalSalaryData = {
  1938: 0.0168,
  1947: 0.0261,
  1948: 0.0293,
  1949: 0.0335,
  1950: 0.0366,
  1951: 0.0397,
  1952: 0.0403,
  1953: 0.0447,
  1954: 0.0487,
  1955: 0.0536,
  1956: 0.0593,
  1957: 0.0671,
  1958: 0.0747,
  1959: 0.0784,
  1960: 0.0854,
  1961: 0.0898,
  1962: 0.0947,
  1963: 0.1005,
  1964: 0.1046,
  1965: 0.1115,
  1966: 0.1179,
  1967: 0.121,
  1968: 0.1248,
  1969: 0.1297,
  1970: 0.1434,
  1971: 0.1471,
  1972: 0.1498,
  1973: 0.1563,
  1974: 0.1663,
  1975: 0.1813,
  1976: 0.1964,
  1977: 0.2102,
  1978: 0.2344,
  1979: 0.2457,
  1980: 0.2602,
  1981: 0.2721,
  1982: 0.2936,
  1983: 0.3024,
  1984: 0.3224,
  1985: 0.3285,
  1986: 0.3317,
  1987: 0.3337,
  1988: 0.3422,
  1989: 0.3538,
  1990: 0.401,
  1991: 0.95,
  1992: 2.55,
  1993: 7.83,
  1994: 18.17,
  1995: 28.13,
  1996: 42.66,
  1997: 84.64,
  1998: 135.71,
  1999: 195.77,
  2000: 287.66,
  2001: 428.26,
  2002: 545.21,
  2003: 674.12,
  2004: 826.15,
  2005: 967,
  2006: 1150,
  2007: 1410,
  2008: 1742,
  2009: 1889,
  2010: 1937,
  2011: 2032,
  2012: 2134,
  2013: 2241,
  2014: 2360,
  2015: 2560,
  2016: 2887,
  2017: 3314,
  2018: 4488,
  2019: 5073,
  2020: 5396,
  2021: 5779,
  2022: 6430,
  2023: 7364,
  2024: 7567,
  2025: 8620,
  2026: 9192,
  2027: 9649,
};

/**
 * Official INS monthly realized gross average salaries (1991–2024, in RON).
 * Used per Art. 142(1) and Anexa nr. 7 for all months prior to September 1, 2024.
 * Pre-2005 ROL values are divided by 10,000.
 */
export const MONTHLY_INS_GROSS_SALARIES: Record<number, readonly number[]> = {
  1991: [0.4769, 0.4686, 0.5286, 0.7605, 0.9331, 0.9739, 1.0247, 1.0218, 1.1421, 1.2215, 1.3423, 1.4771],
  1992: [1.6241, 1.5897, 1.9373, 1.9704, 2.2258, 2.4462, 2.5223, 2.5026, 2.9415, 3.0479, 3.6152, 4.143],
  1993: [3.5241, 3.6993, 4.7139, 4.8749, 6.5136, 7.5493, 8.5791, 9.5936, 9.573, 10.255, 11.9666, 13.1742],
  1994: [13.1763, 13.5944, 14.4802, 16.3283, 16.2842, 16.9322, 18.5453, 20.144, 20.0572, 20.6849, 21.6546, 26.1516],
  1995: [22.1542, 22.5337, 23.7595, 26.153, 26.0567, 26.8096, 28.6008, 30.1451, 29.7092, 31.4003, 32.8034, 37.4183],
  1996: [33.248, 32.2808, 34.1708, 39.7781, 38.459, 38.6425, 44.2991, 45.6841, 45.3856, 50.0012, 50.9114, 59.0717],
  1997: [53.1226, 59.6267, 66.8518, 79.5296, 75.457, 77.4559, 83.5061, 87.1591, 93.3952, 104.6691, 108.3994, 126.5671],
  1998: [110.2461, 108.7824, 119.7075, 133.4427, 126.3956, 132.2476, 140.2909, 140.2317, 143.3103, 147.6637, 150.633, 175.6071],
  1999: [156.9563, 158.3518, 176.8944, 186.4722, 183.5505, 191.0834, 202.0178, 203.5698, 204.0725, 208.0923, 222.2369, 255.9796],
  2000: [226.3212, 227.6621, 248.8562, 283.8364, 267.6061, 278.9047, 284.8694, 290.8669, 298.9839, 311.5128, 334.9611, 397.5929],
  2001: [362.1665, 341.1998, 371.7275, 432.1748, 417.4679, 428.0633, 443.6326, 444.9518, 442.4024, 453.413, 471.9732, 529.9736],
  2002: [514.4789, 477.8519, 509.1065, 558.536, 532.9069, 532.713, 549.8528, 546.9586, 540.407, 557.0795, 570.4674, 652.1579],
  2003: [652.0266, 605.4129, 633.8861, 688.5534, 652.1441, 647.6157, 672.1855, 664.7856, 676.3882, 687.368, 702.1231, 806.8932],
  2004: [800.6308, 748.3952, 806.5813, 829.2765, 800.821, 803.5915, 812.5709, 810.1024, 821.4078, 839.2766, 867.7841, 973.3512],
  2005: [951, 875, 920, 973, 942, 944, 957, 963, 965, 974, 1017, 1121],
  2006: [1100, 1017, 1101, 1120, 1109, 1112, 1122, 1122, 1148, 1155, 1213, 1481],
  2007: [1232, 1264, 1364, 1387, 1361, 1377, 1402, 1395, 1411, 1471, 1522, 1730],
  2008: [1637, 1543, 1623, 1751, 1704, 1738, 1769, 1728, 1751, 1795, 1844, 2023],
  2009: [1839, 1863, 1922, 1930, 1855, 1887, 1901, 1845, 1860, 1881, 1866, 2023],
  2010: [1967, 1940, 2074, 1973, 1962, 1951, 1868, 1846, 1846, 1846, 1900, 2067],
  2011: [1963, 1944, 2056, 2066, 2008, 2026, 2027, 2005, 2017, 2008, 2054, 2209],
  2012: [2022, 2028, 2126, 2140, 2109, 2140, 2147, 2117, 2122, 2139, 2173, 2343],
  2013: [2138, 2144, 2231, 2291, 2226, 2219, 2259, 2219, 2223, 2232, 2278, 2430],
  2014: [2250, 2247, 2356, 2395, 2328, 2334, 2378, 2331, 2349, 2358, 2412, 2582],
  2015: [2408, 2395, 2529, 2564, 2500, 2516, 2563, 2515, 2541, 2594, 2659, 2930],
  2016: [2688, 2693, 2829, 2879, 2853, 2874, 2875, 2874, 2898, 2918, 3005, 3257],
  2017: [3168, 3108, 3256, 3291, 3288, 3313, 3329, 3290, 3305, 3327, 3430, 3662],
  2018: [4143, 4128, 4488, 4512, 4494, 4527, 4510, 4449, 4482, 4532, 4658, 4938],
  2019: [4837, 4819, 5050, 5105, 5078, 5127, 5091, 4981, 5041, 5090, 5196, 5465],
  2020: [5225, 5243, 5386, 5201, 5188, 5369, 5468, 5337, 5414, 5452, 5565, 5906],
  2021: [5549, 5497, 5785, 5804, 5695, 5779, 5780, 5688, 5732, 5773, 5944, 6327],
  2022: [6031, 6059, 6401, 6443, 6358, 6413, 6405, 6348, 6457, 6461, 6679, 7107],
  2023: [6831, 6845, 7290, 7311, 7229, 7364, 7317, 7258, 7350, 7509, 7766, 8301],
  2024: [7976, 7990, 8502, 8532, 8355, 8480, 8580, 8443, 8553, 8612, 8825, 9251],
};

/**
 * Average gross salary used for the state social insurance budget (Art. 85(7), effective 2024-09-01).
 */
export const SOCIAL_INSURANCE_BUDGET_SALARIES: HistoricalSalaryData = {
  2024: 7567, // Legea nr. 422/2023
  2025: 8620, // Legea nr. 10/2025
  2026: 9192, // Legea nr. 44/2026
  2027: 9649, // Proiect lege buget asigurări sociale de stat 2027
};

/**
 * The current (latest) official average gross salary (date-aware: 9,192 in 2026, 9,649 from 2027).
 * Used as fallback for future dates beyond available data.
 */
export const getCurrentAverageSalary = (now: Date = new Date()): number =>
  now.getTime() >= Date.UTC(2027, 0, 1)
    ? SOCIAL_INSURANCE_BUDGET_SALARIES[2027]
    : SOCIAL_INSURANCE_BUDGET_SALARIES[2026];

export const CURRENT_AVERAGE_SALARY = getCurrentAverageSalary();

const AVAILABLE_YEARS = Object.keys(HISTORICAL_AVERAGE_SALARIES)
  .map(Number)
  .sort((a, b) => a - b);

const MIN_YEAR = AVAILABLE_YEARS[0];
const MAX_YEAR = AVAILABLE_YEARS[AVAILABLE_YEARS.length - 1];

/** Round to 5 decimals per Legea nr. 360/2023 Art. 85(11). */
export const roundPoints5 = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100000) / 100000;

/**
 * Parse an ISO date string (YYYY-MM-DD) into UTC components without timezone drift.
 */
export function parseIsoDateParts(dateStr: string): { year: number; month: number; day: number } | null {
  if (!dateStr) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    if (month >= 0 && month <= 11 && day >= 1 && day <= 31) {
      return { year, month, day };
    }
  }
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  return { year: d.getUTCFullYear(), month: d.getUTCMonth(), day: d.getUTCDate() };
}

/**
 * CNPP Pillar II correction factor for a given calendar month (Art. 85(12)).
 * Formula: (total CAS rate - Pillar II contribution rate) / total CAS rate.
 * Applies from May 2008 onwards for Pillar II participants.
 */
export function getPillarIICorrectionFactor(year: number, monthIndex0: number): number {
  if (year < 2008 || (year === 2008 && monthIndex0 < 4)) return 1.0;

  // Historical normal-conditions total CAS vs. Pillar II contribution rates
  let totalCas: number;
  let pillar2: number;

  if (year === 2008) {
    if (monthIndex0 <= 10) {
      totalCas = 29.0; // May–Nov 2008
      pillar2 = 2.0;
    } else {
      totalCas = 27.5; // Dec 2008
      pillar2 = 2.0;
    }
  } else if (year === 2009) {
    if (monthIndex0 === 0) {
      totalCas = 27.5; // Jan 2009
      pillar2 = 2.0;
    } else {
      totalCas = 31.3; // Feb–Dec 2009
      pillar2 = 2.0;
    }
  } else if (year === 2010) {
    totalCas = 31.3;
    pillar2 = 2.5;
  } else if (year === 2011) {
    totalCas = 31.3;
    pillar2 = 3.0;
  } else if (year === 2012) {
    totalCas = 31.3;
    pillar2 = 3.5;
  } else if (year === 2013) {
    totalCas = 31.3;
    pillar2 = 4.0;
  } else if (year === 2014) {
    totalCas = monthIndex0 < 9 ? 31.3 : 26.3; // CAS cut 5 pp on Oct 1, 2014
    pillar2 = 4.5;
  } else if (year === 2015) {
    totalCas = 26.3;
    pillar2 = 5.0;
  } else if (year === 2016 || year === 2017) {
    totalCas = 26.3;
    pillar2 = 5.1;
  } else if (year >= 2018 && year <= 2023) {
    totalCas = 25.0; // OUG 79/2017
    pillar2 = 3.75;
  } else {
    // 2024 onwards
    totalCas = 25.0;
    pillar2 = 4.75;
  }

  return (totalCas - pillar2) / totalCas;
}

/**
 * Internal implementation of getAverageSalaryForYear
 */
const getAverageSalaryForYearImpl = (year: number): number => {
  if (HISTORICAL_AVERAGE_SALARIES[year] !== undefined) {
    return HISTORICAL_AVERAGE_SALARIES[year];
  }
  if (year < MIN_YEAR) {
    return HISTORICAL_AVERAGE_SALARIES[MIN_YEAR];
  }
  if (year > MAX_YEAR) {
    return HISTORICAL_AVERAGE_SALARIES[MAX_YEAR];
  }

  let lowerYear = MIN_YEAR;
  let upperYear = MAX_YEAR;
  for (const y of AVAILABLE_YEARS) {
    if (y < year) {
      lowerYear = y;
    } else if (y > year) {
      upperYear = y;
      break;
    }
  }

  const lowerSalary = HISTORICAL_AVERAGE_SALARIES[lowerYear];
  const upperSalary = HISTORICAL_AVERAGE_SALARIES[upperYear];
  const ratio = (year - lowerYear) / (upperYear - lowerYear);
  return Number((lowerSalary + (upperSalary - lowerSalary) * ratio).toFixed(2));
};

/**
 * Get the official average gross salary for a specific year (in RON).
 */
export const getAverageSalaryForYear = (year: number): number => {
  if (pensionCache.averageSalaries.has(year)) {
    return pensionCache.averageSalaries.get(year)!;
  }
  const salary = getAverageSalaryForYearImpl(year);
  pensionCache.averageSalaries.set(year, salary);
  return salary;
};

/**
 * Get the legal reference gross average salary for a specific calendar month (year, 0-indexed month).
 * - Before 1991: Anexa 7 annual gross average (in RON)
 * - 1991-01 through 2024-08: INS monthly realized gross average (Art. 142(1))
 * - 2024-09 onwards: Social insurance budget gross average (Art. 85(7))
 */
export function getReferenceAverageSalaryForMonth(year: number, monthIndex0: number): number {
  // Post Legea 360/2023 effective date (1 September 2024): use annual budget law average
  if (year > 2024 || (year === 2024 && monthIndex0 >= 8)) {
    return SOCIAL_INSURANCE_BUDGET_SALARIES[year] ?? SOCIAL_INSURANCE_BUDGET_SALARIES[2027];
  }

  // 1991-01 through 2024-08: use exact INS monthly gross average
  const monthlyRow = MONTHLY_INS_GROSS_SALARIES[year];
  if (monthlyRow && monthlyRow[monthIndex0] > 0) {
    return monthlyRow[monthIndex0];
  }

  return getAverageSalaryForYear(year);
}

/**
 * Get the average salary for a date range, weighted by calendar days worked in each month.
 */
export const getWeightedAverageSalaryForPeriod = (
  fromDate: string,
  toDate: string
): number => {
  const start = parseIsoDateParts(fromDate);
  const end = parseIsoDateParts(toDate);
  if (!start || !end) return CURRENT_AVERAGE_SALARY;

  const startMs = Date.UTC(start.year, start.month, start.day);
  const endMs = Date.UTC(end.year, end.month, end.day);
  if (endMs < startMs) return getAverageSalaryForYear(start.year);

  let weightedSum = 0;
  let totalMonths = 0;

  let y = start.year;
  let m = start.month;
  while (y < end.year || (y === end.year && m <= end.month)) {
    const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const firstDay = (y === start.year && m === start.month) ? start.day : 1;
    const lastDay = (y === end.year && m === end.month) ? end.day : daysInMonth;
    const fraction = Math.max(0, lastDay - firstDay + 1) / daysInMonth;

    weightedSum += getReferenceAverageSalaryForMonth(y, m) * fraction;
    totalMonths += fraction;

    m++;
    if (m > 11) {
      m = 0;
      y++;
    }
  }

  return totalMonths > 0 ? weightedSum / totalMonths : getAverageSalaryForYear(start.year);
};

export interface HistoricalPointsOptions {
  /** Apply Art. 85(12) Pillar II correction factor for months from May 2008 onwards. */
  contributesToPillarII?: boolean;
  /** Additive monthly working condition bonus per Art. 88 (e.g., 0.25 or 0.50 points/month). */
  additiveMonthlyBonus?: number;
  /** Multiplicative working condition bonus for pre-360/2023 historical law regimes (e.g., 1.25 or 1.50). */
  multiplicativeBonus?: number;
}

/**
 * Calculate contribution points for a period month-by-month with UTC day-level precision,
 * following Legea nr. 360/2023 Art. 85(2), Art. 85(7), Art. 85(11), Art. 85(12), Art. 88, and Art. 142(1).
 *
 * Each calendar year's annual score is (sum of monthly scores) / 12, rounded to 5 decimals.
 */
export const calculateHistoricalContributionPoints = (
  monthlyGrossSalary: number,
  fromDate: string,
  toDate: string,
  options: HistoricalPointsOptions = {}
): number => {
  const start = parseIsoDateParts(fromDate);
  const end = parseIsoDateParts(toDate);
  if (!start || !end || monthlyGrossSalary <= 0) return 0;

  const startMs = Date.UTC(start.year, start.month, start.day);
  const endMs = Date.UTC(end.year, end.month, end.day);
  if (endMs < startMs) return 0;

  const {
    contributesToPillarII = false,
    additiveMonthlyBonus = 0,
    multiplicativeBonus = 1,
  } = options;

  let totalAnnualPoints = 0;
  let currentYear = start.year;
  let yearlyMonthlySum = 0;

  let y = start.year;
  let m = start.month;
  while (y < end.year || (y === end.year && m <= end.month)) {
    if (y !== currentYear) {
      totalAnnualPoints += roundPoints5(yearlyMonthlySum / 12);
      yearlyMonthlySum = 0;
      currentYear = y;
    }

    const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const firstDay = (y === start.year && m === start.month) ? start.day : 1;
    const lastDay = (y === end.year && m === end.month) ? end.day : daysInMonth;
    const fraction = Math.max(0, lastDay - firstDay + 1) / daysInMonth;

    const refAvg = getReferenceAverageSalaryForMonth(y, m);
    let monthlyScore = (monthlyGrossSalary * fraction) / refAvg;

    if (contributesToPillarII) {
      monthlyScore *= getPillarIICorrectionFactor(y, m);
    }

    if (multiplicativeBonus !== 1) {
      monthlyScore *= multiplicativeBonus;
    }

    if (additiveMonthlyBonus > 0) {
      monthlyScore += additiveMonthlyBonus * fraction;
    }

    yearlyMonthlySum += roundPoints5(monthlyScore);

    m++;
    if (m > 11) {
      m = 0;
      y++;
    }
  }

  if (yearlyMonthlySum > 0) {
    totalAnnualPoints += roundPoints5(yearlyMonthlySum / 12);
  }

  return roundPoints5(totalAnnualPoints);
};
