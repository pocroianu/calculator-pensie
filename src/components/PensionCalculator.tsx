import { useCallback, useEffect, forwardRef, useImperativeHandle, useRef, useState, lazy, Suspense } from 'preact/compat';
import { useTranslation } from '../i18n/useTranslation';
import { ChevronDown, FileDown, History, SlidersHorizontal } from 'lucide-preact';
import { Button } from '@pocroianu/ui/preact';
import PensionStats, { ResultsTab } from './PensionStats';
import InputForm, { InputFormRef } from './InputForm';
import ErrorBoundary from './ErrorBoundary';
import { ChartLoadingFallback, PanelLoadingFallback, ModalLoadingFallback } from './LoadingSpinner';
import { usePensionCalculator } from '../hooks/usePensionCalculator';
import { PensionInputs, ContributionPeriod } from '../types/pensionTypes';
import { hasSampleData, isOnlySampleData, withoutSampleData } from '../utils/sampleData';
import { formatCurrency, formatCurrencyWithDecimals } from '../utils/formatters';
import LawVersionSelector from './LawVersionSelector';
import NextStep from './NextStep';
import PrintButton from './PrintButton';
import ShareButton from './ShareButton';
import Welcome from './Welcome';

// Lazy load heavy components
const PensionCharts = lazy(() => import('./PensionCharts'));
const ImportExportPanel = lazy(() => import('./ImportExportPanel'));
const CalculationHistoryPanel = lazy(() => import('./CalculationHistoryPanel'));

// Type for ImportExportPanelRef (needed since we can't import it directly with lazy)
export interface ImportExportPanelRef {
  exportData: () => void;
  openPanel: () => void;
}

export interface PensionCalculatorRef {
  addPeriod: () => void;
  exportData: () => void;
  focusBirthDate: () => void;
  focusRetirementYear: () => void;
  focusContributionPeriods: () => void;
  collapseAll: () => void;
  expandAll: () => void;
}

interface PensionCalculatorProps {
  /** Runs the action once the legal notice has been accepted. */
  requireLegal: (action: () => void) => void;
  onOpenPointValue: () => void;
}

type AfterStart = 'birthDate' | 'files' | 'top';

