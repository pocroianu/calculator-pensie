import Preact, { useState, useCallback, useRef, useEffect, lazy, Suspense } from 'preact/compat';
import PensionCalculator from './components/PensionCalculator';
import { Landmark, HelpCircle, Keyboard } from 'lucide-preact';
import { useTranslation } from './i18n/useTranslation';
import LanguageSwitcher from './components/LanguageSwitcher';
import LegalDisclaimer from './components/LegalDisclaimer';
import HelpPanel from './components/HelpPanel';
import HeaderMenu from './components/HeaderMenu';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { ModalLoadingFallback } from './components/LoadingSpinner';
import { ToastProvider } from './contexts/ToastContext';
import { ToastContainer } from './components/Toast';
import { AppShell, Header, Footer, ThemeProvider, ThemeToggle, SegmentedControl, useTheme } from '@pocroianu/ui/preact';
import { AnalyticsProvider } from './contexts/AnalyticsContext';
import { getNextLanguage } from './i18n/config';
import PWAInstallPrompt from './components/PWAInstallPrompt';
import OfflineIndicator from './components/OfflineIndicator';
import PWAUpdateNotification from './components/PWAUpdateNotification';
import SharedResultsModal from './components/SharedResultsModal';
import { getSharedDataFromUrl, ShareableData } from './utils/socialSharing';
import { hasSavedInputs } from './utils/sampleData';

// Lazy load heavy modal components
const VPRAdmin = lazy(() => import('./components/VPRAdmin'));
const KeyboardShortcutsHelp = lazy(() => import('./components/KeyboardShortcutsHelp'));

function ThemeSync() {
  const { theme } = useTheme();
  Preact.useLayoutEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const sync = () => {
      const root = document.documentElement;
      root.dataset.theme = theme;
      root.classList.toggle('dark', theme === 'dark' || (theme === 'system' && media.matches));
      document.querySelector('meta[name="theme-color"]')?.setAttribute(
        'content', getComputedStyle(root).getPropertyValue('--pui-bg').trim()
      );
    };
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, [theme]);
  return null;
}

// The built-in toggle currently supplies English labels only.
function ThemePicker() {
  const { t, i18n } = useTranslation();
  const { theme, setTheme } = useTheme();
  return (
    <div role="group" aria-label={t('theme.selectTheme')} className="theme-picker">
      {i18n.resolvedLanguage === 'en' ? <ThemeToggle /> : (
        <SegmentedControl
          label={t('theme.themeOptions')}
          value={theme}
          onChange={setTheme}
          options={(['light', 'dark', 'system'] as const).map(value => ({
            value, label: t('theme.' + value),
          }))}
        />
      )}
    </div>
  );
}

