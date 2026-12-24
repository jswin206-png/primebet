import {
  boolean,
  jsonb,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ */
/* Enums                                                               */
/* ------------------------------------------------------------------ */
export const userRole = pgEnum("user_role", [
  "owner",
  "manager",
  "cambista",
  "customer",
]);
export const eventStatus = pgEnum("event_status", [
  "scheduled",
  "live",
  "finished",
  "cancelled",
]);
export const selectionResult = pgEnum("selection_result", [
  "pending",
  "won",
  "lost",
  "void",
]);
export const ticketStatus = pgEnum("ticket_status", [
  "pending",
  "won",
  "lost",
  "void",
]);
export const txType = pgEnum("tx_type", [
  "deposit",
  "withdraw",
  "bet",
  "win",
  "refund",
  "commission",
  "adjustment",
]);

/* ------------------------------------------------------------------ */
/* Usuários (dono, gerente, cambista, cliente)                         */
/* Senhas são sempre armazenadas como hash (scrypt) – nunca em texto.  */
/* ------------------------------------------------------------------ */
export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    username: text("username").notNull(),
    name: text("name").notNull(),
    phone: text("phone"),
    passwordHash: text("password_hash").notNull(),
    role: userRole("role").notNull().default("customer"),
    parentId: integer("parent_id"), // gerente -> cambista
    commissionPct: numeric("commission_pct", { precision: 5, scale: 2 })
      .notNull()
      .default("0"),
    balance: numeric("balance", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("users_username_uq").on(t.username)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(), // sha256 do token
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/* ------------------------------------------------------------------ */
/* Catálogo esportivo                                                  */
/* ------------------------------------------------------------------ */
export const sports = pgTable("sports", {
  id: text("id").primaryKey(), // slug: futebol, basquete...
  name: text("name").notNull(),
  icon: text("icon").notNull().default("🏆"),
  sortOrder: integer("sort_order").notNull().default(100),
});

export const leagues = pgTable(
  "leagues",
  {
    id: serial("id").primaryKey(),
    sportId: text("sport_id")
      .notNull()
      .references(() => sports.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    country: text("country"),
    sortOrder: integer("sort_order").notNull().default(100),
  },
  (t) => [uniqueIndex("leagues_sport_name_uq").on(t.sportId, t.name)],
);

export const events = pgTable(
  "events",
  {
    id: serial("id").primaryKey(),
    externalId: text("external_id").notNull(), // id vindo do Apps Script / fonte
    source: text("source").notNull().default("script"), // script | demo
    sportId: text("sport_id")
      .notNull()
      .references(() => sports.id, { onDelete: "cascade" }),
    leagueId: integer("league_id")
      .notNull()
      .references(() => leagues.id, { onDelete: "cascade" }),
    home: text("home").notNull(),
    away: text("away").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    status: eventStatus("status").notNull().default("scheduled"),
    homeScore: integer("home_score").notNull().default(0),
    awayScore: integer("away_score").notNull().default(0),
    clock: text("clock"), // ex: 63' / 2º Quarto
    minute: integer("minute").notNull().default(0),
    meta: jsonb("meta").$type<Record<string, number>>(), // parâmetros do modelo (demo)
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("events_external_uq").on(t.externalId),
    index("events_status_start_idx").on(t.status, t.startsAt),
    index("events_sport_idx").on(t.sportId),
  ],
);

export const markets = pgTable(
  "markets",
  {
    id: serial("id").primaryKey(),
    eventId: integer("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    key: text("key").notNull(), // ft_1x2, total_goals_2.5 ...
    name: text("name").notNull(),
    groupKey: text("group_key").notNull().default("main"),
    sortOrder: integer("sort_order").notNull().default(100),
    suspended: boolean("suspended").notNull().default(false),
  },
  (t) => [uniqueIndex("markets_event_key_uq").on(t.eventId, t.key)],
);

export const selections = pgTable(
  "selections",
  {
    id: serial("id").primaryKey(),
    marketId: integer("market_id")
      .notNull()
      .references(() => markets.id, { onDelete: "cascade" }),
    key: text("key").notNull(), // home, draw, away, over, under, yes, no, 2-1...
    name: text("name").notNull(),
    odds: numeric("odds", { precision: 9, scale: 2 }).notNull(), // odd pública (ajustada pelo fluxo de apostas)
    baseOdds: numeric("base_odds", { precision: 9, scale: 2 }).notNull(), // odd enviada pelo script
    totalStaked: numeric("total_staked", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    result: selectionResult("result").notNull().default("pending"),
    sortOrder: integer("sort_order").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("selections_market_key_uq").on(t.marketId, t.key)],
);

export const oddsHistory = pgTable(
  "odds_history",
  {
    id: serial("id").primaryKey(),
    selectionId: integer("selection_id")
      .notNull()
      .references(() => selections.id, { onDelete: "cascade" }),
    odds: numeric("odds", { precision: 9, scale: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("odds_history_created_idx").on(t.createdAt)],
);

/* ------------------------------------------------------------------ */
/* Bilhetes                                                            */
/* ------------------------------------------------------------------ */
export const tickets = pgTable(
  "tickets",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull(),
    userId: integer("user_id").references(() => users.id, {
      onDelete: "set null",
    }), // quem apostou (cliente ou cambista)
    channel: text("channel").notNull().default("web"), // web | cambista
    mode: text("mode").notNull().default("multiple"), // single | multiple
    stake: numeric("stake", { precision: 14, scale: 2 }).notNull(),
    totalOdds: numeric("total_odds", { precision: 12, scale: 2 }).notNull(),
    potentialReturn: numeric("potential_return", { precision: 14, scale: 2 })
      .notNull(),
    status: ticketStatus("status").notNull().default("pending"),
    paidOut: boolean("paid_out").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    validatedBy: integer("validated_by").references(() => users.id, {
      onDelete: "set null",
    }), // usuário que validou/pagou
    validatedAt: timestamp("validated_at", { withTimezone: true }),
    settledAt: timestamp("settled_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("tickets_code_uq").on(t.code),
    index("tickets_user_idx").on(t.userId),
    index("tickets_created_idx").on(t.createdAt),
  ],
);

export const ticketSelections = pgTable(
  "ticket_selections",
  {
    id: serial("id").primaryKey(),
    ticketId: integer("ticket_id")
      .notNull()
      .references(() => tickets.id, { onDelete: "cascade" }),
    selectionId: integer("selection_id").references(() => selections.id, {
      onDelete: "set null",
    }),
    eventId: integer("event_id"),
    eventName: text("event_name").notNull(),
    marketName: text("market_name").notNull(),
    selectionName: text("selection_name").notNull(),
    odds: numeric("odds", { precision: 9, scale: 2 }).notNull(), // odd travada na hora da aposta
    isLive: boolean("is_live").notNull().default(false),
    result: selectionResult("result").notNull().default("pending"),
  },
  (t) => [
    index("ticket_sel_ticket_idx").on(t.ticketId),
    index("ticket_sel_selection_idx").on(t.selectionId),
  ],
);

/* ------------------------------------------------------------------ */
/* Financeiro                                                          */
/* ------------------------------------------------------------------ */
export const transactions = pgTable(
  "transactions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: txType("type").notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(), // + entrada / - saída
    balanceAfter: numeric("balance_after", { precision: 14, scale: 2 }).notNull(),
    ticketId: integer("ticket_id").references(() => tickets.id, {
      onDelete: "set null",
    }),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("tx_user_idx").on(t.userId),
    index("tx_created_idx").on(t.createdAt),
  ],
);

export type User = typeof users.$inferSelect;