const PensionCalculator = forwardRef<PensionCalculatorRef, PensionCalculatorProps>(({ requireLegal, onOpenPointValue }, ref) => {
  const { t } = useTranslation();
  const {
    inputs,
    handleInputChange,
    monthlyPension,
    yearlyPension,
    pensionDetails,
    vprInfo,
    lawVersion,
    hasStarted,
    isPreview, previewSample, closePreview,
    startBlank,
    startWithSample,
    removeSample,
  } = usePensionCalculator();

  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resultsTab, setResultsTab] = useState<{ tab: ResultsTab } | undefined>();
  const [isEstimateVisible, setIsEstimateVisible] = useState(true);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const inputFormRef = useRef<InputFormRef>(null);
  const importExportRef = useRef<ImportExportPanelRef | null>(null);
  // The files panel loads on demand, so it may not exist yet when it is asked to open
  const openFilesWhenReady = useRef(false);
  const attachImportExport = useCallback((panel: ImportExportPanelRef | null) => {
    importExportRef.current = panel;
    if (panel && openFilesWhenReady.current) {
      openFilesWhenReady.current = false;
      panel.openPanel();
    }
  }, []);
  const openFiles = useCallback(() => {
    if (importExportRef.current) importExportRef.current.openPanel();
    else openFilesWhenReady.current = true;
  }, []);
  const afterStart = useRef<AfterStart | null>(null);

  const isSample = isPreview || hasSampleData(inputs);
  const isOnlySample = isPreview || isOnlySampleData(inputs);

  const start = useCallback((load: () => void, next: AfterStart) => {
    requireLegal(() => {
      afterStart.current = next;
      load();
    });
  }, [requireLegal]);

  // Move to the first useful place after the welcome screen, "use my data" or "start over"
  useEffect(() => {
    const next = afterStart.current;
    if (!hasStarted || !next) return;
    afterStart.current = null;
    window.scrollTo(0, 0);
    if (next === 'birthDate') inputFormRef.current?.focusBirthDate();
    else headingRef.current?.focus();
    if (next === 'files') openFiles();
  }, [hasStarted, inputs, openFiles]);

  // On small screens a bar repeats the amount while the result is out of view
  useEffect(() => {
    const estimate = document.querySelector('[data-tour="pension-estimate"]');
    if (!hasStarted || !estimate || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setIsEstimateVisible(entry.isIntersecting));
    observer.observe(estimate);
    return () => observer.disconnect();
  }, [hasStarted]);

  // Shortcuts pressed on the welcome screen start a blank calculation
  const withForm = (action: (form: InputFormRef) => void) => {
    if (hasStarted) {
      if (inputFormRef.current) action(inputFormRef.current);
    } else {
      start(startBlank, 'birthDate');
    }
  };

  useImperativeHandle(ref, () => ({
    addPeriod: () => withForm(form => form.addPeriod()),
    exportData: () => { if (hasStarted) importExportRef.current?.exportData(); },
    focusBirthDate: () => withForm(form => form.focusBirthDate()),
    focusRetirementYear: () => withForm(form => form.focusRetirementYear()),
    focusContributionPeriods: () => withForm(form => form.focusContributionPeriods()),
    collapseAll: () => inputFormRef.current?.collapseAll(),
    expandAll: () => inputFormRef.current?.expandAll(),
  }));

  // Import and history both replace every field at once
  const handleReplace = useCallback((next: PensionInputs) => {
    handleInputChange('birthDate', next.birthDate);
    handleInputChange('retirementYear', next.retirementYear);
    handleInputChange('contributionPeriods', next.contributionPeriods);
    handleInputChange('gender', next.gender ?? 'unspecified');
    handleInputChange('contributesToPillarII', Boolean(next.contributesToPillarII));
    handleInputChange('childrenCount', next.childrenCount ?? 0);
  }, [handleInputChange]);

  // CSV adds to the person's own periods, never to the example
  const handleImportPeriods = useCallback((periods: ContributionPeriod[]) => {
    const own = withoutSampleData(inputs);
    handleReplace({ ...own, contributionPeriods: [...own.contributionPeriods, ...periods] });
  }, [handleReplace, inputs]);

  const handleRemoveSample = () => {
    if (isPreview) {
      start(closePreview, 'top');
    } else if (isOnlySample) {
      start(startBlank, 'birthDate');
    } else {
      removeSample();
      headingRef.current?.focus();
    }
  };

  const handleReset = () => {
    setConfirmReset(false);
    start(startBlank, 'birthDate');
  };

  const openPlanning = () => {
    setResultsTab({ tab: 'planning' });
    requestAnimationFrame(() => {
      const details = document.getElementById('estimate-details');
      details?.scrollIntoView({ block: 'start' });
      details?.focus({ preventScroll: true });
    });
  };

  const scrollToEstimate = () => {
    const estimate = document.querySelector<HTMLElement>('[data-tour="pension-estimate"]');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    estimate?.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
  };

  if (!hasStarted) {
    return (
      <Welcome
        onStart={() => start(startBlank, 'birthDate')}
        onSample={() => start(startWithSample, 'top')}
        onRestore={() => start(startBlank, 'files')}
      />
    );
  }

  const { selectedVersion, isHistoricalVersion, parameters } = lawVersion;
  const pointValue = isHistoricalVersion ? parameters.vprValue : vprInfo.value;
  const basis = t('guide.result.basis', { law: selectedVersion.name, vpr: formatCurrencyWithDecimals(pointValue) });

  return (
    <section className="workspace" aria-label={t('pension.title')}>
      <div className="workspace-heading print:hidden">
        <h1 ref={headingRef} tabIndex={-1}>{t('pension.title')}</h1>
        {!isPreview && <div className="flex flex-wrap items-center gap-3">
          <p>{t('guide.saved')}</p>
          {!isSample && (
            <Button size="sm" variant="outline" data-testid="show-sample" onClick={() => start(previewSample, 'top')}>
              {t('guide.welcome.sample')}
            </Button>
          )}
        </div>}
      </div>

      {isSample && (
        <div className="sample-banner print:hidden" data-testid="sample-banner" role="note">
          <div>
            <h2>{t(isOnlySample ? 'guide.sample.title' : 'guide.sample.mixed')}</h2>
            <p>{t(isPreview ? 'guide.sample.preview' : isOnlySample ? 'guide.sample.text' : 'guide.sample.mixedText')}</p>
          </div>
          <Button variant="primary" onClick={handleRemoveSample} data-testid="use-my-data">
            {t(isPreview ? 'guide.sample.back' : isOnlySample ? 'guide.sample.useMine' : 'guide.sample.remove')}
          </Button>
        </div>
      )}

      <div className="planner-grid">
        <div className="form-column print-hide-input-form">
          <InputForm key={isPreview ? "preview" : "own"} ref={inputFormRef} inputs={inputs} onChange={handleInputChange} />

          {!isPreview && (
            <>
              <details className="more-options advanced" open={isHistoricalVersion}>
                <summary data-testid="advanced-settings">
                  <SlidersHorizontal size={18} aria-hidden="true" />
                  <span>{t('guide.advanced.title')}<small>{t('guide.advanced.text')}</small></span>
                  <ChevronDown size={18} aria-hidden="true" />
                </summary>
                <div className="more-options-body">
                  <LawVersionSelector
                    versions={lawVersion.versions}
                    selectedVersionId={lawVersion.selectedVersionId}
                    activeVersionId={lawVersion.activeVersion.id}
                    isHistoricalVersion={isHistoricalVersion}
                    onSelectVersion={lawVersion.selectVersion}
                    onResetToActive={lawVersion.resetToActive}
                  />
                  <Button variant="outline" onClick={onOpenPointValue} data-testid="open-vpr-admin">{t('guide.advanced.vpr')}</Button>
                </div>
              </details>

              <div className="reset-row">
                {confirmReset ? (
                  <>
                    <p role="alert">{t('guide.reset.question')}</p>
                    <Button variant="outline" size="sm" onClick={() => setConfirmReset(false)}>{t('common.cancel')}</Button>
                    <Button variant="destructive" size="sm" onClick={handleReset} data-testid="confirm-reset">{t('guide.reset.confirm')}</Button>
                  </>
                ) : (
                  <button type="button" className="text-button" onClick={() => setConfirmReset(true)} data-testid="reset-button">
                    {t('guide.reset.button')}
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        <ErrorBoundary title={t('error.calculationError')} description={t('error.calculationErrorDescription')}>
          <PensionStats
            standardAge={pensionDetails.effectiveRetirementAgeYears ?? parameters.retirementAge}
            standardAgeMonths={pensionDetails.effectiveRetirementAgeMonths ?? 0}
            pensionDetails={pensionDetails}
            inputs={inputs}
            isSample={isSample}
            basis={basis}
            showDetails={inputs.contributionPeriods.length > 0}
            requestedTab={resultsTab}
            nextStep={(
              <NextStep
                inputs={inputs}
                hasEstimate={monthlyPension > 0}
                onBirthDate={() => inputFormRef.current?.focusBirthDate()}
                onAddPeriod={() => inputFormRef.current?.addPeriod()}
                onOpenPeriod={index => inputFormRef.current?.openPeriod(index)}
                onPlan={openPlanning}
              />
            )}
            actions={(
              <div className="result-actions print:hidden" role="group" aria-label={t('guide.actions.label')}>
                {monthlyPension > 0 && (
                  <>
                    <ShareButton
                      monthlyPension={monthlyPension}
                      yearlyPension={yearlyPension}
                      pensionDetails={pensionDetails}
                      vprInfo={vprInfo}
                    />
                    <PrintButton />
                  </>
                )}
                {!isPreview && (
                  <>
                    <button type="button" onClick={openFiles} data-testid="import-export-button">
                      <FileDown size={16} aria-hidden="true" /><span>{t('guide.actions.files')}</span>
                    </button>
                    <button type="button" onClick={() => setIsHistoryOpen(true)} data-testid="open-history-button">
                      <History size={16} aria-hidden="true" /><span>{t('guide.actions.history')}</span>
                    </button>
                  </>
                )}
              </div>
            )}
            charts={(
              <ErrorBoundary title={t('error.chartError')} description={t('error.chartErrorDescription')}>
                <Suspense fallback={<ChartLoadingFallback />}>
                  <PensionCharts
                    className="print-charts-section"
                    contributionPeriods={inputs.contributionPeriods}
                    birthDate={inputs.birthDate}
                    contributesToPillarII={inputs.contributesToPillarII}
                  />
                </Suspense>
              </ErrorBoundary>
            )}
          />
        </ErrorBoundary>
      </div>

      <div className="estimate-bar print:hidden" data-visible={!isEstimateVisible} data-testid="estimate-bar">
        <p>
          <span>{isSample ? t('guide.sample.badge') : t('pension.stats.pensionEstimate.title')}</span>
          <strong>{monthlyPension > 0
            ? t('guide.result.perMonth', { amount: formatCurrency(monthlyPension) })
            : t('guide.result.none')}</strong>
        </p>
        <Button variant="primary" size="sm" onClick={scrollToEstimate}>{t('guide.result.view')}</Button>
      </div>

      {/* Import/Export Panel - Lazy loaded */}
      <Suspense fallback={<PanelLoadingFallback />}>
        <ImportExportPanel
          ref={attachImportExport}
          inputs={inputs}
          onImport={handleReplace}
          onImportPeriods={handleImportPeriods}
          pensionDetails={pensionDetails}
          monthlyPension={monthlyPension}
          yearlyPension={yearlyPension}
          vprInfo={vprInfo}
          showTrigger={false}
        />
      </Suspense>

      {/* Calculation History Panel - Lazy loaded */}
      {isHistoryOpen && (
        <Suspense fallback={<ModalLoadingFallback message={t('common.loading')} />}>
          <CalculationHistoryPanel
            isOpen={isHistoryOpen}
            onClose={() => setIsHistoryOpen(false)}
            currentInputs={inputs}
            monthlyPension={monthlyPension}
            yearlyPension={yearlyPension}
            pensionDetails={pensionDetails}
            vprValue={vprInfo?.value}
            onRestore={handleReplace}
          />
        </Suspense>
      )}
    </section>
  );
});

PensionCalculator.displayName = 'PensionCalculator';

export default PensionCalculator;
