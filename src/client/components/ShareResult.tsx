import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { CreatedShare } from '../../shared/schemas';
export function ShareResult({
  share,
  onCopy,
}: {
  share: CreatedShare;
  onCopy: (value: string) => void;
}) {
  const [qr, setQr] = useState('');
  const [remaining, setRemaining] = useState(
    Math.max(0, Math.ceil((Date.parse(share.expiresAt) - Date.parse(share.serverTime)) / 1000)),
  );
  useEffect(() => {
    const start = performance.now();
    const duration = Date.parse(share.expiresAt) - Date.parse(share.serverTime);
    const update = () =>
      setRemaining(Math.max(0, Math.ceil((duration - performance.now() + start) / 1000)));
    update();
    const timer = setInterval(update, 500);
    return () => clearInterval(timer);
  }, [share]);
  useEffect(() => {
    let active = true;
    void QRCode.toDataURL(share.receiveUrl, { width: 180, margin: 2, errorCorrectionLevel: 'M' })
      .then((value) => {
        if (active) setQr(value);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [share.receiveUrl]);
  if (remaining === 0)
    return (
      <div className="result" role="status">
        <h3>有効期限が切れました</h3>
        <p>必要な場合は、もう一度共有してください。</p>
      </div>
    );
  return (
    <div className="result">
      <div className="result-top">
        <span>共有コード</span>
        <span className="timer">
          残り {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
        </span>
      </div>
      <div className="code-row">
        <strong className="share-code">{share.code}</strong>
        <button className="secondary" type="button" onClick={() => onCopy(share.code)}>
          コピー
        </button>
      </div>
      <div className="qr-row">
        {qr && <img src={qr} width="132" height="132" alt="受信用URLのQRコード" />}
        <div>
          <p>
            別の端末でコードを入力、
            <br />
            またはQRコードを読み取る
          </p>
          <button className="text-button" type="button" onClick={() => onCopy(share.receiveUrl)}>
            受信用URLをコピー ↗
          </button>
        </div>
      </div>
      <input
        className="url-field"
        aria-label="受信用URL"
        value={share.receiveUrl}
        readOnly
        onFocus={(e) => e.currentTarget.select()}
      />
      {share.oneTime && (
        <p className="hint">一度受信すると削除されます。通信が途切れた場合も再取得できません。</p>
      )}
    </div>
  );
}
