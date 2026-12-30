import { test, expect, Page, Locator } from '@playwright/test';

async function expectDate(field: Locator, iso: string) {
  if (await field.evaluate(el => el.tagName === 'INPUT')) await expect(field).toHaveValue(iso);
  else await expect(field).toContainText(iso.split('-').reverse().join('/'));
}

async function setDate(page: Page, field: Locator, iso: string) {
  if (await field.evaluate(el => el.tagName === 'INPUT')) {
    await field.focus();
    await field.fill(iso);
    await field.blur();
    await expect(field).toHaveValue(iso);
    return;
  }
  const [year, month, day] = iso.split('-');
  await field.click();
  await page.getByTestId('calendar-year').selectOption(year);
  await page.getByTestId('calendar-month').selectOption(String(Number(month) - 1));
  await page.getByTestId('calendar-day-' + Number(day)).click();
  await expectDate(field, iso);
}

async function setupPage(page: Page) {
  await page.addInitScript(() => localStorage.setItem('legal_disclaimer_accepted', '1.0'));
  await page.goto('./');
  await page.getByTestId('start-own').click();
  // Starting moves focus to the first field; wait for it so it cannot interrupt a test
  await expect(page.getByTestId('birth-date-input')).toBeFocused();
}

const estimate = (page: Page) => page.locator('[data-tour="pension-estimate"]');

/** Digits only, so the check does not depend on spacing or locale. */
const amount = async (page: Page) =>
  Number((await page.locator('.estimate-amount').textContent())?.replace(/\D/g, ''));

async function selectGroupII(page: Page, index: number) {
  const button = page.getByTestId(`working-condition-groupII-${index}`);
  await page.getByTestId(`conditions-toggle-${index}`).click();
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId(`working-condition-normal-${index}`)).toHaveAttribute('aria-pressed', 'false');
}

