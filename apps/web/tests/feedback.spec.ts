import { expect, test } from '@playwright/test';
import { feedback } from '../lib/feedback';

test('confirmed operations distinguish reversals, reserves, repayments and goals', () => {
  const tx = { walletId: 'cash', amountPaise: '1234', kind: 'EXPENSE' };
  expect(feedback('/transactions/id', 'DELETE', { ...tx, status: 'REVERSED' }, {})).toMatchObject({
    title: 'Expense reversed',
    walletId: 'cash',
  });
  expect(feedback('/transactions/id', 'PATCH', tx, {})?.detail).toContain('₹12.34');
  expect(feedback('/transactions/id/refunds', 'POST', { ...tx, kind: 'REFUND' }, {})?.detail).toContain(
    'returned',
  );
  expect(
    feedback('/wallets/cash/adjust', 'POST', { ...tx, kind: 'ADJUSTMENT' }, { deltaPaise: '-1234' })?.detail,
  ).toContain('deducted');
  for (const action of ['reserve', 'release']) {
    const history = [{ ...tx, action: action.toUpperCase() }];
    expect(feedback('/savings/id/' + action, 'POST', { label: 'Trip', history }, tx)?.detail).toContain(
      '₹12.34 · Trip · Wallet balance unchanged',
    );
  }
  expect(feedback('/settlements', 'POST', { ...tx, status: 'PENDING' }, tx)?.detail).toContain(
    'No balance change',
  );
  expect(feedback('/settlements/id/confirm', 'POST', { ...tx, status: 'CONFIRMED' }, tx)?.detail).toContain(
    'received',
  );
  expect(feedback('/budgets/id', 'PATCH', { limitPaise: '10000' }, {})?.detail).toContain('₹100');
  expect(feedback('/savings', 'POST', { label: 'Books', targetPaise: '60000' }, {})?.detail).toContain(
    '₹600',
  );
  expect(feedback('/input-drafts/id/confirm', 'POST', [{ ...tx, status: 'POSTED' }], {})?.title).toBe(
    'Expense recorded',
  );
  expect(feedback('/receipts/parse', 'POST', {}, {})).toBeUndefined();
});

for (const kind of ['EXPENSE', 'INCOME', 'TRANSFER'])
  test(kind + ' confirmation after server response', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    let saved = false,
      attempts = 0;
    const privateMode = kind === 'INCOME';
    await page.route('http://localhost:4000/**', async (route) => {
      const req = route.request(),
        path = new URL(req.url()).pathname.split('/').pop();
      const headers = {
        'access-control-allow-origin': new URL(page.url()).origin,
        'access-control-allow-credentials': 'true',
      };
      let data: unknown = [];
      if (path === 'me')
        data = {
          id: 'fixture',
          displayName: 'Student',
          onboardingComplete: true,
          theme: 'LIGHT',
          timezone: 'Asia/Kolkata',
          privacyMode: privateMode,
        };
      if (path === 'wallets')
        data = [
          { id: 'cash', name: 'Campus Cash', balancePaise: saved ? '475012' : '500000' },
          { id: 'bank', name: 'Bank' },
        ];
      if (req.method() === 'POST' && ['transactions', 'transfers'].includes(path!)) {
        if (kind === 'EXPENSE' && !attempts++)
          return route.fulfill({
            headers,
            status: 422,
            json: { success: false, error: { code: 'INVALID_INPUT' } },
          });
        saved = true;
        data = {
          id: 'test',
          status: 'POSTED',
          kind,
          amountPaise: '25000',
          walletId: 'cash',
          destinationWalletId: kind === 'TRANSFER' ? 'bank' : undefined,
        };
      }
      return route.fulfill({ headers, json: { success: true, data } });
    });
    await page.goto('/app/add');
    if (kind !== 'EXPENSE')
      await page
        .locator('.kinds button')
        .filter({ hasText: kind === 'TRANSFER' ? 'Transfer' : 'Income' })
        .click();
    const amount = page.locator('input[name=amountPaise]');
    const wallet = page.locator(kind === 'TRANSFER' ? 'select[name=fromWalletId]' : 'select[name=walletId]');
    await expect(wallet).toHaveValue('');
    await wallet.selectOption('cash');
    if (kind === 'TRANSFER') await page.locator('select[name=toWalletId]').selectOption('bank');
    if (kind === 'EXPENSE') {
      const method = page.locator('select[name=paymentMethod]');
      await method.selectOption('CARD');
      await method.press('Space');
      await page.keyboard.press('Home');
      await page.keyboard.press('Enter');
      await expect(method).toHaveValue('UPI');
      await page.locator('.quick button').last().click();
      await expect(amount).toHaveValue('200');
    }
    await amount.fill('250');
    const save = page.getByRole('button', {
      name: kind === 'TRANSFER' ? 'Record transfer' : privateMode ? 'Add income' : 'Record expense',
      exact: true,
    });
    const toast = page.locator('.confirmation');
    if (kind === 'EXPENSE') {
      await save.click();
      await expect(page.locator('form .issue')).toBeVisible();
      await expect(toast).toHaveCount(0);
      await expect(amount).toHaveValue('250');
      await expect(wallet).toHaveValue('cash');
    }
    await save.click();
    await expect(page).toHaveURL(/app\/transactions$/);
    await expect(toast).toBeVisible();
    if (privateMode) {
      await expect(toast).toContainText('Income added');
      await expect(toast).not.toContainText(/₹|Cash|Bank/);
    } else if (kind === 'TRANSFER') await expect(toast).toContainText('₹250 moved from Campus Cash to Bank');
    else {
      await expect(toast).toContainText('₹250 deducted from Campus Cash');
      await expect(toast).toContainText('₹4,750.12');
    }
    await toast.getByRole('button').click();
    await expect(toast).toHaveCount(0);
  });
