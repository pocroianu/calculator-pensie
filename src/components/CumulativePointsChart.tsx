import Preact from 'preact/compat';
import { LineChart } from '@pocroianu/ui/preact';
import { ContributionPeriod } from '../types/pensionTypes';
import { cumulativePointsByYear } from '../utils/pensionCalculations';
import { useTranslation } from '../i18n/useTranslation';
import { formatPoints } from '../utils/formatters';
import { TrendingUp } from 'lucide-preact';

interface Props {
  contributionPeriods: ContributionPeriod[];
  birthDate: string;
  contributesToPillarII?: boolean;
}

const CumulativePointsChart: Preact.FC<Props> = ({ contributionPeriods, contributesToPillarII = false }) => {
  const { t } = useTranslation();

  const chartData = Preact.useMemo(
    () => cumulativePointsByYear(contributionPeriods, { contributesToPillarII }),
    [contributionPeriods, contributesToPillarII]
  );

  // If no data, show placeholder
  if (!chartData || chartData.length === 0) {
    return (
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="p-4 border-b border-gray-200 bg-gray-50">
          <h3 className="font-medium text-gray-900">{t('pension.pointsAccumulation.title')}</h3>
        </div>
        <div className="p-6 text-center text-gray-500">
          <p>{t('pension.pointsAccumulation.noData')}</p>
        </div>
      </div>
    );
  }

  // Get final totals for display
  const finalData = chartData[chartData.length - 1];

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="p-4 border-b border-gray-200 bg-gray-50">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-emerald-500" />
          <h3 className="font-medium text-gray-900">{t('pension.pointsAccumulation.title')}</h3>
        </div>
        <p className="text-sm text-gray-500 mt-1">{t('pension.pointsAccumulation.description')}</p>
      </div>

      <div className="p-6">
        {/* Summary Statistics - WCAG AA Compliant */}
        <div className="chart-metrics grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4 mb-6">
          <div className="text-center p-3 bg-a11y-emerald-bg rounded-lg">
            <div className="text-lg font-semibold text-a11y-emerald-text">
              {formatPoints(finalData.totalPoints)}
            </div>
            <div className="text-xs text-a11y-neutral-text-muted">{t('pension.pointsAccumulation.totalPointsLabel')}</div>
          </div>

          <div className="text-center p-3 bg-a11y-info-bg rounded-lg">
            <div className="text-lg font-semibold text-a11y-info-text">
              {formatPoints(finalData.contributionPoints)}
            </div>
            <div className="text-xs text-a11y-neutral-text-muted">{t('pension.pointsAccumulation.contributionLabel')}</div>
          </div>

          <div className="text-center p-3 bg-a11y-purple-bg rounded-lg">
            <div className="text-lg font-semibold text-a11y-purple-text">
              {formatPoints(finalData.stabilityPoints)}
            </div>
            <div className="text-xs text-a11y-neutral-text-muted">{t('pension.pointsAccumulation.stabilityLabel')}</div>
          </div>

          <div className="text-center p-3 bg-a11y-pink-bg rounded-lg">
            <div className="text-lg font-semibold text-a11y-pink-text">
              {formatPoints(finalData.nonContributivePoints)}
            </div>
            <div className="text-xs text-a11y-neutral-text-muted">{t('pension.pointsAccumulation.nonContributiveLabel')}</div>
          </div>
        </div>

        {/* Chart */}
        <LineChart
          label={t('pension.pointsAccumulation.title')}
          labels={chartData.map(d => d.year.toString())}
          categoryLabel={t('pension.pointsAccumulation.year')}
          tableLabel={t('common.viewData')}
          format={value => `${formatPoints(value)} ${t('common.points')}`}
          formatTick={value => String(Math.round(value * 10) / 10)}
          height={300}
          series={[
            {
              label: t('pension.pointsAccumulation.totalPoints'),
              color: 'var(--pui-series-0)',
              values: chartData.map(d => d.totalPoints),
            },
            {
              label: t('pension.pointsAccumulation.contributionPoints'),
              color: 'var(--pui-series-1)',
              area: true,
              values: chartData.map(d => d.contributionPoints),
            },
            {
              label: t('pension.pointsAccumulation.stabilityPoints'),
              color: 'var(--pui-series-3)',
              area: true,
              values: chartData.map(d => d.stabilityPoints),
            },
            {
              label: t('pension.pointsAccumulation.nonContributivePoints'),
              color: 'var(--pui-series-4)',
              area: true,
              values: chartData.map(d => d.nonContributivePoints),
            },
          ]}
        />

        {/* Legend explanation */}
        <div className="mt-4 pt-4 border-t border-gray-200">
          <div className="flex flex-wrap gap-4 text-xs text-gray-500">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: 'var(--pui-series-0)' }}></span>
              <span>{t('pension.pointsAccumulation.legendTotal')}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: 'var(--pui-series-1)' }}></span>
              <span>{t('pension.pointsAccumulation.legendContribution')}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: 'var(--pui-series-3)' }}></span>
              <span>{t('pension.pointsAccumulation.legendStability')}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: 'var(--pui-series-4)' }}></span>
              <span>{t('pension.pointsAccumulation.legendNonContributive')}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CumulativePointsChart;
