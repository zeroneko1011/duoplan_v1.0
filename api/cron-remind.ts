import {
  configureWebPush,
  evaluateEventReminderDue,
  evaluatePillReminderDue,
  extractValidSubscriptions,
  getAdminFirestore,
  getHeader,
  getJstNow,
  sendPushToTargets,
  type ProfilePushTarget,
  type RawEventReminder,
  type RawPillTracker,
  type VercelRequest,
  type VercelResponse,
} from './_lib/pushServer.js';

function resolvePillDisplayName(tracker: RawPillTracker | null | undefined): string {
  const cfg = tracker?.config;
  if (!cfg) return '';
  if (typeof cfg.customName === 'string' && cfg.customName.trim()) {
    return cfg.customName.trim();
  }
  const map: Record<string, string> = {
    triquilar_28: 'トリキュラー28',
    marvelon_28: 'マーベロン28',
    favoir_28: 'ファボワール28',
    ange_labelle_28: 'アンジュ・ラベルフィーユ28',
    droeth_yaz_28: 'ドロエチ・ヤーズ',
    yazflex: 'ヤーズフレックス',
    pill_21: '21日タイプ',
    minipill: 'ミニピル',
  };
  if (cfg.presetId && map[cfg.presetId]) {
    return map[cfg.presetId];
  }
  return '';
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const expectedSecret = process.env.CRON_SECRET?.trim();
  if (!expectedSecret) {
    res.status(503).json({
      error: 'CRON_SECRET が未設定です。Vercel の環境変数を確認してください。',
    });
    return;
  }

  const authHeader = getHeader(req.headers, 'authorization');
  const provided = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';
  if (!provided || provided !== expectedSecret) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  try {
    configureWebPush();
    const db = getAdminFirestore();
    const now = new Date();
    const jst = getJstNow(now);

    const allowedUids = (
      process.env.ALLOWED_UIDS ||
      process.env.VITE_ALLOWED_UIDS ||
      ''
    )
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);

    const [profilesSnap, eventsSnap, configSnap] = await Promise.all([
      db.collection('profiles').get(),
      db.collection('events').get(),
      db.collection('app').doc('config').get(),
    ]);

    const targets: ProfilePushTarget[] = [];
    for (const docSnap of profilesSnap.docs) {
      if (allowedUids.length > 0 && !allowedUids.includes(docSnap.id)) {
        continue;
      }
      const subs = extractValidSubscriptions(docSnap.data().pushSubscriptions);
      if (subs.length > 0) {
        targets.push({ uid: docSnap.id, subscriptions: subs });
      }
    }

    let eventsNotified = 0;
    let totalSent = 0;
    let totalRemoved = 0;
    let pillNotified = false;

    const totalSubscriptions = targets.reduce(
      (sum, t) => sum + t.subscriptions.length,
      0
    );

    if (totalSubscriptions > 0) {
      // 1. 予定リマインド（リマインド ON かつ指定日時到達済み・未送信）
      for (const docSnap of eventsSnap.docs) {
        const data = docSnap.data();
        const eventDate = typeof data.date === 'string' ? data.date : '';
        const title =
          typeof data.title === 'string' && data.title.trim()
            ? data.title.trim()
            : '予定';
        const memo = typeof data.memo === 'string' ? data.memo.trim() : '';
        const reminder = (data.reminder ?? null) as RawEventReminder | null;

        const { due, targetDateTime } = evaluateEventReminderDue(
          eventDate,
          reminder,
          now
        );
        if (!due || !targetDateTime) continue;

        const result = await sendPushToTargets(db, targets, {
          title: 'DuoPlan · 予定リマインド',
          body: `${title}（${eventDate}）${memo ? ` · ${memo}` : ''}`.slice(
            0,
            160
          ),
          url: '/#calendar',
          tag: `duoplan-event-${docSnap.id}`,
        });

        totalSent += result.sent;
        totalRemoved += result.removed;

        if (result.sent > 0) {
          eventsNotified += 1;
          await db
            .collection('events')
            .doc(docSnap.id)
            .set(
              {
                reminder: {
                  ...reminder,
                  notifiedAt: now.getTime(),
                  notifiedTarget: targetDateTime,
                },
              },
              { merge: true }
            );
        }
      }

      // 2. ピル定時通知（ON かつ当日未服用・当日未送信・設定時刻到達）
      if (configSnap.exists) {
        const configData = configSnap.data() ?? {};
        const pillTracker = (configData.pillTracker ?? null) as
          | RawPillTracker
          | null;
        const pillEval = evaluatePillReminderDue(pillTracker, now);

        if (pillEval.due && pillTracker?.reminder) {
          const drugName = resolvePillDisplayName(pillTracker);
          const bodyText = drugName
            ? `${drugName}の服用時刻（${pillEval.time}）です`
            : `ピルの服用時刻（${pillEval.time}）です`;

          const result = await sendPushToTargets(db, targets, {
            title: 'DuoPlan · ピル服用の目安',
            body: bodyText,
            url: '/#calendar',
            tag: `duoplan-pill-${pillEval.todayDateStr}`,
          });

          totalSent += result.sent;
          totalRemoved += result.removed;

          if (result.sent > 0) {
            pillNotified = true;
            await db
              .collection('app')
              .doc('config')
              .set(
                {
                  pillTracker: {
                    ...pillTracker,
                    reminder: {
                      ...pillTracker.reminder,
                      lastNotifiedDate: pillEval.todayDateStr,
                    },
                  },
                },
                { merge: true }
              );
          }
        }
      }
    }

    res.status(200).json({
      ok: true,
      jstNow: jst.dateTimeStr,
      subscribers: totalSubscriptions,
      eventsNotified,
      pillNotified,
      totalSent,
      removedSubscriptions: totalRemoved,
    });
  } catch (err) {
    console.error('[DuoPlan Cron Remind Error]', err);
    res.status(500).json({
      error:
        err instanceof Error
          ? err.message
          : 'リマインド処理中にエラーが発生しました。',
    });
  }
}
