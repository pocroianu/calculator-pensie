import Preact from 'preact/compat';
import { Award, TrendingUp, Target, CheckCircle, ChevronRight } from 'lucide-preact';
import { useTranslation } from '../i18n/useTranslation';
import { ContributionPeriod } from '../types/pensionTypes';
import { stabilityBreakdown, TIER2_END, TIER1_END, TIER1_START } from '../utils/pensionCalculations';
import { formatPoints } from '../utils/formatters';

interface Props {
  contributionPeriods: ContributionPeriod[];
  birthDate: string;
  totalContributiveYears: number;
  stabilityPoints: number;
}

interface TierInfo {
  tier: number;
  name: string;
  startYear: number;
  endYear: number;
  pointsPerYear: number;
  yearsWorked: number;
  pointsEarned: number;
  isComplete: boolean;
  isCurrent: boolean;
  isLocked: boolean;
}

const StabilityBonusTracker: Preact.FC<Props> = ({
  contributionPeriods,
  birthDate,
  totalContributiveYears,
  stabilityPoints
}) => {
  const { t } = useTranslation();

  const tiers: TierInfo[] = stabilityBreakdown(totalContributiveYears).tiers.map((tier, i) => ({
    ...tier,
    tier: i + 1,
    name: t('pension.stabilityTracker.tier' + (i + 1)),
    isComplete: totalContributiveYears >= tier.endYear,
    isCurrent: totalContributiveYears >= tier.startYear - 1 && totalContributiveYears < tier.endYear,
    isLocked: totalContributiveYears < tier.startYear - 1,
  }));
  const next = tiers.find(tier => tier.isLocked);
  const meetsMinimumContribution = totalContributiveYears >= TIER1_START - 1;

  // Calculate color classes based on tier
  const getTierColorClasses = (tier: TierInfo) => {
    if (tier.isLocked) {
      return {
        bg: 'bg-gray-50',
        border: 'border-gray-200',
        text: 'text-gray-400',
        progress: 'bg-gray-200'
      };
    }
    if (tier.isComplete) {
      return {
        bg: 'bg-green-50',
        border: 'border-green-200',
        text: 'text-green-600',
        progress: 'bg-green-500'
      };
    }
    if (tier.isCurrent) {
      return {
        bg: 'bg-blue-50',
        border: 'border-blue-200',
        text: 'text-blue-600',
        progress: 'bg-blue-500'
      };
    }
    return {
      bg: 'bg-gray-50',
      border: 'border-gray-200',
      text: 'text-gray-500',
      progress: 'bg-gray-300'
    };
  };

  // If no contribution periods or birth date, show a message
  if (!birthDate || contributionPeriods.length === 0) {
    return null;
  }

  return (
    <div
      className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden"
      data-testid="stability-bonus-tracker"
    >
      {/* Header */}
      <div className="p-4 border-b border-gray-200 bg-gray-50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-purple-500" />
            <h3 className="font-medium text-gray-900">{t('pension.stabilityTracker.title')}</h3>
          </div>
          <div className="text-sm text-gray-500">
            {formatPoints(stabilityPoints)} {t('common.points')}
          </div>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Overall Progress Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">{t('pension.stabilityTracker.overallProgress')}</span>
            <span className="font-medium text-gray-900">
              {formatPoints(totalContributiveYears)} {t('common.years')}
            </span>
          </div>
          <div className="relative">
            <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
              <div
                className="h-3 rounded-full bg-gradient-to-r from-purple-400 via-purple-500 to-purple-600 transition-colors duration-500"
                style={{ width: `${Math.min(100, (totalContributiveYears / TIER2_END) * 100)}%` }}
                data-testid="overall-progress-bar"
              />
            </div>
            {/* Tier markers */}
            <div className="absolute inset-0 flex items-center">
              {[TIER1_START - 1, TIER1_END].map((marker) => (
                <div
                  key={marker}
                  className={`absolute h-3 w-0.5 ${
                    totalContributiveYears >= marker ? 'bg-purple-200' : 'bg-gray-300'
                  }`}
                  style={{ left: `${(marker / TIER2_END) * 100}%` }}
                  title={`${marker} ${t('common.years')}`}
                />
              ))}
            </div>
          </div>
          <div className="flex justify-between text-xs text-gray-400">
            <span>0</span>
            <span>{TIER2_END}+</span>
          </div>
        </div>

        {/* Minimum Contribution Warning */}
        {!meetsMinimumContribution && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
            <div className="flex items-start gap-2">
              <Target className="w-5 h-5 text-yellow-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm text-yellow-700 font-medium">
                  {t('pension.stabilityTracker.minimumRequired')}
                </p>
                <p className="text-xs text-yellow-600 mt-1">
                  {t('pension.stabilityTracker.needMoreYears', {
                    years: Math.ceil(TIER1_START - 1 - totalContributiveYears)
                  })}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Tier Cards */}
        <div className="space-y-3">
          {tiers.map((tier) => {
            const colors = getTierColorClasses(tier);
            const tierProgress = tier.isLocked
              ? 0
              : Math.min(100, (tier.yearsWorked / (tier.endYear - tier.startYear + 1)) * 100);

            return (
              <div
                key={tier.tier}
                className={`${colors.bg} border ${colors.border} rounded-lg p-4 transition-colors duration-200`}
                data-testid={`tier-${tier.tier}`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    {tier.isComplete ? (
                      <CheckCircle className="w-5 h-5 text-green-500" />
                    ) : tier.isCurrent ? (
                      <TrendingUp className="w-5 h-5 text-blue-500" />
                    ) : (
                      <div className={`w-5 h-5 rounded-full border-2 ${tier.isLocked ? 'border-gray-300' : 'border-gray-400'}`} />
                    )}
                    <span className={`font-medium ${colors.text}`}>
                      {tier.name}
                    </span>
                    {tier.isCurrent && (
                      <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs font-medium rounded-full">
                        {t('pension.stabilityTracker.current')}
                      </span>
                    )}
                  </div>
                  <div className="text-right">
                    <div className={`text-sm font-medium ${colors.text}`}>
                      {formatPoints(tier.pointsPerYear)} {t('pension.stabilityTracker.pointsPerYear')}
                    </div>
                  </div>
                </div>

                {/* Tier Progress */}
                <div className="mt-3">
                  <div className="flex justify-between text-xs text-gray-500 mb-1">
                    <span>{formatPoints(tier.yearsWorked)} {t('common.years')}</span>
                    <span>
                      {formatPoints(tier.pointsEarned)} {t('common.points')}
                    </span>
                  </div>
                  {Number.isFinite(tier.endYear) && <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full ${colors.progress} transition-colors duration-300`}
                      style={{ width: `${tierProgress}%` }}
                    />
                  </div>}
                </div>
              </div>
            );
          })}
        </div>

        {/* Next Tier Info */}
        {next && meetsMinimumContribution && (
          <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
            <div className="flex items-center gap-3">
              <div className="flex-shrink-0">
                <ChevronRight className="w-6 h-6 text-purple-500" />
              </div>
              <div className="flex-grow">
                <p className="text-sm font-medium text-purple-700">
                  {t('pension.stabilityTracker.nextTier')}
                </p>
                <p className="text-xs text-purple-600 mt-1">
                  {t('pension.stabilityTracker.yearsToNextTier', {
                    years: Math.ceil(next.startYear - 1 - totalContributiveYears)
                  })}
                  {next.pointsPerYear > 0 && (
                    <span className="ml-2">
                      ({formatPoints(next.pointsPerYear)} {t('pension.stabilityTracker.pointsPerYear')})
                    </span>
                  )}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Summary Stats */}
        <div className="grid grid-cols-2 gap-4 pt-4 border-t border-gray-100">
          <div className="text-center">
            <div className="text-2xl font-bold text-purple-600">
              {formatPoints(stabilityPoints)}
            </div>
            <div className="text-xs text-gray-500 mt-1">
              {t('pension.stabilityTracker.totalStabilityPoints')}
            </div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-700">
              {formatPoints(totalContributiveYears)}
            </div>
            <div className="text-xs text-gray-500 mt-1">
              {t('pension.stabilityTracker.contributionYears')}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StabilityBonusTracker;
