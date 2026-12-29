import Preact, { useEffect, useRef, useState } from 'preact/compat';
import { AlertCircle, CheckCircle, Clock, TrendingUp, Briefcase, Activity, Compass } from 'lucide-preact';
import { PensionDetails, ContributionPeriod, PensionInputs } from '../types/pensionTypes';
import { RETIREMENT_AGE, MINIMUM_CONTRIBUTION_YEARS, COMPLETE_CONTRIBUTION_YEARS, getWorkingConditionMultiplier, getWorkingConditionBonusPercentage } from '../utils/pensionCalculations';
import { calculateHistoricalContributionPoints } from '../data/historicalSalaries';
import { format } from 'date-fns';
import { useTranslation } from '../i18n/useTranslation';
import { formatCurrency, formatPoints, formatYears, formatPercentage } from '../utils/formatters';
import { useGapAnalysis } from '../hooks/useGapAnalysis';
import ContributionGapAnalysis from './ContributionGapAnalysis';
import EarlyRetirementScenarios from './EarlyRetirementScenarios';
import SpecialRetirementEligibility from './SpecialRetirementEligibility';
import PensionComparisonWidget from './PensionComparisonWidget';
import PeriodSummaryTimeline from './PeriodSummaryTimeline';
import RetirementCountdown from './RetirementCountdown';
import StabilityBonusTracker from './StabilityBonusTracker';
import ContributionRecommendations from './ContributionRecommendations';
import InflationAdjustment from './InflationAdjustment';
import WhatIfScenarioPanel from './WhatIfScenarioPanel';
import PrintButton from './PrintButton';
import PrintHeader from './PrintHeader';
import PrintSummary from './PrintSummary';
import {
  AnimatedNumber, Badge, BreakdownBar, BreakdownList, BreakdownRow, Card, CardContent,
  CardHeader, CardTitle, MetricStrip, StatCard, Tabs, TabsContent, TabsList, TabsTrigger,
} from '@pocroianu/blood-ui/preact';
import { debouncedAnnounce, getProgressDescription } from '../utils/accessibility';

interface Props {
  standardAge?: number;
  pensionDetails: PensionDetails;
  inputs: PensionInputs;
}

type ResultsTab = 'overview' | 'progress' | 'planning';

const isResultsTab = (value: string | null): value is ResultsTab =>
  value === 'overview' || value === 'progress' || value === 'planning';

const getInitialTab = (): ResultsTab => {
  if (typeof window === 'undefined') return 'overview';

  const hashTab = window.location.hash.slice(1);
  if (isResultsTab(hashTab)) return hashTab;

  const savedTab = localStorage.getItem('pensionCalculator:activeTab');
  if (isResultsTab(savedTab)) return savedTab;

  return 'overview';
};

