import type { ContributionPeriod, PensionInputs } from '../types/pensionTypes';

const SAMPLE_EMPLOYER_PREFIX = 'Exemplu Angajator ';
const SAMPLE_STUDIES = { fromDate: '1990-09-01', toDate: '1994-06-30' };
const SAMPLE_BIRTH_DATE = '1970-08-26';

/** Storage key written by useLocalStorage once someone has chosen how to start. */
export const SAVED_INPUTS_KEY = 'pension_calculator_inputs';

export const createSampleInputs = (): PensionInputs => ({
  birthDate: SAMPLE_BIRTH_DATE,
  retirementYear: 2035,
  contributionPeriods: [
    { ...SAMPLE_STUDIES, nonContributiveType: 'university' },
    {
      fromDate: '1994-07-01',
      toDate: '2012-12-31',
      company: SAMPLE_EMPLOYER_PREFIX + '1',
      monthlyGrossSalary: 6000,
      workingCondition: 'normal',
    },
    {
      fromDate: '2013-01-01',
      toDate: new Date().toISOString().split('T')[0],
      company: SAMPLE_EMPLOYER_PREFIX + '2',
      monthlyGrossSalary: 10000,
      workingCondition: 'normal',
    },
  ],
});

/** 0 means "not chosen yet". The form fills it from the birth date. */
export const createBlankInputs = (): PensionInputs => ({
  birthDate: '',
  retirementYear: 0,
  contributionPeriods: [],
});

const isSampleJob = (period: ContributionPeriod) =>
  period.company?.startsWith(SAMPLE_EMPLOYER_PREFIX) ?? false;

const isSampleStudies = (period: ContributionPeriod) =>
  period.nonContributiveType === 'university'
  && period.fromDate === SAMPLE_STUDIES.fromDate
  && period.toDate === SAMPLE_STUDIES.toDate;

/** True while any example job is still part of the estimate. */
export const hasSampleData = (inputs: PensionInputs): boolean =>
  (inputs.contributionPeriods ?? []).some(isSampleJob);

/** True when the example has not been mixed with anything personal. */
export const isOnlySampleData = (inputs: PensionInputs): boolean =>
  hasSampleData(inputs)
  && inputs.birthDate === SAMPLE_BIRTH_DATE
  && inputs.contributionPeriods.every(period => isSampleJob(period) || isSampleStudies(period));

/** Drop the example and keep everything the person entered. */
export const withoutSampleData = (inputs: PensionInputs): PensionInputs => {
  if (!hasSampleData(inputs)) return inputs;
  const contributionPeriods = inputs.contributionPeriods
    .filter(period => !isSampleJob(period) && !isSampleStudies(period));
  return inputs.birthDate === SAMPLE_BIRTH_DATE
    ? { ...createBlankInputs(), contributionPeriods }
    : { ...inputs, contributionPeriods };
};

export const hasSavedInputs = (): boolean => {
  try {
    return localStorage.getItem(SAVED_INPUTS_KEY) !== null;
  } catch {
    return false;
  }
};
