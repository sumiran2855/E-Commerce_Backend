import { createSuccessResponse, DomainException } from './responses';

describe('common responses', () => {
  it('wraps data in standard ApiSuccessResponse', () => {
    const res = createSuccessResponse({ ok: true });
    expect(res).toEqual({
      success: true,
      message: 'Request completed successfully',
      data: { ok: true },
    });
  });

  it('constructs DomainException with code and statusCode', () => {
    const err = new DomainException('INVALID_STATE', 'Bad transition', 422);
    expect(err.code).toBe('INVALID_STATE');
    expect(err.statusCode).toBe(422);
  });
});
