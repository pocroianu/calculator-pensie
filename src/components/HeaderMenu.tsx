import type Preact from 'preact/compat';
import { useLayoutEffect, useRef, useState } from 'preact/compat';
import { Settings } from 'lucide-preact';
import { useTranslation } from '../i18n/useTranslation';

interface HeaderMenuProps {
  children: (close: () => void) => Preact.ReactNode;
}

/** Holds the settings most people never need, so the header stays short. */
const HeaderMenu: Preact.FC<HeaderMenuProps> = ({ children }) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Before paint, so Escape works from the moment the menu is visible
  useLayoutEffect(() => {
    if (!isOpen) return;
    const handlePointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setIsOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  return (
    <div className="header-menu" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className="header-button"
        aria-expanded={isOpen}
        aria-controls="header-menu-panel"
        aria-label={t('guide.menu')}
        onClick={() => setIsOpen(open => !open)}
        data-testid="open-menu"
      >
        <Settings size={18} aria-hidden="true" />
      </button>
      <div id="header-menu-panel" className="header-menu-panel" data-open={isOpen} role="group" aria-label={t('guide.menu')}>
        {children(() => setIsOpen(false))}
      </div>
    </div>
  );
};

export default HeaderMenu;
