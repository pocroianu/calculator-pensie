import type Preact from 'preact/compat';
import { useCallback, useState } from 'preact/compat';
import { AlertCircle, Briefcase, ChevronDown, GraduationCap, Heart, Shield, Stethoscope, Trash2 } from 'lucide-preact';
import { Badge, Button, Tooltip } from '@pocroianu/ui/preact';
import { ContributionPeriod as ContributionPeriodType } from '../types/pensionTypes';
import { useTranslation } from '../i18n/useTranslation';
import { ValidationError } from '../utils/validation';
import { formatCurrency, formatNumber } from '../utils/formatters';
import { formatMonth, formatPeriodLength, getPeriodLength, getPeriodTitle, isPeriodComplete } from '../utils/periodDisplay';
import TouchDatePicker from './TouchDatePicker';
import CompanyAutocomplete from './CompanyAutocomplete';
import { useTouchGestures, useIsTouchDevice, useHapticFeedback } from '../hooks/useTouchGestures';
import { getAverageSalaryForYear, CURRENT_AVERAGE_SALARY } from '../data/historicalSalaries';

interface Props {
  period: ContributionPeriodType;
  index: number;
  onUpdate: (updatedPeriod: ContributionPeriodType) => void;
  onRemove: () => void;
  errors?: ValidationError[];
  isCollapsed?: boolean;
  isNew?: boolean;
  onToggleCollapse?: () => void;
  allPeriods?: ContributionPeriodType[];
}

const PERIOD_TYPES = [
  { value: '', testId: 'employment', icon: Briefcase, labelKey: 'pension.contributionPeriods.typeEmployment' },
  { value: 'university', testId: 'university', icon: GraduationCap, labelKey: 'pension.contributionPeriods.nonContributivePeriod.university' },
  { value: 'military', testId: 'military', icon: Shield, labelKey: 'pension.contributionPeriods.nonContributivePeriod.military' },
  { value: 'childCare', testId: 'childCare', icon: Heart, labelKey: 'pension.contributionPeriods.nonContributivePeriod.childCare' },
  { value: 'medical', testId: 'medical', icon: Stethoscope, labelKey: 'pension.contributionPeriods.nonContributivePeriod.medical' },
] as const;

const WORKING_CONDITIONS = [
  { value: 'normal', bonus: '' },
  { value: 'groupII', bonus: '+0,25/an' },
  { value: 'groupI', bonus: '+0,50/an' },
  { value: 'specialConditions', bonus: '+0,50/an' },
] as const;

// Quick duration presets. The labels double as stable test ids.
const DURATION_PRESETS = [
  { id: '1y', years: 1 },
  { id: '3y', years: 3 },
  { id: '5y', years: 5 },
  { id: '10y', years: 10 },
];

const today = () => new Date().toISOString().split('T')[0];

