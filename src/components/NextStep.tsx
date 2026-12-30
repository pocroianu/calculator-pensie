import type Preact from 'preact/compat';
import { Button } from '@pocroianu/ui/preact';
import { useTranslation } from '../i18n/useTranslation';
import type { PensionInputs } from '../types/pensionTypes';
import { validatePensionForm } from '../utils/validation';
import { getPeriodTitle, isPeriodComplete } from '../utils/periodDisplay';

interface NextStepProps {
  inputs: PensionInputs;
  hasEstimate: boolean;
  onBirthDate: () => void;
  onAddPeriod: () => void;
  onOpenPeriod: (index: number) => void;
  onPlan: () => void;
}

/** One suggestion at a time: whatever is still missing, then what to explore. */
const NextStep: Preact.FC<NextStepProps> = ({ inputs, hasEstimate, onBirthDate, onAddPeriod, onOpenPeriod, onPlan }) => {
  const { t } = useTranslation();
  const periods = inputs.contributionPeriods ?? [];
  const incomplete = periods.findIndex(period => !isPeriodComplete(period));
  const { overlappingPeriods } = validatePensionForm(inputs);

  let text: string, action: string, onClick: () => void;
  if (!inputs.birthDate) {
    [text, action, onClick] = [t('guide.next.birthDate'), t('guide.next.birthDateAction'), onBirthDate];
  } else if (!periods.length) {
    [text, action, onClick] = [t('guide.next.period'), t('guide.period.add'), onAddPeriod];
  } else if (overlappingPeriods.length) {
    [text, action, onClick] = [t('guide.next.overlap'), t('guide.next.overlapAction'), () => onOpenPeriod(overlappingPeriods[0][1])];
  } else if (incomplete >= 0) {
    [text, action, onClick] = [t('guide.next.incomplete', { name: getPeriodTitle(periods[incomplete], incomplete, t) }), t('guide.next.incompleteAction'), () => onOpenPeriod(incomplete)];
  } else if (!hasEstimate) {
    [text, action, onClick] = [t('guide.next.minimum'), t('guide.period.addAnother'), onAddPeriod];
  } else {
    [text, action, onClick] = [t('guide.next.plan'), t('guide.next.planAction'), onPlan];
  }

  return (
    <div className="next-step print:hidden" data-testid="next-step">
      <div>
        <h3>{t('guide.next.title')}</h3>
        <p>{text}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onClick} data-testid="next-step-action">{action}</Button>
    </div>
  );
};

export default NextStep;
