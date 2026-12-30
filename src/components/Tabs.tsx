import Preact, { useEffect, useRef, useState } from 'preact/compat';
import { useTranslation } from '../i18n/useTranslation';

export interface Tab {
  id: string;
  label: string;
  icon?: Preact.ReactNode;
  count?: number; // Optional badge count
}

interface TabsProps {
  tabs: Tab[];
  activeTab: string;
  onChange: (tabId: string) => void;
  children: Preact.ReactNode;
}

const Tabs: Preact.FC<TabsProps> = ({ tabs, activeTab, onChange, children }) => {
  const { t } = useTranslation();
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const activeTabRef = useRef<string>(activeTab);

  // State for animated sliding indicator
  const [indicatorStyle, setIndicatorStyle] = useState({ left: 0, width: 0 });

  // Update active tab ref
  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  // Update sliding indicator position
  useEffect(() => {
    const activeTabEl = tabRefs.current[activeTab];
    if (activeTabEl) {
      setIndicatorStyle({
        left: activeTabEl.offsetLeft,
        width: activeTabEl.offsetWidth,
      });
    }
  }, [activeTab, tabs]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only handle keyboard navigation if focus is on a tab
      const activeElement = document.activeElement;
      const isTabFocused = activeElement?.getAttribute('role') === 'tab';

      if (!isTabFocused) return;

      const currentIndex = tabs.findIndex((tab) => tab.id === activeTabRef.current);
      let newIndex = currentIndex;

      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault();
          newIndex = currentIndex > 0 ? currentIndex - 1 : tabs.length - 1;
          break;
        case 'ArrowRight':
          e.preventDefault();
          newIndex = currentIndex < tabs.length - 1 ? currentIndex + 1 : 0;
          break;
        case 'Home':
          e.preventDefault();
          newIndex = 0;
          break;
        case 'End':
          e.preventDefault();
          newIndex = tabs.length - 1;
          break;
        default:
          return;
      }

      const newTab = tabs[newIndex];
      if (newTab) {
        onChange(newTab.id);
        // Focus the new tab
        setTimeout(() => {
          tabRefs.current[newTab.id]?.focus();
        }, 0);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [tabs, onChange]);

  return (
    <div className="space-y-6">
      {/* Tab Navigation */}
      <div
        role="tablist"
        aria-label={t('pension.stats.pensionEstimate.title')}
        className="overflow-x-auto border-b border-slate-200 bg-white dark:border-dark-border dark:bg-dark-bg-secondary"
      >
        <div className="relative">
          <div className="flex gap-2 min-w-max px-4">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => { tabRefs.current[tab.id] = el; }}
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`tabpanel-${tab.id}`}
                  id={`tab-${tab.id}`}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => onChange(tab.id)}
                  className={`
                    flex items-center gap-2 px-4 py-3 min-h-[44px]
                    font-medium text-sm rounded-t-lg
                    transition-colors duration-200 ease-in-out
                    relative tab-focus
                    ${
                      isActive
                        ? `bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300`
                        : `text-gray-600 dark:text-dark-text-secondary
                           hover:bg-gray-50 dark:hover:bg-dark-bg
                           hover:text-gray-900 dark:hover:text-dark-text
                           hover:bg-slate-50 dark:hover:bg-dark-bg`
                    }
                    focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-dark-bg
                  `}
                >
                  {tab.icon && (
                    <span className="w-4 h-4 transition-colors duration-200" aria-hidden="true">
                      {tab.icon}
                    </span>
                  )}
                  <span>{tab.label}</span>
                  {tab.count !== undefined && tab.count > 0 && (
                    <span
                      className={`inline-flex items-center justify-center px-2 py-0.5 text-xs font-semibold rounded-full
                                  bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-300`}
                      aria-label={`${tab.count} items`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Animated sliding indicator */}
          <div
            className="absolute bottom-0 h-0.5 bg-gradient-to-r from-blue-500 to-blue-600
                       dark:from-blue-400 dark:to-blue-500
                       transition-colors duration-300 ease-in-out rounded-full"
            style={{
              left: `${indicatorStyle.left}px`,
              width: `${indicatorStyle.width}px`,
            }}
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Tab Content */}
      <div
        role="tabpanel"
        id={`tabpanel-${activeTab}`}
        aria-labelledby={`tab-${activeTab}`}
        tabIndex={0}
        className="focus:outline-none"
      >
        {children}
      </div>
    </div>
  );
};

export default Tabs;
