import { and, eq, gt, inArray, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { events, leagues, markets, selections, sports } from "@/db/schema";
import {
  footballMarkets,
  twoWayMarkets,
  type OddsMarket,
  type TwoWayInput,
} from "@/lib/odds-model";
import { applyPricing } from "@/lib/pricing";
import { settleTickets } from "@/lib/settle";

/* ------------------------------------------------------------------ */
/* Catálogo                                                            */
/* ------------------------------------------------------------------ */
type Team = [string, number]; // [nome, rating]
type LeagueCfg = { name: string; country: string; teams: Team[]; weight?: number };
type SportCfg = {
  id: string;
  name: string;
  icon: string;
  sort: number;
  kind: "football" | "twoway";
  durationMin: number; // duração "real" simulada
  leagues: LeagueCfg[];
  tw?: {
    margin: (d: number) => number;
    total: number;
    ms: number;
    ts: number;
    label: string;
    spread: string;
    draw?: number;
    step: number;
    sstep: number;
    totalFixed?: number[];
    spreadFixed?: number[];
  };
  periods?: (f: number) => string;
};

const per = (names: string[]) => (f: number) =>
  names[Math.min(names.length - 1, Math.floor(f * names.length))];

const CATALOG: SportCfg[] = [
  {
    id: "futebol",
    name: "Futebol",
    icon: "⚽",
    sort: 1,
    kind: "football",
    durationMin: 90,
    leagues: [
      {
        name: "Brasileirão Série A",
        country: "Brasil",
        weight: 3,
        teams: [["Flamengo", 1850], ["Palmeiras", 1840], ["Botafogo", 1780], ["Fluminense", 1700], ["Corinthians", 1690], ["São Paulo", 1700], ["Cruzeiro", 1690], ["Atlético-MG", 1720], ["Grêmio", 1680], ["Internacional", 1690], ["Bahia", 1680], ["Fortaleza", 1670]],
      },
      {
        name: "Copa Libertadores",
        country: "Sul-Americano",
        weight: 2,
        teams: [["River Plate", 1800], ["Boca Juniors", 1740], ["Peñarol", 1660], ["Estudiantes", 1670], ["LDU Quito", 1640], ["Atlético Nacional", 1650], ["Colo-Colo", 1620], ["Olimpia", 1600]],
      },
      {
        name: "Premier League",
        country: "Inglaterra",
        weight: 3,
        teams: [["Manchester City", 2050], ["Liverpool", 2000], ["Arsenal", 2020], ["Chelsea", 1900], ["Tottenham", 1850], ["Newcastle", 1830], ["Manchester United", 1820], ["Aston Villa", 1830]],
      },
      {
        name: "La Liga",
        country: "Espanha",
        weight: 2,
        teams: [["Real Madrid", 2050], ["Barcelona", 2000], ["Atlético de Madrid", 1900], ["Sevilla", 1730], ["Real Sociedad", 1760], ["Villarreal", 1740], ["Athletic Bilbao", 1770], ["Valencia", 1700]],
      },
      {
        name: "Serie A",
        country: "Itália",
        weight: 2,
        teams: [["Inter de Milão", 1950], ["Milan", 1860], ["Juventus", 1870], ["Napoli", 1860], ["Roma", 1790], ["Lazio", 1780], ["Atalanta", 1840], ["Fiorentina", 1740]],
      },
      {
        name: "Bundesliga",
        country: "Alemanha",
        weight: 2,
        teams: [["Bayern de Munique", 2000], ["Borussia Dortmund", 1860], ["Bayer Leverkusen", 1900], ["RB Leipzig", 1840], ["Stuttgart", 1760], ["Eintracht Frankfurt", 1740]],
      },
      {
        name: "Primeira Liga",
        country: "Portugal",
        weight: 1,
        teams: [["Benfica", 1800], ["Porto", 1790], ["Sporting CP", 1810], ["Braga", 1730], ["Vitória de Guimarães", 1640], ["Famalicão", 1600]],
      },
      {
        name: "Brasileirão Série B",
        country: "Brasil",
        weight: 1,
        teams: [["Santos", 1650], ["Sport", 1590], ["Ceará", 1600], ["Goiás", 1580], ["Vila Nova", 1550], ["Novorizontino", 1560], ["Avaí", 1540], ["Ponte Preta", 1540]],
      },
    ],
  },
  {
    id: "basquete",
    name: "Basquete",
    icon: "🏀",
    sort: 2,
    kind: "twoway",
    durationMin: 125,
    periods: per(["1º Quarto", "2º Quarto", "3º Quarto", "4º Quarto"]),
    tw: { margin: (d) => d / 28 + 2.2, total: 222, ms: 6.8, ts: 10, label: "Pontos", spread: "Handicap", step: 4, sstep: 2 },
    leagues: [
      {
        name: "NBA",
        country: "EUA",
        weight: 3,
        teams: [["Los Angeles Lakers", 1700], ["Boston Celtics", 1800], ["Golden State Warriors", 1680], ["Milwaukee Bucks", 1690], ["Philadelphia 76ers", 1650], ["Denver Nuggets", 1740], ["Miami Heat", 1640], ["New York Knicks", 1670]],
      },
      {
        name: "NBB",
        country: "Brasil",
        weight: 1,
        teams: [["Flamengo", 1600], ["Franca", 1560], ["Minas", 1540], ["Paulistano", 1520], ["Bauru", 1510], ["Corinthians", 1480]],
      },
      {
        name: "Euroliga",
        country: "Europa",
        weight: 1,
        teams: [["Real Madrid", 1700], ["Olympiacos", 1660], ["Barcelona", 1650], ["Panathinaikos", 1660], ["Fenerbahçe", 1640], ["Anadolu Efes", 1600]],
      },
    ],
  },
  {
    id: "tenis",
    name: "Tênis",
    icon: "🎾",
    sort: 3,
    kind: "twoway",
    durationMin: 110,
    periods: per(["1º Set", "2º Set", "3º Set"]),
    tw: { margin: (d) => d / 60, total: 22, ms: 3.2, ts: 2.2, label: "Games", spread: "Handicap de Games", step: 1, sstep: 1 },
    leagues: [
      {
        name: "ATP Tour",
        country: "Mundo",
        weight: 3,
        teams: [["Carlos Alcaraz", 2000], ["Jannik Sinner", 2020], ["Novak Djokovic", 1960], ["Alexander Zverev", 1900], ["Daniil Medvedev", 1870], ["Holger Rune", 1780], ["Casper Ruud", 1780], ["Taylor Fritz", 1790]],
      },
      {
        name: "WTA Tour",
        country: "Mundo",
        weight: 2,
        teams: [["Iga Swiatek", 1980], ["Aryna Sabalenka", 1990], ["Coco Gauff", 1900], ["Elena Rybakina", 1850], ["Jessica Pegula", 1800], ["Beatriz Haddad Maia", 1700]],
      },
    ],
  },
  {
    id: "volei",
    name: "Vôlei",
    icon: "🏐",
    sort: 4,
    kind: "twoway",
    durationMin: 100,
    periods: per(["1º Set", "2º Set", "3º Set", "4º Set", "5º Set"]),
    tw: { margin: (d) => d / 20, total: 190, ms: 8, ts: 12, label: "Pontos", spread: "Handicap de Pontos", step: 6, sstep: 4 },
    leagues: [
      {
        name: "Superliga Masculina",
        country: "Brasil",
        weight: 2,
        teams: [["Sada Cruzeiro", 1800], ["Praia Clube", 1700], ["Minas Tênis Clube", 1720], ["Sesi Bauru", 1650], ["Vôlei Renata", 1620], ["Taubaté", 1580]],
      },
      {
        name: "Superliga Feminina",
        country: "Brasil",
        weight: 1,
        teams: [["Osasco", 1760], ["Barueri", 1720], ["Praia Clube", 1700], ["Minas", 1690], ["Fluminense", 1640], ["Sesc Flamengo", 1740]],
      },
    ],
  },
  {
    id: "futebol-americano",
    name: "Futebol Americano",
    icon: "🏈",
    sort: 5,
    kind: "twoway",
    durationMin: 190,
    periods: per(["1º Quarto", "2º Quarto", "3º Quarto", "4º Quarto"]),
    tw: { margin: (d) => d / 30 + 2, total: 46, ms: 9.5, ts: 7, label: "Pontos", spread: "Handicap", step: 3, sstep: 3 },
    leagues: [
      {
        name: "NFL",
        country: "EUA",
        weight: 2,
        teams: [["Kansas City Chiefs", 1850], ["Philadelphia Eagles", 1800], ["San Francisco 49ers", 1790], ["Dallas Cowboys", 1700], ["Buffalo Bills", 1790], ["Baltimore Ravens", 1810]],
      },
      {
        name: "NCAA Football",
        country: "EUA",
        weight: 1,
        teams: [["USC Trojans", 1700], ["Ohio State", 1800], ["Michigan", 1760], ["Georgia", 1810], ["Alabama", 1790], ["Oregon", 1750]],
      },
    ],
  },
  {
    id: "beisebol",
    name: "Beisebol",
    icon: "⚾",
    sort: 6,
    kind: "twoway",
    durationMin: 170,
    periods: per(["Entrada 1", "Entrada 2", "Entrada 3", "Entrada 4", "Entrada 5", "Entrada 6", "Entrada 7", "Entrada 8", "Entrada 9"]),
    tw: { margin: (d) => d / 150 + 0.3, total: 8.5, ms: 2.4, ts: 1.7, label: "Corridas", spread: "Handicap de Corridas", step: 1, sstep: 1 },
    leagues: [
      {
        name: "MLB",
        country: "EUA",
        weight: 2,
        teams: [["New York Yankees", 1780], ["Los Angeles Dodgers", 1830], ["Boston Red Sox", 1680], ["Houston Astros", 1740], ["Atlanta Braves", 1760], ["New York Mets", 1700]],
      },
    ],
  },
  {
    id: "hoquei-no-gelo",
    name: "Hóquei no Gelo",
    icon: "🏒",
    sort: 7,
    kind: "twoway",
    durationMin: 150,
    periods: per(["1º Período", "2º Período", "3º Período"]),
    tw: { margin: (d) => d / 250 + 0.2, total: 6, ms: 1.5, ts: 1.1, label: "Gols", spread: "Handicap", step: 1, sstep: 1, spreadFixed: [-1.5, 1.5] },
    leagues: [
      {
        name: "NHL",
        country: "EUA/Canadá",
        weight: 2,
        teams: [["New York Rangers", 1740], ["Boston Bruins", 1720], ["Edmonton Oilers", 1790], ["Toronto Maple Leafs", 1730], ["Florida Panthers", 1780], ["Colorado Avalanche", 1760]],
      },
    ],
  },
  {
    id: "mma",
    name: "MMA",
    icon: "🥊",
    sort: 8,
    kind: "twoway",
    durationMin: 45,
    periods: per(["Round 1", "Round 2", "Round 3"]),
    tw: { margin: (d) => d / 100, total: 2.4, ms: 1.2, ts: 0.9, label: "Rounds", spread: "Handicap", step: 1, sstep: 1, totalFixed: [1.5, 2.5], spreadFixed: [] },
    leagues: [
      {
        name: "UFC",
        country: "Mundo",
        weight: 2,
        teams: [["Alex Pereira", 1820], ["Jamahal Hill", 1700], ["Charles Oliveira", 1790], ["Islam Makhachev", 1900], ["Sean O'Malley", 1740], ["Merab Dvalishvili", 1760], ["Jon Jones", 1880], ["Tom Aspinall", 1830]],
      },
    ],
  },
  {
    id: "esports",
    name: "E-Sports",
    icon: "🎮",
    sort: 9,
    kind: "twoway",
    durationMin: 80,
    periods: per(["Mapa 1", "Mapa 2", "Mapa 3"]),
    tw: { margin: (d) => d / 220, total: 2.5, ms: 0.9, ts: 0.6, label: "Mapas", spread: "Handicap de Mapas", step: 1, sstep: 1, totalFixed: [2.5], spreadFixed: [-1.5] },
    leagues: [
      {
        name: "CS2 - Major",
        country: "Mundo",
        weight: 2,
        teams: [["FURIA", 1760], ["NAVI", 1790], ["Vitality", 1830], ["G2 Esports", 1760], ["FaZe Clan", 1740], ["MOUZ", 1750], ["Imperial", 1650], ["Falcons", 1780]],
      },
      {
        name: "League of Legends - CBLOL",
        country: "Brasil",
        weight: 1,
        teams: [["LOUD", 1700], ["paiN Gaming", 1680], ["RED Canids", 1650], ["Vivo Keyd Stars", 1640], ["FURIA", 1630], ["Fluxo", 1600]],
      },
    ],
  },
  {
    id: "tenis-de-mesa",
    name: "Tênis de Mesa",
    icon: "🏓",
    sort: 10,
    kind: "twoway",
    durationMin: 35,
    periods: per(["1º Set", "2º Set", "3º Set", "4º Set", "5º Set"]),
    tw: { margin: (d) => d / 70, total: 3.8, ms: 1.6, ts: 0.9, label: "Sets", spread: "Handicap de Sets", step: 1, sstep: 1, totalFixed: [3.5, 4.5], spreadFixed: [-1.5, 1.5] },
    leagues: [
      {
        name: "Liga Pro TT",
        country: "Internacional",
        weight: 2,
        teams: [["Ivan Petrov", 1650], ["Marek Novak", 1600], ["Tomas Kral", 1580], ["Dmitri Orlov", 1620], ["Pavel Hruby", 1560], ["Jan Soukup", 1540]],
      },
    ],
  },
  {
    id: "futsal",
    name: "Futsal",
    icon: "🥅",
    sort: 11,
    kind: "twoway",
    durationMin: 55,
    periods: per(["1º Tempo", "2º Tempo"]),
    tw: { margin: (d) => d / 160 + 0.4, total: 6.5, ms: 2.2, ts: 1.7, label: "Gols", spread: "Handicap", step: 1, sstep: 1, draw: 0.14 },
    leagues: [
      {
        name: "Liga Nacional de Futsal",
        country: "Brasil",
        weight: 1,
        teams: [["Magnus Futsal", 1700], ["Corinthians", 1640], ["Joinville", 1620], ["Sorocaba", 1590], ["Cascavel", 1570], ["Atlântico", 1560]],
      },
    ],
  },
  {
    id: "handebol",
    name: "Handebol",
    icon: "🤾",
    sort: 12,
    kind: "twoway",
    durationMin: 70,
    periods: per(["1º Tempo", "2º Tempo"]),
    tw: { margin: (d) => d / 90 + 1.2, total: 57, ms: 4.5, ts: 4.5, label: "Gols", spread: "Handicap", step: 2, sstep: 2, draw: 0.08 },
    leagues: [
      {
        name: "Liga dos Campeões EHF",
        country: "Europa",
        weight: 1,
        teams: [["Barcelona", 1800], ["PSG", 1770], ["Kielce", 1740], ["Magdeburg", 1790], ["Veszprém", 1730], ["Aalborg", 1700]],
      },
    ],
  },
];

export const SPORT_IDS = CATALOG.map((s) => s.id);

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function poissonSample(lambda: number, rand: () => number): number {
  if (lambda <= 0) return 0;
  const L = Math.exp(-Math.min(lambda, 30));
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rand();
  } while (p > L && k < 60);
  return k - 1;
}

