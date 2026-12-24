/**
 * Modelo matemático de odds da PRIME BET.
 *
 * Ideia:
 *  1. Estimamos probabilidades "justas" (sem margem) do evento.
 *  2. Aplicamos a margem da casa:  odd = 1 / (p * (1 + margem)).
 *  3. Arredondamos para baixo em 2 casas (a casa nunca arredonda a favor do apostador).
 *
 * Futebol  -> Poisson bivariada independente (gols casa/fora).
 * Demais   -> Logística sobre a diferença esperada de pontos / total esperado.
 *
 * Este mesmo modelo é o que será portado para o Google Apps Script.
 */

export type Sel = { key: string; name: string; p: number };
export type MarketDef = {
  key: string;
  name: string;
  groupKey: string;
  sortOrder: number;
  margin: number;
  sels: Sel[];
};
export type OddsMarket = {
  key: string;
  name: string;
  groupKey: string;
  sortOrder: number;
  selections: { key: string; name: string; odds: number }[];
};

export function toOdds(p: number, margin: number): number {
  const clamped = Math.min(Math.max(p, 0.0005), 0.995);
  const raw = 1 / (clamped * (1 + margin));
  const floored = Math.floor(raw * 100) / 100;
  return Math.min(1000, Math.max(1.01, floored));
}

export function priceMarket(def: MarketDef): OddsMarket {
  // Normaliza para garantir que as probabilidades somem 1 em mercados exclusivos
  const sum = def.sels.reduce((a, s) => a + s.p, 0) || 1;
  return {
    key: def.key,
    name: def.name,
    groupKey: def.groupKey,
    sortOrder: def.sortOrder,
    selections: def.sels.map((s) => ({
      key: s.key,
      name: s.name,
      odds: toOdds(s.p / sum, def.margin),
    })),
  };
}

/* ---------------------------- Poisson ------------------------------ */
function factorial(n: number): number {
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}
function poissonPmf(k: number, lambda: number): number {
  if (lambda <= 0) return k === 0 ? 1 : 0;
  return (Math.exp(-lambda) * Math.pow(lambda, k)) / factorial(k);
}

/** Matriz [golsCasaAdicionais][golsForaAdicionais] */
function scoreMatrix(lh: number, la: number, max = 10): number[][] {
  const m: number[][] = [];
  for (let i = 0; i <= max; i++) {
    m[i] = [];
    for (let j = 0; j <= max; j++) {
      m[i][j] = poissonPmf(i, lh) * poissonPmf(j, la);
    }
  }
  return m;
}

export type FootballInput = {
  home: string;
  away: string;
  /** gols esperados para 90 min */
  lambdaHome: number;
  lambdaAway: number;
  scoreHome?: number;
  scoreAway?: number;
  /** fração do jogo que ainda falta (1 = pré-jogo) */
  remaining?: number;
};

