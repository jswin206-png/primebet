export type SelectionDTO = {
  id: number;
  key: string;
  name: string;
  odds: number;
  result: "pending" | "won" | "lost" | "void";
};

export type MarketDTO = {
  id: number;
  key: string;
  name: string;
  groupKey: string;
  suspended: boolean;
  selections: SelectionDTO[];
};

export type EventListItem = {
  id: number;
  sportId: string;
  sportName: string;
  sportIcon: string;
  leagueId: number;
  leagueName: string;
  country: string | null;
  home: string;
  away: string;
  startsAt: string;
  status: "scheduled" | "live" | "finished" | "cancelled";
  homeScore: number;
  awayScore: number;
  clock: string | null;
  marketCount: number;
  main: MarketDTO | null;
};

export type EventDetail = Omit<EventListItem, "main" | "marketCount"> & {
  markets: MarketDTO[];
};

export type SportCount = {
  id: string;
  name: string;
  icon: string;
  live: number;
  total: number;
};

export type SlipItem = {
  selectionId: number;
  eventId: number;
  eventName: string;
  marketName: string;
  selectionName: string;
  odds: number;
  isLive: boolean;
  closed?: boolean;
  dir?: "up" | "down";
};

export type SessionUser = {
  id: number;
  username: string;
  name: string;
  role: "owner" | "manager" | "cambista" | "customer";
  balance: number;
};

export type TicketDTO = {
  id: number;
  code: string;
  mode: string;
  stake: number;
  totalOdds: number;
  potentialReturn: number;
  status: "pending" | "won" | "lost" | "void";
  createdAt: string;
  validatedAt: string | null;
  validatedBy?: string;
  settledAt: string | null;
  awaitingValidation: boolean;
  selections: {
    eventName: string;
    marketName: string;
    selectionName: string;
    odds: number;
    result: "pending" | "won" | "lost" | "void";
    isLive: boolean;
  }[];
};
