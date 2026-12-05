import { useEffect, useRef, useState } from 'react';
import { SendPanel } from './components/SendPanel';
import { ReceivePanel } from './components/ReceivePanel';
import { copy } from './lib/clipboard';
function initialToken(): string | undefined {
  const match = /^#\/receive\/(.*)$/.exec(location.hash);
  if (location.hash.startsWith('#/receive/'))
    history.replaceState(null, '', location.pathname + location.search);
  return match?.[1];
}
// Capture once before React mounts; avoids consuming one-time shares twice in StrictMode.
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
          <span className="brand-mark" aria-hidden="true">
            ⇄
          </span>
          TextRelay<span className="brand-dot">.</span>
        </a>
        <span className="header-note">ブラウザから、ブラウザへ。</span>
      </header>
      <main>
        <div className="intro">
          <p className="eyebrow">登録不要 / 10分間のテキスト共有</p>
          <h1>テキストを、別の端末へ。</h1>
          <p>入力して、コードを伝える。それだけで共有できます。</p>
        </div>
        <div className="workspaces">
          <SendPanel onCopy={(v) => void onCopy(v)} />
          <ReceivePanel token={token} onCopy={(v) => void onCopy(v)} />
        </div>
        <aside className="privacy">
          <span aria-hidden="true">ⓘ</span>
          <p>
            共有したテキストは10分後に取得できなくなり、定期的に削除されます。
            <br />
            パスワードやAPIキーなど、機密情報の共有には使用しないでください。
          </p>
        </aside>
      </main>
      <footer>
        <span>TextRelay</span>
        <span>ログイン不要・インストール不要・同一Wi-Fi不要</span>
      </footer>
      <div className={`toast ${notice ? 'visible' : ''}`} role="status" aria-live="polite">
        {notice}
      </div>
    </>
  );
}