const PensionStats: Preact.FC<Props> = ({
  pensionDetails,
  standardAge = RETIREMENT_AGE,
  inputs
}) => {
  const { t } = useTranslation();
  const { gapAnalysis, hasGaps } = useGapAnalysis(inputs);
  const previousPensionRef = useRef<number>(0);
  const [activeTab, setActiveTab] = useState<ResultsTab>(getInitialTab);
  const [isPrinting, setIsPrinting] = useState(false);
  const hasCalculationError = Boolean(pensionDetails.error);

  // Persist tab selection to localStorage
  useEffect(() => {
    localStorage.setItem('pensionCalculator:activeTab', activeTab);
  }, [activeTab]);

  // Update URL hash when tab changes
  useEffect(() => {
    window.location.hash = `#${activeTab}`;
  }, [activeTab]);

  // Read URL hash on mount for deep linking
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (isResultsTab(hash)) {
      setActiveTab(hash);
    }
  }, []);

  useEffect(() => {
    const handleBeforePrint = () => setIsPrinting(true);
    const handleAfterPrint = () => setIsPrinting(false);

    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);

    return () => {
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, []);

  // Announce pension changes to screen readers
  useEffect(() => {
    if (pensionDetails.monthlyPension !== previousPensionRef.current && pensionDetails.monthlyPension > 0) {
      const announcement = t('accessibility.pensionEstimateUpdate', {
        monthly: formatCurrency(pensionDetails.monthlyPension)
      });
      debouncedAnnounce(announcement, 'polite', 1000);
      previousPensionRef.current = pensionDetails.monthlyPension;
    }
  }, [pensionDetails.monthlyPension, t]);

  // Calculate points for each period using historical salary data
  const calculatePeriodPoints = (period: ContributionPeriod) => {
    if (!period.fromDate || !period.toDate) return 0;

    const years = (new Date(period.toDate).getTime() - new Date(period.fromDate).getTime()) / (1000 * 60 * 60 * 24 * 365.25);

    if (period.nonContributiveType) {
      switch (period.nonContributiveType) {
        case 'military':
        case 'university':
        case 'childCare':
          return years * 0.25; // 0.25 points per year
        case 'medical':
          return years * 0.20; // 0.20 points per year
        default:
          return 0;
      }
    } else if (period.monthlyGrossSalary) {
      // Use historical salary data for accurate calculation
      const basePoints = calculateHistoricalContributionPoints(
        period.monthlyGrossSalary,
        period.fromDate,
        period.toDate
      );
      // Apply working condition bonus multiplier
      const multiplier = getWorkingConditionMultiplier(period.workingCondition);
      return basePoints * multiplier;
    }

    return 0;
  };

  // WCAG AA Compliant validation status colors
  // All text maintains minimum 4.5:1 contrast ratio on backgrounds
  const getValidationStatus = () => {
    if (pensionDetails.error) {
      // Check if error is due to overlapping periods
      const isOverlapError = pensionDetails.error === 'overlappingPeriods';
      return {
        type: 'error',
        icon: <AlertCircle className="w-5 h-5 text-a11y-error-icon" />,
        message: isOverlapError
          ? t('pension.contributionPeriods.validation.calculationBlockedByOverlap')
          : pensionDetails.error,
        color: 'bg-a11y-error-bg-subtle border-a11y-error-border text-a11y-error-text'
      };
    }

    if (!inputs.contributionPeriods?.length) {
      return {
        type: 'warning',
        icon: <AlertCircle className="w-5 h-5 text-a11y-warning-icon" />,
        message: t('pension.stats.validation.noContributionPeriods'),
        color: 'bg-a11y-warning-bg-subtle border-a11y-warning-border text-a11y-warning-text'
      };
    }

    const contributivePeriods = inputs.contributionPeriods.filter(p => !p.nonContributiveType);
    const totalContributiveYears = contributivePeriods.reduce((sum, period) => {
      if (!period.fromDate || !period.toDate) return sum;
      const years = (new Date(period.toDate).getTime() - new Date(period.fromDate).getTime()) / (1000 * 60 * 60 * 24 * 365.25);
      return sum + years;
    }, 0);

    if (totalContributiveYears < MINIMUM_CONTRIBUTION_YEARS) {
      return {
        type: 'warning',
        icon: <AlertCircle className="w-5 h-5 text-a11y-warning-icon" />,
        message: t('pension.stats.validation.minimumContributionYears', { years: Math.ceil(MINIMUM_CONTRIBUTION_YEARS - totalContributiveYears), minimum: MINIMUM_CONTRIBUTION_YEARS }),
        color: 'bg-a11y-warning-bg-subtle border-a11y-warning-border text-a11y-warning-text'
      };
    }

    if (totalContributiveYears < COMPLETE_CONTRIBUTION_YEARS) {
      return {
        type: 'warning',
        icon: <AlertCircle className="w-5 h-5 text-a11y-warning-icon" />,
        message: t('pension.stats.validation.completeContributionYears', { years: Math.ceil(COMPLETE_CONTRIBUTION_YEARS - totalContributiveYears), complete: COMPLETE_CONTRIBUTION_YEARS }),
        color: 'bg-a11y-warning-bg-subtle border-a11y-warning-border text-a11y-warning-text'
      };
    }

    return {
      type: 'success',
      icon: <CheckCircle className="w-5 h-5 text-a11y-success-icon" />,
      message: t('pension.stats.validation.allConditionsMet'),
      color: 'bg-a11y-success-bg-subtle border-a11y-success-border text-a11y-success-text'
    };
  };

  const validationStatus = getValidationStatus();

  // Compare against the most recent employment period, regardless of entry order.
  const lastJob = inputs.contributionPeriods?.reduce<ContributionPeriod | undefined>((latest, period) => {
    if (period.nonContributiveType || !period.fromDate || !period.toDate || period.toDate < period.fromDate) return latest;
    return !latest || period.toDate > latest.toDate ? period : latest;
  }, undefined);
  const gross = lastJob?.monthlyGrossSalary;
  const replacement = gross && gross > 0 && pensionDetails.monthlyPension > 0
    ? 100 * pensionDetails.monthlyPension / gross
    : '—';

  const pointItems = [
    { label: t('pension.stats.pointsBreakdown.contribution'), value: pensionDetails.contributionPoints },
    { label: t('pension.stats.pointsBreakdown.stability'), value: pensionDetails.stabilityPoints },
    { label: t('pension.stats.pointsBreakdown.nonContributive'), value: pensionDetails.nonContributivePoints || 0 },
  ];

  // Calculate gap count for badge
  const gapCount = hasGaps ? gapAnalysis.gaps.length : 0;

  return (
    <div className="results-stack" role="region" aria-label={t('accessibility.resultsSection')}>
      {/* Print Header - only visible when printing */}
      {isPrinting && <PrintHeader />}

      {/* Print Summary - only visible when printing, shows key results at a glance */}
      {isPrinting && <PrintSummary pensionDetails={pensionDetails} inputs={inputs} />}

      <section
        className="estimate print-no-break"
        data-tour="pension-estimate"
        aria-labelledby="pension-estimate-heading"
        aria-live="polite"
      >
        <div className="estimate-face">
          <svg className="estimate-engraving" viewBox="0 0 360 240" fill="none" aria-hidden="true">
            {Array.from({ length: 25 }, (_, i) => (
              <path key={i} d={`M-20 ${260 + i * 4} C155 ${130 - i * 6} 205 ${345 - i * 7} 385 ${-30 + i * 7}`} stroke="currentColor" />
            ))}
          </svg>
          <div className="relative flex items-center justify-between gap-2">
            <h2 id="pension-estimate-heading" className="flex items-center gap-2 text-sm font-semibold">
              <TrendingUp size={18} aria-hidden="true" />
              {t('pension.stats.pensionEstimate.title')}
            </h2>
            <PrintButton />
          </div>
          <div className="relative mt-5">
            {pensionDetails.monthlyPension > 0 ? (
              <>
                <div id="monthly-pension-label">{t('pension.stats.pensionEstimate.monthlyPension')}</div>
                <div className="estimate-amount" aria-labelledby="monthly-pension-label" role="status">
                  <AnimatedNumber instant value={pensionDetails.monthlyPension} format={formatCurrency} />
                </div>
              </>
            ) : (
              <div className="flex items-start gap-4" data-testid="pension-blocked-message" role="status">
                <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-300" aria-hidden="true">
                  {pensionDetails.error === 'overlappingPeriods' ? (
                    <AlertCircle className="h-6 w-6" />
                  ) : (
                    <Clock className="h-6 w-6" />
                  )}
                </div>
                <div>
                  <div className="text-sm font-medium text-rose-200">
                    {t('pension.stats.pensionEstimate.monthlyPension')}
                  </div>
                  <p className="mt-2 max-w-xl text-base leading-7">
                    {pensionDetails.error === 'overlappingPeriods'
                      ? t('pension.contributionPeriods.validation.calculationBlockedByOverlap')
                      : pensionDetails.error || t('pension.stats.pensionEstimate.completeMinimum')}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="estimate-year">
            <span>{t('pension.stats.pensionEstimate.yearlyPension')}</span>
            <strong>{formatCurrency((pensionDetails.monthlyPension || 0) * 12)}</strong>
          </div>
        </div>
        <MetricStrip className="estimate-metrics">
          <StatCard label={t('pension.stats.pointsBreakdown.totalPoints')}
            value={<>{hasCalculationError ? '—' : <AnimatedNumber instant value={pensionDetails.totalPoints} format={points => formatPoints(points) + ' pts'} />}</>} />
          <StatCard label={t('pension.stats.pensionEstimate.standardAge')}
            value={<><AnimatedNumber instant value={standardAge} format={age => String(Math.round(age))} /> <small>{t('pension.stats.timeline.years')}</small></>} />
          <StatCard label={t('pension.stats.pensionEstimate.rate')}
            value={typeof replacement === 'number' ? <AnimatedNumber instant value={replacement} format={formatPercentage} /> : replacement} />
        </MetricStrip>
        <div className="estimate-note">
          <span>{t('pension.stats.pensionEstimate.formula')}</span>
          {replacement !== '—' && gross && (
            <span>{t('pension.stats.pensionEstimate.salary')}, {formatCurrency(gross)}</span>
          )}
        </div>
      </section>

      <div className="status-pair">
        {/* Status Card - Always visible */}
        <div
          className={`rounded-lg border p-4 ${validationStatus.color}`}
          role="status"
          aria-live="polite"
        >
          <div className="flex items-start gap-3">
            <span aria-hidden="true">{validationStatus.icon}</span>
            <p className="text-sm">{validationStatus.message}</p>
          </div>
        </div>

        {/* Retirement Status - Always visible */}
        <div
          className={`${hasCalculationError ? 'bg-a11y-neutral-bg-subtle border-a11y-neutral-border text-a11y-neutral-text' : (pensionDetails.yearsUntilRetirement ?? 0) <= 0 ? 'bg-a11y-info-bg-subtle border-a11y-info-border text-a11y-info-text' : 'bg-a11y-neutral-bg-subtle border-a11y-neutral-border text-a11y-neutral-text'} rounded-lg border p-4`}
          role="status"
        >
          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 text-a11y-info-icon" aria-hidden="true" />
            <div>
              <h3 className="font-medium">{t('pension.stats.retirementStatus.title')}</h3>
              <p className="text-sm">
                {hasCalculationError
                  ? t('pension.stats.retirementStatus.unavailable', 'Complete valid contribution periods to calculate retirement status')
                  : (pensionDetails.yearsUntilRetirement ?? 0) <= 0
                  ? t('pension.stats.retirementStatus.eligible')
                  : t('pension.stats.retirementStatus.yearsRemaining', { years: pensionDetails.yearsUntilRetirement })
                }
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabbed Interface - Screen only */}
      <div className="print:hidden">
        <Tabs value={activeTab} onValueChange={tab => setActiveTab(tab as ResultsTab)}>
          <TabsList label={t('pension.stats.pensionEstimate.title')}>
            <TabsTrigger value="overview"><TrendingUp size={16} />{t('tabs.overview')}</TabsTrigger>
            <TabsTrigger value="progress"><Activity size={16} />{t('tabs.progress')}</TabsTrigger>
            <TabsTrigger value="planning">
              <Compass size={16} />{t('tabs.planning')}
              {gapCount > 0 && <Badge tone="warning" aria-label={gapCount + ' items'}>{gapCount}</Badge>}
            </TabsTrigger>
          </TabsList>
          <TabsContent value={activeTab} className="mt-5">
          {activeTab === 'overview' && (
            <div className="overview-grid">
        <div className="overview-cards">
          {/* Timeline Card */}
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm dark:border-dark-border dark:bg-dark-bg-secondary print-no-break">
            <div className="border-b border-slate-200 bg-slate-50 p-4 dark:border-dark-border dark:bg-dark-bg">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-gray-500 dark:text-dark-text-muted" />
                <h3 className="font-medium text-gray-900 dark:text-dark-text">{t('pension.stats.timeline.title')}</h3>
              </div>
            </div>

            <div className="p-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-sm text-gray-600 dark:text-dark-text-secondary mb-1">{t('pension.stats.timeline.currentAge')}</div>
                  <div className="text-lg font-medium dark:text-dark-text">{pensionDetails.currentAge ?? '—'} {pensionDetails.currentAge !== undefined ? t('pension.stats.timeline.years') : ''}</div>
                </div>
                <div>
                  <div className="text-sm text-gray-600 dark:text-dark-text-secondary mb-1">{t('pension.stats.timeline.retirementAge')}</div>
                  <div className="text-lg font-medium dark:text-dark-text">{standardAge} {t('pension.stats.timeline.years')}</div>
                </div>
              </div>

              <div className="mt-6">
                <div className="flex justify-between text-sm text-gray-600 dark:text-dark-text-secondary mb-2">
                  <span id="contribution-progress-label">{t('pension.stats.contributionProgress.title')}</span>
                  <span>{Math.round(pensionDetails.totalContributiveYears || 0)} / {COMPLETE_CONTRIBUTION_YEARS} {t('pension.stats.contributionProgress.years')}</span>
                </div>
                <div
                  className="w-full bg-gray-100 dark:bg-dark-bg rounded-full h-2.5"
                  role="progressbar"
                  aria-valuenow={Math.round(pensionDetails.totalContributiveYears || 0)}
                  aria-valuemin={0}
                  aria-valuemax={COMPLETE_CONTRIBUTION_YEARS}
                  aria-labelledby="contribution-progress-label"
                  aria-valuetext={getProgressDescription(
                    Math.round(pensionDetails.totalContributiveYears || 0),
                    COMPLETE_CONTRIBUTION_YEARS,
                    t('pension.stats.contributionProgress.title')
                  )}
                >
                  <div
                    className="bg-blue-500 h-2.5 rounded-full"
                    style={{
                      width: `${Math.min(100, ((pensionDetails.totalContributiveYears || 0) / COMPLETE_CONTRIBUTION_YEARS) * 100)}%`
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

              {/* Points Breakdown Card */}
          <Card className="print-no-break" density="compact">
            <CardHeader>
              <CardTitle>{t('pension.stats.pointsBreakdown.title')}</CardTitle>
            </CardHeader>
            <CardContent>
              {pointItems.some(item => item.value > 0) && (
                <BreakdownBar label={t('pension.stats.pointsBreakdown.title')}
                  format={formatPoints} items={pointItems} />
              )}
              <BreakdownList>
                {pointItems.filter(item => !item.value || item.value < 0).map(item => (
                  <BreakdownRow key={item.label} label={item.label} value={formatPoints(item.value)} />
                ))}
                <BreakdownRow label={t('pension.stats.pointsBreakdown.totalPoints')} value={formatPoints(pensionDetails.totalPoints)} />
              </BreakdownList>
            </CardContent>
          </Card>
            </div>
            {pensionDetails.monthlyPension > 0 && (
              <PensionComparisonWidget monthlyPension={pensionDetails.monthlyPension} />
            )}
            </div>
          )}

          {/* Progress & Analysis Tab */}
          {activeTab === 'progress' && (
            <div className="space-y-6">
              {/* Retirement Countdown */}
              {inputs.birthDate && (
                <RetirementCountdown
                  birthDate={inputs.birthDate}
                  currentAge={pensionDetails.currentAge || 0}
                />
              )}

              {/* Stability Bonus Tracker */}
              {inputs.birthDate && inputs.contributionPeriods && inputs.contributionPeriods.length > 0 && (
                <StabilityBonusTracker
                  contributionPeriods={inputs.contributionPeriods}
                  birthDate={inputs.birthDate}
                  totalContributiveYears={pensionDetails.totalContributiveYears || 0}
                  stabilityPoints={pensionDetails.stabilityPoints}
                />
              )}

              {/* Period Summary Timeline */}
              <PeriodSummaryTimeline
                contributionPeriods={inputs.contributionPeriods || []}
                birthDate={inputs.birthDate}
              />

              {/* Period Breakdown */}
              <div className="bg-white dark:bg-dark-bg-secondary rounded-xl shadow-sm border border-gray-200 dark:border-dark-border overflow-hidden">
                <div className="p-4 border-b border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bg">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-gray-500 dark:text-dark-text-muted" />
                    <h2 className="font-medium text-gray-900 dark:text-dark-text">{t('pension.stats.periodBreakdown.title')}</h2>
                  </div>
                </div>

                <div className="divide-y divide-gray-200 dark:divide-dark-border">
                  {inputs.contributionPeriods?.map((period, index) => {
                    if (!period.fromDate || !period.toDate) return null;

                    const startDate = new Date(period.fromDate);
                    const endDate = new Date(period.toDate);

                    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) return null;

                    const years = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
                    const points = calculatePeriodPoints(period);
                    const pointPercentage = pensionDetails.totalPoints > 0 ? (points / pensionDetails.totalPoints) * 100 : 0;
                    const isContributive = !period.nonContributiveType;

                    return (
                      <div key={index} className="p-4">
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="flex items-center gap-2">
                              {isContributive ? (
                                <Briefcase className="w-4 h-4 text-blue-500" />
                              ) : (
                                <Clock className="w-4 h-4 text-orange-500" />
                              )}
                              <h3 className="font-medium text-gray-900 dark:text-dark-text">
                                {isContributive ? period.company : t(`pension.contributionPeriods.nonContributivePeriod.${period.nonContributiveType}`)}
                              </h3>
                            </div>
                            <p className="text-sm text-gray-500 dark:text-dark-text-muted mt-1">
                              {format(startDate, 'MMM yyyy')} - {format(endDate, 'MMM yyyy')}
                            </p>
                          </div>
                          <div className="text-right">
                            <div className="text-sm font-medium text-gray-900 dark:text-dark-text">
                              {formatPoints(points)} {t('common.points')}
                            </div>
                            <div className="text-sm text-gray-500 dark:text-dark-text-muted">
                              {formatYears(years)} {t('common.years')}
                            </div>
                          </div>
                        </div>

                        {isContributive && (
                          <div className="mt-2 grid grid-cols-2 gap-4 text-sm text-gray-500 dark:text-dark-text-muted">
                            <div>
                              <span className="font-medium">{t('pension.stats.periodBreakdown.monthlyGrossSalary')}:</span>{' '}
                              {formatCurrency(period.monthlyGrossSalary || 0)}
                            </div>
                            <div>
                              <span className="font-medium">{t('pension.stats.periodBreakdown.workingCondition')}:</span>{' '}
                              {t(`pension.contributionPeriods.workingCondition.${period.workingCondition || 'normal'}`)}
                              {period.workingCondition && period.workingCondition !== 'normal' && (
                                <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-a11y-success-bg text-a11y-success-text">
                                  +{getWorkingConditionBonusPercentage(period.workingCondition)}%
                                </span>
                              )}
                            </div>
                          </div>
                        )}

                        {!isContributive && (
                          <div className="mt-2 text-sm text-gray-500 dark:text-dark-text-muted">
                            <span className="font-medium">{t('pension.stats.periodBreakdown.nonContributiveType')}:</span>{' '}
                            {t(`pension.contributionPeriods.nonContributivePeriod.${period.nonContributiveType}`)}
                          </div>
                        )}

                        <div className="mt-3">
                          <div className="w-full bg-gray-100 dark:bg-dark-bg rounded-full h-1.5">
                            <div
                              className={`h-1.5 rounded-full ${
                                isContributive ? 'bg-blue-500' : 'bg-orange-500'
                              }`}
                              style={{
                                width: `${pointPercentage}%`,
                              }}
                            />
                          </div>
                          <div className="text-xs text-gray-500 dark:text-dark-text-muted mt-1">
                            {formatPercentage(pointPercentage)} {t('pension.stats.periodBreakdown.percentageOfTotal')}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {(!inputs.contributionPeriods || inputs.contributionPeriods.length === 0) && (
                    <div className="p-6 text-center text-gray-500 dark:text-dark-text-muted">
                      {t('pension.stats.periodBreakdown.noPeriodsYet')}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Planning & Scenarios Tab */}
          {activeTab === 'planning' && (
            <div className="space-y-6">
              {/* What-If Scenarios Panel */}
              <WhatIfScenarioPanel
                currentInputs={inputs}
                pensionDetails={pensionDetails}
                monthlyPension={pensionDetails.monthlyPension}
              />

              {/* Gap Analysis */}
              {inputs.contributionPeriods && inputs.contributionPeriods.length > 0 && (
                <ContributionGapAnalysis
                  gapAnalysis={gapAnalysis}
                  hasGaps={hasGaps}
                />
              )}

              {/* Contribution Recommendations */}
              {inputs.birthDate && inputs.contributionPeriods && inputs.contributionPeriods.length > 0 && (
                <ContributionRecommendations
                  inputs={inputs}
                  pensionDetails={pensionDetails}
                />
              )}

              {/* Early Retirement Scenarios */}
              {pensionDetails.monthlyPension > 0 && (
                <EarlyRetirementScenarios
                  monthlyPension={pensionDetails.monthlyPension}
                  currentAge={pensionDetails.currentAge || 0}
                  totalContributiveYears={pensionDetails.totalContributiveYears || 0}
                />
              )}

              {/* Inflation Impact Analysis */}
              {pensionDetails.monthlyPension > 0 && (
                <InflationAdjustment
                  monthlyPension={pensionDetails.monthlyPension}
                  yearsUntilRetirement={pensionDetails.yearsUntilRetirement}
                />
              )}

              {/* Special Retirement Eligibility */}
              {inputs.birthDate && inputs.contributionPeriods && inputs.contributionPeriods.length > 0 && (
                <SpecialRetirementEligibility
                  contributionPeriods={inputs.contributionPeriods}
                  birthDate={inputs.birthDate}
                  totalContributiveYears={pensionDetails.totalContributiveYears || 0}
                />
              )}
            </div>
          )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Print-only content - all tabs visible when printing */}
      {isPrinting && <div className="hidden print:block print:space-y-6">
        {/* Overview content */}
        <div className="space-y-6">
          <h2 className="text-xl font-bold">{t('tabs.overview')}</h2>

          {/* Timeline Card */}
          <div className="bg-white dark:bg-dark-bg-secondary rounded-xl shadow-sm border border-gray-200 dark:border-dark-border overflow-hidden">
            <div className="p-4 border-b border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bg">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-gray-500 dark:text-dark-text-muted" />
                <h3 className="font-medium text-gray-900 dark:text-dark-text">{t('pension.stats.timeline.title')}</h3>
              </div>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-sm text-gray-600 dark:text-dark-text-secondary mb-1">{t('pension.stats.timeline.currentAge')}</div>
                  <div className="text-lg font-medium dark:text-dark-text">{pensionDetails.currentAge ?? '—'} {pensionDetails.currentAge !== undefined ? t('pension.stats.timeline.years') : ''}</div>
                </div>
                <div>
                  <div className="text-sm text-gray-600 dark:text-dark-text-secondary mb-1">{t('pension.stats.timeline.retirementAge')}</div>
                  <div className="text-lg font-medium dark:text-dark-text">{standardAge} {t('pension.stats.timeline.years')}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Pension Estimate */}
          <section className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl shadow-lg border border-blue-400 overflow-hidden">
            <div className="p-4 border-b border-blue-400/30 bg-white/10">
              <h2 className="font-medium text-white">{t('pension.stats.pensionEstimate.title')}</h2>
            </div>
            <div className="p-6 text-center text-white">
              <div className="text-3xl font-bold">{formatCurrency(pensionDetails.monthlyPension)}</div>
              <div className="text-sm mt-2">Yearly: {formatCurrency(pensionDetails.monthlyPension * 12)}</div>
            </div>
          </section>
        </div>

        {/* Progress content */}
        <div className="space-y-6 page-break-before">
          <h2 className="text-xl font-bold">{t('tabs.progress')}</h2>
          {inputs.birthDate && (
            <RetirementCountdown
              birthDate={inputs.birthDate}
              currentAge={pensionDetails.currentAge || 0}
            />
          )}
        </div>

        {/* Planning content */}
        <div className="space-y-6 page-break-before">
          <h2 className="text-xl font-bold">{t('tabs.planning')}</h2>
          {pensionDetails.monthlyPension > 0 && (
            <EarlyRetirementScenarios
              monthlyPension={pensionDetails.monthlyPension}
              currentAge={pensionDetails.currentAge || 0}
              totalContributiveYears={pensionDetails.totalContributiveYears || 0}
            />
          )}
        </div>
      </div>}
    </div>
  );
};

export default PensionStats;
