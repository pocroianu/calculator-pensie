import { render, screen, fireEvent } from '@testing-library/preact';
import InputForm from '../InputForm';
import { PensionInputs, WorkingCondition } from '../../types/pensionTypes';
import { ToastProvider } from '../../contexts/ToastContext';

jest.mock('../../i18n/useTranslation', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en' },
  }),
}));

describe('InputForm', () => {
  const mockOnChange = jest.fn();

  const defaultInputs: PensionInputs = {
    birthDate: '1990-01-01',
    retirementYear: 2055,
    contributionPeriods: []
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  const renderInputForm = (inputs: PensionInputs = defaultInputs) => render(
    <ToastProvider>
      <InputForm
        inputs={inputs}
        onChange={mockOnChange}
      />
    </ToastProvider>
  );

  it('renders all required fields', () => {
    renderInputForm();

    expect(screen.getByText('pension.personalInfo.birthDate')).toBeInTheDocument();
    expect(screen.getByText('pension.personalInfo.plannedRetirementYear')).toBeInTheDocument();
    expect(screen.getByText('pension.contributionPeriods.title')).toBeInTheDocument();
  });

  it('allows adding a new contribution period', () => {
    renderInputForm();

    const addButton = screen.getByTestId('add-period-button');
    fireEvent.click(addButton);

    expect(mockOnChange).toHaveBeenCalledWith('contributionPeriods', [{
      fromDate: '',
      toDate: '',
      company: '',
      monthlyGrossSalary: 0,
      workingCondition: 'normal' as WorkingCondition
    }]);
  });

  it('allows updating birth date', () => {
    renderInputForm();

    const birthDateInput = screen.getByTestId('birth-date-input');
    fireEvent.change(birthDateInput, { target: { value: '1995-01-01' } });

    expect(mockOnChange).toHaveBeenCalledWith('birthDate', '1995-01-01');
  });

  it('allows removing a contribution period', () => {
    const inputsWithPeriod = {
      ...defaultInputs,
      contributionPeriods: [{
        fromDate: '2010-01-01',
        toDate: '2015-01-01',
        company: 'Test Company',
        monthlyGrossSalary: 5000,
        workingCondition: 'normal' as WorkingCondition
      }]
    };

    renderInputForm(inputsWithPeriod);

    // Delete lives inside the open period and asks before removing filled-in data
    expect(screen.queryByTestId('remove-period-0')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('collapse-toggle-0'));
    fireEvent.click(screen.getByTestId('remove-period-0'));
    expect(mockOnChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('confirm-remove-0'));

    expect(mockOnChange).toHaveBeenCalledWith('contributionPeriods', []);
  });

  it('allows updating retirement year', () => {
    renderInputForm();

    const retirementYearInput = screen.getByRole('spinbutton');
    fireEvent.change(retirementYearInput, { target: { value: '2060' } });

    expect(mockOnChange).toHaveBeenCalledWith('retirementYear', 2060);
  });

  it('suggests the retirement year from the birth date until one is chosen', () => {
    renderInputForm({ birthDate: '', retirementYear: 0, contributionPeriods: [] });
    fireEvent.change(screen.getByTestId('birth-date-input'), { target: { value: '1980-05-10' } });
    expect(mockOnChange).toHaveBeenCalledWith('retirementYear', 2045);
  });

  it('keeps a retirement year the person picked', () => {
    renderInputForm({ birthDate: '1980-05-10', retirementYear: 2043, contributionPeriods: [] });
    fireEvent.change(screen.getByTestId('birth-date-input'), { target: { value: '1981-05-10' } });
    expect(mockOnChange).not.toHaveBeenCalledWith('retirementYear', expect.anything());
  });
});
