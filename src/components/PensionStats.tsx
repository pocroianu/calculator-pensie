import { romanianDate, VERIFIED_THROUGH } from '../data/pensionRates';
import Preact, { useEffect, useRef, useState } from 'preact/compat';
import { AlertCircle, CheckCircle, Clock, Briefcase } from 'lucide-preact';
import { PensionDetails, ContributionPeriod, PensionInputs } from '../types/pensionTypes';
import {
  RETIREMENT_AGE,
  MINIMUM_CONTRIBUTION_YEARS,
  COMPLETE_CONTRIBUTION_YEARS,
  getMinimumSocialPension,
  PENSION_TAX_FREE_THRESHOLD,
  calculatePeriodPoints as computePeriodPoints,
  calculateNetPension,
  getWorkingConditionMonthlyBonus,
} from '../utils/pensionCalculations';
import { useTranslation } from '../i18n/useTranslation';
import { formatMonth } from '../utils/periodDisplay';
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
import PrintHeader from './PrintHeader';
import PrintSummary from './PrintSummary';
import {
  AnimatedNumber, Badge, Meter, BreakdownBar, BreakdownList, BreakdownRow, Card, CardContent,
  CardHeader, CardTitle, Tabs, TabsContent, TabsList, TabsTrigger,
} from '@pocroianu/ui/preact';
import { debouncedAnnounce, getProgressDescription } from '../utils/accessibility';

interface Props {
  standardAge?: number;
  standardAgeMonths?: number;
  pensionDetails: PensionDetails;
  inputs: PensionInputs;
  isSample?: boolean;
  /** Law and point value behind the amount. */
  basis?: string;
  /** A new object opens that tab. */
  requestedTab?: { tab: ResultsTab };
  nextStep?: Preact.ReactNode;
  actions?: Preact.ReactNode;
  charts?: Preact.ReactNode;
  /** Hidden until there is something to explain. */
  showDetails?: boolean;
}

export type ResultsTab = 'overview' | 'progress' | 'planning' | 'charts';

