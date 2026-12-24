export const BRAND = "PRIME BET";

export const LIMITS = {
  minStake: 2,
  maxStake: 5000,
  maxReturn: 100000,
  maxSelections: 20,
  minOdds: 1.60, // limite exclusivo da cotação final de cada bilhete
  maxOdds: 1000,
};

/** Margem da casa por tipo de mercado (aplicada sobre a probabilidade justa). */
export const MARGIN = {
  main: 0.07, // 1X2 / vencedor
  secondary: 0.06, // over/under, BTTS, dupla chance
  exotic: 0.12, // placar exato, etc.
};

/** Retenção: dados com mais de 30 dias são apagados definitivamente. */
export const RETENTION_DAYS = 30;

/** Ajuste de odds por fluxo de apostas (limites relativos à odd base do script). */
export const ODDS_FLOW = {
  maxDrop: 0.85, // odd nunca cai abaixo de 85% da base
  maxRise: 1.15, // odd nunca sobe acima de 115% da base
  stakeForMaxStep: 200, // stake (por seleção) que provoca o passo máximo
  maxStep: 0.03, // passo máximo (3%) por aposta
};

/** Intervalos de atualização desejados (informativo para o Apps Script). */
export const REFRESH = {
  preMatchMinutes: 5,
  liveMinutes: 1,
};

export const DEMO_MODE = process.env.DEMO_MODE !== "off";
