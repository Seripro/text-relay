import { StrictMode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ReceivePanel } from '../src/client/components/ReceivePanel';
import { SendPanel } from '../src/client/components/SendPanel';
import { ShareResult } from '../src/client/components/ShareResult';
import App from '../src/client/App';
import { copy } from '../src/client/lib/clipboard';
vi.mock('qrcode', () => ({
  default: { toDataURL: () => Promise.resolve('data:image/png;base64,AA==') },
}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const received = {
  content: '  日本語\n<script>test</script>\t ',
  expiresAt: '2026-12-05T12:10:00Z',
  serverTime: '2026-12-05T12:00:00Z',
};
it('auto-retrieves a token exactly once under React StrictMode, displays literal text, and copies the original content', async () => {
  const fetcher = vi.fn().mockResolvedValue(Response.json({ data: received }));
  vi.stubGlobal('fetch', fetcher);
  const onCopy = vi.fn();
  const { container } = render(
    <StrictMode>
      <ReceivePanel token={'a'.repeat(43)} onCopy={onCopy} />
    </StrictMode>,
  );
  await screen.findByRole('heading', { name: '受信したテキスト' });
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({ token: 'a'.repeat(43) });
  expect(container.querySelector('pre')?.textContent).toBe(received.content);
  expect(container.querySelector('script')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'コピー' }));
  expect(onCopy).toHaveBeenCalledWith(received.content);
});
it('retains leading zeroes when receiving by code', async () => {
  const fetcher = vi.fn().mockResolvedValue(Response.json({ data: received }));
  vi.stubGlobal('fetch', fetcher);
  render(<ReceivePanel onCopy={() => {}} />);
  fireEvent.change(screen.getByLabelText('共有コード'), { target: { value: '012345' } });
  fireEvent.click(screen.getByRole('button', { name: '受信する' }));
  await screen.findByRole('heading', { name: '受信したテキスト' });
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({ code: '012345' });
});
it('shows expired/unavailable errors without automatically retrying', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValue(
      Response.json({ error: { message: '有効期限が切れています。' } }, { status: 404 }),
    );
  vi.stubGlobal('fetch', fetcher);
  render(<ReceivePanel token={'b'.repeat(43)} onCopy={() => {}} />);
  await waitFor(() =>
    expect(screen.getByRole('alert').textContent).toBe('有効期限が切れています。'),
  );
  expect(fetcher).toHaveBeenCalledTimes(1);
});
it('submits original content without options, then displays the share code and QR', async () => {
  const share = {
    code: '012345',
    receiveUrl: `https://example.test/#/receive/${'a'.repeat(43)}`,
    expiresAt: '2026-12-05T12:10:00Z',
    serverTime: '2026-12-05T12:00:00Z',
  };
  const fetcher = vi.fn().mockResolvedValue(Response.json({ data: share }, { status: 201 }));
  vi.stubGlobal('fetch', fetcher);
  render(<SendPanel />);
  fireEvent.change(screen.getByLabelText('共有するテキスト'), {
    target: { value: '  日本語\nテスト  ' },
  });
  expect(screen.queryByRole('checkbox')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '共有する' }));
  await screen.findByText('012345');
  await screen.findByAltText('受信用URLのQRコード');
  expect(screen.queryByRole('button', { name: /コピー/ })).toBeNull();
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({
    content: '  日本語\nテスト  ',
  });
});
it('shows expiry instead of an expired code', () => {
  render(
    <ShareResult
      share={{
        code: '012345',
        receiveUrl: 'https://example.test',
        expiresAt: '2026-12-05T12:00:00Z',
        serverTime: '2026-12-05T12:00:00Z',
      }}
    />,
  );
  expect(screen.getByRole('status').textContent).toContain('有効期限が切れました');
  expect(screen.queryByText('012345')).toBeNull();
});
it('uses the Clipboard API and reports unavailable clipboard support', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  await copy('  text\n');
  expect(writeText).toHaveBeenCalledWith('  text\n');
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
  await expect(copy('text')).rejects.toThrow('テキストを選択してコピーしてください');
});

it('shows only the workspace and essential guidance on the top page', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: '送信する' })).toBeTruthy();
  expect(screen.getByRole('heading', { name: '受信する' })).toBeTruthy();
  expect(screen.queryByRole('checkbox')).toBeNull();
  expect(screen.queryByText('テキストを、別の端末へ。')).toBeNull();
  expect(screen.queryByText('ブラウザから、ブラウザへ。')).toBeNull();
  expect(screen.getByText('10分間有効')).toBeTruthy();
});
