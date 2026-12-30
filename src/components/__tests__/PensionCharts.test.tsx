import { render, screen, within } from '@testing-library/preact';
import PensionCharts from '../PensionCharts';
import { ContributionPeriod, WorkingCondition, NonContributivePeriodType } from '../../types/pensionTypes';

jest.mock('../../i18n/useTranslation', () => ({
  useTranslation: () => ({
    t: (key: string) => ({
      'pension.contributionAnalysis.title': 'Contribution Analysis',
      'guide.chartsType': 'Contribution Type Distribution',
      'guide.chartsPeriods': 'Period Type Distribution',
      'guide.chartsUnknown': 'Unknown',
      'guide.regular': 'Normal Employment',
      'guide.special': 'Special Conditions',
      'guide.nonContributive': 'Non-contributive',
      'pension.contributionPeriods.nonContributivePeriod.university': 'University',
      'pension.contributionPeriods.nonContributivePeriod.military': 'Military Service',
      'pension.contributionPeriods.nonContributivePeriod.childCare': 'Child Care Leave',
      'pension.contributionPeriods.nonContributivePeriod.medical': 'Medical Leave',
      'pension.contributionPeriods.workingCondition.normalShort': 'normal',
      'pension.contributionPeriods.workingCondition.groupIShort': 'groupI',
      'pension.contributionPeriods.workingCondition.groupIIShort': 'groupII',
      'pension.contributionPeriods.workingCondition.specialConditionsShort': 'specialConditions',
    }[key] || key),
    i18n: { language: 'en' },
  })
}));

// Mock formatters
jest.mock('../../utils/formatters', () => ({
  formatYears: (years: number) => String(years),
  formatPoints: (points: number) => points.toFixed(2),
  formatCurrency: (value: number) => String(value),
}));

/** Reads a breakdown the way a user does: from its visible legend. */
const readBreakdown = (label: string) => {
  const chart = screen.queryByRole('group', { name: label });
  const rows = chart ? within(chart).getAllByRole('button') : [];
  const text = (row: HTMLElement, selector: string) => row.querySelector(selector)?.textContent ?? '';
  return {
    labels: rows.map(row => text(row, '.pui-legend-name')),
    years: Object.fromEntries(
      rows.map(row => [text(row, '.pui-legend-name'), parseFloat(text(row, '.pui-legend-right strong'))])
    ) as Record<string, number>,
  };
};
const contributionTypes = () => readBreakdown('Contribution Type Distribution');
const periodTypes = () => readBreakdown('Period Type Distribution');

