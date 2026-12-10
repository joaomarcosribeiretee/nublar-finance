import { isAllowed } from './cors';

const exact = [
  'https://nublar-finance.jmribeirete.workers.dev',
  'http://localhost:5173',
];
const suffix = '-nublar-finance.jmribeirete.workers.dev';

describe('isAllowed', () => {
  it('accepts every listed origin', () => {
    expect(isAllowed('http://localhost:5173', exact)).toBe(true);
    expect(
      isAllowed('https://nublar-finance.jmribeirete.workers.dev', exact),
    ).toBe(true);
  });

  it('accepts requests without an Origin header', () => {
    expect(isAllowed(undefined, exact)).toBe(true);
  });

  it('rejects unknown origins', () => {
    expect(isAllowed('https://evil.example', exact, suffix)).toBe(false);
  });

  it('accepts https previews only when the suffix is configured', () => {
    const preview = 'https://abc123-nublar-finance.jmribeirete.workers.dev';
    expect(isAllowed(preview, exact)).toBe(false);
    expect(isAllowed(preview, exact, suffix)).toBe(true);
    expect(
      isAllowed(
        'http://abc123-nublar-finance.jmribeirete.workers.dev',
        exact,
        suffix,
      ),
    ).toBe(false);
  });

  it('does not let a look-alike host through', () => {
    expect(isAllowed('https://x.evil.example', exact, suffix)).toBe(false);
    expect(
      isAllowed(
        'https://abc-nublar-finance.jmribeirete.workers.dev.evil.example',
        exact,
        suffix,
      ),
    ).toBe(false);
    expect(isAllowed(`https://${suffix.slice(1)}`, [], suffix)).toBe(false);
  });
});
