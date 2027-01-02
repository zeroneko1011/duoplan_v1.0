import type { ExpenseRecord } from '../types/board';

export type SettlementDirection =
  | 'settled'
  | 'partner_owes_me'
  | 'i_owe_partner';

export type ExpenseSettlementSummary = {
  totalSpent: number;
  myPaidTotal: number;
  partnerPaidTotal: number;
  direction: SettlementDirection;
  settlementAmount: number;
};

/**
 * ふたりの立て替え記録から相殺後の精算額を計算する。
 * 半額（half）の端数は合算後に四捨五入し、複数件の積み上げ誤差を抑える。
 */
export function calculateExpenseSettlement(
  records: ExpenseRecord[],
  myUid: string
): ExpenseSettlementSummary {
  let totalSpent = 0;
  let myPaidTotal = 0;
  let partnerPaidTotal = 0;
  // プラス: パートナーが自分へ支払う / マイナス: 自分がパートナーへ支払う
  let netOwedToMe = 0;

  for (const rec of records) {
    const amount = Math.max(0, Math.round(rec.amount));
    if (amount <= 0) continue;

    totalSpent += amount;
    const share = rec.splitMode === 'full' ? amount : amount / 2;

    if (rec.payerUid === myUid) {
      myPaidTotal += amount;
      netOwedToMe += share;
    } else {
      partnerPaidTotal += amount;
      netOwedToMe -= share;
    }
  }

  const rounded = Math.round(netOwedToMe);
  if (rounded === 0) {
    return {
      totalSpent,
      myPaidTotal,
      partnerPaidTotal,
      direction: 'settled',
      settlementAmount: 0,
    };
  }

  return {
    totalSpent,
    myPaidTotal,
    partnerPaidTotal,
    direction: rounded > 0 ? 'partner_owes_me' : 'i_owe_partner',
    settlementAmount: Math.abs(rounded),
  };
}

export function formatYen(amount: number): string {
  return `¥${Math.max(0, Math.round(amount)).toLocaleString('ja-JP')}`;
}