export function footballMarkets(inp: FootballInput): OddsMarket[] {
  const sh = inp.scoreHome ?? 0;
  const sa = inp.scoreAway ?? 0;
  const fr = Math.min(1, Math.max(0.01, inp.remaining ?? 1));
  const lh = inp.lambdaHome * fr;
  const la = inp.lambdaAway * fr;
  const M = scoreMatrix(lh, la);
  const live = fr < 1;

  let pH = 0,
    pD = 0,
    pA = 0,
    pBtts = 0;
  const totalDist: Record<number, number> = {};
  const homeGoals: Record<number, number> = {};
  const awayGoals: Record<number, number> = {};
  const exact: { h: number; a: number; p: number }[] = [];

  for (let i = 0; i < M.length; i++) {
    for (let j = 0; j < M[i].length; j++) {
      const p = M[i][j];
      const fh = sh + i;
      const fa = sa + j;
      if (fh > fa) pH += p;
      else if (fh === fa) pD += p;
      else pA += p;
      if (fh > 0 && fa > 0) pBtts += p;
      totalDist[fh + fa] = (totalDist[fh + fa] ?? 0) + p;
      homeGoals[fh] = (homeGoals[fh] ?? 0) + p;
      awayGoals[fa] = (awayGoals[fa] ?? 0) + p;
      exact.push({ h: fh, a: fa, p });
    }
  }

  const over = (line: number) =>
    Object.entries(totalDist).reduce(
      (a, [g, p]) => (Number(g) > line ? a + p : a),
      0,
    );
  const overTeam = (dist: Record<number, number>, line: number) =>
    Object.entries(dist).reduce(
      (a, [g, p]) => (Number(g) > line ? a + p : a),
      0,
    );

  const out: OddsMarket[] = [];
  const mk = (d: MarketDef) => out.push(priceMarket(d));

  mk({
    key: "ft_1x2",
    name: "Resultado Final",
    groupKey: "main",
    sortOrder: 1,
    margin: MARGIN_MAIN,
    sels: [
      { key: "home", name: inp.home, p: pH },
      { key: "draw", name: "Empate", p: pD },
      { key: "away", name: inp.away, p: pA },
    ],
  });
  mk({
    key: "double_chance",
    name: "Dupla Chance",
    groupKey: "main",
    sortOrder: 2,
    margin: MARGIN_SEC,
    sels: [
      { key: "1x", name: `${inp.home} ou Empate`, p: pH + pD },
      { key: "12", name: `${inp.home} ou ${inp.away}`, p: pH + pA },
      { key: "x2", name: `Empate ou ${inp.away}`, p: pD + pA },
    ],
  });
  // Dupla chance não é exclusiva: precisa de normalização específica (soma = 2)
  const dc = out[out.length - 1];
  dc.selections = [
    { key: "1x", name: `${inp.home} ou Empate`, odds: toOdds(pH + pD, MARGIN_SEC) },
    { key: "12", name: `${inp.home} ou ${inp.away}`, odds: toOdds(pH + pA, MARGIN_SEC) },
    { key: "x2", name: `Empate ou ${inp.away}`, odds: toOdds(pD + pA, MARGIN_SEC) },
  ];

  mk({
    key: "dnb",
    name: "Empate Anula Aposta",
    groupKey: "main",
    sortOrder: 3,
    margin: MARGIN_SEC,
    sels: [
      { key: "home", name: inp.home, p: pH / (pH + pA || 1) },
      { key: "away", name: inp.away, p: pA / (pH + pA || 1) },
    ],
  });
  mk({
    key: "btts",
    name: "Ambas Marcam",
    groupKey: "goals",
    sortOrder: 4,
    margin: MARGIN_SEC,
    sels: [
      { key: "yes", name: "Sim", p: pBtts },
      { key: "no", name: "Não", p: 1 - pBtts },
    ],
  });

  const lines = live
    ? [0.5, 1.5, 2.5, 3.5, 4.5, 5.5].filter((l) => l >= sh + sa)
    : [0.5, 1.5, 2.5, 3.5, 4.5, 5.5];
  lines.forEach((l, idx) => {
    mk({
      key: `total_goals_${l}`,
      name: `Total de Gols ${l}`,
      groupKey: "goals",
      sortOrder: 10 + idx,
      margin: MARGIN_SEC,
      sels: [
        { key: "over", name: `Mais de ${l}`, p: over(l) },
        { key: "under", name: `Menos de ${l}`, p: 1 - over(l) },
      ],
    });
  });

  [0.5, 1.5].forEach((l, idx) => {
    mk({
      key: `home_goals_${l}`,
      name: `Gols de ${inp.home} ${l}`,
      groupKey: "goals",
      sortOrder: 30 + idx,
      margin: MARGIN_SEC,
      sels: [
        { key: "over", name: `Mais de ${l}`, p: overTeam(homeGoals, l) },
        { key: "under", name: `Menos de ${l}`, p: 1 - overTeam(homeGoals, l) },
      ],
    });
    mk({
      key: `away_goals_${l}`,
      name: `Gols de ${inp.away} ${l}`,
      groupKey: "goals",
      sortOrder: 32 + idx,
      margin: MARGIN_SEC,
      sels: [
        { key: "over", name: `Mais de ${l}`, p: overTeam(awayGoals, l) },
        { key: "under", name: `Menos de ${l}`, p: 1 - overTeam(awayGoals, l) },
      ],
    });
  });

  // Handicap europeu simplificado (-1 / +1) apenas pré-jogo
  if (!live) {
    let pHm1 = 0,
      pDm1 = 0,
      pAm1 = 0;
    for (let i = 0; i < M.length; i++)
      for (let j = 0; j < M[i].length; j++) {
        const d = i - j - 1;
        if (d > 0) pHm1 += M[i][j];
        else if (d === 0) pDm1 += M[i][j];
        else pAm1 += M[i][j];
      }
    mk({
      key: "handicap_h-1",
      name: "Handicap (Casa -1)",
      groupKey: "handicap",
      sortOrder: 40,
      margin: MARGIN_MAIN,
      sels: [
        { key: "home", name: `${inp.home} (-1)`, p: pHm1 },
        { key: "draw", name: "Empate (+1)", p: pDm1 },
        { key: "away", name: `${inp.away} (+1)`, p: pAm1 },
      ],
    });
  }

  // Escanteios e cartões (estimativa por total de gols esperado)
  const cornersMean = 9.2 + (inp.lambdaHome + inp.lambdaAway - 2.6) * 0.8;
  [8.5, 9.5, 10.5, 11.5].forEach((l, idx) => {
    const p = 1 / (1 + Math.exp((l - cornersMean) / 1.9));
    mk({
      key: `corners_${l}`,
      name: `Total de Escanteios ${l}`,
      groupKey: "corners",
      sortOrder: 50 + idx,
      margin: MARGIN_SEC,
      sels: [
        { key: "over", name: `Mais de ${l}`, p: live ? p * 0.98 : p },
        { key: "under", name: `Menos de ${l}`, p: 1 - (live ? p * 0.98 : p) },
      ],
    });
  });
  [3.5, 4.5, 5.5].forEach((l, idx) => {
    const p = 1 / (1 + Math.exp((l - 4.6) / 1.1));
    mk({
      key: `cards_${l}`,
      name: `Total de Cartões ${l}`,
      groupKey: "cards",
      sortOrder: 60 + idx,
      margin: MARGIN_SEC,
      sels: [
        { key: "over", name: `Mais de ${l}`, p },
        { key: "under", name: `Menos de ${l}`, p: 1 - p },
      ],
    });
  });

  // Placar exato (12 placares mais prováveis)
  const topScores = exact
    .sort((a, b) => b.p - a.p)
    .slice(0, 12)
    .sort((a, b) => a.h - b.h || a.a - b.a);
  mk({
    key: "correct_score",
    name: "Placar Exato",
    groupKey: "score",
    sortOrder: 80,
    margin: MARGIN_EXOTIC,
    sels: topScores.map((s) => ({
      key: `${s.h}-${s.a}`,
      name: `${s.h} x ${s.a}`,
      p: s.p,
    })),
  });

  return out;
}

