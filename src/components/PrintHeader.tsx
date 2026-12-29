import Preact from 'preact/compat';
import { useTranslation } from '../i18n/useTranslation';

/**
 * PrintHeader component that is only visible when printing.
 * Shows a print timestamp and disclaimer at the top/bottom of printed pages.
 * Hidden on screen via Tailwind's hidden class, shown via print:block CSS.
 */
const PrintHeader: Preact.FC = () => {
  const { t } = useTranslation();
  const now = new Date();
  const formattedDate = now.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const formattedTime = now.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <>
      {/* Print-only timestamp shown at top of printed output */}
      <div
        className="hidden print:block print-header"
        aria-hidden="true"
        data-testid="print-header"
      >
        <p style={{ fontSize: '9pt', color: 'var(--pui-muted)', margin: 0 }}>
          {t('print.generatedOn', { date: formattedDate, time: formattedTime })}
        </p>
      </div>

      {/* Print-only footer disclaimer shown at bottom of every printed page */}
      <div
        className="hidden print:block print-footer"
        aria-hidden="true"
        data-testid="print-footer"
      >
        <p style={{ margin: 0 }}>
          {t('print.disclaimer')}
        </p>
      </div>
    </>
  );
};

export default PrintHeader;
