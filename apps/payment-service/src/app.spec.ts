import { createHmac } from 'node:crypto';
import { verifyWebhookSignature } from './modules/payments/payment.schema';

describe('Payment webhook verification', () => {
  it('verifies valid HMAC SHA-256 signatures and rejects invalid ones', () => {
    const payload = JSON.stringify({ event: 'payment.captured', orderId: 'o-1' });
    const secret = 'razorpay_webhook_secret';
    const validSig = createHmac('sha256', secret).update(payload).digest('hex');

    expect(verifyWebhookSignature(payload, validSig, secret)).toBe(true);
    expect(verifyWebhookSignature(payload, 'invalid-signature', secret)).toBe(false);
  });
});