test.describe('Pension Calculator - Complete User Workflows', () => {
  test.beforeEach(async ({ page }) => {
    await setupPage(page);
  });

  test.describe('Basic Pension Calculation Workflow', () => {
    test('should display calculator title and description', async ({ page }) => {
      // Check page title is displayed
      await expect(page.locator('h1')).toBeVisible();

      // Check for main calculator container
      await expect(page.locator('[data-testid="birth-date-input"]')).toBeVisible();
      await expect(page.locator('[data-testid="retirement-year-input"]')).toBeVisible();
    });

    test('should allow entering birth date and retirement year', async ({ page }) => {
      const birthDateInput = page.locator('[data-testid="birth-date-input"]');
      const retirementYearInput = page.locator('[data-testid="retirement-year-input"]');

      // Clear and enter new birth date
      await setDate(page, birthDateInput, '1990-05-15');
      await expectDate(birthDateInput, '1990-05-15');

      // Clear and enter new retirement year
      await retirementYearInput.fill('2055');
      await expect(retirementYearInput).toHaveValue('2055');
    });

    test('should complete full pension calculation workflow', async ({ page }) => {
      // Step 1: Enter personal information
      await setDate(page, page.locator('[data-testid="birth-date-input"]'), '1985-03-20');
      await page.locator('[data-testid="retirement-year-input"]').fill('2050');

      // Step 2: Add a contribution period
      await page.locator('[data-testid="add-period-button"]').click();
      await page.waitForTimeout(300);

      // Step 3: Fill in contribution period details
      const lastPeriodIndex = await page.locator('[data-testid^="contribution-period-"]').count() - 1;

      await setDate(page, page.locator(`[data-testid="start-date-input-${lastPeriodIndex}"]`), '2010-01-01');
      await setDate(page, page.locator(`[data-testid="end-date-input-${lastPeriodIndex}"]`), '2024-12-30');
      await page.locator(`[data-testid="salary-input-${lastPeriodIndex}"]`).fill('8000');

      // One day short of 15 years, only progress is available.
      await expect(page.locator('.estimate-amount')).toHaveCount(0);
      await expect(page.getByTestId('pension-blocked-message')).toBeVisible();
      await expect(page.getByRole('progressbar').or(page.getByRole('meter')).first()).toBeVisible();
      await expect(page.locator('.overview-grid')).toBeVisible();

      // Both dates count, so December 31 completes the fifteenth year.
      await setDate(page, page.getByTestId('end-date-input-' + lastPeriodIndex), '2024-12-31');
      await expect(page.locator('.estimate-amount')).toBeVisible();
      expect(await amount(page)).toBeGreaterThan(0);
      await expect(page.getByTestId('pension-blocked-message')).toHaveCount(0);
    });

    test('should show pension amount after valid input', async ({ page }) => {
      // Enter valid data for calculation
      await setDate(page, page.locator('[data-testid="birth-date-input"]'), '1980-06-15');
      await page.locator('[data-testid="retirement-year-input"]').fill('2045');

      // Add contribution period
      await page.locator('[data-testid="add-period-button"]').click();
      await page.waitForTimeout(300);

      const lastPeriodIndex = await page.locator('[data-testid^="contribution-period-"]').count() - 1;
      await setDate(page, page.locator(`[data-testid="start-date-input-${lastPeriodIndex}"]`), '2005-01-01');
      await setDate(page, page.locator(`[data-testid="end-date-input-${lastPeriodIndex}"]`), '2024-12-31');
      await page.locator(`[data-testid="salary-input-${lastPeriodIndex}"]`).fill('6500');

      // Wait for calculation to update
      await page.waitForTimeout(600);

      // 20 years of work is enough for an amount
      await expect(page.locator('.estimate-amount')).toBeVisible();
      expect(await amount(page)).toBeGreaterThan(0);
      await expect(page.getByTestId('sample-badge')).toHaveCount(0);
    });
  });

  test.describe('Contribution Period Management', () => {
    test('should add multiple contribution periods', async ({ page }) => {
      // Get initial count
      const initialCount = await page.locator('[data-testid^="contribution-period-"]').count();

      // Add first period
      await page.locator('[data-testid="add-period-button"]').click();
      await page.waitForTimeout(300);

      // Add second period
      await page.locator('[data-testid="add-period-button"]').click();
      await page.waitForTimeout(300);

      // Verify both periods exist
      const periods = page.locator('[data-testid^="contribution-period-"]');
      const newCount = await periods.count();
      expect(newCount).toBeGreaterThanOrEqual(initialCount + 2);
    });

    test('should remove contribution period', async ({ page }) => {
      // Add a period first
      await page.locator('[data-testid="add-period-button"]').click();
      await page.waitForTimeout(300);

      const initialCount = await page.locator('[data-testid^="contribution-period-"]').count();

      const index = initialCount - 1;
      await page.getByTestId(`salary-input-${index}`).fill('5000');
      await page.getByTestId(`remove-period-${index}`).click();
      // Filled-in data is only removed after confirming
      await expect(page.getByTestId(`contribution-period-${index}`)).toBeVisible();
      await page.getByTestId(`confirm-remove-${index}`).click();
      await expect(page.getByTestId(`contribution-period-${index}`)).toHaveCount(0);

      // Verify period count decreased
      const finalCount = await page.locator('[data-testid^="contribution-period-"]').count();
      expect(finalCount).toBe(initialCount - 1);
    });

    test('should collapse and expand contribution periods', async ({ page }) => {
      // Add periods
      await page.locator('[data-testid="add-period-button"]').click();
      await page.waitForTimeout(300);
      await page.locator('[data-testid="add-period-button"]').click();
      await page.waitForTimeout(300);

      // Check expand/collapse buttons appear with 2+ periods
      const expandAllBtn = page.locator('[data-testid="expand-all-button"]');
      const collapseAllBtn = page.locator('[data-testid="collapse-all-button"]');

      await expect(expandAllBtn).toBeVisible();
      await expect(collapseAllBtn).toBeVisible();

      // Collapse all periods
      await collapseAllBtn.click();
      await page.waitForTimeout(300);

      // Expand all periods
      await expandAllBtn.click();
      await page.waitForTimeout(300);

      // Verify content is visible after expanding
      const periodContent = page.locator('[data-testid^="period-content-"]').first();
      await expect(periodContent).toBeVisible();
    });

    test('should toggle individual period collapse state', async ({ page }) => {
      // Add a period
      await page.locator('[data-testid="add-period-button"]').click();
      await page.waitForTimeout(300);

      const periodIndex = (await page.locator('[data-testid^="contribution-period-"]').count()) - 1;

      // Verify content is initially visible
      const periodContent = page.locator(`[data-testid="period-content-${periodIndex}"]`);
      await expect(periodContent).toBeVisible();

      // Click collapse toggle
      await page.locator(`[data-testid="collapse-toggle-${periodIndex}"]`).click();
      await page.waitForTimeout(300);

      // Verify content is hidden (collapsed)
      await expect(periodContent).not.toBeVisible();

      // Click toggle again to expand
      await page.locator(`[data-testid="collapse-toggle-${periodIndex}"]`).click();
      await page.waitForTimeout(300);

      // Verify content is visible again
      await expect(periodContent).toBeVisible();
    });

    test('should configure working conditions for periods', async ({ page }) => {
      // Add a contribution period
      await page.locator('[data-testid="add-period-button"]').click();
      await page.waitForTimeout(300);

      const periodIndex = (await page.locator('[data-testid^="contribution-period-"]').count()) - 1;

      await selectGroupII(page, periodIndex);
    });

    test('should handle non-contributive periods', async ({ page }) => {
      // Add a contribution period
      await page.locator('[data-testid="add-period-button"]').click();
      await page.waitForTimeout(300);

      const periodIndex = (await page.locator('[data-testid^="contribution-period-"]').count()) - 1;

      // Select non-contributive type (university)
      const university = page.getByTestId(`type-university-${periodIndex}`);
      await university.click();
      await expect(university).toHaveAttribute('aria-pressed', 'true');

      // Verify salary input is no longer visible (hidden for non-contributive)
      const salaryInput = page.locator(`[data-testid="salary-input-${periodIndex}"]`);
      await expect(salaryInput).not.toBeVisible();
    });
  });

  test.describe('Form Validation and Error Handling', () => {
    test('should show validation error for future birth date', async ({ page }) => {
      // Enter future birth date
      const futureDate = new Date();
      futureDate.setFullYear(futureDate.getFullYear() + 1);
      const futureDateStr = futureDate.toISOString().split('T')[0];

      const birth = page.getByTestId('birth-date-input');
      if (await birth.evaluate(el => el.tagName === 'BUTTON')) {
        await birth.click();
        await expect(page.getByTestId('calendar-year')).toBeVisible();
        await expect(page.getByTestId('calendar-year').locator(`option[value="${futureDate.getFullYear()}"]`)).toHaveCount(0);
        return;
      }
      await birth.fill(futureDateStr);
      await page.waitForTimeout(300);

      // Check for error message
      const errorMessage = page.locator('.text-red-600');
      await expect(errorMessage.first()).toBeVisible();
    });

    test('should show validation for missing salary in contributive period', async ({ page }) => {
      // Add a contribution period without salary
      await page.locator('[data-testid="add-period-button"]').click();
      await page.waitForTimeout(300);

      const periodIndex = (await page.locator('[data-testid^="contribution-period-"]').count()) - 1;

      // Fill dates but leave salary empty
      await setDate(page, page.locator(`[data-testid="start-date-input-${periodIndex}"]`), '2020-01-01');
      await setDate(page, page.locator(`[data-testid="end-date-input-${periodIndex}"]`), '2024-12-31');
      await page.waitForTimeout(300);

      // Salary validation should show an error indicator
      const salaryInput = page.locator(`[data-testid="salary-input-${periodIndex}"]`);
      await expect(salaryInput).toHaveClass(/border-red/);
    });

    test('should show validation for invalid date range', async ({ page }) => {
      // Add a contribution period with end date before start date
      await page.locator('[data-testid="add-period-button"]').click();
      await page.waitForTimeout(300);

      const periodIndex = (await page.locator('[data-testid^="contribution-period-"]').count()) - 1;

      // Set end date before start date
      await setDate(page, page.locator(`[data-testid="start-date-input-${periodIndex}"]`), '2024-01-01');
      await setDate(page, page.locator(`[data-testid="end-date-input-${periodIndex}"]`), '2020-01-01');
      await page.waitForTimeout(300);

      // Check for date range error
      const dateError = page.locator('.bg-red-50').or(page.locator('.text-red-600'));
      await expect(dateError.first()).toBeVisible();
    });

    test('should detect overlapping periods', async ({ page }) => {
      // Add first period
      await page.locator('[data-testid="add-period-button"]').click();
      await page.waitForTimeout(300);
      const firstPeriodIndex = (await page.locator('[data-testid^="contribution-period-"]').count()) - 1;
      await setDate(page, page.locator(`[data-testid="start-date-input-${firstPeriodIndex}"]`), '2020-01-01');
      await setDate(page, page.locator(`[data-testid="end-date-input-${firstPeriodIndex}"]`), '2023-12-31');
      await page.locator(`[data-testid="salary-input-${firstPeriodIndex}"]`).fill('5000');

      // Add second overlapping period
      await page.locator('[data-testid="add-period-button"]').click();
      await page.waitForTimeout(300);
      const secondPeriodIndex = (await page.locator('[data-testid^="contribution-period-"]').count()) - 1;
      await setDate(page, page.locator(`[data-testid="start-date-input-${secondPeriodIndex}"]`), '2022-01-01');
      await setDate(page, page.locator(`[data-testid="end-date-input-${secondPeriodIndex}"]`), '2024-12-31');
      await page.locator(`[data-testid="salary-input-${secondPeriodIndex}"]`).fill('6000');
      await page.waitForTimeout(500);

      // Check for overlap warning banner
      const overlapWarning = page.locator('[data-testid="overlap-warning-banner"]');
      await expect(overlapWarning).toBeVisible();
    });
  });

  test.describe('Language Switching and Internationalization', () => {
    test('should switch language between English and Romanian', async ({ page }) => {
      // Find language switcher button
      const languageSwitcher = page.getByTestId('language-switcher');

      // Get initial text
      const initialText = await page.locator('h1').textContent();

      // Click to switch language
      const isRomanian = await page.locator('html').getAttribute('lang') === 'ro';
      await languageSwitcher.click();
      await page.getByTestId(isRomanian ? 'language-option-en' : 'language-option-ro').click();

      expect(initialText).toBeTruthy();
      await expect(page.locator('h1')).not.toHaveText(initialText!);
    });

    test('should persist language preference across page interactions', async ({ page }) => {
      // Find and click language switcher
      const languageSwitcher = page.getByTestId('language-switcher');
      await languageSwitcher.click();
      await page.getByTestId('language-option-ro').click();
      await page.waitForTimeout(300);

      // Get current language state
      const currentLang = await languageSwitcher.textContent();

      // Perform some page interaction
      await page.locator('[data-testid="add-period-button"]').click();
      await page.waitForTimeout(300);

      // Verify language is still the same
      const langAfterAction = await languageSwitcher.textContent();
      expect(langAfterAction).toBe(currentLang);
    });
  });

  test.describe('Data Persistence and Import/Export', () => {
    test('should persist form data in localStorage', async ({ page }) => {
      // Enter some data
      await setDate(page, page.locator('[data-testid="birth-date-input"]'), '1992-08-10');
      await page.locator('[data-testid="retirement-year-input"]').fill('2057');
      await expect.poll(() => page.evaluate(() =>
        JSON.parse(localStorage.getItem('pension_calculator_inputs') ?? '{}')
      )).toMatchObject({ birthDate: '1992-08-10', retirementYear: 2057 });

      // Reload the page
      await page.reload();
      await expect(page.getByTestId('birth-date-input')).toBeVisible();

      // Verify data persisted
      await expectDate(page.locator('[data-testid="birth-date-input"]'), '1992-08-10');
      await expect(page.locator('[data-testid="retirement-year-input"]')).toHaveValue('2057');
    });

    test('should display import/export panel button', async ({ page }) => {
      // Check for import/export buttons (fixed bottom panel)
      // Check for import/export button
      const importExportButton = page.locator('[data-testid="import-export-button"]');

      // At least one should be visible or the panel should exist
      await expect(importExportButton).toBeVisible();
    });
  });

  test.describe('VPR Admin Panel', () => {
    test('should open VPR admin panel', async ({ page }) => {
      await page.getByTestId('advanced-settings').click();
      await page.locator('[data-testid="open-vpr-admin"]').click();
      await page.waitForTimeout(300);

      // Verify panel opened (look for VPR-related content)
      await expect(page.getByRole('dialog')).toContainText('VPR');
    });

    test('should close VPR admin panel', async ({ page }) => {
      await page.getByTestId('advanced-settings').click();
      await page.locator('[data-testid="open-vpr-admin"]').click();
      await page.waitForTimeout(300);

      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
    });
  });

  test.describe('Charts and Visualizations', () => {
    test('should display pension charts when data is provided', async ({ page }) => {
      // Enter valid data to generate charts
      await setDate(page, page.locator('[data-testid="birth-date-input"]'), '1985-04-15');
      await page.locator('[data-testid="retirement-year-input"]').fill('2050');

      // Add a contribution period
      await page.locator('[data-testid="add-period-button"]').click();
      await page.waitForTimeout(300);

      const periodIndex = (await page.locator('[data-testid^="contribution-period-"]').count()) - 1;
      await setDate(page, page.locator(`[data-testid="start-date-input-${periodIndex}"]`), '2010-01-01');
      await setDate(page, page.locator(`[data-testid="end-date-input-${periodIndex}"]`), '2024-12-31');
      await page.locator(`[data-testid="salary-input-${periodIndex}"]`).fill('7500');
      await page.waitForTimeout(600);

      const charts = page.locator('.charts-panel');
      await expect(charts).toBeHidden();
      await page.getByRole('tab').last().click();
      await expect(charts.locator('svg').first()).toBeVisible();
      expect(await charts.locator('.pui-plot svg').count()).toBeGreaterThanOrEqual(2);
    });
  });

  test.describe('Help Panel and Guided Tour', () => {
    test('should open help panel', async ({ page }) => {
      await page.getByTestId('open-help-panel').click();
      const panel = page.getByTestId('help-panel');
      await expect(panel).toBeVisible();
      await expect(panel.getByTestId('help-panel-start-tour')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(panel).toHaveCount(0);
      await expect(page.getByTestId('open-help-panel')).toBeFocused();
    });

    test('should walk through the guided tour', async ({ page }) => {
      await page.getByTestId('open-help-panel').click();
      await page.getByTestId('help-panel-start-tour').click();
      for (let step = 0; step < 4; step++) await page.getByTestId('tour-next').click();
      await expect(page.getByTestId('tour-highlight')).toBeVisible();
      await page.getByTestId('tour-next').click();
      await page.getByTestId('tour-next').click();
      await expect(page.getByTestId('tour-tooltip')).toHaveCount(0);
    });
  });

  test.describe('Responsive Design', () => {
    test('should work on mobile viewport', async ({ page }) => {
      // Set mobile viewport
      await page.setViewportSize({ width: 375, height: 667 });
      await page.waitForTimeout(300);

      // Verify main elements are still accessible
      await expect(page.locator('[data-testid="birth-date-input"]')).toBeVisible();
      await expect(page.locator('[data-testid="retirement-year-input"]')).toBeVisible();
      await expect(page.locator('[data-testid="add-period-button"]')).toBeVisible();
    });

    test('should work on tablet viewport', async ({ page }) => {
      // Set tablet viewport
      await page.setViewportSize({ width: 768, height: 1024 });
      await page.waitForTimeout(300);

      // Verify main elements are accessible
      await expect(page.locator('[data-testid="birth-date-input"]')).toBeVisible();
      await expect(page.locator('[data-testid="add-period-button"]')).toBeVisible();
    });
  });
});

test.describe('End-to-End User Journey', () => {
  test('should complete full user journey from start to pension calculation', async ({ page }) => {
    await setupPage(page);

    // Step 1: Enter personal information
    await setDate(page, page.locator('[data-testid="birth-date-input"]'), '1975-11-25');
    await page.locator('[data-testid="retirement-year-input"]').fill('2040');

    // Step 2: Add first employment period (regular employment)
    await page.locator('[data-testid="add-period-button"]').click();
    await page.waitForTimeout(300);

    let periodIndex = (await page.locator('[data-testid^="contribution-period-"]').count()) - 1;
    await setDate(page, page.locator(`[data-testid="start-date-input-${periodIndex}"]`), '2000-01-01');
    await setDate(page, page.locator(`[data-testid="end-date-input-${periodIndex}"]`), '2010-12-31');
    await page.locator(`[data-testid="salary-input-${periodIndex}"]`).fill('4500');

    // Step 3: Add second employment period with Group II conditions
    await page.locator('[data-testid="add-period-button"]').click();
    await page.waitForTimeout(300);

    periodIndex = (await page.locator('[data-testid^="contribution-period-"]').count()) - 1;
    await setDate(page, page.locator(`[data-testid="start-date-input-${periodIndex}"]`), '2011-01-01');
    await setDate(page, page.locator(`[data-testid="end-date-input-${periodIndex}"]`), '2024-12-31');
    await page.locator(`[data-testid="salary-input-${periodIndex}"]`).fill('9000');
    await selectGroupII(page, periodIndex);

    // Wait for calculations
    await page.waitForTimeout(600);

    // Step 4: Verify results are displayed
    await expect(estimate(page)).toBeVisible();
    expect(await amount(page)).toBeGreaterThan(0);

    // Step 5: Nothing is missing, so the next step is to explore options
    await page.getByTestId('next-step-action').click();
    await expect(page.getByTestId('what-if-scenario-panel')).toBeVisible();

    // Step 6: Try collapsing periods (need at least 2 periods)
    const collapseAllBtn = page.locator('[data-testid="collapse-all-button"]');
    if (await collapseAllBtn.isVisible()) {
      await collapseAllBtn.click();
      await page.waitForTimeout(300);
    }

    // Step 7: Expand periods again
    const expandAllBtn = page.locator('[data-testid="expand-all-button"]');
    if (await expandAllBtn.isVisible()) {
      await expandAllBtn.click();
      await page.waitForTimeout(300);
    }

    // Final verification - page should still be functional
    await expectDate(page.locator('[data-testid="birth-date-input"]'), '1975-11-25');
  });
});

test.describe('First visit', () => {
  test('shows a choice first and the notice only when starting', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByTestId('welcome')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.getByTestId('start-own').click();
    const notice = page.getByRole('dialog');
    await expect(notice).toBeVisible();

    // Every section of the full terms is available before accepting
    await page.getByTestId('legal-read-all').click();
    for (const id of ['limitations', 'privacy', 'terms', 'compliance']) {
      await expect(notice.locator(`#${id}-heading`)).toBeAttached();
    }

    // Closing it does not count as accepting
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('welcome')).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('legal_disclaimer_accepted'))).toBeNull();

    await page.getByTestId('start-own').click();
    await page.getByTestId('legal-disclaimer-accept').click();
    await expect(page.getByTestId('birth-date-input')).toBeFocused();
    await expect(page.locator('[data-testid^="contribution-period-"]')).toHaveCount(0);
  });

  test('labels the example and swaps it for personal data', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('legal_disclaimer_accepted', '1.0'));
    await page.goto('./');
    await page.getByTestId('start-sample').click();
    await expect(page.getByTestId('sample-banner')).toBeVisible();
    await expect(page.getByTestId('sample-badge')).toBeVisible();
    await expect(page.locator('.chart-metrics > div').nth(2)).toContainText(/2[.,]5/);
    await expect(page.locator('[data-testid^="contribution-period-"]')).toHaveCount(3);
    expect(await amount(page)).toBeGreaterThan(0);

    await page.getByTestId('use-my-data').click();
    await expect(page.getByTestId('sample-banner')).toHaveCount(0);
    await expect(page.locator('[data-testid^="contribution-period-"]')).toHaveCount(0);
    await expect(page.locator('.estimate-amount')).toHaveCount(0);
  });

  test('reopens the example without saving over personal entries', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('legal_disclaimer_accepted', '1.0'));
    await page.goto('./');
    await page.getByTestId('start-sample').click();
    await page.getByTestId('use-my-data').click();
    await setDate(page, page.getByTestId('birth-date-input'), '1982-02-02');
    await page.getByTestId('add-period-button').click();
    await page.getByTestId('salary-input-0').fill('7200');
    await page.getByTestId('show-sample').click();
    await expect(page.getByTestId('sample-banner')).toBeVisible();
    await expectDate(page.getByTestId('birth-date-input'), '1970-08-26');
    await setDate(page, page.getByTestId('birth-date-input'), '1972-02-02');
    await page.getByTestId('use-my-data').click();
    await expectDate(page.getByTestId('birth-date-input'), '1982-02-02');
    await expect(page.locator('[data-testid^="contribution-period-"]')).toHaveCount(1);
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('pension_calculator_inputs') || '{}').contributionPeriods?.[0]?.monthlyGrossSalary)).toBe(7200);
    await page.getByTestId('show-sample').click();
    await page.reload();
    await expectDate(page.getByTestId('birth-date-input'), '1982-02-02');
  });

  test('keeps personal entries when removing the example', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('legal_disclaimer_accepted', '1.0'));
    await page.goto('./');
    await page.getByTestId('start-sample').click();
    await setDate(page, page.getByTestId('birth-date-input'), '1982-02-02');
    await page.getByTestId('add-period-button').click();
    await page.getByTestId('salary-input-3').fill('7000');
    await page.getByTestId('use-my-data').click();
    await expect(page.locator('[data-testid^="contribution-period-"]')).toHaveCount(1);
    await expectDate(page.getByTestId('birth-date-input'), '1982-02-02');
    await expect(page.getByTestId('sample-badge')).toHaveCount(0);
  });

  test('opens saved data directly and can start over', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('legal_disclaimer_accepted', '1.0');
      if (!localStorage.getItem('pension_calculator_inputs')) {
        localStorage.setItem('pension_calculator_inputs', JSON.stringify({
          birthDate: '1980-01-01', retirementYear: 2045,
          contributionPeriods: [{ fromDate: '2000-01-01', toDate: '2020-12-31', company: 'Firma mea', monthlyGrossSalary: 3000, workingCondition: 'normal' }],
        }));
      }
    });
    await page.goto('./');
    await expect(page.getByTestId('welcome')).toHaveCount(0);
    await expect(page.getByTestId('contribution-period-0')).toContainText('Firma mea');
    await expect(page.getByTestId('sample-banner')).toHaveCount(0);

    await page.getByTestId('reset-button').click();
    await expect(page.getByTestId('contribution-period-0')).toBeVisible();
    await page.getByTestId('confirm-reset').click();
    await expect(page.locator('[data-testid^="contribution-period-"]')).toHaveCount(0);
  });

  test('restores an exported file from the welcome screen', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('legal_disclaimer_accepted', '1.0'));
    await page.goto('./');
    await page.getByTestId('start-restore').click();
    await page.getByTestId('import-file-input').setInputFiles({
      name: 'pension.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
        version: '1.0', exportDate: '2026-01-01T00:00:00.000Z', appName: 'Romanian Pension Calculator',
        inputs: { birthDate: '1979-03-04', retirementYear: 2044, contributionPeriods: [
          { fromDate: '2001-01-01', toDate: '2019-12-31', company: 'Import SRL', monthlyGrossSalary: 4000, workingCondition: 'normal' },
        ] },
      })),
    });
    await page.getByTestId('confirm-dialog-confirm').click();
    await expect(page.getByTestId('contribution-period-0')).toContainText('Import SRL');
    await expectDate(page.getByTestId('birth-date-input'), '1979-03-04');
  });
});

