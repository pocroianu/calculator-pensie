const token = name => 'var(--pui-' + name + ')';

function status(color, surface) {
  return {
    bg: token(surface),
    'bg-subtle': token(surface),
    border: token('line-strong'),
    text: token(color),
    'text-muted': token('muted'),
    icon: token(color),
  };
}

function palette(foreground, background, hover = foreground) {
  const ink = token(foreground);
  const soft = token(background);
  return {
    50: soft, 100: soft, 200: token('line-strong'), 300: ink, 400: ink,
    500: ink, 600: ink, 700: token(hover), 800: ink, 900: ink, 950: ink,
  };
}

const neutral = {
  50: token('bg'), 100: token('soft'), 200: token('line'), 300: token('line-strong'),
  400: token('muted'), 500: token('muted'), 600: token('ink-secondary'),
  700: token('ink-secondary'), 800: token('ink'), 900: token('ink'), 950: token('ink'),
};

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  // Hover styles only where a pointer can really hover
  future: { hoverOnlyWhenSupported: true },
  darkMode: 'class',
  theme: {
    extend: {
      screens: {
        'print': { 'raw': 'print' },
      },
      colors: {
        blue: palette('accent', 'tint', 'accent-hover'),
        indigo: palette('accent', 'tint', 'accent-hover'),
        green: palette('positive', 'positive-soft'),
        emerald: palette('positive', 'positive-soft'),
        red: palette('destructive', 'destructive-soft', 'destructive-hover'),
        rose: palette('destructive', 'destructive-soft'),
        orange: palette('warning', 'warning-soft'),
        amber: palette('warning', 'warning-soft'),
        yellow: palette('warning', 'warning-soft'),
        purple: palette('series-3', 'soft'),
        pink: palette('series-4', 'soft'),
        gray: neutral,
        slate: neutral,
        a11y: {
          success: status('positive', 'positive-soft'),
          error: status('destructive', 'destructive-soft'),
          warning: status('warning', 'warning-soft'),
          info: status('accent', 'tint'),
          neutral: status('ink-secondary', 'soft'),
          primary: status('accent', 'tint'),
          purple: status('series-3', 'soft'),
          orange: status('warning', 'warning-soft'),
          pink: status('series-4', 'soft'),
          emerald: status('positive', 'positive-soft'),
        },
        dark: {
          bg: token('bg'),
          'bg-secondary': token('paper'),
          'bg-tertiary': token('soft'),
          border: token('line'),
          'border-subtle': token('line'),
          text: token('ink'),
          'text-secondary': token('ink-secondary'),
          'text-muted': token('muted'),
        },
      },
    },
  },
  plugins: [],
};
