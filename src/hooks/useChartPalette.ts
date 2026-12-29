import { useContext } from 'react';
import ThemeContext from '../contexts/ThemeContext';

export function useChartPalette() {
  const dark = useContext(ThemeContext)?.resolvedTheme === 'dark';
  const ink = dark ? '#c1d0df' : '#47596d';
  const grid = dark ? '#354759' : '#e5ebf1';
  return {
    ink,
    primary: dark ? '#81b4ff' : '#3266cc',
    total: dark ? '#56dfc2' : '#08796d',
    comparison: dark ? '#becada' : '#718096',
    tooltip: {
      backgroundColor: '#0b2137',
      borderColor: '#39536c',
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
