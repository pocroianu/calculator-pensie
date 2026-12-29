import Preact from 'preact/compat';
import { COMPLETE_CONTRIBUTION_YEARS } from '../../utils/pensionCalculations';
import { useTranslation } from '../../i18n/useTranslation';
import StatusCard from './StatusCard';
import Timeline from './Timeline';
import ContributionSummary from './ContributionSummary';
import RetirementStatus from './RetirementStatus';

interface Props {
  currentAge: number;
  retirementAge: number;
  totalContributiveYears: number;
  totalContributiveDays: number;
  yearsUntilRetirement: number;
}

const PensionStats: Preact.FC<Props> = ({
  currentAge,
  retirementAge,
  totalContributiveYears,
  totalContributiveDays,
  yearsUntilRetirement,
}) => {
  const { t } = useTranslation();
  const isEligible = totalContributiveYears >= COMPLETE_CONTRIBUTION_YEARS;

  return (
    <div className="space-y-6">
      <StatusCard status={{
        color: isEligible ? 'border-green-500' : 'border-amber-500',
        icon: null,
        message: isEligible ? t('pension.stats.validation.allConditionsMet')
          : t('pension.stats.validation.completeContributionYears', {
            years: Math.ceil(COMPLETE_CONTRIBUTION_YEARS - totalContributiveYears),
            complete: COMPLETE_CONTRIBUTION_YEARS,
          }),
      }} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Timeline
          currentAge={currentAge}
          retirementAge={retirementAge}
          totalContributiveYears={totalContributiveYears}
        />
        <ContributionSummary
          totalContributiveYears={totalContributiveYears}
          totalContributiveDays={totalContributiveDays}
        />
      </div>

      <RetirementStatus yearsUntilRetirement={yearsUntilRetirement} />
    </div>
  );
};

export default PensionStats;