function expectedGoals(rd: number) {
  // rd = rating(casa) - rating(fora); vantagem de jogar em casa = +55
  const d = (rd + 55) / 900;
  return {
    lh: Math.max(0.35, 1.38 * Math.pow(10, d)),
    la: Math.max(0.3, 1.12 * Math.pow(10, -d)),
  };
}

function twoWayFor(
  cfg: SportCfg,
  home: string,
  away: string,
  rd: number,
  f: number,
  sh: number,
  sa: number,
): OddsMarket[] {
  const tw = cfg.tw!;
  const rem = Math.min(1, Math.max(0.02, f));
  const expMargin = sh - sa + tw.margin(rd) * rem;
  const expTotal = sh + sa + tw.total * rem;
  const scale = Math.sqrt(rem);
  const c = Math.floor(expTotal) + 0.5;
  const totalLines =
    tw.totalFixed ??
    [c - 2 * tw.step, c - tw.step, c, c + tw.step, c + 2 * tw.step].filter(
      (l) => l > sh + sa,
    );
  const fair = (expMargin >= 0 ? -1 : 1) * (Math.floor(Math.abs(expMargin)) + 0.5);
  const spreadLines =
    tw.spreadFixed ?? [fair - tw.sstep, fair, fair + tw.sstep].map((x) => Math.round(x * 2) / 2);
  const input: TwoWayInput = {
    home,
    away,
    expectedMargin: expMargin,
    expectedTotal: expTotal,
    marginScale: Math.max(0.3, tw.ms * scale),
    totalScale: Math.max(0.25, tw.ts * scale),
    totalLabel: tw.label,
    spreadLabel: tw.spread,
    draw: !!tw.draw,
    drawP: tw.draw ? tw.draw * Math.sqrt(rem) : undefined,
    spreadLines,
    totalLines,
  };
  return twoWayMarkets(input);
}

