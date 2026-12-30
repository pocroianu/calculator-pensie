import { useMemo, useState, useCallback, useEffect, forwardRef, useImperativeHandle, useRef } from 'preact/compat';
import { Plus, AlertCircle, AlertTriangle } from 'lucide-preact';
import { Button, Card } from '@pocroianu/ui/preact';
import { PensionInputs, ContributionPeriod as ContributionPeriodType, Gender } from '../types/pensionTypes';
import ContributionPeriod from './ContributionPeriod';
import PeriodTemplatesPanel from './PeriodTemplatesPanel';
import SaveTemplateModal from './SaveTemplateModal';
import TouchDatePicker from './TouchDatePicker';
import { getStandardRetirementSchedule, getChildrenAgeReductionMonths, applyAgeReductions } from '../data/retirementSchedule';
import { parseIsoDateParts } from '../data/historicalSalaries';
import { getPeriodTitle } from '../utils/periodDisplay';
import { useTranslation } from '../i18n/useTranslation';
import {
  validatePensionForm,
  isValidRetirementYear,
  isValidDate,
  isDateInFuture,
  isDateTooOld,
  FormValidationResult
} from '../utils/validation';
import { useHapticFeedback } from '../hooks/useTouchGestures';
import { useToast } from '../contexts/ToastContext';

interface InputFormProps {
  inputs: PensionInputs;
  onChange: <K extends keyof PensionInputs>(field: K, value: PensionInputs[K]) => void;
}

export interface InputFormRef {
  addPeriod: () => void;
  openPeriod: (index: number) => void;
  focusBirthDate: () => void;
  focusRetirementYear: () => void;
  focusContributionPeriods: () => void;
  collapseAll: () => void;
  expandAll: () => void;
}

const focusField = (element: HTMLElement | null) => {
  element?.focus({ preventScroll: true });
  element?.scrollIntoView({ block: 'center' });
};

