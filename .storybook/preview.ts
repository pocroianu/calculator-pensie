import '@pocroianu/blood-ui/styles.css';
import type { Preview } from '@storybook/preact-vite';
import Preact from 'preact/compat';
import '../src/i18n/config';
import { ThemeProvider } from '../src/contexts/ThemeContext';
import { AnalyticsProvider } from '../src/contexts/AnalyticsContext';
import { ToastProvider } from '../src/contexts/ToastContext';
import '../src/index.css';

const preview: Preview = {
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    a11y: {
      // 'todo' - show a11y violations in the test UI only
      // 'error' - fail CI on a11y violations
      // 'off' - skip a11y checks entirely
      test: 'todo',
    },
    layout: 'centered',
  },
  decorators: [
    (Story) => {
      return Preact.createElement(
          ThemeProvider,
          null,
          Preact.createElement(
            AnalyticsProvider,
            null,
            Preact.createElement(
              ToastProvider,
              null,
              Preact.createElement(Story, null)
            )
          )
      );
    },
  ],
};

export default preview;