type Meta = { rd: number; lh: number; la: number };

function priceFor(
  cfg: SportCfg,
  ev: {
    home: string;
    away: string;
    homeScore: number;
    awayScore: number;
    status: string;
    minute: number;
    meta: Record<string, number> | null;
  },
): OddsMarket[] {
  const m = (ev.meta ?? { rd: 0, lh: 1.4, la: 1.1 }) as Meta;
  const live = ev.status === "live";
  if (cfg.kind === "football") {
    return footballMarkets({
      home: ev.home,
      away: ev.away,
      lambdaHome: m.lh,
      lambdaAway: m.la,
      scoreHome: ev.homeScore,
      scoreAway: ev.awayScore,
      remaining: live ? 1 - Math.min(ev.minute, 89) / 90 : 1,
    });
  }
  const f = live ? 1 - Math.min(ev.minute / cfg.durationMin, 0.97) : 1;
  return twoWayFor(cfg, ev.home, ev.away, m.rd, f, ev.homeScore, ev.awayScore);
}

/* ------------------------------------------------------------------ */
/* Resultado de mercados (liquidação)                                  */
/* ------------------------------------------------------------------ */
type R = "won" | "lost" | "void";
const b = (x: boolean): R => (x ? "won" : "lost");

export function evaluate(
  marketKey: string,
  selKey: string,
  hs: number,
  as: number,
): R {
  const tot = hs + as;
  if (marketKey === "ft_1x2")
    return b(selKey === (hs > as ? "home" : hs === as ? "draw" : "away"));
  if (marketKey === "moneyline") {
    if (hs === as) return "void";
    return b(selKey === (hs > as ? "home" : "away"));
  }
  if (marketKey === "double_chance") {
    if (selKey === "1x") return b(hs >= as);
    if (selKey === "12") return b(hs !== as);
    return b(as >= hs);
  }
  if (marketKey === "dnb") {
    if (hs === as) return "void";
    return b(selKey === (hs > as ? "home" : "away"));
  }
  if (marketKey === "btts") return b((hs > 0 && as > 0) === (selKey === "yes"));
  if (marketKey === "handicap_h-1") {
    const d = hs - 1 - as;
    return b(selKey === (d > 0 ? "home" : d === 0 ? "draw" : "away"));
  }
  if (marketKey === "correct_score") return b(selKey === `${hs}-${as}`);
  const line = Number(marketKey.split("_").pop());
  if (marketKey.startsWith("total_goals_") || marketKey.startsWith("total_"))
    return b((tot > line) === (selKey === "over"));
  if (marketKey.startsWith("home_goals_"))
    return b((hs > line) === (selKey === "over"));
  if (marketKey.startsWith("away_goals_"))
    return b((as > line) === (selKey === "over"));
  if (marketKey.startsWith("spread_")) {
    const d = hs + line - as;
    if (d === 0) return "void";
    return b(selKey === (d > 0 ? "home" : "away"));
  }
  return "void"; // escanteios, cartões etc. sem dados oficiais no demo
}