describe('PensionCharts', () => {
  // Helper function to create contribution periods
  const createContributionPeriod = (overrides: Partial<ContributionPeriod> = {}): ContributionPeriod => ({
    fromDate: '2000-01-01',
    toDate: '2010-01-01',
    company: 'Test Company',
    monthlyGrossSalary: 5000,
    workingCondition: 'normal' as WorkingCondition,
    ...overrides
  });

  // Default birth date for tests
  const defaultBirthDate = '1975-01-01';

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Component Rendering', () => {
    it('renders the component with correct structure', () => {
      const periods = [createContributionPeriod()];
      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      expect(screen.getByText('Contribution Analysis')).toBeInTheDocument();
      expect(screen.getByText('Contribution Type Distribution')).toBeInTheDocument();
      expect(screen.getByText('Period Type Distribution')).toBeInTheDocument();
    });

    it('renders both breakdowns', () => {
      const periods = [createContributionPeriod()];
      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      expect(contributionTypes().labels).toHaveLength(1);
      expect(periodTypes().labels).toHaveLength(1);
    });

    it('renders with correct CSS classes for styling', () => {
      const periods = [createContributionPeriod()];
      const { container } = render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      // Check for main container styling
      expect(container.querySelector('.bg-white')).toBeInTheDocument();
      expect(container.querySelector('.rounded-lg')).toBeInTheDocument();
      expect(container.querySelector('.border-slate-200')).toBeInTheDocument();
    });

    it('renders grid layout for charts', () => {
      const periods = [createContributionPeriod()];
      const { container } = render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      expect(container.querySelector('.grid')).toBeInTheDocument();
      expect(container.querySelector('.md\\:grid-cols-2')).toBeInTheDocument();
    });
  });

  describe('Contribution Type Data Calculations', () => {
    it('calculates normal employment years correctly', () => {
      const periods = [
        createContributionPeriod({
          fromDate: '2000-01-01',
          toDate: '2010-01-01', // ~10 years
          workingCondition: 'normal'
        })
      ];

      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      const chartData = contributionTypes();

      expect(chartData.labels).toContain('Normal Employment');
      // The first value should be approximately 10 years
      expect(chartData.years['Normal Employment']).toBeCloseTo(10, 0);
    });

    it('calculates special conditions years correctly', () => {
      const periods = [
        createContributionPeriod({
          fromDate: '2000-01-01',
          toDate: '2005-01-01', // ~5 years
          workingCondition: 'specialConditions'
        })
      ];

      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      const chartData = contributionTypes();

      expect(chartData.labels).toContain('Special Conditions');
      // The second value should be approximately 5 years
      expect(chartData.years['Special Conditions']).toBeCloseTo(5, 0);
    });

    it('calculates group I working conditions correctly', () => {
      const periods = [
        createContributionPeriod({
          fromDate: '2000-01-01',
          toDate: '2005-01-01', // ~5 years
          workingCondition: 'groupI'
        })
      ];

      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      const chartData = contributionTypes();

      expect(chartData.labels).toContain('Special Conditions');
      // groupI counts as special conditions
      expect(chartData.years['Special Conditions']).toBeCloseTo(5, 0);
    });

    it('calculates group II working conditions correctly', () => {
      const periods = [
        createContributionPeriod({
          fromDate: '2000-01-01',
          toDate: '2004-01-01', // ~4 years
          workingCondition: 'groupII'
        })
      ];

      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      const chartData = contributionTypes();

      expect(chartData.labels).toContain('Special Conditions');
      // groupII counts as special conditions
      expect(chartData.years['Special Conditions']).toBeCloseTo(4, 0);
    });

    it('calculates non-contributive years correctly', () => {
      const periods = [
        createContributionPeriod({
          fromDate: '2000-01-01',
          toDate: '2002-01-01', // ~2 years
          nonContributiveType: 'military' as NonContributivePeriodType
        })
      ];

      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      const chartData = contributionTypes();

      expect(chartData.labels).toContain('Non-contributive');
      // The third value should be approximately 2 years
      expect(chartData.years['Non-contributive']).toBeCloseTo(2, 0);
    });

    it('handles multiple periods of different types', () => {
      const periods = [
        createContributionPeriod({
          fromDate: '2000-01-01',
          toDate: '2005-01-01', // ~5 years normal
          workingCondition: 'normal'
        }),
        createContributionPeriod({
          fromDate: '2005-01-01',
          toDate: '2008-01-01', // ~3 years special
          workingCondition: 'specialConditions'
        }),
        createContributionPeriod({
          fromDate: '2008-01-01',
          toDate: '2010-01-01', // ~2 years non-contributive
          nonContributiveType: 'university' as NonContributivePeriodType
        })
      ];

      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      const chartData = contributionTypes();

      // Verify all three types have values
      expect(chartData.years['Normal Employment']).toBeCloseTo(5, 0); // normal
      expect(chartData.years['Special Conditions']).toBeCloseTo(3, 0); // special
      expect(chartData.years['Non-contributive']).toBeCloseTo(2, 0); // non-contributive
    });

    it('lists only the types that have time in them', () => {
      const periods = [createContributionPeriod({ nonContributiveType: 'military' as NonContributivePeriodType })];
      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      expect(contributionTypes().labels).toEqual(['Non-contributive']);
    });
  });

  describe('Period Type Data Calculations', () => {
    it('groups employment periods by company', () => {
      const periods = [
        createContributionPeriod({
          fromDate: '2000-01-01',
          toDate: '2005-01-01',
          company: 'Company A'
        }),
        createContributionPeriod({
          fromDate: '2005-01-01',
          toDate: '2010-01-01',
          company: 'Company B'
        })
      ];

      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      const chartData = periodTypes();

      expect(chartData.labels).toContain('Company A (normal)');
      expect(chartData.labels).toContain('Company B (normal)');
    });

    it('handles university non-contributive periods with institution name', () => {
      const periods = [
        createContributionPeriod({
          fromDate: '2000-01-01',
          toDate: '2004-01-01',
          company: 'Technical University',
          nonContributiveType: 'university' as NonContributivePeriodType
        })
      ];

      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      const chartData = periodTypes();

      expect(chartData.labels).toContain('University - Technical University');
    });

    it('handles military service periods', () => {
      const periods = [
        createContributionPeriod({
          fromDate: '2000-01-01',
          toDate: '2001-06-01',
          nonContributiveType: 'military' as NonContributivePeriodType
        })
      ];

      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      const chartData = periodTypes();

      expect(chartData.labels).toContain('Military Service');
    });

    it('handles child care leave periods', () => {
      const periods = [
        createContributionPeriod({
          fromDate: '2010-01-01',
          toDate: '2012-01-01',
          nonContributiveType: 'childCare' as NonContributivePeriodType
        })
      ];

      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      const chartData = periodTypes();

      expect(chartData.labels).toContain('Child Care Leave');
    });

    it('handles medical leave periods', () => {
      const periods = [
        createContributionPeriod({
          fromDate: '2015-01-01',
          toDate: '2015-06-01',
          nonContributiveType: 'medical' as NonContributivePeriodType
        })
      ];

      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      const chartData = periodTypes();

      expect(chartData.labels).toContain('Medical Leave');
    });

    it('aggregates multiple periods from same company', () => {
      const periods = [
        createContributionPeriod({
          fromDate: '2000-01-01',
          toDate: '2005-01-01', // ~5 years
          company: 'Same Company'
        }),
        createContributionPeriod({
          fromDate: '2007-01-01',
          toDate: '2010-01-01', // ~3 years
          company: 'Same Company'
        })
      ];

      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      const chartData = periodTypes();

      // Should only have one label for the same company
      const sameCompanyLabels = chartData.labels.filter((l: string) => l.includes('Same Company'));
      expect(sameCompanyLabels).toHaveLength(1);

      // Should aggregate years (~8 years total)
      expect(chartData.years['Same Company (normal)']).toBeCloseTo(8, 0);
    });

    it('handles unknown company name', () => {
      const periods = [
        createContributionPeriod({
          fromDate: '2000-01-01',
          toDate: '2005-01-01',
          company: undefined
        })
      ];

      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      const chartData = periodTypes();

      expect(chartData.labels).toContain('Unknown (normal)');
    });
  });

  describe('Accessible values', () => {
    it('names each legend entry with its label, years and share', () => {
      const periods = [createContributionPeriod({ fromDate: '2000-01-01', toDate: '2004-01-01' })];
      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      expect(
        screen.getByRole('button', { name: /^Normal Employment 4(\.\d+)? common\.years 100(\.0+)?%$/ })
      ).toBeInTheDocument();
    });
  });

  describe('Edge Cases', () => {
    it('handles empty contribution periods array', () => {
      render(<PensionCharts contributionPeriods={[]} birthDate={defaultBirthDate} />);

      // Neither breakdown has anything to show
      expect(contributionTypes().labels).toEqual([]);
      expect(periodTypes().labels).toEqual([]);
    });

    it('handles periods with missing fromDate', () => {
      const periods = [
        createContributionPeriod({
          fromDate: '',
          toDate: '2010-01-01'
        })
      ];

      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      const chartData = contributionTypes();

      // Should skip periods with missing dates
      expect(chartData.labels).toEqual([]);
    });

    it('handles periods with missing toDate', () => {
      const periods = [
        createContributionPeriod({
          fromDate: '2000-01-01',
          toDate: ''
        })
      ];

      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      const chartData = contributionTypes();

      // Should skip periods with missing dates
      expect(chartData.labels).toEqual([]);
    });

    it('handles periods with both dates missing', () => {
      const periods = [
        createContributionPeriod({
          fromDate: '',
          toDate: ''
        })
      ];

      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      const chartData = contributionTypes();

      // Should skip periods with missing dates
      expect(chartData.labels).toEqual([]);
    });

    it('handles very short periods (days)', () => {
      const periods = [
        createContributionPeriod({
          fromDate: '2020-01-01',
          toDate: '2020-01-15' // 14 days
        })
      ];

      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      const chartData = contributionTypes();

      // Should calculate small fraction of year
      expect(chartData.years['Normal Employment']).toBeLessThan(0.1);
      expect(chartData.years['Normal Employment']).toBeGreaterThan(0);
    });

    it('handles very long periods (decades)', () => {
      const periods = [
        createContributionPeriod({
          fromDate: '1980-01-01',
          toDate: '2020-01-01' // 40 years
        })
      ];

      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      const chartData = contributionTypes();

      expect(chartData.years['Normal Employment']).toBeCloseTo(40, 0);
    });
  });

  describe('Many employers', () => {
    it('lists every period type', () => {
      // Create periods with many different companies
      const periods = [
        createContributionPeriod({ company: 'Company 1', fromDate: '2000-01-01', toDate: '2001-01-01' }),
        createContributionPeriod({ company: 'Company 2', fromDate: '2001-01-01', toDate: '2002-01-01' }),
        createContributionPeriod({ company: 'Company 3', fromDate: '2002-01-01', toDate: '2003-01-01' }),
        createContributionPeriod({ company: 'Company 4', fromDate: '2003-01-01', toDate: '2004-01-01' }),
        createContributionPeriod({ company: 'Company 5', fromDate: '2004-01-01', toDate: '2005-01-01' }),
      ];

      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      const chartData = periodTypes();

      // Every company keeps its own entry
      expect(chartData.labels).toHaveLength(5);
    });
  });

  describe('Working Condition Display', () => {
    it('shows working condition in period type labels', () => {
      const periods = [
        createContributionPeriod({
          company: 'Test Corp',
          workingCondition: 'groupI'
        })
      ];

      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      const chartData = periodTypes();

      expect(chartData.labels).toContain('Test Corp (groupI)');
    });

    it('handles normal working condition', () => {
      const periods = [
        createContributionPeriod({
          company: 'Normal Corp',
          workingCondition: 'normal'
        })
      ];

      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      const chartData = periodTypes();

      expect(chartData.labels).toContain('Normal Corp (normal)');
    });

    it('handles undefined working condition', () => {
      const periods = [
        createContributionPeriod({
          company: 'Undefined Corp',
          workingCondition: undefined
        })
      ];

      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      const chartData = periodTypes();

      // Should default to 'normal' when undefined
      expect(chartData.labels[0]).toContain('(normal)');
    });
  });

  describe('Memoization', () => {
    it('recalculates data when contribution periods change', () => {
      const initialPeriods = [
        createContributionPeriod({
          fromDate: '2000-01-01',
          toDate: '2005-01-01',
          company: 'First Company'
        })
      ];

      const { rerender } = render(<PensionCharts contributionPeriods={initialPeriods} birthDate={defaultBirthDate} />);

      const updatedPeriods = [
        createContributionPeriod({
          fromDate: '2000-01-01',
          toDate: '2010-01-01',
          company: 'Updated Company'
        })
      ];

      rerender(<PensionCharts contributionPeriods={updatedPeriods} birthDate={defaultBirthDate} />);

      const chartData = periodTypes();

      expect(chartData.labels).toContain('Updated Company (normal)');
      expect(chartData.labels).not.toContain('First Company (normal)');
    });
  });

  describe('Integration with Real Data Patterns', () => {
    it('handles typical Romanian pension contribution history', () => {
      const periods: ContributionPeriod[] = [
        // Military service
        {
          fromDate: '1985-01-01',
          toDate: '1986-06-01',
          nonContributiveType: 'military',
        },
        // University studies
        {
          fromDate: '1986-09-01',
          toDate: '1991-06-01',
          company: 'University of Bucharest',
          nonContributiveType: 'university',
        },
        // First job
        {
          fromDate: '1991-07-01',
          toDate: '2000-12-31',
          company: 'State Enterprise',
          monthlyGrossSalary: 3000,
          workingCondition: 'normal',
        },
        // Second job with special conditions
        {
          fromDate: '2001-01-01',
          toDate: '2010-12-31',
          company: 'Mining Company',
          monthlyGrossSalary: 5000,
          workingCondition: 'specialConditions',
        },
        // Child care leave
        {
          fromDate: '2002-01-01',
          toDate: '2004-01-01',
          nonContributiveType: 'childCare',
        },
        // Current employment
        {
          fromDate: '2011-01-01',
          toDate: '2024-01-01',
          company: 'IT Company',
          monthlyGrossSalary: 15000,
          workingCondition: 'normal',
        },
      ];

      render(<PensionCharts contributionPeriods={periods} birthDate={defaultBirthDate} />);

      // Contribution type chart
      const contributionTypeData = contributionTypes();

      // Should have all three contribution types
      expect(contributionTypeData.labels).toEqual(['Normal Employment', 'Special Conditions', 'Non-contributive']);

      // Period type chart
      const periodTypeData = periodTypes();

      // Should have multiple period types
      expect(periodTypeData.labels.length).toBeGreaterThan(3);
    });
  });
});
