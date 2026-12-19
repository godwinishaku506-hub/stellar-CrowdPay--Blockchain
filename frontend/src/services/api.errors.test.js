import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { api } from './api';

function res(body, { status = 200, raw } = {}) {
  const text = raw !== undefined ? raw : body === undefined ? '' : JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    text: () => Promise.resolve(text),
    json: () => Promise.resolve(JSON.parse(text)),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('api error normalization', () => {
  it('uses a string error body as the message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(res({ error: 'Nope' }, { status: 400 })));
    await expect(api.getCampaign('1')).rejects.toMatchObject({ message: 'Nope', status: 400 });
  });

  it('maps object errors to message, code and field-level errors', async () => {
    const error = { message: 'Invalid', code: 'VALIDATION', fields: { title: 'Required' } };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(res({ error }, { status: 422 })));
    await expect(api.createCampaign({})).rejects.toMatchObject({
      message: 'Invalid',
      status: 422,
      code: 'VALIDATION',
      fields: { title: 'Required' },
    });
  });

  it('falls back to a generic message when no error body is present', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(res({}, { status: 500 })));
    await expect(api.getCampaign('1')).rejects.toMatchObject({
      message: 'Request failed (500)',
      status: 500,
    });
  });

  it('handles empty successful bodies', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(res(undefined, { status: 204 })));
    await expect(api.deleteCampaign('1')).resolves.toEqual({});
  });

  it('rejects non-JSON responses with a friendly message', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(res(null, { status: 502, raw: '<html>Bad Gateway</html>' }))
    );
    await expect(api.getCampaign('1')).rejects.toThrow('Unexpected server response');
  });

  it('turns a timeout abort into a friendly error', async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url, { signal }) =>
          new Promise((_, reject) => {
            signal.addEventListener('abort', () => {
              const e = new Error('aborted');
              e.name = 'AbortError';
              reject(e);
            });
          })
      )
    );
    const p = api.getCampaign('1');
    const assertion = expect(p).rejects.toThrow('Request timed out');
    await vi.advanceTimersByTimeAsync(10_001);
    await assertion;
  });

  it('propagates network errors unchanged', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(api.getCampaign('1')).rejects.toThrow('Failed to fetch');
  });
});

describe('api 401 refresh and retry', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('refreshes once and retries the original request', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(res({ error: 'expired' }, { status: 401 }))
      .mockResolvedValueOnce(res({ ok: true }))
      .mockResolvedValueOnce(res({ id: 'c1' }));
    vi.stubGlobal('fetch', fetchFn);
    await expect(api.getCampaign('c1')).resolves.toEqual({ id: 'c1' });
    expect(fetchFn).toHaveBeenCalledTimes(3);
    expect(fetchFn.mock.calls[1][0]).toMatch(/\/auth\/refresh$/);
    expect(fetchFn.mock.calls[2][0]).toMatch(/\/campaigns\/c1$/);
  });

  it('shares a single refresh across concurrent 401s (single-flight)', async () => {
    let refreshCalls = 0;
    let release;
    const gate = new Promise((r) => (release = r));
    const seen = new Set();
    const fetchFn = vi.fn(async (url) => {
      if (url.endsWith('/auth/refresh')) {
        refreshCalls += 1;
        await gate;
        return res({ ok: true });
      }
      if (!seen.has(url)) {
        seen.add(url);
        return res({ error: 'expired' }, { status: 401 });
      }
      return res({ url });
    });
    vi.stubGlobal('fetch', fetchFn);
    const all = Promise.all([api.getCampaign('a'), api.getCampaign('b'), api.getCampaign('c')]);
    await vi.waitFor(() => expect(refreshCalls).toBe(1));
    release();
    const results = await all;
    expect(results).toHaveLength(3);
    expect(refreshCalls).toBe(1);
  });

  it('throws "Session expired" when refresh fails, without retrying', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(res({ error: 'expired' }, { status: 401 }))
      .mockResolvedValueOnce(res({ error: 'bad refresh' }, { status: 401 }));
    vi.stubGlobal('fetch', fetchFn);
    await expect(api.getCampaign('c1')).rejects.toMatchObject({
      message: 'Session expired. Please log in again.',
      status: 401,
    });
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('does not loop when the retried request is still 401', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(res({ error: 'expired' }, { status: 401 }))
      .mockResolvedValueOnce(res({ ok: true }))
      .mockResolvedValueOnce(res({ error: 'still no' }, { status: 401 }));
    vi.stubGlobal('fetch', fetchFn);
    await expect(api.getCampaign('c1')).rejects.toMatchObject({ status: 401, message: 'still no' });
    expect(fetchFn).toHaveBeenCalledTimes(3);
  });

  it('does not try to refresh for public auth paths like login', async () => {
    const fetchFn = vi.fn().mockResolvedValue(res({ error: 'Bad credentials' }, { status: 401 }));
    vi.stubGlobal('fetch', fetchFn);
    await expect(api.login({ email: 'a', password: 'b' })).rejects.toThrow('Bad credentials');
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
});