function App() {
  const { t, i18n } = useTranslation();
  const [isVPRAdminOpen, setIsVPRAdminOpen] = useState(false);
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState(false);
  const [sharedData, setSharedData] = useState<ShareableData | null>(null);
  const [isSharedModalOpen, setIsSharedModalOpen] = useState(false);
  const [hasAcceptedLegal, setHasAcceptedLegal] = useState(() => {
    return localStorage.getItem('legal_disclaimer_accepted') === '1.0';
  });

  // First-time visitors see the welcome screen first and accept the notice when they start.
  const [deferLegal] = useState(() => !hasSavedInputs() && !getSharedDataFromUrl()?.success);
  const [legalRequest, setLegalRequest] = useState(0);
  const pendingAction = useRef<(() => void) | null>(null);

  const requireLegal = useCallback((action: () => void) => {
    if (hasAcceptedLegal) {
      action();
      return;
    }
    pendingAction.current = action;
    setLegalRequest(id => id + 1);
  }, [hasAcceptedLegal]);

  const handleLegalAccepted = useCallback(() => {
    setHasAcceptedLegal(true);
    pendingAction.current?.();
    pendingAction.current = null;
  }, []);

  // Check for shared data in URL on mount
  useEffect(() => {
    const result = getSharedDataFromUrl();
    if (result && result.success && result.data) {
      setSharedData(result.data);
      setIsSharedModalOpen(true);
    }
  }, []);

  // Refs for triggering actions in child components
  const helpPanelRef = useRef<{ openHelpPanel: () => void } | null>(null);
  const pensionCalculatorRef = useRef<{
    addPeriod: () => void;
    exportData: () => void;
    focusBirthDate: () => void;
    focusRetirementYear: () => void;
    focusContributionPeriods: () => void;
    collapseAll: () => void;
    expandAll: () => void;
  } | null>(null);

  // Toggle language handler - cycles through all supported languages
  const toggleLanguage = useCallback(() => {
    const newLang = getNextLanguage(i18n.resolvedLanguage ?? i18n.language);
    i18n.changeLanguage(newLang);
  }, [i18n]);

  // Close any open modal
  const closeModal = useCallback(() => {
    if (isShortcutsModalOpen) {
      setIsShortcutsModalOpen(false);
    }
    if (isVPRAdminOpen) {
      setIsVPRAdminOpen(false);
    }
    if (isSharedModalOpen) {
      setIsSharedModalOpen(false);
    }
  }, [isShortcutsModalOpen, isVPRAdminOpen, isSharedModalOpen]);

  // Set up keyboard shortcuts
  useKeyboardShortcuts({
    addPeriod: () => pensionCalculatorRef.current?.addPeriod(),
    save: () => pensionCalculatorRef.current?.exportData(),
    toggleLanguage,
    exportData: () => pensionCalculatorRef.current?.exportData(),
    focusBirthDate: () => pensionCalculatorRef.current?.focusBirthDate(),
    focusRetirementYear: () => pensionCalculatorRef.current?.focusRetirementYear(),
    focusContributionPeriods: () => pensionCalculatorRef.current?.focusContributionPeriods(),
    collapseAll: () => pensionCalculatorRef.current?.collapseAll(),
    expandAll: () => pensionCalculatorRef.current?.expandAll(),
    showHelp: () => helpPanelRef.current?.openHelpPanel(),
    showShortcuts: () => setIsShortcutsModalOpen(true),
    closeModal,
  });

  return (
    <AnalyticsProvider>
      <ThemeProvider storageKey="calculator-pensie-theme">
        <ThemeSync />
        <ToastProvider>
          <AppShell
            className="planner"
            header={
              <Header className="masthead print:hidden" brand={
                <div className="flex items-center gap-3">
                  <span className="brand-mark"><Landmark size={21} aria-hidden="true" /></span>
                  <span className="font-semibold tracking-tight">{t('guide.brand')}</span>
                </div>
              } actions={
                <nav
                  className="quick-tools flex items-center gap-1"
                  aria-label={t('nav.quickActions')}
                >
                  <button
                    type="button"
                    className="header-button"
                    onClick={() => helpPanelRef.current?.openHelpPanel()}
                    data-testid="open-help-panel"
                  >
                    <HelpCircle size={18} aria-hidden="true" />
                    <span>{t('help.openHelp')}</span>
                  </button>
                  <LanguageSwitcher />
                  <HeaderMenu>
                    {close => (
                      <>
                        <p>{t('theme.themeOptions')}</p>
                        <ThemePicker />
                        <button
                          type="button"
                          className="header-button"
                          onClick={() => { close(); setIsShortcutsModalOpen(true); }}
                          data-testid="open-shortcuts-modal"
                        >
                          <Keyboard size={18} aria-hidden="true" />
                          <span>{t('keyboard.title')}</span>
                        </button>
                      </>
                    )}
                  </HeaderMenu>
                </nav>
              } />
            }
            footer={<Footer><LegalDisclaimer deferred={deferLegal} requestId={legalRequest} onAccept={handleLegalAccepted}
              onCancel={() => { pendingAction.current = null; }} /></Footer>}
          >
            {/* Toast Notifications */}
            <ToastContainer />

            {/* PWA Components */}
            <OfflineIndicator />
            <PWAInstallPrompt enabled={hasAcceptedLegal} />
            <PWAUpdateNotification />


            {/* VPR Admin Panel - Lazy loaded */}
            {isVPRAdminOpen && (
              <Suspense fallback={<ModalLoadingFallback message={t('common.loading')} />}>
                <VPRAdmin isOpen={isVPRAdminOpen} onClose={() => setIsVPRAdminOpen(false)} />
              </Suspense>
            )}

            {/* Main Content Area */}
            <div id="main-content" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
              <PensionCalculator ref={pensionCalculatorRef} requireLegal={requireLegal} onOpenPointValue={() => setIsVPRAdminOpen(true)} />
            </div>

            {/* Help Panel with FAQ and Guided Tour - Complementary Region */}
            <aside aria-label={t('help.title')}>
              <HelpPanel ref={helpPanelRef} showFloatingButton={false} />
            </aside>

            {/* Keyboard Shortcuts Modal - Lazy loaded */}
            {isShortcutsModalOpen && (
              <Suspense fallback={<ModalLoadingFallback message={t('common.loading')} />}>
                <KeyboardShortcutsHelp
                  isOpen={isShortcutsModalOpen}
                  onClose={() => setIsShortcutsModalOpen(false)}
                />
              </Suspense>
            )}

            {/* Shared Results Modal - for displaying shared calculation links */}
            {sharedData && (
              <SharedResultsModal
                isOpen={isSharedModalOpen}
                onClose={() => setIsSharedModalOpen(false)}
                sharedData={sharedData}
              />
            )}

          </AppShell>
        </ToastProvider>
      </ThemeProvider>
    </AnalyticsProvider>
  );
}

export default App;