/* ------------------------------------------------------------------ */
/* Geração de eventos                                                  */
/* ------------------------------------------------------------------ */
async function ensureCatalog() {
  await db
    .insert(sports)
    .values(CATALOG.map((s) => ({ id: s.id, name: s.name, icon: s.icon, sortOrder: s.sort })))
    .onConflictDoNothing();
  for (const s of CATALOG) {
    await db
      .insert(leagues)
      .values(
        s.leagues.map((l, i) => ({
          sportId: s.id,
          name: l.name,
          country: l.country,
          sortOrder: i + 1,
        })),
      )
      .onConflictDoNothing();
  }
}

type NewEv = {
  cfg: SportCfg;
  league: LeagueCfg;
  startsAt: Date;
  seed: number;
};

async function createEvent(n: NewEv, leagueIdMap: Map<string, number>) {
  const { cfg, league, startsAt, seed } = n;
  const r = rng(seed);
  const pool = [...league.teams];
  const hi = Math.floor(r() * pool.length);
  const home = pool.splice(hi, 1)[0];
  const ai = Math.floor(r() * pool.length);
  const away = pool.splice(ai, 1)[0];
  const rd = home[1] - away[1];
  const exp = expectedGoals(rd);
  const meta: Meta = { rd, lh: exp.lh, la: exp.la };

  const now = Date.now();
  const elapsed = Math.floor((now - startsAt.getTime()) / 60000);
  let status: "scheduled" | "live" = "scheduled";
  let hs = 0;
  let as = 0;
  let clock: string | null = null;
  let minute = 0;
  if (elapsed >= 0) {
    status = "live";
    minute = Math.max(1, elapsed);
    const f = Math.min(1, minute / cfg.durationMin);
    if (cfg.kind === "football") {
      hs = poissonSample(exp.lh * (minute / 90), r);
      as = poissonSample(exp.la * (minute / 90), r);
      clock = `${minute}'`;
    } else if (cfg.id !== "mma") {
      const tw = cfg.tw!;
      const units = poissonSample(tw.total * f, r);
      const share = 1 / (1 + Math.exp(-tw.margin(rd) / (tw.ms * 2)));
      for (let i = 0; i < units; i++) (r() < share ? hs++ : as++);
      clock = cfg.periods!(f);
    } else {
      clock = cfg.periods!(f);
    }
  }

  const leagueId = leagueIdMap.get(`${cfg.id}:${league.name}`);
  if (!leagueId) return;
  const [ev] = await db
    .insert(events)
    .values({
      externalId: `demo-${cfg.id}-${seed}`,
      source: "demo",
      sportId: cfg.id,
      leagueId,
      home: home[0],
      away: away[0],
      startsAt,
      status,
      homeScore: hs,
      awayScore: as,
      clock,
      minute,
      meta,
    })
    .onConflictDoNothing()
    .returning();
  if (!ev) return;
  await applyPricing(ev.id, priceFor(cfg, ev));
}

