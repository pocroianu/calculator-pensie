import { useMemo, useSyncExternalStore } from 'preact/compat';

// Canvas needs resolved colors. Observe the class that also tracks system mode.
function subscribe(refresh: () => void) {
  const observer = new MutationObserver(refresh);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
  return () => observer.disconnect();
}

const currentTheme = () => document.documentElement.classList.contains('dark');

function readPalette() {
  const styles = getComputedStyle(document.documentElement);
  const token = (name: string) => styles.getPropertyValue('--pui-' + name).trim();
  const series = Array.from({ length: 5 }, (_, i) => token('series-' + i));
  const ink = token('ink-secondary');
  const grid = token('line');
  return {
    ink,
    series,
    primary: series[1],
    total: series[0],
    comparison: token('muted'),
    positive: token('positive'),
    negative: token('destructive'),
    tooltip: {
      backgroundColor: token('paper'),
      titleColor: token('ink'),
      bodyColor: ink,
      borderColor: grid,
      borderWidth: 1,
      padding: 12,
      cornerRadius: 9,
      boxPadding: 5,
      usePointStyle: true,
      bodySpacing: 6,
    },
    x: { border: { display: false }, grid: { display: false } },
    y: { border: { display: false }, grid: { color: grid, drawTicks: false } },
  };
}

export function useChartPalette() {
  const dark = useSyncExternalStore(subscribe, currentTheme);
  return useMemo(readPalette, [dark]);
}
