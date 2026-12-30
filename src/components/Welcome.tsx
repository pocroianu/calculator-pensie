import type Preact from 'preact/compat';
import { Briefcase, CalendarDays, ShieldCheck, Wallet } from 'lucide-preact';
import { Button } from '@pocroianu/ui/preact';
import { useTranslation } from '../i18n/useTranslation';

interface WelcomeProps {
  onStart: () => void;
  onSample: () => void;
  onRestore: () => void;
}

const NEEDS = [
  { icon: CalendarDays, key: 'guide.welcome.need1' },
  { icon: Briefcase, key: 'guide.welcome.need2' },
  { icon: Wallet, key: 'guide.welcome.need3' },
];

const Welcome: Preact.FC<WelcomeProps> = ({ onStart, onSample, onRestore }) => {
  const { t } = useTranslation();
  return (
    <section className="welcome" aria-labelledby="welcome-title" data-testid="welcome">
      <div className="welcome-intro">
        <h1 id="welcome-title">{t('guide.welcome.title')}</h1>
        <p className="welcome-lead">{t('guide.welcome.lead')}</p>
        <div className="welcome-actions">
          <Button variant="primary" size="lg" onClick={onStart} data-testid="start-own">{t('guide.welcome.start')}</Button>
          <Button size="lg" variant="outline" onClick={onSample} data-testid="start-sample">{t('guide.welcome.sample')}</Button>
        </div>
        <button type="button" className="text-button" onClick={onRestore} data-testid="start-restore">
          {t('guide.welcome.restore')}
        </button>
      </div>
      <div className="welcome-needs">
        <h2>{t('guide.welcome.needTitle')}</h2>
        <ul>
          {NEEDS.map(({ icon: Icon, key }) => (
            <li key={key}><Icon size={20} aria-hidden="true" /><span>{t(key)}</span></li>
          ))}
        </ul>
        <p><ShieldCheck size={18} aria-hidden="true" /><span>{t('guide.welcome.privacy')}</span></p>
      </div>
    </section>
  );
};

export default Welcome;
