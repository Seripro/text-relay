import { useState, type FormEvent } from 'react';
import {
  contentBytes,
  MAX_CONTENT_BYTES,
  createdSchema,
  type CreatedShare,
} from '../../shared/schemas';
import { post } from '../lib/api';
import { ShareResult } from './ShareResult';
export function SendPanel({ onCopy }: { onCopy: (value: string) => void }) {
  const [content, setContent] = useState('');
  const [oneTime, setOneTime] = useState(false);
  const [share, setShare] = useState<CreatedShare>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const bytes = contentBytes(content);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    setShare(undefined);
    try {
      setShare(await post('/api/shares', { content, oneTime }, createdSchema));
    } catch (e) {
      setError(e instanceof Error ? e.message : '共有に失敗しました。');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="workspace" aria-labelledby="send-heading">
      <div className="section-label">
        <span className="step">01</span>
        <h2 id="send-heading">送信する</h2>
        <span className="direction" aria-hidden="true">
          ↗
        </span>
      </div>
      <p className="description">共有したいテキストを貼り付けてください。</p>
      <form onSubmit={(e) => void submit(e)}>
        <label className="sr-only" htmlFor="content">
          共有するテキスト
        </label>
        <textarea
          id="content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="ここにテキストを入力、または貼り付け"
          aria-describedby="content-size send-error"
          disabled={busy}
        />
        <div className="field-meta">
          <span>テキストのみ・最大100KB</span>
          <span id="content-size" className={bytes > MAX_CONTENT_BYTES ? 'error-text' : ''}>
            {(bytes / 1000).toFixed(1)} / 100 KB
          </span>
        </div>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={oneTime}
            onChange={(e) => setOneTime(e.target.checked)}
            disabled={busy}
          />
          <span>一度受信したら削除する</span>
        </label>
        <button className="primary" disabled={busy || !content.trim() || bytes > MAX_CONTENT_BYTES}>
          {busy ? '共有しています…' : 'テキストを共有'}
          <span aria-hidden="true">→</span>
        </button>
        <p id="send-error" className="error-text" role="alert">
          {error}
        </p>
      </form>
      {share && <ShareResult share={share} onCopy={onCopy} />}
    </section>
  );
}
