import { useState, useEffect, useMemo, useCallback } from 'preact/compat';
import { PensionInputs, PensionDetails } from '../types/pensionTypes';
import {
  calculateMonthlyPension,
  calculateMonthlyPensionWithLawVersion,
  getVPRInfo,
  clearPensionCache
} from '../utils/pensionCalculations';
import { CURRENT_AVERAGE_SALARY, getAverageSalaryForYear } from '../data/historicalSalaries';
import { validatePensionForm, clearValidationCache } from '../utils/validation';
import { useLocalStorage } from './useLocalStorage';
import { VPR_CONFIG_STORAGE_KEY } from '../config/vprConfig';
import { clearGapAnalysisCache } from '../utils/gapAnalysis';
import { useLawVersion } from './useLawVersion';
import { createBlankInputs, createSampleInputs, hasSavedInputs, refreshSample, withoutSampleData } from '../utils/sampleData';

const DEFAULT_INPUTS: PensionInputs = createBlankInputs();

/**
 * Local storage key for pension calculator inputs
 */
const STORAGE_KEY = 'inputs';

/**
 * Debounce delay for saving to local storage (in milliseconds)
 */
const SAVE_DEBOUNCE_DELAY = 500;

export type { PensionDetails } from '../types/pensionTypes';

export const usePensionCalculator = () => {
  // Use localStorage for persistent storage with debounced saving
  const [saved, saveInputs, isStorageLoaded] = useLocalStorage<PensionInputs>(
    STORAGE_KEY,
    DEFAULT_INPUTS,
    SAVE_DEBOUNCE_DELAY
  );

  const [preview, setPreview] = useState<PensionInputs | null>(null);
  const inputs = useMemo(() => preview ?? refreshSample(saved), [preview, saved]);
  const isPreview = preview !== null;

  // Someone with saved data goes straight to it. Everyone else chooses how to start.
  const [hasStarted, setHasStarted] = useState(hasSavedInputs);

  const [monthlyPension, setMonthlyPension] = useState<number>(0);
  const [yearlyPension, setYearlyPension] = useState<number>(0);
  const [pensionDetails, setPensionDetails] = useState<PensionDetails>({
    contributionPoints: 0,
    stabilityPoints: 0,
    totalPoints: 0,
    nonContributivePoints: 0,
    monthlyPension: 0,
  });

  // Track VPR changes to trigger recalculation
  const [vprVersion, setVprVersion] = useState(0);

  // Law version management
  const lawVersion = useLawVersion();

  // Listen for VPR config changes (cross-tab and local)
  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === VPR_CONFIG_STORAGE_KEY) {
        setVprVersion(v => v + 1);
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Run validation to check for overlaps
  const validationResult = useMemo(() => {
    return validatePensionForm(inputs);
  }, [inputs]);

  // Get current VPR info
  const vprInfo = getVPRInfo();

  useEffect(() => {
    // Block calculation if there are overlapping periods
    if (validationResult.hasOverlaps) {
      setMonthlyPension(0);
      setYearlyPension(0);
      setPensionDetails({
        contributionPoints: 0,
        stabilityPoints: 0,
        totalPoints: 0,
        nonContributivePoints: 0,
        monthlyPension: 0,
        currentAge: undefined,
        yearsUntilRetirement: undefined,
        error: 'overlappingPeriods'
      });
      return;
    }

    // Use law-version-aware calculation when a historical law version is selected,
    // otherwise use the standard calculation (which uses VPR from config)
    const calcOptions = {
      gender: inputs.gender,
      contributesToPillarII: inputs.contributesToPillarII,
      childrenCount: inputs.childrenCount,
    };

    let result;
    if (lawVersion.isHistoricalVersion) {
      result = calculateMonthlyPensionWithLawVersion(
        inputs.contributionPeriods,
        inputs.birthDate,
        lawVersion.parameters,
        calcOptions,
      );
    } else {
      result = calculateMonthlyPension(
        inputs.contributionPeriods,
        inputs.birthDate,
        calcOptions,
      );
    }

    setMonthlyPension(result.monthlyPension);
    setYearlyPension(result.monthlyPension * 12);
    setPensionDetails(result.details);
  }, [inputs, validationResult.hasOverlaps, vprVersion, lawVersion.isHistoricalVersion, lawVersion.parameters]);

  const handleInputChange = useCallback(<K extends keyof PensionInputs>(field: K, value: PensionInputs[K]) => {
    if (isPreview) {
      setPreview(prev => prev && { ...prev, [field]: value });
    } else {
      saveInputs(prev => ({ ...refreshSample(prev), [field]: value }));
    }
  }, [isPreview, saveInputs]);

  const previewSample = useCallback(() => setPreview(createSampleInputs()), []);
  const closePreview = useCallback(() => setPreview(null), []);

  const startBlank = useCallback(() => {
    saveInputs(createBlankInputs());
    setHasStarted(true);
  }, [saveInputs]);

  const startWithSample = useCallback(() => {
    saveInputs(createSampleInputs());
    setHasStarted(true);
  }, [saveInputs]);

  const removeSample = useCallback(() => {
    saveInputs(withoutSampleData);
  }, [saveInputs]);

  // Function to trigger VPR recalculation (used when VPR is updated in the same tab)
  const refreshVPR = useCallback(() => {
    // Clear all calculation caches when VPR changes since results are affected
    clearPensionCache();
    clearValidationCache();
    clearGapAnalysisCache();
    setVprVersion(v => v + 1);
  }, []);

  /**
   * Clear all calculation caches - useful for forcing recalculation
   */
  const clearAllCaches = useCallback(() => {
    clearPensionCache();
    clearValidationCache();
    clearGapAnalysisCache();
  }, []);

  return {
    inputs,
    handleInputChange,
    monthlyPension,
    yearlyPension,
    pensionDetails,
    averageGrossSalary: CURRENT_AVERAGE_SALARY,
    getAverageSalaryForYear,
    hasOverlaps: validationResult.hasOverlaps,
    isStorageLoaded,
    hasStarted,
    isPreview,
    previewSample,
    closePreview,
    startBlank,
    startWithSample,
    removeSample,
    vprInfo,
    refreshVPR,
    clearAllCaches,
    // Law version
    lawVersion,
  };
};
