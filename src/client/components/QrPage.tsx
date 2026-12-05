import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export function QrPage() {
  const [qr, setQr] = useState('');

  useEffect(() => {
    let active = true;
    void QRCode.toDataURL(new URL('/', window.location.href).href, {
      width: 480,
      margin: 4,
      errorCorrectionLevel: 'M',
    }).then((value) => {
      if (active) setQr(value);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="qr-page">
      {qr && <img src={qr} width="480" height="480" alt="TextRelayを開くQRコード" />}
    </main>
  );
}