async function leagueMap() {
  const rows = await db.select().from(leagues);
  return new Map(rows.map((l) => [`${l.sportId}:${l.name}`, l.id]));
}

async function generateBatch(opts: {
  fromMin: number;
  toMin: number;
  perLeague: number;
  salt: number;
}) {
  await ensureCatalog();
  const map = await leagueMap();
  const now = Date.now();
  const r = rng(opts.salt);
  let k = 0;
  for (const cfg of CATALOG) {
    for (const league of cfg.leagues) {
      const count = Math.max(1, Math.round(opts.perLeague * (league.weight ?? 1) * (0.6 + r() * 0.8)));
      for (let i = 0; i < count; i++) {
        const startMin = opts.fromMin + r() * (opts.toMin - opts.fromMin);
        // arredonda para múltiplos de 5 min
        const startsAt = new Date(Math.round((now + startMin * 60000) / 300000) * 300000);
        await createEvent(
          { cfg, league, startsAt, seed: opts.salt * 1000 + k++ },
          map,
        );
      }
    }
  }
}

async function generateLive(salt: number, count: number) {
  await ensureCatalog();
  const map = await leagueMap();
  const r = rng(salt);
  const now = Date.now();
  for (let i = 0; i < count; i++) {
    const cfg =
      i < Math.ceil(count * 0.6)
        ? CATALOG[0]
        : CATALOG[1 + Math.floor(r() * (CATALOG.length - 1))];
    const league = cfg.leagues[Math.floor(r() * cfg.leagues.length)];
    const ago = 6 + Math.floor(r() * Math.min(cfg.durationMin - 15, 70));
    await createEvent(
      {
        cfg,
        league,
        startsAt: new Date(now - ago * 60000),
        seed: salt * 1000 + 900 + i,
      },
      map,
    );
  }
}

