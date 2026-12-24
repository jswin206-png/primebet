CREATE TYPE "public"."event_status" AS ENUM('scheduled', 'live', 'finished', 'cancelled');
CREATE TYPE "public"."selection_result" AS ENUM('pending', 'won', 'lost', 'void');
CREATE TYPE "public"."ticket_status" AS ENUM('pending', 'won', 'lost', 'void');
CREATE TYPE "public"."tx_type" AS ENUM('deposit', 'withdraw', 'bet', 'win', 'refund', 'commission', 'adjustment');
CREATE TYPE "public"."user_role" AS ENUM('owner', 'manager', 'cambista', 'customer');
CREATE TABLE "events" (
	"id" serial PRIMARY KEY NOT NULL,
	"external_id" text NOT NULL,
	"source" text DEFAULT 'script' NOT NULL,
	"sport_id" text NOT NULL,
	"league_id" integer NOT NULL,
	"home" text NOT NULL,
	"away" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"status" "event_status" DEFAULT 'scheduled' NOT NULL,
	"home_score" integer DEFAULT 0 NOT NULL,
	"away_score" integer DEFAULT 0 NOT NULL,
	"clock" text,
	"minute" integer DEFAULT 0 NOT NULL,
	"meta" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "leagues" (
	"id" serial PRIMARY KEY NOT NULL,
	"sport_id" text NOT NULL,
	"name" text NOT NULL,
	"country" text,
	"sort_order" integer DEFAULT 100 NOT NULL
);

CREATE TABLE "markets" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_id" integer NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"group_key" text DEFAULT 'main' NOT NULL,
	"sort_order" integer DEFAULT 100 NOT NULL,
	"suspended" boolean DEFAULT false NOT NULL
);

CREATE TABLE "odds_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"selection_id" integer NOT NULL,
	"odds" numeric(9, 2) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "selections" (
	"id" serial PRIMARY KEY NOT NULL,
	"market_id" integer NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"odds" numeric(9, 2) NOT NULL,
	"base_odds" numeric(9, 2) NOT NULL,
	"total_staked" numeric(14, 2) DEFAULT '0' NOT NULL,
	"result" "selection_result" DEFAULT 'pending' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "sports" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"icon" text DEFAULT '🏆' NOT NULL,
	"sort_order" integer DEFAULT 100 NOT NULL
);

CREATE TABLE "ticket_selections" (
	"id" serial PRIMARY KEY NOT NULL,
	"ticket_id" integer NOT NULL,
	"selection_id" integer,
	"event_id" integer,
	"event_name" text NOT NULL,
	"market_name" text NOT NULL,
	"selection_name" text NOT NULL,
	"odds" numeric(9, 2) NOT NULL,
	"is_live" boolean DEFAULT false NOT NULL,
	"result" "selection_result" DEFAULT 'pending' NOT NULL
);

CREATE TABLE "tickets" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"user_id" integer,
	"channel" text DEFAULT 'web' NOT NULL,
	"mode" text DEFAULT 'multiple' NOT NULL,
	"stake" numeric(14, 2) NOT NULL,
	"total_odds" numeric(12, 2) NOT NULL,
	"potential_return" numeric(14, 2) NOT NULL,
	"status" "ticket_status" DEFAULT 'pending' NOT NULL,
	"paid_out" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"validated_by" integer,
	"validated_at" timestamp with time zone,
	"settled_at" timestamp with time zone
);

CREATE TABLE "transactions" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"type" "tx_type" NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"balance_after" numeric(14, 2) NOT NULL,
	"ticket_id" integer,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"username" text NOT NULL,
	"name" text NOT NULL,
	"phone" text,
	"password_hash" text NOT NULL,
	"role" "user_role" DEFAULT 'customer' NOT NULL,
	"parent_id" integer,
	"commission_pct" numeric(5, 2) DEFAULT '0' NOT NULL,
	"balance" numeric(14, 2) DEFAULT '0' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_login_at" timestamp with time zone
);

ALTER TABLE "events" ADD CONSTRAINT "events_sport_id_sports_id_fk" FOREIGN KEY ("sport_id") REFERENCES "public"."sports"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "events" ADD CONSTRAINT "events_league_id_leagues_id_fk" FOREIGN KEY ("league_id") REFERENCES "public"."leagues"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "leagues" ADD CONSTRAINT "leagues_sport_id_sports_id_fk" FOREIGN KEY ("sport_id") REFERENCES "public"."sports"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "markets" ADD CONSTRAINT "markets_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "odds_history" ADD CONSTRAINT "odds_history_selection_id_selections_id_fk" FOREIGN KEY ("selection_id") REFERENCES "public"."selections"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "selections" ADD CONSTRAINT "selections_market_id_markets_id_fk" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "ticket_selections" ADD CONSTRAINT "ticket_selections_ticket_id_tickets_id_fk" FOREIGN KEY ("ticket_id") REFERENCES "public"."tickets"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "ticket_selections" ADD CONSTRAINT "ticket_selections_selection_id_selections_id_fk" FOREIGN KEY ("selection_id") REFERENCES "public"."selections"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_validated_by_users_id_fk" FOREIGN KEY ("validated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_ticket_id_tickets_id_fk" FOREIGN KEY ("ticket_id") REFERENCES "public"."tickets"("id") ON DELETE set null ON UPDATE no action;
CREATE UNIQUE INDEX "events_external_uq" ON "events" USING btree ("external_id");
CREATE INDEX "events_status_start_idx" ON "events" USING btree ("status","starts_at");
CREATE INDEX "events_sport_idx" ON "events" USING btree ("sport_id");
CREATE UNIQUE INDEX "leagues_sport_name_uq" ON "leagues" USING btree ("sport_id","name");
CREATE UNIQUE INDEX "markets_event_key_uq" ON "markets" USING btree ("event_id","key");
CREATE INDEX "odds_history_created_idx" ON "odds_history" USING btree ("created_at");
CREATE UNIQUE INDEX "selections_market_key_uq" ON "selections" USING btree ("market_id","key");
CREATE INDEX "sessions_user_idx" ON "sessions" USING btree ("user_id");
CREATE INDEX "ticket_sel_ticket_idx" ON "ticket_selections" USING btree ("ticket_id");
CREATE INDEX "ticket_sel_selection_idx" ON "ticket_selections" USING btree ("selection_id");
CREATE UNIQUE INDEX "tickets_code_uq" ON "tickets" USING btree ("code");
CREATE INDEX "tickets_user_idx" ON "tickets" USING btree ("user_id");
CREATE INDEX "tickets_created_idx" ON "tickets" USING btree ("created_at");
CREATE INDEX "tx_user_idx" ON "transactions" USING btree ("user_id");
CREATE INDEX "tx_created_idx" ON "transactions" USING btree ("created_at");
CREATE UNIQUE INDEX "users_username_uq" ON "users" USING btree ("username");
