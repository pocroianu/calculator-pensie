/**
 * Scenario Comparison Table Component
 *
 * Displays a side-by-side comparison of multiple scenarios in a table format.
 */

import Preact from 'preact/compat';
import { ScenarioComparison, type ScenarioMetric } from '@pocroianu/ui/preact';
import { useTranslation } from '../i18n/useTranslation';
import { WhatIfScenario, ScenarioComparisonResult } from '../types/pensionTypes';

interface ScenarioComparisonTableProps {
  /** The baseline scenario */
  baseline: WhatIfScenario;
  /** Array of scenarios to compare */
  scenarios: WhatIfScenario[];
  /** Comparison results for each scenario */
  comparisons: ScenarioComparisonResult[];
}

const currency: Intl.NumberFormatOptions = {
  style: 'currency',
  currency: 'RON',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
};
const points: Intl.NumberFormatOptions = { minimumFractionDigits: 2, maximumFractionDigits: 2 };
const percent: Intl.NumberFormatOptions = {
  style: 'percent',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
};

const ScenarioComparisonTable: Preact.FC<ScenarioComparisonTableProps> = ({
  baseline,
  scenarios,
  comparisons,
}) => {
  const { t } = useTranslation();

  const metrics: ScenarioMetric[] = [
    { key: 'monthly', label: t('pension.stats.pensionEstimate.monthlyPension'), options: currency },
    { key: 'yearly', label: t('pension.stats.pensionEstimate.yearlyPension'), options: currency },
    { key: 'total', label: t('pension.stats.pointsBreakdown.totalPoints'), options: points },
    { key: 'contribution', label: t('pension.stats.pointsBreakdown.contribution'), options: points },
    { key: 'stability', label: t('pension.stats.pointsBreakdown.stability'), options: points },
    { key: 'nonContributive', label: t('pension.stats.pointsBreakdown.nonContributive'), options: points },
    { key: 'change', label: t('scenarios.percentChange'), options: percent, signed: true },
  ];

  return (
    <ScenarioComparison
      label={t('scenarios.title')}
      metricLabel={t('scenarios.comparison.metric')}
      baselineLabel={t('scenarios.baseline')}
      baselineId={baseline.id}
      metrics={metrics.map((metric) => ({ ...metric, better: 'higher' as const }))}
      scenarios={[baseline, ...scenarios].map((scenario) => {
        const comparison = comparisons.find((c) => c.scenario.id === scenario.id);
        return {
          id: scenario.id,
          label: scenario.isBaseline ? t('scenarios.currentSituation') : scenario.name,
          color: scenario.isBaseline ? undefined : scenario.color,
          values: {
            monthly: scenario.monthlyPension,
            yearly: scenario.yearlyPension,
            total: scenario.results.totalPoints,
            contribution: scenario.results.contributionPoints,
            stability: scenario.results.stabilityPoints,
            nonContributive: scenario.results.nonContributivePoints || 0,
            change:
              scenario.isBaseline || !comparison ? null : comparison.monthlyPensionDiffPercent / 100,
          },
        };
      })}
    />
  );
};

export default ScenarioComparisonTable;
