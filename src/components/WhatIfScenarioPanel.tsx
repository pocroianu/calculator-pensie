import { SegmentedControl, SelectField, TextField } from '@pocroianu/ui/preact';
/**
 * What-If Scenario Panel Component
 *
 * Main panel for creating, managing, and comparing what-if scenarios.
 * Allows users to explore different assumptions about their pension.
 */

import Preact, { useState, useMemo } from 'preact/compat';
import { useTranslation } from '../i18n/useTranslation';
import {
  Plus,
  Layers,
  ChevronDown,
  ChevronUp,
  Trash2,
  Lightbulb,
  AlertCircle,
  X,
} from 'lucide-preact';
import { useScenarios, UseScenariosProps } from '../hooks/useScenarios';
import { ScenarioModification, WorkingCondition, SCENARIO_CONFIG } from '../types/pensionTypes';
import ScenarioCard from './ScenarioCard';
import ScenarioComparisonTable from './ScenarioComparisonTable';

interface WhatIfScenarioPanelProps extends UseScenariosProps {
  /** Additional class name */
  className?: string;
}

type ViewMode = 'cards' | 'table';

const WhatIfScenarioPanel: Preact.FC<WhatIfScenarioPanelProps> = ({
  currentInputs,
  pensionDetails,
  monthlyPension,
  className = '',
}) => {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);

  // Form state for creating new scenario
  const [newScenarioName, setNewScenarioName] = useState('');
  const [newScenarioDescription, setNewScenarioDescription] = useState('');
  const [selectedModType, setSelectedModType] = useState<ScenarioModification['type']>('salaryChange');
  const [salaryChangePercent, setSalaryChangePercent] = useState(10);
  const [additionalYears, setAdditionalYears] = useState(2);
  const [newWorkingCondition, setNewWorkingCondition] = useState<WorkingCondition>('groupII');
  const [targetRetirementAge, setTargetRetirementAge] = useState(65);
  const [modifications, setModifications] = useState<ScenarioModification[]>([]);

  const {
    scenarios,
    scenarioCount,
    isAtCapacity,
    baseline,
    createNewScenario,
    createFromTemplate,
    deleteScenario,
    compareToBaseline,
    compareAllToBaseline,
    clearAllScenarios,
    templates,
  } = useScenarios({
    currentInputs,
    pensionDetails,
    monthlyPension,
  });

  // Get all comparisons for table view
  const allComparisons = useMemo(() => compareAllToBaseline(), [compareAllToBaseline]);

  // Can we create scenarios?
  const canCreateScenario = monthlyPension > 0 && currentInputs.contributionPeriods?.length > 0;

  // Add a modification to the list
  const addModification = () => {
    const mod: ScenarioModification = { type: selectedModType };

    switch (selectedModType) {
      case 'salaryChange':
        mod.salaryChangePercent = salaryChangePercent;
        break;
      case 'additionalYears':
        mod.additionalYears = additionalYears;
        break;
      case 'workingConditionChange':
        mod.newWorkingCondition = newWorkingCondition;
        break;
      case 'retirementAgeChange':
        mod.targetRetirementAge = targetRetirementAge;
        break;
    }

    setModifications([...modifications, mod]);
  };

  // Remove a modification from the list
  const removeModification = (index: number) => {
    setModifications(modifications.filter((_, i) => i !== index));
  };

  // Create the scenario
  const handleCreateScenario = () => {
    if (!newScenarioName.trim() || modifications.length === 0) return;

    const scenario = createNewScenario(
      newScenarioName.trim(),
      modifications,
      newScenarioDescription.trim() || undefined
    );

    if (scenario) {
      // Reset form
      setNewScenarioName('');
      setNewScenarioDescription('');
      setModifications([]);
      setShowCreateForm(false);
    }
  };

  // Create from template
  const handleCreateFromTemplate = (templateId: string) => {
    const template = templates.find(t => t.id === templateId);
    if (!template) return;

    const scenario = createFromTemplate(templateId, t(template.nameKey));
    if (scenario) {
      setShowTemplates(false);
    }
  };

  // Render modification badge
  const renderModificationBadge = (mod: ScenarioModification, index: number) => {
    let label = '';
    switch (mod.type) {
      case 'salaryChange':
        label = `${(mod.salaryChangePercent || 0) >= 0 ? '+' : ''}${mod.salaryChangePercent}% ${t('scenarios.salary')}`;
        break;
      case 'additionalYears':
        label = `+${mod.additionalYears} ${t('common.years')}`;
        break;
      case 'workingConditionChange':
        label = t(`pension.contributionPeriods.workingCondition.${mod.newWorkingCondition}Short`);
        break;
      case 'retirementAgeChange':
        label = `${t('scenarios.retireAt')} ${mod.targetRetirementAge}`;
        break;
    }

    return (
      <span
        key={index}
        className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs rounded-full"
      >
        {label}
        <button
          onClick={() => removeModification(index)}
          className="hover:text-blue-900 dark:hover:text-blue-100"
        >
          <X className="w-3 h-3" />
        </button>
      </span>
    );
  };

  // User scenarios (excluding baseline)
  const userScenarios = scenarios.filter(s => !s.isBaseline);

  return (
    <div
      className={`bg-white dark:bg-dark-bg-secondary rounded-xl shadow-sm border border-gray-200 dark:border-dark-border overflow-hidden ${className}`}
      data-testid="what-if-scenario-panel"
    >
      {/* Header */}
      <div className="p-4 border-b border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bg">
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="w-full flex items-center justify-between"
        >
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-purple-500" />
            <h3 className="font-medium text-gray-900 dark:text-dark-text">
              {t('scenarios.title')}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {scenarioCount > 0 && (
              <span className="text-xs bg-purple-100 dark:bg-purple-900/30 text-purple-800 dark:text-purple-300 px-2 py-1 rounded-full">
                {t('scenarios.count', { count: scenarioCount })}
              </span>
            )}
            {isExpanded ? (
              <ChevronUp className="w-4 h-4 text-gray-500" />
            ) : (
              <ChevronDown className="w-4 h-4 text-gray-500" />
            )}
          </div>
        </button>
      </div>

      {/* Content */}
      {isExpanded && (
        <div className="p-4 space-y-4">
          {/* Introduction for new users */}
          {scenarioCount === 0 && (
            <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg p-4">
              <div className="flex gap-3">
                <Lightbulb className="w-5 h-5 text-purple-500 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-medium text-purple-800 dark:text-purple-300">
                    {t('scenarios.intro.title')}
                  </h4>
                  <p className="text-sm text-purple-700 dark:text-purple-400 mt-1">
                    {t('scenarios.intro.description')}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Cannot create warning */}
          {!canCreateScenario && (
            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
              <div className="flex gap-2">
                <AlertCircle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-amber-700 dark:text-amber-400">
                  {t('scenarios.needContributions')}
                </p>
              </div>
            </div>
          )}

          {/* Action buttons */}
          {canCreateScenario && (
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setShowCreateForm(!showCreateForm)}
                disabled={isAtCapacity}
                className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm font-medium"
              >
                <Plus className="w-4 h-4" />
                {t('scenarios.createNew')}
              </button>
              <button
                onClick={() => setShowTemplates(!showTemplates)}
                disabled={isAtCapacity}
                className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 dark:bg-dark-bg-tertiary text-gray-700 dark:text-dark-text rounded-lg hover:bg-gray-200 dark:hover:bg-dark-border disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm font-medium"
              >
                <Lightbulb className="w-4 h-4" />
                {t('scenarios.quickScenarios')}
              </button>

              {/* View mode toggle */}
              {scenarioCount > 0 && (
                <SegmentedControl<ViewMode>
                  label={t('scenarios.title')}
                  value={viewMode}
                  onChange={setViewMode}
                  options={[
                    { value: 'cards', label: t('scenarios.viewCards') },
                    { value: 'table', label: t('scenarios.viewTable') },
                  ]}
                />
              )}
            </div>
          )}

          {/* Capacity warning */}
          {isAtCapacity && (
            <div className="flex items-center gap-2 text-sm text-amber-600 dark:text-amber-400">
              <AlertCircle className="w-4 h-4" />
              <span>{t('scenarios.atCapacity', { max: SCENARIO_CONFIG.MAX_SCENARIOS })}</span>
            </div>
          )}

          {/* Quick scenarios (templates) */}
          {showTemplates && (
            <div className="bg-gray-50 dark:bg-dark-bg rounded-lg p-4 space-y-3">
              <h4 className="font-medium text-gray-900 dark:text-dark-text text-sm">
                {t('scenarios.templates.title')}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {templates.map((template) => (
                  <button
                    key={template.id}
                    onClick={() => handleCreateFromTemplate(template.id)}
                    className="text-left p-3 bg-white dark:bg-dark-bg-secondary border border-gray-200 dark:border-dark-border rounded-lg hover:border-purple-300 dark:hover:border-purple-700 hover:shadow-sm transition-colors"
                  >
                    <div className="font-medium text-gray-900 dark:text-dark-text text-sm">
                      {t(template.nameKey)}
                    </div>
                    <div className="text-xs text-gray-500 dark:text-dark-text-muted mt-1">
                      {t(template.descriptionKey)}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Create new scenario form */}
          {showCreateForm && (
            <div className="bg-gray-50 dark:bg-dark-bg rounded-lg p-4 space-y-4">
              <h4 className="font-medium text-gray-900 dark:text-dark-text text-sm">
                {t('scenarios.createForm.title')}
              </h4>

              {/* Name input */}
              <TextField
                label={`${t('scenarios.createForm.name')} *`}
                value={newScenarioName}
                onChange={setNewScenarioName}
                placeholder={t('scenarios.createForm.namePlaceholder')}
              />

              {/* Description input */}
              <TextField
                label={t('scenarios.createForm.description')}
                note={`(${t('common.optional')})`}
                value={newScenarioDescription}
                onChange={setNewScenarioDescription}
                placeholder={t('scenarios.createForm.descriptionPlaceholder')}
              />

              {/* Modifications section */}
              <div>
                <p className="text-sm font-medium text-gray-700 dark:text-dark-text mb-2">
                  {t('scenarios.createForm.modifications')}
                </p>

                {/* Current modifications */}
                {modifications.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-3">
                    {modifications.map((mod, index) => renderModificationBadge(mod, index))}
                  </div>
                )}

                {/* Add modification form */}
                <div className="flex flex-wrap items-end gap-2 p-3 bg-white dark:bg-dark-bg-secondary rounded-lg border border-gray-200 dark:border-dark-border">
                  <SelectField
                    className="flex-1 min-w-[150px]"
                    label={t('scenarios.createForm.modificationType')}
                    value={selectedModType}
                    onChange={setSelectedModType}
                    options={(
                      ['salaryChange', 'additionalYears', 'workingConditionChange', 'retirementAgeChange'] as const
                    ).map((value) => ({ value, label: t(`scenarios.modTypes.${value}`) }))}
                  />

                  {/* Dynamic input based on modification type */}
                  {selectedModType === 'salaryChange' && (
                    <TextField
                      className="w-32"
                      type="number"
                      label={t('scenarios.createForm.percentChange')}
                      value={salaryChangePercent}
                      onChange={(value) => setSalaryChangePercent(parseInt(value) || 0)}
                      suffix="%"
                    />
                  )}

                  {selectedModType === 'additionalYears' && (
                    <TextField
                      className="w-32"
                      type="number"
                      label={t('scenarios.createForm.yearsToAdd')}
                      value={additionalYears}
                      onChange={(value) => setAdditionalYears(parseInt(value) || 0)}
                      min={1}
                      max={20}
                    />
                  )}

                  {selectedModType === 'workingConditionChange' && (
                    <SelectField
                      className="flex-1 min-w-[150px]"
                      label={t('scenarios.createForm.newCondition')}
                      value={newWorkingCondition}
                      onChange={setNewWorkingCondition}
                      options={(['normal', 'groupII', 'groupI', 'specialConditions'] as const).map((value) => ({
                        value,
                        label: t(`pension.contributionPeriods.workingCondition.${value}`),
                      }))}
                    />
                  )}

                  {selectedModType === 'retirementAgeChange' && (
                    <TextField
                      className="w-32"
                      type="number"
                      label={t('scenarios.createForm.targetAge')}
                      value={targetRetirementAge}
                      onChange={(value) => setTargetRetirementAge(parseInt(value) || 65)}
                      min={55}
                      max={70}
                    />
                  )}

                  <button
                    onClick={addModification}
                    className="px-3 py-2 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 rounded-lg hover:bg-purple-200 dark:hover:bg-purple-900/50 transition-colors text-sm font-medium"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Create button */}
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => {
                    setShowCreateForm(false);
                    setNewScenarioName('');
                    setNewScenarioDescription('');
                    setModifications([]);
                  }}
                  className="px-4 py-2 text-gray-600 dark:text-dark-text-secondary hover:text-gray-800 dark:hover:text-dark-text transition-colors text-sm font-medium"
                >
                  {t('common.cancel')}
                </button>
                <button
                  onClick={handleCreateScenario}
                  disabled={!newScenarioName.trim() || modifications.length === 0}
                  className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm font-medium"
                >
                  {t('scenarios.createScenario')}
                </button>
              </div>
            </div>
          )}

          {/* Scenarios display */}
          {baseline && scenarioCount > 0 && (
            <>
              {viewMode === 'cards' ? (
                <div className="space-y-3">
                  {/* Baseline card */}
                  <ScenarioCard
                    scenario={baseline}
                    comparison={null}
                    isBaseline
                  />

                  {/* User scenario cards */}
                  {userScenarios.map((scenario) => (
                    <ScenarioCard
                      key={scenario.id}
                      scenario={scenario}
                      comparison={compareToBaseline(scenario.id)}
                      onDelete={deleteScenario}
                    />
                  ))}
                </div>
              ) : (
                <ScenarioComparisonTable
                  baseline={baseline}
                  scenarios={userScenarios}
                  comparisons={allComparisons}
                />
              )}

              {/* Clear all button */}
              {scenarioCount > 0 && (
                <div className="pt-4 border-t border-gray-200 dark:border-dark-border">
                  <button
                    onClick={clearAllScenarios}
                    className="inline-flex items-center gap-2 text-sm text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300"
                  >
                    <Trash2 className="w-4 h-4" />
                    {t('scenarios.clearAll')}
                  </button>
                </div>
              )}
            </>
          )}

          {/* Empty state with baseline only */}
          {baseline && scenarioCount === 0 && !showCreateForm && !showTemplates && (
            <div className="space-y-3">
              <ScenarioCard
                scenario={baseline}
                comparison={null}
                isBaseline
              />
              <p className="text-sm text-gray-500 dark:text-dark-text-muted text-center py-4">
                {t('scenarios.noScenarios')}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default WhatIfScenarioPanel;
