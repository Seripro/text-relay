import { useEffect, useRef, useState } from 'react';
import { QrCode } from 'lucide-react';
import { SendPanel } from './components/SendPanel';
import { ReceivePanel } from './components/ReceivePanel';
import { copy } from './lib/clipboard';
function initialToken(): string | undefined {
  const match = /^#\/receive\/(.*)$/.exec(location.hash);
  if (location.hash.startsWith('#/receive/'))
    history.replaceState(null, '', location.pathname + location.search);
  return match?.[1];
}
// Capture once before React mounts and clears the URL fragment.
const token = initialToken();
export default function App() {
  const [notice, setNotice] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function onCopy(value: string) {
    clearTimeout(timer.current);
    try {
      await copy(value);
      setNotice('コピーしました');
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'コピーに失敗しました');
    }
    timer.current = setTimeout(() => setNotice(''), 5000);
  }
  return (
    <>
      <header className="header">
        <a className="brand" href="/" aria-label="TextRelay トップ">
          TextRelay
        </a>
        <a
          className="secondary icon-link"
          href="/qr"
          aria-label="QRコードを表示"
          title="QRコードを表示"
        >
          <QrCode size={24} aria-hidden="true" />
        </a>
      </header>
      <main>
        <h1 className="sr-only">テキスト共有</h1>
        <div className="workspaces">
          <SendPanel />
          <ReceivePanel token={token} onCopy={(v) => void onCopy(v)} />
        </div>
      </main>
      <div className={`toast ${notice ? 'visible' : ''}`} role="status" aria-live="polite">
        {notice}
      </div>
    </>
  );
}