const MARGIN_MAIN = 0.07;
const MARGIN_SEC = 0.06;
const MARGIN_EXOTIC = 0.12;

/* -------------------- Esportes de pontos / sets -------------------- */
export type TwoWayInput = {
  home: string;
  away: string;
  /** margem esperada (casa - fora), em pontos/games */
  expectedMargin: number;
  /** total esperado de pontos/games */
  expectedTotal: number;
  /** desvio da margem (escala logística) */
  marginScale: number;
  totalScale: number;
  totalLabel: string; // Pontos, Games, Sets, Rounds
  spreadLabel: string; // Handicap
  draw?: boolean; // esportes com empate (handebol, rugby, futsal)
  drawP?: number; // probabilidade de empate (default 0.2)
  spreadLines: number[];
  totalLines: number[];
};

export function twoWayMarkets(inp: TwoWayInput): OddsMarket[] {
  const out: OddsMarket[] = [];
  const mk = (d: MarketDef) => out.push(priceMarket(d));
  const logistic = (x: number, s: number) => 1 / (1 + Math.exp(-x / s));

  const pHomeWin = logistic(inp.expectedMargin, inp.marginScale);
  if (inp.draw) {
    const pD = inp.drawP ?? 0.2;
    mk({
      key: "ft_1x2",
      name: "Resultado Final",
      groupKey: "main",
      sortOrder: 1,
      margin: MARGIN_MAIN,
      sels: [
        { key: "home", name: inp.home, p: pHomeWin * (1 - pD) },
        { key: "draw", name: "Empate", p: pD },
        { key: "away", name: inp.away, p: (1 - pHomeWin) * (1 - pD) },
      ],
    });
  } else {
    mk({
      key: "moneyline",
      name: "Vencedor",
      groupKey: "main",
      sortOrder: 1,
      margin: MARGIN_MAIN,
      sels: [
        { key: "home", name: inp.home, p: pHomeWin },
        { key: "away", name: inp.away, p: 1 - pHomeWin },
      ],
    });
  }

  inp.spreadLines.forEach((line, idx) => {
    // casa cobre handicap `line` (line negativa = favorita)
    const p = logistic(inp.expectedMargin + line, inp.marginScale);
    const fmt = (n: number) => (n > 0 ? `+${n}` : `${n}`);
    mk({
      key: `spread_${line}`,
      name: `${inp.spreadLabel} ${fmt(line)} (Casa)`,
      groupKey: "handicap",
      sortOrder: 10 + idx,
      margin: MARGIN_SEC,
      sels: [
        { key: "home", name: `${inp.home} (${fmt(line)})`, p },
        { key: "away", name: `${inp.away} (${fmt(-line)})`, p: 1 - p },
      ],
    });
  });

  inp.totalLines.forEach((line, idx) => {
    const p = logistic(inp.expectedTotal - line, inp.totalScale);
    mk({
      key: `total_${line}`,
      name: `Total de ${inp.totalLabel} ${line}`,
      groupKey: "totals",
      sortOrder: 20 + idx,
      margin: MARGIN_SEC,
      sels: [
        { key: "over", name: `Mais de ${line}`, p },
        { key: "under", name: `Menos de ${line}`, p: 1 - p },
      ],
    });
  });

  return out;
}

/** Odd de combinação de seleções (múltipla) */
export function combineOdds(odds: number[]): number {
  if (!odds.length || odds.some((o) => !Number.isFinite(o) || o < 1)) return 0;
  // Multiplica em centésimos, sem truncar 1,61 para 1,60 por erro de ponto flutuante.
  const product = odds.reduce((v, o) => v * BigInt(Math.round(o * 100)), BigInt(1));
  const divisor = odds.slice(1).reduce((v) => v * BigInt(100), BigInt(1));
  return Number(product / divisor) / 100;
}