test.describe('Guidance and settings', () => {
  test.beforeEach(async ({ page }) => { await setupPage(page); });

  test('suggests the next missing thing', async ({ page }) => {
    const action = page.getByTestId('next-step-action');
    await action.click();
    await expect(page.getByTestId('birth-date-input')).toBeFocused();
    await setDate(page, page.getByTestId('birth-date-input'), '1980-05-10');
    await expect(page.getByTestId('retirement-year-input')).toHaveValue('2045');
    await action.click();
    await expect(page.getByTestId('period-content-0')).toBeVisible();

    // A new period does not open covered in errors, but finishing early explains what is missing
    await expect(page.getByTestId('salary-input-0')).not.toHaveClass(/border-red/);
    await page.getByTestId('period-done-0').click();
    await expect(page.getByTestId('start-date-input-0')).toBeFocused();
    await expect(page.getByTestId('salary-input-0')).toHaveClass(/border-red/);
  });

  test('keeps the sticky estimate clear of the details', async ({ page }) => {
    await page.getByTestId('add-period-button').click();
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    const card = await page.locator('.estimate-sticky').boundingBox();
    const details = await page.locator('#estimate-details').boundingBox();
    expect(card!.y + card!.height).toBeLessThanOrEqual(details!.y);
  });

  test('works with the keyboard and keeps settings in the menu', async ({ page }) => {
    const trigger = page.getByTestId('open-menu');
    await trigger.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('open-shortcuts-modal')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('open-shortcuts-modal')).toBeHidden();
    await expect(trigger).toBeFocused();

    await page.keyboard.press('Alt+p');
    await expect(page.getByTestId('collapse-toggle-0')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('period-content-0')).toHaveCount(0);
  });

  test('shows the estimate bar on small screens only while the result is out of view', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    const bar = page.getByTestId('estimate-bar');
    await expect(bar).toBeVisible();
    await bar.getByRole('button').click();
    await expect(estimate(page)).toBeInViewport();
    await expect(bar).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test('prints the charts even when their tab is closed', async ({ page }) => {
    await page.getByTestId('add-period-button').click();
    await setDate(page, page.getByTestId('start-date-input-0'), '2001-01-01');
    await setDate(page, page.getByTestId('end-date-input-0'), '2020-12-31');
    await page.getByTestId('salary-input-0').fill('4000');
    await expect(page.locator('.charts-panel .pui-plot svg').first()).toBeAttached();
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.charts-panel .pui-plot svg').first()).toBeVisible();
    await expect(page.getByTestId('birth-date-input')).toBeHidden();
  });

  test('applies Pillar II adjustment, Anexa 5 gender/children schedule, and net tax breakdown', async ({ page }) => {
    // Woman born in Jan 1967 -> Anexa 5 standard age is 63 (retirement year 2030)
    await setDate(page, page.getByTestId('birth-date-input'), '1967-01-15');
    await page.getByTestId('gender-female').click();
    await expect(page.getByTestId('retirement-year-input')).toHaveValue('2030');

    // Selecting 2 children reduces retirement age by 1 year (Art. 51) -> 2029
    await expect(page.getByTestId('children-selector')).toBeVisible();
    await page.getByTestId('children-2').click();
    await expect(page.getByTestId('retirement-year-input')).toHaveValue('2029');

    // Add a 20-year period with high salary so gross > 3,000 RON (CASS & tax apply)
    await page.getByTestId('add-period-button').click();
    await setDate(page, page.getByTestId('start-date-input-0'), '2006-01-01');
    await setDate(page, page.getByTestId('end-date-input-0'), '2025-12-31');
    await page.getByTestId('salary-input-0').fill('9000');

    await expect(page.locator('.estimate-amount')).toBeVisible();
    const grossWithoutPillar2 = await amount(page);
    expect(grossWithoutPillar2).toBeGreaterThan(3000);

    // Net pension readout should be visible and strictly less than gross above 3,000 RON
    const netEl = page.getByTestId('net-pension-estimate');
    await expect(netEl).toBeVisible();
    const netValue = Number((await netEl.locator('strong').textContent())?.replace(/\D/g, ''));
    expect(netValue).toBeGreaterThan(3000);
    expect(netValue).toBeLessThan(grossWithoutPillar2);

    // Enabling Pillar II reduces Pillar I points from May 2008 onwards (Art. 85(12))
    await page.getByTestId('pillar2-yes').click();
    await expect.poll(async () => await amount(page)).toBeLessThan(grossWithoutPillar2);
  });
});
