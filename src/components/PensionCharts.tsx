import Preact from 'preact/compat';
import { BreakdownBar } from '@pocroianu/ui/preact';
import { ContributionPeriod } from '../types/pensionTypes';
import { formatYears } from '../utils/formatters';
import { useTranslation } from '../i18n/useTranslation';
import SalaryHistoryChart from './SalaryHistoryChart';
import CumulativePointsChart from './CumulativePointsChart';

interface Props {
  contributionPeriods: ContributionPeriod[];
  birthDate: string;
  contributesToPillarII?: boolean;
  className?: string;
}

const PensionCharts: Preact.FC<Props> = ({ contributionPeriods, birthDate, contributesToPillarII = false, className = '' }) => {
  const { t, i18n } = useTranslation();

  // Calculate data for the contribution type breakdown
  const contributionTypeData = Preact.useMemo(() => {
    const data = {
      normal: 0,
      special: 0,
      nonContributive: 0,
    };

    contributionPeriods.forEach(period => {
      if (!period.fromDate || !period.toDate) return;
      
      const years = (new Date(period.toDate).getTime() - new Date(period.fromDate).getTime()) / (1000 * 60 * 60 * 24 * 365.25);
      
      if (period.nonContributiveType) {
        data.nonContributive += years;
      } else if (period.workingCondition === 'specialConditions' || period.workingCondition === 'groupI' || period.workingCondition === 'groupII') {
        data.special += years;
      } else {
        data.normal += years;
      }
    });

    return [
      { label: t('guide.regular'), value: data.normal, color: 'var(--pui-series-1)' },
      { label: t('guide.special'), value: data.special, color: 'var(--pui-series-3)' },
      { label: t('guide.nonContributive'), value: data.nonContributive, color: 'var(--pui-series-4)' },
    ];
  }, [contributionPeriods, t]);

  // Calculate data for the period type breakdown
  const periodTypeData = Preact.useMemo(() => {
    const periodData: Record<string, { years: number; label: string }> = {};

    contributionPeriods.forEach(period => {
      if (!period.fromDate || !period.toDate) return;
      
      const years = (new Date(period.toDate).getTime() - new Date(period.fromDate).getTime()) / (1000 * 60 * 60 * 24 * 365.25);
      
      let key: string;
      let label: string;
      
      if (period.nonContributiveType) {
        // Studies are listed per institution
        const place = period.nonContributiveType === 'university' ? period.company : '';
        key = `${period.nonContributiveType}_${place || ''}`;
        label = t(`pension.contributionPeriods.nonContributivePeriod.${period.nonContributiveType}`) + (place ? ` - ${place}` : '');
      } else {
        key = `employment_${period.company || ''}`;
        label = `${period.company || t('guide.chartsUnknown')} (${t(`pension.contributionPeriods.workingCondition.${period.workingCondition || 'normal'}Short`)})`;
      }
      
      if (!periodData[key]) {
        periodData[key] = { years: 0, label };
      }
      periodData[key].years += years;
    });

    return Object.values(periodData).map(({ label, years }) => ({ label, value: years }));
  }, [contributionPeriods, t]);

  const years = (value: number) => `${formatYears(value)} ${t('common.years')}`;

  return (
    <div className={`chart-stack space-y-6 ${className}`}>
      {/* Cumulative Points Accumulation Chart - Line chart showing points growth over time */}
      <CumulativePointsChart
        contributionPeriods={contributionPeriods}
        birthDate={birthDate}
        contributesToPillarII={contributesToPillarII}
      />

      {/* Salary History Chart - Line chart comparing salary to national average */}
      <SalaryHistoryChart contributionPeriods={contributionPeriods} />

      {/* Contribution Analysis - shares of total time */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm print-chart-container">
        <div className="border-b border-slate-200 bg-slate-50 p-4">
          <h3 className="font-medium text-gray-900">{t('pension.contributionAnalysis.title')}</h3>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <h4 className="text-sm font-medium text-gray-900 mb-4 text-center">{t('guide.chartsType')}</h4>
              <BreakdownBar items={contributionTypeData} label={t('guide.chartsType')} format={years} locale={i18n.language} />
            </div>
            <div>
              <h4 className="text-sm font-medium text-gray-900 mb-4 text-center">{t('guide.chartsPeriods')}</h4>
              <BreakdownBar items={periodTypeData} label={t('guide.chartsPeriods')} format={years} locale={i18n.language} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PensionCharts;