const isResultsTab = (value: string | null): value is ResultsTab =>
  value === 'overview' || value === 'progress' || value === 'planning' || value === 'charts';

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
  standardAgeMonths = 0,
  inputs,
  isSample = false,
  basis,
  requestedTab,
  nextStep,
  actions,
  charts,
  showDetails = true,
}) => {
  const { t, i18n } = useTranslation();
  const { gapAnalysis, hasGaps } = useGapAnalysis(inputs);
  const previousPensionRef = useRef<number>(0);
  const [activeTab, setActiveTab] = useState<ResultsTab>(getInitialTab);
  const [isPrinting, setIsPrinting] = useState(false);
  const hasCalculationError = Boolean(pensionDetails.error);

  useEffect(() => {
    if (requestedTab) setActiveTab(requestedTab.tab);
  }, [requestedTab]);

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

  // Single source of truth: delegate period point calculation to pensionCalculations.ts
  const calculatePeriodPoints = (period: ContributionPeriod) =>
    computePeriodPoints(period, { contributesToPillarII: inputs.contributesToPillarII });

  const minimumStageYears = pensionDetails.minimumContributionYears ?? MINIMUM_CONTRIBUTION_YEARS;
  const completeStageYears = pensionDetails.completeContributionYears ?? COMPLETE_CONTRIBUTION_YEARS;
  const completeStageDecimal = completeStageYears + (pensionDetails.completeContributionMonths ?? 0) / 12;

  // WCAG AA Compliant validation status colors
  // All text maintains minimum 4.5:1 contrast ratio on backgrounds
  const getValidationStatus = () => {
    // The only other error is "too few years", which has its own translated message below.
    if (pensionDetails.error === 'overlappingPeriods') {
      return {
        type: 'error',
        icon: <AlertCircle className="w-5 h-5 text-a11y-error-icon" />,
        message: t('pension.contributionPeriods.validation.calculationBlockedByOverlap'),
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

    const effectiveYears = pensionDetails.eligibilityYears ?? pensionDetails.totalContributiveYears ?? 0;

    if (effectiveYears < minimumStageYears) {
      return {
        type: 'warning',
        icon: <AlertCircle className="w-5 h-5 text-a11y-warning-icon" />,
        message: t('pension.stats.validation.minimumContributionYears', { years: Math.ceil(minimumStageYears - effectiveYears), minimum: minimumStageYears }),
        color: 'bg-a11y-warning-bg-subtle border-a11y-warning-border text-a11y-warning-text'
      };
    }

    if (effectiveYears < completeStageDecimal) {
      return {
        type: 'info',
        icon: <CheckCircle className="w-5 h-5 text-a11y-info-icon" />,
        message: t('pension.stats.validation.completeContributionYears', { years: Math.ceil(completeStageDecimal - effectiveYears), complete: completeStageYears }),
        color: 'bg-a11y-neutral-bg-subtle border-a11y-neutral-border text-a11y-neutral-text'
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
  const contributiveYears = pensionDetails.totalContributiveYears || 0;
  const eligibilityYears = pensionDetails.eligibilityYears ?? contributiveYears;

  const socialIndemnityTopUp = pensionDetails.socialIndemnityTopUp ?? 0;
  const effectiveGross = pensionDetails.effectiveGrossPension ?? pensionDetails.monthlyPension;
  const taxBreakdown = pensionDetails.netMonthlyPension !== undefined
    ? {
        netMonthly: pensionDetails.netMonthlyPension,
        cass: pensionDetails.cassDeduction ?? 0,
        incomeTax: pensionDetails.incomeTaxDeduction ?? 0,
      }
    : calculateNetPension(effectiveGross);
  const formattedRetirementAge = standardAgeMonths > 0
    ? t('pension.stats.timeline.yearsAndMonths', { years: standardAge, months: standardAgeMonths })
    : `${standardAge} ${t('pension.stats.timeline.years')}`;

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

      <div className="estimate-column">
        <div className="estimate-sticky">
        <section
          className="estimate print-no-break"
          data-tour="pension-estimate"
          aria-labelledby="pension-estimate-heading"
        >
          <div className="estimate-face pui-result" style={{ '--pui-share': typeof replacement === 'number' ? Math.min(1, Math.max(0, replacement / 200)) : 0 }}>
            <div className="estimate-title">
              <h2 id="pension-estimate-heading">{t(isSample ? 'guide.sample.estimate' : 'pension.stats.pensionEstimate.title')}</h2>
              {isSample && <span className="sample-badge" data-testid="sample-badge">{t('guide.sample.badge')}</span>}
            </div>
            {pensionDetails.monthlyPension > 0 ? (
              <>
                <div className="estimate-amount" aria-labelledby="monthly-pension-label" role="status">
                  <AnimatedNumber instant value={pensionDetails.monthlyPension} format={formatCurrency} />
                </div>
                <div id="monthly-pension-label" className="estimate-period">{t('pension.stats.pensionEstimate.monthlyPension')}</div>
                <div className="estimate-year">
                  <span>{t('pension.stats.pensionEstimate.yearlyPension')}</span>
                  <strong>{formatCurrency(pensionDetails.monthlyPension * 12)}</strong>
                </div>
                <p className="estimate-kind">{t('guide.result.gross')}</p>
                <div className="estimate-net" data-testid="net-pension-estimate">
                  <div className="estimate-net-row">
                    <span>{t('pension.stats.pensionEstimate.netMonthly')}</span>
                    <strong>{formatCurrency(taxBreakdown.netMonthly)}</strong>
                  </div>
                  {(taxBreakdown.cass > 0 || taxBreakdown.incomeTax > 0) ? (
                    <p className="estimate-tax-detail">
                      {t('pension.stats.pensionEstimate.taxBreakdown', {
                        cass: formatCurrency(taxBreakdown.cass),
                        tax: formatCurrency(taxBreakdown.incomeTax),
                        threshold: formatCurrency(PENSION_TAX_FREE_THRESHOLD),
                      })}
                    </p>
                  ) : (
                    <p className="estimate-tax-detail">
                      {t('pension.stats.pensionEstimate.taxExempt', {
                        threshold: formatCurrency(PENSION_TAX_FREE_THRESHOLD),
                      })}
                    </p>
                  )}
                </div>
                {(romanianDate(new Date()) > VERIFIED_THROUGH ||
                  inputs.contributionPeriods?.some(period => period.toDate > VERIFIED_THROUGH)) && (
                  <p className="estimate-social-floor" data-testid="estimated-rates">
                    {t('pension.stats.pensionEstimate.estimatedRates', { year: VERIFIED_THROUGH.slice(0, 4) })}
                  </p>
                )}
                {socialIndemnityTopUp > 0 && (
                  <p className="estimate-social-floor" data-testid="social-indemnity-note">
                    {t('pension.stats.pensionEstimate.socialIndemnityNote', {
                      minimum: formatCurrency(getMinimumSocialPension()),
                      topUp: formatCurrency(socialIndemnityTopUp),
                    })}
                  </p>
                )}
              </>
            ) : (
              <p className="estimate-blocked" data-testid="pension-blocked-message" role="status">
                {pensionDetails.error === 'overlappingPeriods'
                  ? t('pension.contributionPeriods.validation.calculationBlockedByOverlap')
                  : inputs.contributionPeriods?.length
                    ? t('pension.stats.pensionEstimate.completeMinimum')
                    : t('guide.result.empty')}
              </p>
            )}
          </div>

          <div className="estimate-body">
            {!hasCalculationError || pensionDetails.error !== 'overlappingPeriods' ? (
              <div className="stage">
                <div className="stage-head">
                  <span>{t('guide.result.stage')}</span>
                  <strong>{t('guide.result.stageValue', { years: Math.floor(eligibilityYears), complete: completeStageYears })}</strong>
                </div>
                <Meter
                  label={t('guide.result.stage')}
                  value={Math.min(completeStageDecimal, eligibilityYears)}
                  max={completeStageDecimal}
                  reference={minimumStageYears}
                  valueText={t('guide.result.stageValue', { years: Math.floor(eligibilityYears), complete: completeStageYears })}
                />
                <p>{t('guide.result.stageHint', { minimum: minimumStageYears, complete: completeStageYears })}</p>
              </div>
            ) : null}

            <div className={`status-line rounded-lg ${validationStatus.color}`} role="status">
              <span aria-hidden="true">{validationStatus.icon}</span>
              <p>{validationStatus.message}</p>
            </div>
            {inputs.birthDate && Number.isFinite(pensionDetails.yearsUntilRetirement) && (
              <div className={`status-line rounded-lg ${(pensionDetails.yearsUntilRetirement ?? 0) <= 0 ? 'bg-a11y-info-bg-subtle border-a11y-info-border text-a11y-info-text' : 'bg-a11y-neutral-bg-subtle border-a11y-neutral-border text-a11y-neutral-text'}`}>
                <Clock className="w-5 h-5" aria-hidden="true" />
                <p>
                  {(pensionDetails.yearsUntilRetirement ?? 0) <= 0
                    ? t('pension.stats.retirementStatus.eligible')
                    : t('pension.stats.retirementStatus.yearsRemaining', { years: pensionDetails.yearsUntilRetirement })}
                </p>
              </div>
            )}
          </div>

          {nextStep}
        </section>
        {actions}
        </div>
      </div>

      {showDetails && <div className="estimate-details" id="estimate-details" tabIndex={-1} aria-label={t('guide.details')} role="group">
        <Tabs value={activeTab} onValueChange={tab => setActiveTab(tab as ResultsTab)}>
          <TabsList className="print:hidden" label={t('guide.details')}>
            <TabsTrigger value="overview">{t('tabs.overview')}</TabsTrigger>
            <TabsTrigger value="progress">{t('tabs.progress')}</TabsTrigger>
            <TabsTrigger value="planning">
              {t('tabs.planning')}
              {gapCount > 0 && <Badge tone="warning" aria-label={t('pension.gapAnalysis.title') + ': ' + gapCount}>{gapCount}</Badge>}
            </TabsTrigger>
            {charts && <TabsTrigger value="charts">{t('tabs.charts')}</TabsTrigger>}
          </TabsList>
          <TabsContent value={activeTab} className="mt-5">
          <div className="print:hidden" key={activeTab}>
          {activeTab === 'overview' && (
            <div className="overview-grid">
              <p className="estimate-formula">
                <span>{t('pension.stats.pensionEstimate.formula')}</span>
                {basis && <span>{basis}</span>}
                {pensionDetails.pillarIIApplied && <span>{t('pension.stats.pensionEstimate.pillarIINote')}</span>}
              </p>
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
                  <div className="text-lg font-medium dark:text-dark-text">{formattedRetirementAge}</div>
                </div>
              </div>

              <div className="mt-6">
                <div className="flex justify-between text-sm text-gray-600 dark:text-dark-text-secondary mb-2">
                  <span id="contribution-progress-label">{t('pension.stats.contributionProgress.title')}</span>
                  <span>{Math.round(eligibilityYears)} / {completeStageYears} {t('pension.stats.contributionProgress.years')}</span>
                </div>
                <div
                  className="w-full bg-gray-100 dark:bg-dark-bg rounded-full h-2.5"
                  role="progressbar"
                  aria-valuenow={Math.round(eligibilityYears)}
                  aria-valuemin={0}
                  aria-valuemax={completeStageYears}
                  aria-labelledby="contribution-progress-label"
                  aria-valuetext={getProgressDescription(
                    Math.round(eligibilityYears),
                    completeStageYears,
                    t('pension.stats.contributionProgress.title')
                  )}
                >
                  <div
                    className="bg-blue-500 h-2.5 rounded-full"
                    style={{
                      width: `${Math.min(100, (eligibilityYears / completeStageDecimal) * 100)}%`
                    }}
                  />
                </div>
              </div>
              {typeof replacement === 'number' && gross && (
                <dl className="replacement">
                  <dt>{t('pension.stats.pensionEstimate.rate')} ({formatCurrency(gross)})</dt>
                  <dd>{formatPercentage(replacement)}</dd>
                </dl>
              )}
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
            <div className="progress-grid">
              {/* Retirement Countdown */}
              {inputs.birthDate && (
                <RetirementCountdown
                  birthDate={inputs.birthDate}
                  currentAge={pensionDetails.currentAge || 0}
                  retirementAgeYears={standardAge}
                  retirementAgeMonths={standardAgeMonths}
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
                              {formatMonth(startDate, i18n.language)} - {formatMonth(endDate, i18n.language)}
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
                                  +{formatPoints(getWorkingConditionMonthlyBonus(period.workingCondition))}/{t('common.yearShort')}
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
                  totalContributiveYears={eligibilityYears}
                  birthDate={inputs.birthDate}
                  gender={inputs.gender}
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
                  totalContributiveYears={eligibilityYears}
                  gender={inputs.gender}
                  childrenCount={inputs.childrenCount}
                />
              )}
            </div>
          )}
          </div>
          {/* Stays mounted so the charts are ready when printing */}
          {charts && <div className={activeTab === 'charts' ? 'charts-panel' : 'charts-panel charts-print-only'}>{charts}</div>}
          </TabsContent>
        </Tabs>
      </div>}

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
