import { VPR_RATES, rateAt, romanianDate } from '../data/pensionRates';

/**
 * VPR (Valoarea Punctului de Referință) Configuration System
 *
 * This module provides a centralized configuration system for managing
 * the pension point reference value (VPR) without requiring code changes.
 *
 * The VPR is updated annually by the Romanian government and affects
 * all pension calculations: monthlyPension = totalPoints × VPR
 */

export interface VPRValue {
  year: number;
  value: number;
  effectiveDate: string; // ISO date string (YYYY-MM-DD)
  description?: string;
}

export interface VPRConfig {
  currentYear: number;
  currentValue: number;
  effectiveDate: string;
  historicalValues: VPRValue[];
  lastUpdated: string; // ISO date string
  updatedBy?: string;
}

export function getDefaultVPRConfig(now: Date = new Date()): VPRConfig {
  const active = rateAt(VPR_RATES, romanianDate(now));
  return {
    currentYear: Number(active.effectiveDate.slice(0, 4)),
    currentValue: active.value,
    effectiveDate: active.effectiveDate,
    historicalValues: VPR_RATES
      .filter(rate => rate.effectiveDate <= active.effectiveDate)
      .map(({ effectiveDate, value, description }) => ({
        year: Number(effectiveDate.slice(0, 4)), effectiveDate, value, description,
      })),
    lastUpdated: now.toISOString(),
    updatedBy: 'system'
  };
}

// Default VPR configuration evaluated at module load (kept for backward compatibility)
export const DEFAULT_VPR_CONFIG: VPRConfig = getDefaultVPRConfig();

// Storage key for VPR configuration
export const VPR_CONFIG_STORAGE_KEY = 'vpr_config';

/**
 * Get VPR configuration from localStorage or return defaults
 */
export function getVPRConfig(now: Date = new Date()): VPRConfig {
  const activeDefault = getDefaultVPRConfig(now);
  try {
    const stored = localStorage.getItem(VPR_CONFIG_STORAGE_KEY);
    if (stored) {
      const config = JSON.parse(stored) as VPRConfig;
      // Validate the config has required fields
      if (config.currentYear && config.currentValue && config.effectiveDate) {
        // Keep system-managed defaults in sync with legal effective dates
        if (config.updatedBy === 'system') {
          return activeDefault;
        }
        return config;
      }
    }
  } catch (error) {
    console.error('Error reading VPR config from localStorage:', error);
  }
  return activeDefault;
}

/**
 * Save VPR configuration to localStorage
 */
export function saveVPRConfig(config: VPRConfig): void {
  try {
    const configToSave: VPRConfig = {
      ...config,
      lastUpdated: new Date().toISOString()
    };
    localStorage.setItem(VPR_CONFIG_STORAGE_KEY, JSON.stringify(configToSave));
  } catch (error) {
    console.error('Error saving VPR config to localStorage:', error);
    throw new Error('Failed to save VPR configuration');
  }
}

/**
 * Update the current VPR value
 */
export function updateCurrentVPR(
  year: number,
  value: number,
  effectiveDate: string,
  description?: string,
  updatedBy?: string
): VPRConfig {
  const currentConfig = getVPRConfig();

  // Check if this year already exists in historical values
  const existingIndex = currentConfig.historicalValues.findIndex(v => v.year === year);

  const newVPRValue: VPRValue = {
    year,
    value,
    effectiveDate,
    description
  };

  let updatedHistoricalValues: VPRValue[];

  if (existingIndex >= 0) {
    // Update existing entry
    updatedHistoricalValues = [...currentConfig.historicalValues];
    updatedHistoricalValues[existingIndex] = newVPRValue;
  } else {
    // Add new entry and keep sorted by year (descending)
    updatedHistoricalValues = [...currentConfig.historicalValues, newVPRValue]
      .sort((a, b) => b.year - a.year);
  }

  const newConfig: VPRConfig = {
    currentYear: year,
    currentValue: value,
    effectiveDate,
    historicalValues: updatedHistoricalValues,
    lastUpdated: new Date().toISOString(),
    updatedBy
  };

  saveVPRConfig(newConfig);
  return newConfig;
}

/**
 * Get VPR value for a specific year
 * Returns the current value if year is not found in historical data
 */
export function getVPRForYear(year: number): number {
  const config = getVPRConfig();

  // Find exact match
  const exactMatch = config.historicalValues.find(v => v.year === year);
  if (exactMatch) {
    return exactMatch.value;
  }

  // If year is in the future or current, use current value
  if (year >= config.currentYear) {
    return config.currentValue;
  }

  // For past years without data, find the closest available year
  const sortedValues = [...config.historicalValues].sort((a, b) => b.year - a.year);
  const closestPast = sortedValues.find(v => v.year <= year);

  return closestPast?.value ?? config.currentValue;
}

/**
 * Get the current VPR value
 */
export function getCurrentVPR(now: Date = new Date()): number {
  return getVPRConfig(now).currentValue;
}

/**
 * Reset VPR configuration to defaults
 */
export function resetVPRConfig(): VPRConfig {
  const defaults = getDefaultVPRConfig();
  saveVPRConfig(defaults);
  return defaults;
}

/**
 * Add a historical VPR value
 */
export function addHistoricalVPR(vprValue: VPRValue): VPRConfig {
  const currentConfig = getVPRConfig();

  // Check if year already exists
  const existingIndex = currentConfig.historicalValues.findIndex(v => v.year === vprValue.year);

  let updatedHistoricalValues: VPRValue[];

  if (existingIndex >= 0) {
    // Update existing entry
    updatedHistoricalValues = [...currentConfig.historicalValues];
    updatedHistoricalValues[existingIndex] = vprValue;
  } else {
    // Add new entry and keep sorted
    updatedHistoricalValues = [...currentConfig.historicalValues, vprValue]
      .sort((a, b) => b.year - a.year);
  }

  const newConfig: VPRConfig = {
    ...currentConfig,
    historicalValues: updatedHistoricalValues,
    lastUpdated: new Date().toISOString()
  };

  saveVPRConfig(newConfig);
  return newConfig;
}

/**
 * Remove a historical VPR value
 * Cannot remove the current year's value
 */
export function removeHistoricalVPR(year: number): VPRConfig {
  const currentConfig = getVPRConfig();

  // Cannot remove current year
  if (year === currentConfig.currentYear) {
    throw new Error('Cannot remove the current year\'s VPR value');
  }

  const updatedHistoricalValues = currentConfig.historicalValues.filter(v => v.year !== year);

  const newConfig: VPRConfig = {
    ...currentConfig,
    historicalValues: updatedHistoricalValues,
    lastUpdated: new Date().toISOString()
  };

  saveVPRConfig(newConfig);
  return newConfig;
}

/**
 * Export VPR configuration as JSON
 */
export function exportVPRConfig(): string {
  const config = getVPRConfig();
  return JSON.stringify({
    exportVersion: '1.0',
    exportDate: new Date().toISOString(),
    type: 'vpr_config',
    data: config
  }, null, 2);
}

/**
 * Import VPR configuration from JSON
 */
export function importVPRConfig(jsonString: string): VPRConfig {
  try {
    const parsed = JSON.parse(jsonString);

    // Validate the import format
    if (parsed.type !== 'vpr_config' || !parsed.data) {
      throw new Error('Invalid VPR configuration format');
    }

    const config = parsed.data as VPRConfig;

    // Validate required fields
    if (!config.currentYear || !config.currentValue || !config.effectiveDate) {
      throw new Error('Missing required VPR configuration fields');
    }

    saveVPRConfig(config);
    return config;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error('Invalid JSON format');
    }
    throw error;
  }
}
