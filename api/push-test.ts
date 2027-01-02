import {
  configureWebPush,
  extractValidSubscriptions,
  getAdminFirestore,
  getHeader,
  sendPushToTargets,
  verifyFirebaseUser,
  type VercelRequest,
  type VercelResponse,
} from './_lib/pushServer.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const authHeader = getHeader(req.headers, 'authorization');
  const idToken = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';

  const uid = await verifyFirebaseUser(idToken);
  const allowedUids = (
    process.env.ALLOWED_UIDS ||
    process.env.VITE_ALLOWED_UIDS ||
    ''
  )
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);

  if (!uid || (allowedUids.length > 0 && !allowedUids.includes(uid))) {
    res.status(401).json({ error: '認証に失敗しました。再ログインしてください。' });
    return;
  }

  try {
    configureWebPush();
    const db = getAdminFirestore();

    const profileSnap = await db.collection('profiles').doc(uid).get();
    const subscriptions = profileSnap.exists
      ? extractValidSubscriptions(profileSnap.data()?.pushSubscriptions)
      : [];

    if (subscriptions.length === 0) {
      res.status(400).json({
        error:
          '通知を受け取る端末が登録されていません。「通知を受け取る（この端末）」をオンにしてから再試行してください。',
      });
      return;
    }

    const result = await sendPushToTargets(
      db,
      [{ uid, subscriptions }],
      {
        title: 'DuoPlan · テスト通知',
        body: 'この端末で予定リマインドやピル定時通知を受け取れます。',
        url: '/#home',
        tag: `duoplan-test-${Date.now()}`,
      }
    );

    if (result.sent === 0) {
      res.status(502).json({
        error:
          '通知の送信に失敗しました。一度通知をオフにしてから再度オンにしてお試しください。',
        removed: result.removed,
      });
      return;
    }

    res.status(200).json({
      ok: true,
      sent: result.sent,
      failed: result.failed,
      removed: result.removed,
    });
  } catch (err) {
    console.error('[DuoPlan Push Test Error]', err);
    res.status(500).json({
      error:
        err instanceof Error
          ? err.message
          : 'テスト通知の送信中にエラーが発生しました。',
    });
  }
}
