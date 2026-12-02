import { test, expect } from '@playwright/test';

test.describe('GrowthDesk End-to-End Suite', () => {
  test('1. App loads and page title is correct', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/GrowthDesk/i);
    await expect(page.locator('.brand-name, h1').first()).toBeVisible();
  });

  test('2. Login and SignUp navigation and validation', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('h1')).toContainText(/Welcome to GrowthDesk/i);

    // Password show/hide toggle
    const pwdInput = page.locator('#login-password');
    await expect(pwdInput).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: 'Show password' }).click();
    await expect(pwdInput).toHaveAttribute('type', 'text');

    // Validation on empty submit
    await page.click('button[type="submit"]');
    await expect(page.getByRole('alert')).toContainText(/enter both/i);

    // Navigate to Sign Up
    await page.click('text=Create an account');
    await expect(page).toHaveURL(/.*signup/);
    await expect(page.locator('h1')).toContainText(/Create Business Account/i);

    // Verify Business Type selector exists
    const typeSelect = page.locator('#signup-business-type');
    await expect(typeSelect).toBeVisible();

    // Verify password mismatch validation on Sign Up
    await page.fill('#signup-business-name', 'Test Studio');
    await page.fill('#signup-email', 'owner@teststudio.com');
    await page.fill('#signup-password', 'StrongPass1!');
    await page.fill('#signup-confirm-password', 'MismatchPass1!');
    await page.click('button[type="submit"]');
    await expect(page.getByRole('alert')).toContainText(/do not match/i);

    // Navigate back to Login
    await page.click('text=Sign in here');
    await expect(page).toHaveURL(/.*login/);
  });

  test('3. Forgot Password and Reset Password flows', async ({ page }) => {
    await page.goto('/login');
    await page.fill('#login-email', 'owner@teststudio.com');
    await page.click('text=Forgot password?');
    await expect(page).toHaveURL(/.*forgot-password/);
    await expect(page.locator('h1')).toContainText(/Forgot Password/i);

    // Email should carry over cleanly from Login
    await expect(page.locator('#forgot-email')).toHaveValue('owner@teststudio.com');

    // Invalid email validation
    await page.fill('#forgot-email', 'invalid-email');
    await page.click('button[type="submit"]');
    await expect(page.getByRole('alert')).toContainText(/valid email/i);

    // Manual recovery fallback panel toggles cleanly
    await page.click('text=Already received a reset link or 6-digit code?');
    await expect(page.locator('#recovery-assist-recovery')).toBeVisible();

    // Direct /reset-password fallback screen loads cleanly
    await page.goto('/reset-password');
    await expect(page.locator('h1')).toContainText(/Set New Password/i);
    await expect(page.locator('#recovery-assist-recovery')).toBeVisible();
  });

  test('4. Expired auth redirect error surfaces cleanly on Login', async ({ page }) => {
    await page.goto(
      '/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired'
    );
    await expect(page).toHaveURL(/.*login/);
    await expect(page.locator('.auth-notice-banner')).toContainText(/expired/i);
  });

  test('5. Protected routes redirect to login when unauthenticated', async ({ page }) => {
    await page.goto('/messages');
    await expect(page).toHaveURL(/.*login/);

    await page.goto('/settings');
    await expect(page).toHaveURL(/.*login/);
  });
});