/* ------------------------------------------------------------------ */
/* Simulação (tick)                                                    */
/* ------------------------------------------------------------------ */
const g = globalThis as typeof globalThis & {
  __pbLastTick?: number;
  __pbTicking?: boolean;
};

export async function demoTick(force = false) {
  const now = Date.now();
  if (g.__pbTicking) return;
  if (!force && g.__pbLastTick && now - g.__pbLastTick < 12_000) return;
  g.__pbTicking = true;
  const dtMin = g.__pbLastTick ? Math.min(3, (now - g.__pbLastTick) / 60000) : 0.2;
  g.__pbLastTick = now;
  try {
    // 1) catálogo / seed inicial
    const [{ n }] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(events)
      .where(eq(events.source, "demo"));
    if (n === 0) {
      const salt = Math.floor(now / 3600000) % 100000;
      await generateBatch({ fromMin: 25, toMin: 60 * 60, perLeague: 1.6, salt });
      await generateLive(salt, 8);
    }

    const cfgOf = (id: string) => CATALOG.find((c) => c.id === id)!;

    // 2) agendados -> ao vivo
    const starting = await db
      .select()
      .from(events)
      .where(
        and(
          eq(events.source, "demo"),
          eq(events.status, "scheduled"),
          lte(events.startsAt, new Date(now)),
        ),
      );
    if (starting.length) {
      await db
        .update(events)
        .set({ status: "live", minute: 1, clock: "1'", updatedAt: new Date() })
        .where(inArray(events.id, starting.map((e) => e.id)));
    }

    // 3) eventos ao vivo: avança relógio, placar e reprecifica
    const live = await db
      .select()
      .from(events)
      .where(and(eq(events.source, "demo"), eq(events.status, "live")));

    let finishedAny = false;
    for (const ev of live) {
      const cfg = cfgOf(ev.sportId);
      const meta = (ev.meta ?? { rd: 0, lh: 1.4, la: 1.1 }) as Meta;
      const elapsed = Math.floor((now - ev.startsAt.getTime()) / 60000);
      const r = rng(now ^ ev.id);

      if (elapsed >= cfg.durationMin) {
        await finishEvent(ev.id, cfg, meta, ev.homeScore, ev.awayScore, r);
        finishedAny = true;
        continue;
      }

      let hs = ev.homeScore;
      let as = ev.awayScore;
      const f = elapsed / cfg.durationMin;
      let clock: string;
      if (cfg.kind === "football") {
        const gameDt = dtMin * (90 / cfg.durationMin);
        hs += poissonSample((meta.lh / 90) * gameDt, r);
        as += poissonSample((meta.la / 90) * gameDt, r);
        clock = `${Math.min(90, Math.max(1, elapsed))}'`;
      } else {
        clock = cfg.periods!(f);
        if (cfg.id !== "mma") {
          const tw = cfg.tw!;
          const units = poissonSample((tw.total / cfg.durationMin) * dtMin, r);
          const share = 1 / (1 + Math.exp(-tw.margin(meta.rd) / (tw.ms * 2)));
          for (let i = 0; i < units; i++) (r() < share ? hs++ : as++);
        }
      }
      const updated = { ...ev, homeScore: hs, awayScore: as, minute: Math.max(1, elapsed), clock };
      await db
        .update(events)
        .set({
          homeScore: hs,
          awayScore: as,
          minute: updated.minute,
          clock,
          updatedAt: new Date(),
        })
        .where(eq(events.id, ev.id));
      await applyPricing(ev.id, priceFor(cfg, updated), { prune: true });
    }
    if (finishedAny) await settleTickets();

    // 4) reposição de eventos
    const [{ upcoming }] = await db
      .select({ upcoming: sql<number>`count(*)::int` })
      .from(events)
      .where(
        and(
          eq(events.source, "demo"),
          eq(events.status, "scheduled"),
          gt(events.startsAt, new Date(now + 20 * 3600_000)),
        ),
      );
    if (upcoming < 20) {
      const salt = Math.floor(now / 60000) % 1000000;
      await generateBatch({ fromMin: 60 * 40, toMin: 60 * 72, perLeague: 1.1, salt });
    }
    const [{ liveCount }] = await db
      .select({ liveCount: sql<number>`count(*)::int` })
      .from(events)
      .where(and(eq(events.source, "demo"), eq(events.status, "live")));
    if (liveCount < 5) {
      await generateLive(Math.floor(now / 60000) % 1000000, 4);
    }
  } finally {
    g.__pbTicking = false;
  }
}

