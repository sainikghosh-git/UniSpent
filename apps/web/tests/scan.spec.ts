import { test, expect } from '@playwright/test';

test('first wallet, paginated choices and two local screenshot themes', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 850 });
  let empty = true;
  await page.route('http://localhost:4000/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.split('/').at(-1);
    const more = url.searchParams.has('cursor');
    const choices = path === 'wallets' || path === 'categories';
    const data =
      path === 'me'
        ? {
            id: 'fixture',
            onboardingComplete: true,
            theme: 'LIGHT',
            displayName: 'Example',
            timezone: 'Asia/Kolkata',
          }
        : choices && !empty
          ? Array.from({ length: more ? 1 : 100 }, (_, i) => ({
              id: String(more ? 101 : i + 1),
              name: 'Choice ' + (more ? 101 : i + 1),
              balancePaise: '100000',
              status: 'ACTIVE',
              kind: 'EXPENSE',
            }))
          : [];
    await route.fulfill({
      json: {
        data,
        success: true,
        pagination: {
          hasMore: choices && !more && !empty,
          nextCursor: choices && !more && !empty ? 'next' : null,
        },
      },
      headers: {
        'access-control-allow-origin': new URL(page.url()).origin,
        'access-control-allow-credentials': 'true',
      },
    });
  });
  await page.goto('/app/add');
  await page.getByText('Create my first wallet').click();
  await expect(page.getByLabel('Wallet name')).toBeVisible();
  empty = false;
  await page.reload();
  for (const name of ['Wallet', 'Category']) {
    const search = page.getByLabel('Search ' + name);
    await search.fill('101');
    const select = page.getByRole('combobox', { name });
    await select.selectOption('101');
    await search.clear();
    await expect(select).toHaveValue('101');
  }
  await page.goto('/app/add?mode=scan');
  const images = await page.evaluate(() =>
    ['INR 500', 'Rs. 80'].map((str, i) => {
      const canvas = document.createElement('canvas');
      canvas.width = 390;
      canvas.height = 220;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = i ? 'white' : '#0b1b2b';
      ctx.fillRect(0, 0, 390, 220);
      ctx.fillStyle = i ? 'black' : 'white';
      ctx.font = 'bold 22px Arial';
      ctx.fillText('UPI TEST SAMPLE', 25, 40);
      ctx.font = 'bold 36px Arial';
      ctx.fillText(str, 25, 108);
      ctx.font = '20px Arial';
      ctx.fillText('Balance INR 942', 25, 177);
      return canvas.toDataURL().split(',')[1];
    }),
  );
  await page.locator('input[multiple]').setInputFiles(
    images.map((x, i) => ({
      name: 'test' + i + '.png',
      mimeType: 'image/png',
      buffer: Buffer.from(x, 'base64'),
    })),
  );
  await expect(page.locator('textarea[name=text0]')).toHaveValue(/500/, { timeout: 30000 });
  await expect(page.locator('textarea[name=text1]')).toHaveValue(/80/, { timeout: 30000 });
});
