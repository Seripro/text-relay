import { useState, type FormEvent } from 'react';
import {
  contentBytes,
  MAX_CONTENT_BYTES,
  createdSchema,
  type CreatedShare,
} from '../../shared/schemas';
import { post } from '../lib/api';
import { ShareResult } from './ShareResult';
export function SendPanel() {
  const [content, setContent] = useState('');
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
      setShare(await post('/api/shares', { content }, createdSchema));
    } catch (e) {
      setError(e instanceof Error ? e.message : '共有に失敗しました。');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="workspace" aria-labelledby="send-heading">
      <h2 id="send-heading">送信する</h2>
      <form onSubmit={(e) => void submit(e)}>
        <label className="sr-only" htmlFor="content">
          共有するテキスト
        </label>
        <textarea
          id="content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="テキストを入力"
          aria-describedby="content-size send-error"
          disabled={busy}
        />
        <div className="field-meta">
          <span>10分間有効</span>
          <span id="content-size" className={bytes > MAX_CONTENT_BYTES ? 'error-text' : ''}>
            {(bytes / 1000).toFixed(1)} / 100 KB
          </span>
        </div>
        <button
          className="primary"
          aria-busy={busy}
          disabled={busy || !content.trim() || bytes > MAX_CONTENT_BYTES}
        >
          {busy ? '共有中…' : '共有する'}
        </button>
        <p id="send-error" className="error-text" role="alert">
          {error}
        </p>
      </form>
      {share && <ShareResult share={share} />}
    </section>
  );
}