async function finishEvent(
  id: number,
  cfg: SportCfg,
  meta: Meta,
  hs0: number,
  as0: number,
  r: () => number,
) {
  let hs = hs0;
  let as = as0;
  const drawOk = cfg.kind === "football" || !!cfg.tw?.draw;
  if (cfg.id === "mma") {
    const pHome = 1 / (1 + Math.exp(-cfg.tw!.margin(meta.rd) / cfg.tw!.ms));
    if (r() < pHome) hs = 1;
    else as = 1;
  } else if (!drawOk && hs === as) {
    if (meta.rd >= 0) hs++;
    else as++;
  }
  await db
    .update(events)
    .set({
      status: "finished",
      homeScore: hs,
      awayScore: as,
      clock: "Encerrado",
      updatedAt: new Date(),
    })
    .where(eq(events.id, id));

  const rows = await db
    .select({
      sid: selections.id,
      mkey: markets.key,
      skey: selections.key,
    })
    .from(selections)
    .innerJoin(markets, eq(markets.id, selections.marketId))
    .where(eq(markets.eventId, id));

  const groups: Record<R, number[]> = { won: [], lost: [], void: [] };
  for (const row of rows) groups[evaluate(row.mkey, row.skey, hs, as)].push(row.sid);
  for (const res of ["won", "lost", "void"] as const) {
    if (groups[res].length)
      await db
        .update(selections)
        .set({ result: res })
        .where(inArray(selections.id, groups[res]));
  }
  await db.update(markets).set({ suspended: true }).where(eq(markets.eventId, id));
}