const ContributionPeriod: Preact.FC<Props> = ({
  period, index, onUpdate, onRemove, errors = [], isCollapsed = false, isNew = false, onToggleCollapse, allPeriods = [],
}) => {
  const { t, i18n } = useTranslation();
  const isTouch = useIsTouchDevice();
  const { lightTap, error: errorVibrate } = useHapticFeedback();
  const [confirmDelete, setConfirmDelete] = useState(false);
  // A new form should not open covered in "required" errors.
  const [showMissing, setShowMissing] = useState(false);

  const { ref: swipeRef, isSwiping, swipeOffset } = useTouchGestures<HTMLDivElement>({
    onSwipeLeft: () => { lightTap(); setConfirmDelete(true); },
    onSwipeRight: () => setConfirmDelete(false),
  }, { enabled: isTouch && !isCollapsed, swipeThreshold: 60 });

  const handleChange = <K extends keyof ContributionPeriodType>(field: K, value: ContributionPeriodType[K]) => {
    if (field === 'nonContributiveType' && value) {
      onUpdate({ ...period, [field]: value, monthlyGrossSalary: 0, workingCondition: 'normal' });
    } else {
      onUpdate({ ...period, [field]: value });
    }
  };

  // Fill the end date from the start date and a length
  const handleQuickDuration = useCallback((years: number) => {
    if (!period.fromDate) return;
    lightTap();
    const end = new Date(period.fromDate);
    end.setMonth(end.getMonth() + years * 12);
    end.setDate(end.getDate() - 1);
    const now = new Date();
    onUpdate({ ...period, toDate: (end > now ? now : end).toISOString().split('T')[0] });
  }, [period, onUpdate, lightTap]);

  const isWork = !period.nonContributiveType;
  const isComplete = isPeriodComplete(period);
  const isBlank = !period.fromDate && !period.toDate && !period.company && !period.monthlyGrossSalary && isWork;
  const overlapError = errors.find(e => e.field.includes('overlap'));
  const hasDateRangeError = errors.some(e => e.field.endsWith('dateRange'));
  const length = getPeriodLength(period.fromDate, period.toDate);

  const visibleError = (suffix: string) => {
    const error = errors.find(e => e.field.endsWith(suffix));
    return error && (showMissing || !error.messageKey.endsWith('Required')) ? error : undefined;
  };
  const isSalaryMissing = isWork && !((period.monthlyGrossSalary ?? 0) > 0)
    && (showMissing || Boolean(period.fromDate && period.toDate));
  const salaryError = visibleError('salary');
  const hasSalaryError = isSalaryMissing || Boolean(salaryError);

  const salaryYear = period.fromDate ? new Date(period.fromDate).getFullYear() : new Date().getFullYear();
  const salaryRatio = (period.monthlyGrossSalary ?? 0) / (getAverageSalaryForYear(salaryYear) || CURRENT_AVERAGE_SALARY);

  const errorText = (id: string, text: string) => (
    <p id={id} className="field-error text-red-600"><AlertCircle size={14} aria-hidden="true" />{text}</p>
  );
  const renderError = (suffix: string) => {
    const error = visibleError(suffix);
    return error && errorText(
      `period-${index}-${suffix}-error`,
      t(error.messageKey.replace('validation.', 'pension.contributionPeriods.validation.'), error.params)
    );
  };

  const handleToggle = () => {
    lightTap();
    if (!isCollapsed) setShowMissing(true);
    onToggleCollapse?.();
  };

  const handleDone = () => {
    if (isComplete && !errors.length) {
      onToggleCollapse?.();
      requestAnimationFrame(() => document.getElementById(`period-toggle-${index}`)?.focus());
    } else {
      setShowMissing(true);
      const missing = !period.fromDate ? 'start' : !period.toDate ? 'end' : isWork && !period.monthlyGrossSalary ? 'salary' : 'end';
      document.getElementById(`period-${index}-${missing}`)?.focus();
    }
  };

  const handleRemove = () => {
    if (!isBlank && !confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    errorVibrate();
    // The next period takes over this index, so it must not inherit this state.
    setConfirmDelete(false);
    setShowMissing(false);
    onRemove();
  };

  const type = PERIOD_TYPES.find(({ value }) => value === (period.nonContributiveType || '')) ?? PERIOD_TYPES[0];
  const TypeIcon = type.icon;
  const title = getPeriodTitle(period, index, t);

  return (
    <div
      ref={swipeRef}
      className={`period-card swipeable-card ${isSwiping ? 'swiping' : ''} ${isNew ? 'period-card-enter' : ''}`}
      data-open={!isCollapsed}
      data-invalid={Boolean(overlapError)}
      data-testid={`contribution-period-${index}`}
      style={isSwiping ? { transform: `translateX(${Math.max(-80, Math.min(0, swipeOffset.x))}px)` } : undefined}
    >
      <h3 className="period-heading">
        <button
          type="button"
          id={`period-toggle-${index}`}
          className="period-toggle"
          onClick={handleToggle}
          aria-expanded={!isCollapsed}
          aria-controls={`period-content-${index}`}
          data-testid={`collapse-toggle-${index}`}
        >
          <span className="period-icon" aria-hidden="true"><TypeIcon size={18} /></span>
          <span className="period-text">
            <span className="period-title">{title}</span>
            {(length || (isWork && (period.monthlyGrossSalary ?? 0) > 0)) && (
              <span className="period-summary" data-testid={`period-summary-${index}`}>
                {length && <span>{formatMonth(period.fromDate, i18n.language)} – {formatMonth(period.toDate, i18n.language)}</span>}
                {length && <span>{formatPeriodLength(length, i18n.language)}</span>}
                {isWork && (period.monthlyGrossSalary ?? 0) > 0 && <span>{formatCurrency(period.monthlyGrossSalary!)}</span>}
              </span>
            )}
          </span>
          {overlapError
            ? <Badge tone="destructive">{t('guide.period.overlap')}</Badge>
            : !isComplete && <Badge tone="warning">{t('guide.period.incomplete')}</Badge>}
          <ChevronDown className="period-chevron" size={18} aria-hidden="true" />
        </button>
      </h3>

      {!isCollapsed && (
        <div id={`period-content-${index}`} className="period-content" data-testid={`period-content-${index}`}>
          {overlapError && (
            <p className="field-error text-red-600">
              <AlertCircle size={16} aria-hidden="true" />
              {t('pension.contributionPeriods.validation.periodsOverlap', overlapError.params)}
            </p>
          )}

          <fieldset>
            <legend>{t('pension.contributionPeriods.periodType')}</legend>
            <div className="choice-row" data-testid={`period-type-selector-${index}`}>
              {PERIOD_TYPES.map(({ value, testId, icon: Icon, labelKey }) => (
                <button key={testId} type="button" className="choice" aria-pressed={type.value === value}
                  onClick={() => handleChange('nonContributiveType', value)} data-testid={`type-${testId}-${index}`}>
                  <Icon size={15} aria-hidden="true" /><span>{t(labelKey)}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <div>
            <div className="date-pair">
              <div>
                <label htmlFor={`period-${index}-start`}>{t('pension.contributionPeriods.startDate')}</label>
                <TouchDatePicker id={`period-${index}-start`} value={period.fromDate || ''} onChange={date => handleChange('fromDate', date)}
                  max={today()} data-testid={`start-date-input-${index}`} error={Boolean(visibleError('fromDate'))}
                  aria-describedby={visibleError('fromDate') ? `period-${index}-fromDate-error` : undefined}
                  label={t('pension.contributionPeriods.startDate')} />
                {renderError('fromDate')}
              </div>
              <div>
                <label htmlFor={`period-${index}-end`}>{t('pension.contributionPeriods.endDate')}</label>
                <TouchDatePicker id={`period-${index}-end`} value={period.toDate || ''} onChange={date => handleChange('toDate', date)}
                  max={today()} data-testid={`end-date-input-${index}`} error={Boolean(visibleError('toDate')) || hasDateRangeError}
                  aria-describedby={hasDateRangeError ? `period-${index}-range-error` : visibleError('toDate') ? `period-${index}-toDate-error` : undefined}
                  label={t('pension.contributionPeriods.endDate')} />
                {renderError('toDate')}
              </div>
            </div>

            {period.fromDate && !period.toDate && (
              <div className="choice-row" role="group" aria-label={t('pension.contributionPeriods.quickFill')}>
                <button type="button" className="choice" onClick={() => handleChange('toDate', today())} data-testid={`until-today-${index}`}>
                  {t('guide.period.now')}
                </button>
                {DURATION_PRESETS.map(({ id, years }) => (
                  <button key={id} type="button" className="choice" onClick={() => handleQuickDuration(years)} data-testid={`quick-duration-${id}-${index}`}>
                    {formatPeriodLength({ years, months: 0 }, i18n.language)}
                  </button>
                ))}
              </div>
            )}
            {hasDateRangeError && errorText(`period-${index}-range-error`, t('pension.contributionPeriods.validation.endDateBeforeStartDate'))}
          </div>

          {isWork && (
            <>
              <div>
                <label htmlFor={`period-${index}-salary`}>{t('pension.contributionPeriods.monthlyGrossSalary')}</label>
                <div className="salary-field">
                  <input id={`period-${index}-salary`} type="number" value={period.monthlyGrossSalary || ''}
                    onInput={e => handleChange('monthlyGrossSalary', Number(e.currentTarget.value))}
                    min={0} required inputMode="numeric" pattern="[0-9]*"
                    data-testid={`salary-input-${index}`} aria-invalid={hasSalaryError}
                    aria-describedby={`period-${index}-salary-hint${hasSalaryError ? ` period-${index}-salary-error` : ''}`}
                    className={`touch-input w-full border ${hasSalaryError ? 'border-red-300 bg-red-50' : 'border-gray-300'}`} />
                  <span aria-hidden="true">RON</span>
                </div>
                {isSalaryMissing
                  ? errorText(`period-${index}-salary-error`, t('pension.contributionPeriods.validation.monthlyGrossSalaryRequired'))
                  : renderError('salary')}
                <p id={`period-${index}-salary-hint`} className="field-hint">
                  {salaryRatio > 0 && <strong>{t('guide.period.aboveAverage', { ratio: formatNumber(salaryRatio, 1), year: salaryYear })}. </strong>}
                  {t('guide.period.salaryHint')}
                </p>
              </div>

              <div>
                <label htmlFor={`period-${index}-company`}>
                  {t('pension.contributionPeriods.company')} <span className="optional">({t('common.optional')})</span>
                </label>
                <CompanyAutocomplete id={`period-${index}-company`} value={period.company || ''} onChange={value => handleChange('company', value)}
                  currentPeriods={allPeriods} data-testid={`company-autocomplete-${index}`} />
              </div>

              <details className="more-options" open={Boolean(period.workingCondition && period.workingCondition !== 'normal')}>
                <summary data-testid={`conditions-toggle-${index}`}>
                  <span>{t('guide.period.conditions')} <span className="optional">({t('common.optional')})</span></span>
                  <ChevronDown size={16} aria-hidden="true" />
                </summary>
                <div className="more-options-body">
                  <p className="field-hint">
                    {t('guide.period.conditionsHint')}{' '}
                    <Tooltip label={t('help.openHelp')}>{t('help.tooltips.workingCondition')}</Tooltip>
                  </p>
                  <div className="choice-row" role="group" aria-label={t('pension.contributionPeriods.workingCondition.label')}
                    data-testid={`working-condition-selector-${index}`}>
                    {WORKING_CONDITIONS.map(({ value, bonus }) => (
                      <button key={value} type="button" className="choice" aria-pressed={(period.workingCondition || 'normal') === value}
                        onClick={() => handleChange('workingCondition', value)} data-testid={`working-condition-${value}-${index}`}>
                        <span>{t(`pension.contributionPeriods.workingCondition.${value}Short`)}</span>
                        {bonus && <small>{bonus}</small>}
                      </button>
                    ))}
                  </div>
                </div>
              </details>
            </>
          )}

          <div className="period-footer">
            {confirmDelete ? (
              <>
                <p role="alert">{t('guide.period.confirmDelete')}</p>
                <Button variant="outline" onClick={() => setConfirmDelete(false)}>{t('common.cancel')}</Button>
                <Button variant="destructive" onClick={handleRemove} data-testid={`confirm-remove-${index}`}>{t('common.delete')}</Button>
              </>
            ) : (
              <>
                <Button variant="ghost" onClick={handleRemove} data-testid={`remove-period-${index}`}>
                  <Trash2 size={16} aria-hidden="true" />{t('pension.contributionPeriods.removePeriod')}
                </Button>
                <Button variant="secondary" onClick={handleDone} data-testid={`period-done-${index}`}>{t('guide.period.done')}</Button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ContributionPeriod;
