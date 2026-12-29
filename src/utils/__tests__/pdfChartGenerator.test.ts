import { Chart } from 'chart.js';
import '../pdfChartGenerator';

describe('pdfChartGenerator', () => {
  // Nothing else on the page uses Chart.js, so the generator must register its own chart types.
  it.each(['line', 'pie'] as const)('registers the %s chart it draws', type => {
    expect(() => Chart.registry.getController(type)).not.toThrow();
  });
});