const InputForm = forwardRef<InputFormRef, InputFormProps>(({ inputs, onChange }, ref) => {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const { lightTap } = useHapticFeedback();

  const retirementYearInputRef = useRef<HTMLInputElement>(null);
  const addButton = () => document.getElementById('add-period');

  // Periods stay closed until someone opens one, so the list reads as a summary.
  const [openPeriods, setOpenPeriods] = useState<Set<number>>(new Set());
  const [newPeriod, setNewPeriod] = useState<number | null>(null);
  const [pendingFocus, setPendingFocus] = useState<number | null>(null);
  const [isSaveTemplateModalOpen, setIsSaveTemplateModalOpen] = useState(false);

  const periods = useMemo(() => inputs.contributionPeriods || [], [inputs.contributionPeriods]);
  const validationResult: FormValidationResult = useMemo(() => validatePensionForm(inputs), [inputs]);

  useEffect(() => {
    if (pendingFocus === null) return;
    const toggle = document.getElementById(`period-toggle-${pendingFocus}`);
    toggle?.focus({ preventScroll: true });
    toggle?.scrollIntoView?.({ block: 'start' });
    setPendingFocus(null);
  }, [pendingFocus]);

  const openPeriod = useCallback((index: number) => {
    setOpenPeriods(new Set([index]));
    setPendingFocus(index);
  }, []);

  const collapseAll = useCallback(() => setOpenPeriods(new Set()), []);
  const expandAll = useCallback(() => setOpenPeriods(new Set(periods.map((_, i) => i))), [periods]);

  const togglePeriod = (index: number) => {
    setOpenPeriods(previous => {
      const next = new Set(previous);
      if (!next.delete(index)) next.add(index);
      return next;
    });
  };

  const appendPeriod = useCallback((period: ContributionPeriodType) => {
    onChange('contributionPeriods', [...periods, period]);
    setNewPeriod(periods.length);
    openPeriod(periods.length);
  }, [periods, onChange, openPeriod]);

  // A new period starts the day after the last one ended
  const handleAddPeriod = useCallback(() => {
    let fromDate = '';
    const lastEnd = new Date(periods[periods.length - 1]?.toDate ?? '');
    if (!isNaN(lastEnd.getTime())) {
      lastEnd.setDate(lastEnd.getDate() + 1);
      if (lastEnd <= new Date()) fromDate = lastEnd.toISOString().split('T')[0];
    }
    appendPeriod({ fromDate, toDate: '', company: '', monthlyGrossSalary: 0, workingCondition: 'normal' });
  }, [periods, appendPeriod]);

  useImperativeHandle(ref, () => ({
    addPeriod: handleAddPeriod,
    openPeriod,
    focusBirthDate: () => focusField(document.getElementById('birthDate')),
    focusRetirementYear: () => focusField(retirementYearInputRef.current),
    focusContributionPeriods: () => focusField(addButton()),
    collapseAll,
    expandAll,
  }), [handleAddPeriod, openPeriod, collapseAll, expandAll]);

  const handleUpdatePeriod = (index: number, updated: ContributionPeriodType) => {
    onChange('contributionPeriods', periods.map((period, i) => i === index ? updated : period));
  };

  const handleRemovePeriod = (index: number) => {
    onChange('contributionPeriods', periods.filter((_, i) => i !== index));
    setNewPeriod(null);
    setOpenPeriods(previous => new Set([...previous].filter(i => i !== index).map(i => i > index ? i - 1 : i)));
    showToast('info', 'toast.actions.periodRemoved');
    addButton()?.focus();
  };

  const suggestYear = (birthDate: string, gender: Gender | undefined = inputs.gender, childrenCount: number = inputs.childrenCount ?? 0) => {
    if (!isValidDate(birthDate)) return null;
    const parts = parseIsoDateParts(birthDate);
    if (!parts || parts.year <= 1900) return null;
    const schedule = getStandardRetirementSchedule(birthDate, gender);
    const reductionMonths = getChildrenAgeReductionMonths(gender, childrenCount, true);
    const effective = applyAgeReductions(schedule.retirementAgeYears, schedule.retirementAgeMonths, reductionMonths, gender);
    const totalMonths = parts.month + effective.months;
    return parts.year + effective.years + Math.floor(totalMonths / 12);
  };
  const suggestedYear = suggestYear(inputs.birthDate);

  // Keep the year in step with the birth date & Anexa 5 schedule until someone picks their own.
  const autoYear = useRef<number | null>(null);
  const syncSuggestedYear = (next: number | null) => {
    const current = inputs.retirementYear;
    if (next && next !== current && (!current || current === autoYear.current || current === suggestedYear)) {
      autoYear.current = next;
      onChange('retirementYear', next);
    }
  };

  const handleBirthDateChange = (date: string) => {
    onChange('birthDate', date);
    syncSuggestedYear(suggestYear(date, inputs.gender, inputs.childrenCount ?? 0));
  };

  const handleGenderChange = (gender: Gender) => {
    lightTap();
    onChange('gender', gender);
    const nextChildren = gender === 'female' ? (inputs.childrenCount ?? 0) : 0;
    if (gender !== 'female' && (inputs.childrenCount ?? 0) > 0) {
      onChange('childrenCount', 0);
    }
    syncSuggestedYear(suggestYear(inputs.birthDate, gender, nextChildren));
  };

  const handleChildrenChange = (count: number) => {
    lightTap();
    onChange('childrenCount', count);
    syncSuggestedYear(suggestYear(inputs.birthDate, inputs.gender, count));
  };

  const currentGender: Gender = inputs.gender ?? 'unspecified';
  const currentPillarII = Boolean(inputs.contributesToPillarII);
  const currentChildren = inputs.childrenCount ?? 0;
  const birthParts = inputs.birthDate ? parseIsoDateParts(inputs.birthDate) : null;
  const pillarIILikelyMandatory = Boolean(birthParts && birthParts.year >= 1973);

  const birthDateError = !inputs.birthDate ? null
    : !isValidDate(inputs.birthDate) ? t('validation.invalidDate')
    : isDateInFuture(inputs.birthDate) ? t('validation.birthDateInFuture')
    : isDateTooOld(inputs.birthDate, 120) ? t('validation.birthDateTooOld')
    : null;

  // Someone already past 65 gets a year in the past from us, which is not their mistake.
  const yearCheck = inputs.retirementYear && inputs.retirementYear !== suggestedYear
    ? isValidRetirementYear(inputs.retirementYear, inputs.birthDate)
    : null;
  const retirementYearError = yearCheck && !yearCheck.valid ? t(`validation.${yearCheck.reason}`) : null;

  return (
    <div className="input-stack">
      <Card aria-labelledby="personal-info-heading" className="step-card">
        <div className="step-head">
          <h2 id="personal-info-heading"><span className="step-number" aria-hidden="true">1</span>{t('pension.personalInfo.title')}</h2>
        </div>
        <div className="about-fields">
          <div>
            <div className="field-label">
              <label htmlFor="birthDate">{t('pension.personalInfo.birthDate')}</label>
            </div>
            <TouchDatePicker
              id="birthDate"
              value={inputs.birthDate}
              onChange={handleBirthDateChange}
              max={new Date().toISOString().split('T')[0]}
              data-testid="birth-date-input"
              error={!!birthDateError}
              label={t('pension.personalInfo.birthDate')}
              aria-describedby={birthDateError ? 'birth-date-error' : undefined}
            />
            {birthDateError && (
              <p id="birth-date-error" role="alert" className="field-error text-red-600">
                <AlertCircle size={14} aria-hidden="true" />{birthDateError}
              </p>
            )}
          </div>

          <div>
            <div className="field-label">
              <label htmlFor="retirement-year">{t('pension.personalInfo.plannedRetirementYear')}</label>
            </div>
            <input
              ref={retirementYearInputRef}
              id="retirement-year"
              type="number"
              inputMode="numeric"
              pattern="[0-9]*"
              data-testid="retirement-year-input"
              value={inputs.retirementYear || ''}
              onChange={(e) => onChange('retirementYear', Number(e.currentTarget.value))}
              min={new Date().getFullYear()}
              aria-describedby={`retirement-year-hint${retirementYearError ? ' retirement-year-error' : ''}`}
              aria-invalid={!!retirementYearError}
              className={`touch-input w-full border ${retirementYearError ? 'border-red-300 bg-red-50' : 'border-gray-300'}`}
            />
            {retirementYearError && (
              <p id="retirement-year-error" role="alert" className="field-error text-red-600">
                <AlertCircle size={14} aria-hidden="true" />{retirementYearError}
              </p>
            )}
            {suggestedYear && inputs.retirementYear !== suggestedYear && (
              <button
                type="button"
                className="text-button"
                onClick={() => { lightTap(); autoYear.current = suggestedYear; onChange('retirementYear', suggestedYear); }}
                data-testid="use-suggested-year"
              >
                {t('pension.personalInfo.use2061', { year: suggestedYear })}
              </button>
            )}
          </div>
          <p id="retirement-year-hint" className="field-hint">{t('guide.steps.aboutText')} {t('guide.steps.yearNote')}</p>

          <div className="personal-extras">
            <fieldset>
              <legend>
                {t('pension.personalInfo.gender.label')} <span className="optional">({t('common.optional')})</span>
              </legend>
              <div className="choice-row" data-testid="gender-selector">
                {(['unspecified', 'female', 'male'] as const).map(value => (
                  <button
                    key={value}
                    type="button"
                    className="choice"
                    aria-pressed={currentGender === value}
                    onClick={() => handleGenderChange(value)}
                    data-testid={`gender-${value}`}
                  >
                    <span>{t(`pension.personalInfo.gender.${value}`)}</span>
                  </button>
                ))}
              </div>
              <p className="field-hint">{t('pension.personalInfo.gender.hint')}</p>
            </fieldset>

            <fieldset>
              <legend>{t('pension.personalInfo.pillarII.label')}</legend>
              <div className="choice-row" data-testid="pillar2-selector">
                <button
                  type="button"
                  className="choice"
                  aria-pressed={!currentPillarII}
                  onClick={() => { lightTap(); onChange('contributesToPillarII', false); }}
                  data-testid="pillar2-no"
                >
                  <span>{t('pension.personalInfo.pillarII.no')}</span>
                </button>
                <button
                  type="button"
                  className="choice"
                  aria-pressed={currentPillarII}
                  onClick={() => { lightTap(); onChange('contributesToPillarII', true); }}
                  data-testid="pillar2-yes"
                >
                  <span>{t('pension.personalInfo.pillarII.yes')}</span>
                </button>
              </div>
              <p className="field-hint">
                {pillarIILikelyMandatory
                  ? t('pension.personalInfo.pillarII.mandatoryHint')
                  : t('pension.personalInfo.pillarII.hint')}
              </p>
            </fieldset>

            {currentGender === 'female' && (
              <fieldset className="personal-extras-full">
                <legend>
                  {t('pension.personalInfo.children.label')} <span className="optional">({t('common.optional')})</span>
                </legend>
                <div className="choice-row" data-testid="children-selector">
                  {[0, 1, 2, 3, 4, 5, 6, 7].map(count => (
                    <button
                      key={count}
                      type="button"
                      className="choice"
                      aria-pressed={currentChildren === count}
                      onClick={() => handleChildrenChange(count)}
                      data-testid={`children-${count}`}
                    >
                      <span>{count === 7 ? '7+' : String(count)}</span>
                    </button>
                  ))}
                </div>
                <p className="field-hint">{t('pension.personalInfo.children.hint')}</p>
              </fieldset>
            )}
          </div>
        </div>
      </Card>

      <Card aria-labelledby="contribution-periods-heading" className="step-card">
        <div className="step-head">
          <h2 id="contribution-periods-heading"><span className="step-number" aria-hidden="true">2</span>{t('pension.contributionPeriods.title')}</h2>
          {periods.length >= 2 && (
            <div className="step-tools">
              <button type="button" className="text-button" onClick={expandAll} disabled={openPeriods.size === periods.length} data-testid="expand-all-button">
                {t('pension.contributionPeriods.expandAll')}
              </button>
              <button type="button" className="text-button" onClick={collapseAll} disabled={openPeriods.size === 0} data-testid="collapse-all-button">
                {t('pension.contributionPeriods.collapseAll')}
              </button>
            </div>
          )}
        </div>
        {periods.length === 0 && <p className="step-text">{t('guide.steps.periodsText')}</p>}

        {validationResult.hasOverlaps && (
          <div className="overlap-banner bg-red-50 text-red-600" data-testid="overlap-warning-banner" role="alert">
            <AlertTriangle size={18} aria-hidden="true" />
            <div>
              <h3>{t('pension.contributionPeriods.validation.overlapWarningTitle')}</h3>
              <ul>
                {validationResult.overlappingPeriods.map(([i, j]) => (
                  <li key={`${i}-${j}`}>
                    {t('pension.contributionPeriods.validation.overlapSummary', {
                      period1: getPeriodTitle(periods[i], i, t), period2: getPeriodTitle(periods[j], j, t),
                    })}
                  </li>
                ))}
              </ul>
              <p>{t('guide.period.overlapHelp')}</p>
            </div>
          </div>
        )}

        {periods.length > 0 && (
          <div className="period-list">
            {periods.map((period, index) => (
              <ContributionPeriod
                key={index}
                index={index}
                period={period}
                onUpdate={updated => handleUpdatePeriod(index, updated)}
                onRemove={() => handleRemovePeriod(index)}
                errors={validationResult.periodErrors.get(index) || []}
                isCollapsed={!openPeriods.has(index)}
                isNew={newPeriod === index}
                onToggleCollapse={() => togglePeriod(index)}
                allPeriods={periods}
              />
            ))}
          </div>
        )}

        <Button
          id="add-period"
          variant={periods.length ? 'outline' : 'primary'}
          className="add-period"
          onClick={() => { lightTap(); handleAddPeriod(); }}
          data-testid="add-period-button"
        >
          <Plus size={18} aria-hidden="true" />
          {periods.length ? t('guide.period.addAnother') : t('guide.period.add')}
        </Button>

        <PeriodTemplatesPanel
          onApplyTemplate={appendPeriod}
          onOpenSaveModal={() => setIsSaveTemplateModalOpen(true)}
        />
      </Card>

      <SaveTemplateModal
        isOpen={isSaveTemplateModalOpen}
        onClose={() => setIsSaveTemplateModalOpen(false)}
      />
    </div>
  );
});

InputForm.displayName = 'InputForm';

export default InputForm;
