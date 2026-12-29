import Preact from 'preact/compat';
import { HelpCircle, Info } from 'lucide-preact';
import { createPortal } from 'preact/compat';
import { useId, useState } from 'preact/hooks';

export function Hint({ content, children, side = 'top' }: {
  content: Preact.ReactNode; children: Preact.ReactNode; side?: TooltipSide;
}) {
  const id = useId();
  const [box, setBox] = useState<DOMRect | null>(null);
  const close = () => setBox(null);
  Preact.useEffect(() => {
    if (!box) return;
    window.addEventListener('scroll', close, true);
    return () => window.removeEventListener('scroll', close, true);
  }, [box]);
  const below = side === 'bottom' || (box && box.top < 120);
  return <span style={{display:'contents'}} onMouseEnter={e => setBox(e.currentTarget.firstElementChild?.getBoundingClientRect() ?? null)}
    onFocus={e => setBox((e.target as Element).getBoundingClientRect())}
    onBlur={close} onMouseLeave={close} onKeyDown={e=>{if(e.key==='Escape')close()}}>
    {Preact.isValidElement(children) ? Preact.cloneElement(children as Preact.ReactElement<{'aria-describedby'?: string}>, {'aria-describedby':box ? id : undefined}) : children}
    {box && createPortal(<span id={id} role="tooltip" data-testid="tooltip-content"
      className="fixed bg-gray-900 text-white text-sm px-3 py-2 rounded-lg shadow-lg max-w-xs z-[200] pointer-events-none"
      style={{left: Math.max(8,Math.min(box.left,window.innerWidth-328)), maxWidth:'min(20rem, 95vw)',
        top: below ? box.bottom+5 : undefined, bottom: below ? undefined : window.innerHeight-box.top+5}}>
      {content}
    </span>, document.body)}
  </span>;
}

type TooltipVariant = 'help' | 'info';
type TooltipSide = 'top' | 'right' | 'bottom' | 'left';

interface TooltipProps {
  content: string;
  variant?: TooltipVariant;
  side?: TooltipSide;
  className?: string;
  iconClassName?: string;
  children?: Preact.ReactNode;
}

const Tooltip: Preact.FC<TooltipProps> = ({
  content,
  variant = 'help',
  side = 'top',
  className = '',
  iconClassName = '',
  children
}) => {
  const Icon = variant === 'info' ? Info : HelpCircle;

  const iconColorClass = variant === 'info'
    ? 'text-blue-400 hover:text-blue-600'
    : 'text-gray-400 hover:text-gray-600';

  return (
    <Hint content={content} side={side}>
          {children || (
            <button
              type="button"
              className={`${iconColorClass} transition-colors ${className}`}
              aria-label="Help"
              data-testid="tooltip-trigger"
            >
              <Icon className={`w-4 h-4 ${iconClassName}`} />
            </button>
          )}
    </Hint>
  );
};

// Wrapper component for adding tooltip to form labels
interface FieldTooltipProps {
  tooltipKey: string;
  t: (key: string) => string;
  variant?: TooltipVariant;
}

export const FieldTooltip: Preact.FC<FieldTooltipProps> = ({ tooltipKey, t, variant = 'help' }) => {
  return <Tooltip content={t(tooltipKey)} variant={variant} />;
};

export default Tooltip;
