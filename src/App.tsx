import Preact, { useState, useCallback, useRef, useEffect, lazy, Suspense } from 'preact/compat';
import PensionCalculator from './components/PensionCalculator';
import { Landmark, HelpCircle, Keyboard, Settings } from 'lucide-preact';
import { useTranslation } from './i18n/useTranslation';
import LanguageSwitcher from './components/LanguageSwitcher';
import LegalDisclaimer from './components/LegalDisclaimer';
import HelpPanel from './components/HelpPanel';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { ModalLoadingFallback } from './components/LoadingSpinner';
import { ToastProvider } from './contexts/ToastContext';
import { ToastContainer } from './components/Toast';
import { AppShell, Header, Footer, Button, ThemeProvider, ThemeToggle, SegmentedControl, useTheme } from '@pocroianu/blood-ui/preact';
import { AnalyticsProvider } from './contexts/AnalyticsContext';
import { getNextLanguage } from './i18n/config';
import PWAInstallPrompt from './components/PWAInstallPrompt';
import OfflineIndicator from './components/OfflineIndicator';
import PWAUpdateNotification from './components/PWAUpdateNotification';
import SharedResultsModal from './components/SharedResultsModal';
import { getSharedDataFromUrl, ShareableData } from './utils/socialSharing';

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
                  <span className="font-semibold tracking-tight">{t('pension.stats.pensionEstimate.pillar')}</span>
                  <span className="country">România</span>
                </div>
              } actions={
                <nav
                  className="quick-tools flex items-center gap-1"
                  aria-label={t('nav.quickActions')}
                >
                  <ThemePicker />
                  <Button variant="ghost" size="icon"
                    onClick={() => helpPanelRef.current?.openHelpPanel()}
                    aria-label={t('help.openHelp')}
                    data-testid="open-help-panel"
                  >
                    <HelpCircle className="h-4 w-4" aria-hidden="true" />
                    <span className="sr-only">{t('help.openHelp')}</span>
                  </Button>
                  <Button variant="ghost" size="icon"
                    onClick={() => setIsShortcutsModalOpen(true)}
                    aria-label={t('keyboard.title')}
                    data-testid="open-shortcuts-modal"
                  >
                    <Keyboard className="h-4 w-4" aria-hidden="true" />
                    <span className="sr-only">{t('keyboard.title')}</span>
                  </Button>
                  <Button variant="ghost" size="icon"
                    onClick={() => setIsVPRAdminOpen(true)}
                    aria-label={t('vprAdmin.openAdmin')}
                    data-testid="open-vpr-admin"
                  >
                    <Settings className="h-4 w-4" aria-hidden="true" />
                    <span className="sr-only">{t('vprAdmin.openAdmin')}</span>
                  </Button>
                  <LanguageSwitcher />
                </nav>
              } />
            }
            footer={<Footer><LegalDisclaimer onAccept={() => setHasAcceptedLegal(true)} /></Footer>}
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
              <PensionCalculator ref={pensionCalculatorRef} />
            </div>

            {/* Help Panel with FAQ and Guided Tour - Complementary Region */}
            <aside aria-label={t('help.title')}>
              <HelpPanel ref={helpPanelRef} deferTourPrompt={!hasAcceptedLegal} showFloatingButton={false} />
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
