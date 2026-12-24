import { LIMITS } from "@/lib/config";
import { brl } from "@/lib/format";
import { combineOdds } from "@/lib/odds-model";

export type BetMode = "single" | "multiple";
export const minOddText = LIMITS.minOdds.toFixed(2).replace(".", ",");
export const minimumMessage = `A cotação de cada bilhete deve ser maior que ${minOddText}.`;

export function parseStake(input: unknown) {
  if (typeof input === "number") return input;
  if (typeof input !== "string" || !/^\d+(?:[.,]\d{0,2})?$/.test(input.trim())) return NaN;
  return Number(input.trim().replace(",", "."));
}

export function checkStake(stake: number) {
  if (!Number.isFinite(stake) || stake < LIMITS.minStake) {
    return { code: "STAKE_MIN", message: `O valor mínimo por aposta é ${brl(LIMITS.minStake)}.` };
  }
  if (stake > LIMITS.maxStake) {
    return { code: "STAKE_MAX", message: `O valor máximo por aposta é ${brl(LIMITS.maxStake)}.` };
  }
  if (Math.round(stake * 100) / 100 !== stake) {
    return { code: "STAKE_PRECISION", message: "Use no máximo duas casas decimais no valor da aposta." };
  }
  return null;
}

// O limite é por bilhete emitido: cada simples ou o produto da múltipla.
export function quoteTicket(odds: number[], stake: number) {
  const totalOdds = Math.min(LIMITS.maxOdds * 100, combineOdds(odds));
  const cents = Number.isFinite(stake) ? Math.round(stake * 100) : 0;
  const paymentCents = Math.round(cents * Math.round(totalOdds * 100) / 100);
  return {
    totalOdds,
    potentialReturn: Math.min(LIMITS.maxReturn, paymentCents / 100),
    allowed: totalOdds > LIMITS.minOdds,
  };
}

export function quoteSlip(mode: BetMode, odds: number[], stake: number) {
  const groups = mode === "single" ? odds.map((o) => [o]) : [odds];
  const quotes = groups.map((prices) => quoteTicket(prices, stake));
  return {
    validOdds: odds.length > 0 && quotes.every((q) => q.allowed),
    totalOdds: quotes.length === 1 ? quotes[0].totalOdds : null,
    potentialReturn: quotes.reduce((total, q) => total + q.potentialReturn, 0),
    totalStake: Number.isFinite(stake) ? groups.length * stake : 0,
  };
}
