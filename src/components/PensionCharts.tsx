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
  className?: string;
}

const PensionCharts: Preact.FC<Props> = ({ contributionPeriods, birthDate, className = '' }) => {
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
      { label: 'Normal Employment', value: data.normal, color: 'var(--pui-series-1)' },
      { label: 'Special Conditions', value: data.special, color: 'var(--pui-series-3)' },
      { label: 'Non-contributive', value: data.nonContributive, color: 'var(--pui-series-4)' },
    ];
  }, [contributionPeriods]);

  // Calculate data for the period type breakdown
  const periodTypeData = Preact.useMemo(() => {
    const periodData: Record<string, { years: number; label: string }> = {};

    contributionPeriods.forEach(period => {
      if (!period.fromDate || !period.toDate) return;
      
      const years = (new Date(period.toDate).getTime() - new Date(period.fromDate).getTime()) / (1000 * 60 * 60 * 24 * 365.25);
      
      let key: string;
      let label: string;
      
      if (period.nonContributiveType) {
        if (period.nonContributiveType === 'university') {
          key = `university_${period.company || 'Unknown'}`;
          label = `University - ${period.company || 'Unknown'}`;
        } else if (period.nonContributiveType === 'military') {
          key = 'military_service';
          label = 'Military Service';
        } else if (period.nonContributiveType === 'childCare') {
          key = 'child_care';
          label = 'Child Care Leave';
        } else if (period.nonContributiveType === 'medical') {
          key = 'medical_leave';
          label = 'Medical Leave';
        } else {
          key = period.nonContributiveType;
          label = period.nonContributiveType;
        }
      } else {
        key = `employment_${period.company || 'Unknown'}`;
        label = `${period.company || 'Unknown'} (${period.workingCondition || 'normal'})`;
      }
      
      if (!periodData[key]) {
        periodData[key] = { years: 0, label };
      }
      periodData[key].years += years;
    });

    return Object.values(periodData).map(({ label, years }) => ({ label, value: years }));
  }, [contributionPeriods]);

  const years = (value: number) => `${formatYears(value)} ${t('common.years')}`;

  return (
    <div className={`chart-stack space-y-6 ${className}`}>
      {/* Cumulative Points Accumulation Chart - Line chart showing points growth over time */}
      <CumulativePointsChart contributionPeriods={contributionPeriods} birthDate={birthDate} />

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
              <h4 className="text-sm font-medium text-gray-900 mb-4 text-center">Contribution Type Distribution</h4>
              <BreakdownBar items={contributionTypeData} label="Contribution Type Distribution" format={years} locale={i18n.language} />
            </div>
            <div>
              <h4 className="text-sm font-medium text-gray-900 mb-4 text-center">Period Type Distribution</h4>
              <BreakdownBar items={periodTypeData} label="Period Type Distribution" format={years} locale={i18n.language} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PensionCharts;
