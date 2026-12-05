import { useEffect, useRef, useState, type FormEvent } from 'react';
import { receivedSchema, type ReceivedShare } from '../../shared/schemas';
import { post } from '../lib/api';
export function ReceivePanel({
  token,
  onCopy,
}: {
  token?: string;
  onCopy: (value: string) => void;
}) {
  const [code, setCode] = useState('');
  const [result, setResult] = useState<ReceivedShare>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const started = useRef(false);
  const pending = useRef(false);
  async function receive(identifier: { code: string } | { token: string }) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    setResult(undefined);
    try {
      setResult(await post('/api/shares/retrieve', identifier, receivedSchema));
    } catch (e) {
      setError(e instanceof Error ? e.message : '受信に失敗しました。');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (token && !started.current) {
      started.current = true;
      void receive({ token });
    }
  }, [token]);
  function submit(e: FormEvent) {
    e.preventDefault();
    void receive({ code });
  }
  return (
    <section className="workspace receive" aria-labelledby="receive-heading">
      <div className="section-label">
        <span className="step">02</span>
        <h2 id="receive-heading">受信する</h2>
        <span className="direction" aria-hidden="true">
          ↙
        </span>
      </div>
      <p className="description">送信側に表示された6桁のコードを入力。</p>
      <form onSubmit={submit}>
        <label htmlFor="code" className="input-label">
          共有コード
        </label>
        <input
          id="code"
          className="code-input"
          type="text"
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          autoComplete="off"
          placeholder="000000"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
          disabled={busy}
          aria-describedby="receive-error"
        />
        <button className="primary receive-button" disabled={busy || !/^[0-9]{6}$/.test(code)}>
          {busy ? '受信しています…' : 'テキストを受信'}
          <span aria-hidden="true">↓</span>
        </button>
        <p id="receive-error" className="error-text" role="alert">
          {error}
        </p>
      </form>
      {busy && (
        <p role="status" className="hint">
          テキストを取得しています…
        </p>
      )}
      {result ? (
        <div className="result">
          <div className="result-top">
            <h3>受信したテキスト</h3>
            <button type="button" className="secondary" onClick={() => onCopy(result.content)}>
              コピー
            </button>
          </div>
          <pre className="received-content" tabIndex={0}>
            {result.content}
          </pre>
          <p className="hint">
            {result.oneTime
              ? '一度限りの共有を受信しました。サーバーのデータは削除されました。'
              : 'テキストを受信しました。'}
          </p>
        </div>
      ) : (
        !busy && (
          <div className="receive-note">
            <span aria-hidden="true">⌁</span>
            <p>
              QRコード・受信用URLなら
              <br />
              コードの入力は不要です。
            </p>
          </div>
        )
      )}
    </section>
  );
}
