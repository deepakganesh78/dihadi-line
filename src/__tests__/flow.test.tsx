import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { STORAGE_KEY } from '../lib/storage';

describe('Dihadi Line end-to-end 3-minute demo flow', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('runs the full 8-step story: consent -> deal -> 2-fail tap fallback -> confirm -> simulated call -> 3 days & ₹1,000 -> ₹950 balance -> consent-gated share & persistence', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    // Step 1: Greeting & Consent screen
    expect(screen.getByTestId('accept-consent-btn')).toBeInTheDocument();
    await user.click(screen.getByTestId('accept-consent-btn'));

    // Open Demo / Mock Voice panel
    await user.click(screen.getByRole('button', { name: /^Demo$/i }));
    expect(screen.getByTestId('demo-simulator-drawer')).toBeInTheDocument();

    // Step 2: Speak deal in mixed Hindi-English
    const mockInput = screen.getByTestId('mock-voice-input');
    await user.type(mockInput, 'Gupta ji ke yahan chinai, 650 roz, teen din.');
    await user.click(screen.getByTestId('mock-voice-send-btn'));

    // App asks for missing phone number (never guesses!)
    expect(screen.getByText(/Thekedar ka 10-digit phone number bolein/i)).toBeInTheDocument();

    // Step 3: Deliberate noisy failure #1 -> exact retry message
    await user.click(screen.getByTestId('demo-trigger-noise-btn'));
    expect(screen.getByTestId('voice-failure-banner')).toHaveTextContent(
      'Mujhe theek se sunai nahin diya. Dobara boliye.'
    );

    // Deliberate noisy failure #2 -> switches automatically to large tap dialpad
    await user.click(screen.getByTestId('demo-trigger-noise-btn'));
    expect(screen.getByTestId('tap-fallback-panel')).toBeInTheDocument();

    // Enter 10-digit phone via big tap dialpad buttons
    for (const digit of ['9', '8', '7', '6', '5', '4', '3', '2', '1', '0']) {
      await user.click(screen.getByRole('button', { name: new RegExp(`^${digit}$`) }));
    }
    await user.click(screen.getByTestId('dialpad-save-phone-btn'));

    // Step 4: Read-back & Worker Confirmation
    expect(screen.getByTestId('deal-readback-card')).toBeInTheDocument();
    expect(screen.getByTestId('deal-readback-card')).toHaveTextContent('Gupta ji');
    expect(screen.getByTestId('deal-readback-card')).toHaveTextContent('₹650 / din');
    await user.click(screen.getByTestId('confirm-save-deal-btn'));

    // Status starts as employer confirmation pending (Worker Claim Only)
    expect(screen.getByTestId('badge-employer-pending')).toBeInTheDocument();

    // Step 5: Optional Simulated Employer Call (consent gate -> "Haan")
    await user.click(screen.getByTestId('open-employer-call-btn'));
    expect(screen.getByTestId('employer-call-consent')).toBeInTheDocument();
    await user.click(screen.getByTestId('consent-start-sim-call-btn'));
    expect(screen.getByTestId('simulated-phone-screen')).toBeInTheDocument();
    await user.click(screen.getByTestId('sim-employer-haan-btn'));
    expect(screen.getByTestId('employer-call-outcome')).toHaveTextContent(
      /Kaam ke din aur payments ab bhi Worker-Recorded rahenge/i
    );
    await user.click(screen.getByTestId('close-sim-call-outcome-btn'));
    expect(screen.getByTestId('badge-employer-confirmed')).toBeInTheDocument();

    // Step 6: Log 3 days worked & ₹1,000 payment (each confirmed before saving)
    for (let i = 0; i < 3; i++) {
      await user.click(screen.getByTestId('quick-log-day-btn'));
      expect(screen.getByTestId('confirm-day-card')).toBeInTheDocument();
      await user.click(screen.getByTestId('confirm-save-day-btn'));
    }

    // Log payment via voice command "Gupta ji ne 1,000 diye"
    await user.type(screen.getByTestId('mock-voice-input'), 'Gupta ji ne 1,000 diye');
    await user.click(screen.getByTestId('mock-voice-send-btn'));
    expect(screen.getByTestId('confirm-payment-card')).toHaveTextContent('₹1,000 mile');
    await user.click(screen.getByTestId('confirm-save-payment-btn'));

    // Step 7: Verify "Mera hisaab" balance = 3 x ₹650 - ₹1,000 = ₹950
    expect(screen.getByTestId('balance-equation-box')).toHaveTextContent('3 din × ₹650');
    expect(screen.getByTestId('balance-equation-box')).toHaveTextContent('₹1,950');
    expect(screen.getByTestId('balance-equation-box')).toHaveTextContent('₹1,000');
    expect(screen.getByTestId('balance-due-amount')).toHaveTextContent('₹950');

    // Step 8: Dated Summary & Consent-Gated Sharing
    await user.click(screen.getByTestId('open-summary-share-btn'));
    expect(screen.getByTestId('dated-summary-sheet')).toHaveTextContent('₹950');
    await user.click(screen.getByTestId('proceed-to-consent-share-btn'));

    const shareBtn = screen.getByTestId('execute-share-btn');
    // Sharing MUST be blocked without explicit consent
    expect(shareBtn).toBeDisabled();
    await user.click(screen.getByTestId('share-consent-checkbox'));
    expect(shareBtn).toBeEnabled();
    await user.click(shareBtn);
    expect(screen.getByTestId('share-receipt-banner')).toHaveTextContent(/SIMULATED SHARE SENT/i);

    // Verify persistence across app reload
    const persistedRaw = window.localStorage.getItem(STORAGE_KEY);
    expect(persistedRaw).toBeTruthy();
    unmount();

    render(<App />);
    expect(screen.getByTestId('balance-due-amount')).toHaveTextContent('₹950');
    expect(screen.getByTestId('badge-employer-confirmed')).toBeInTheDocument();
  }, 15000);

  it('keeps deal as Worker Claim Only when employer declines ("nahin") on simulated call', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByTestId('accept-consent-btn'));
    await user.click(screen.getByRole('button', { name: /^Demo$/i }));

    await user.type(
      screen.getByTestId('mock-voice-input'),
      'Sharma contractor ke yahan plaster, 700 roz, 2 din'
    );
    await user.click(screen.getByTestId('mock-voice-send-btn'));

    // Speak valid 10-digit phone directly
    await user.type(screen.getByTestId('mock-voice-input'), '9123456789');
    await user.click(screen.getByTestId('mock-voice-send-btn'));

    // Confirm deal
    await user.click(screen.getByTestId('confirm-save-deal-btn'));
    expect(screen.getByTestId('badge-employer-pending')).toBeInTheDocument();

    // Open simulated call and simulate employer saying "Nahin"
    await user.click(screen.getByTestId('open-employer-call-btn'));
    await user.click(screen.getByTestId('consent-start-sim-call-btn'));
    await user.click(screen.getByTestId('sim-employer-nahin-btn'));
    await user.click(screen.getByTestId('close-sim-call-outcome-btn'));

    // Must be Worker Claim Only (Declined), never confirmed
    expect(screen.getByTestId('badge-employer-declined')).toBeInTheDocument();
    expect(screen.queryByTestId('badge-employer-confirmed')).not.toBeInTheDocument();
  });
});
