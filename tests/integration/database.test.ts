import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { PGlite, type Transaction } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let db: PGlite;
const migrations = new URL("../../supabase/migrations/", import.meta.url);

beforeAll(async () => {
  db = new PGlite();
  // Supply only Supabase's Auth boundary. Apply the shipped migrations without editing them.
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
    $$;
    grant usage on schema auth to authenticated;
  `);
  for (const file of (await readdir(migrations)).filter((file) => file.endsWith(".sql")).sort()) {
    await db.exec(await readFile(new URL(file, migrations), "utf8"));
  }
  await db.exec(await readFile(new URL("../../supabase/seed.sql", import.meta.url), "utf8"));
});

afterAll(async () => {
  await db?.close();
});

async function identity(metadata = {}) {
  const id = randomUUID();
  await db.query("insert into auth.users(id, raw_user_meta_data) values ($1, $2)", [
    id,
    JSON.stringify(metadata),
  ]);
  return id;
}

function asUser<T>(id: string, run: (tx: Transaction) => Promise<T>) {
  return db.transaction(async (tx) => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [id]);
    return run(tx);
  });
}

async function account(tx: Transaction, name: string, currency = "UZS", opening = 0) {
  const { rows } = await tx.query<{ id: string }>(
    "insert into accounts(name, kind, currency, opening_balance_minor) values ($1, 'cash', $2, $3) returning id",
    [name, currency, opening],
  );
  return rows[0].id;
}

async function category(tx: Transaction, defaultKey: string) {
  const { rows } = await tx.query<{ id: string }>(
    "select id from categories where default_key = $1",
    [defaultKey],
  );
  return rows[0].id;
}

async function balance(tx: Transaction, id: string) {
  const { rows } = await tx.query<{ balance_minor: string }>(
    "select balance_minor from account_balances where id = $1",
    [id],
  );
  return rows[0].balance_minor;
}

const runAutomation = (today: string) =>
  db.transaction(async (tx) => {
    await tx.exec("set local role service_role");
    const { rows } = await tx.query<{ generated: number }>(
      "select (public.run_finora_automation($1) ->> 'generated')::int as generated",
      [today],
    );
    return rows[0].generated;
  });

describe("Finora PostgreSQL migrations", () => {
  it("initializes a verified identity's private profile and default categories", async () => {
    const owner = await identity({ display_name: "Ali", locale: "ru" });
    await identity({ display_name: "Other user", locale: "invalid" });
    await asUser(owner, async (tx) => {
      expect(
        (await tx.query("select id, display_name, locale, base_currency from profiles")).rows,
      ).toEqual([{ id: owner, display_name: "Ali", locale: "ru", base_currency: "UZS" }]);
      expect((await tx.query("select count(*)::int as count from categories")).rows).toEqual([
        { count: 14 },
      ]);
      expect((await tx.query("select * from accounts")).rows).toEqual([]);
    });
    await expect(
      db.transaction(async (tx) => {
        await tx.exec("set local role anon");
        await tx.query("select id from profiles");
      }),
    ).rejects.toMatchObject({ code: "42501" });
  });

  it("applies transaction creation, edit and deletion to balances and historic cutoffs", async () => {
    await asUser(await identity(), async (tx) => {
      const wallet = await account(tx, "Wallet", "UZS", 10_000);
      await tx.query(
        `insert into transactions(kind, account_id, currency, amount_minor, description, occurred_on)
        values ('income', $1, 'UZS', 3000, 'Income', '2025-01-10')`,
        [wallet],
      );
      const expense = await tx.query<{ id: string }>(
        `insert into transactions(kind, account_id, currency, amount_minor, description, occurred_on)
        values ('expense', $1, 'UZS', 2000, 'Expense', '2025-01-11') returning id`,
        [wallet],
      );
      expect(await balance(tx, wallet)).toBe("11000");
      expect(
        (
          await tx.query(
            "select balance_minor from account_balances_before('2025-01-11') where id = $1",
            [wallet],
          )
        ).rows,
      ).toEqual([{ balance_minor: "13000" }]);
      await tx.query("update transactions set amount_minor = 5000 where id = $1", [
        expense.rows[0].id,
      ]);
      expect(await balance(tx, wallet)).toBe("8000");
      await tx.query("delete from transactions where id = $1", [expense.rows[0].id]);
      expect(await balance(tx, wallet)).toBe("13000");
      expect(
        (
          await tx.query("select action from audit_logs where entity_id = $1 order by action", [
            expense.rows[0].id,
          ])
        ).rows,
      ).toEqual([{ action: "delete" }, { action: "insert" }, { action: "update" }]);
    });
  });

  it("makes both transfer postings atomic and preserves actual cross-currency exchange metadata", async () => {
    const owner = await identity();
    const ids = await asUser(owner, async (tx) => ({
      source: await account(tx, "Wallet", "UZS", 10_000),
      local: await account(tx, "Cash", "UZS", 2_000),
      foreign: await account(tx, "Dollars", "USD", 100),
    }));
    const transfer = `insert into transactions(kind, account_id, destination_account_id, currency, destination_currency,
      amount_minor, destination_amount_minor, description, occurred_on)
      values ('transfer', $1, $2, 'UZS', $3, 2000, 25, 'Move money', '2025-01-10') returning id`;
    await expect(
      asUser(owner, (tx) => tx.query(transfer, [ids.source, ids.local, "UZS"])),
    ).rejects.toMatchObject({ code: "23514" });
    await asUser(owner, async (tx) => {
      expect(await balance(tx, ids.source)).toBe("10000");
      expect(await balance(tx, ids.local)).toBe("2000");
      expect((await tx.query("select id from transfers")).rows).toEqual([]);
      const { rows } = await tx.query<{ id: string }>(transfer, [ids.source, ids.foreign, "USD"]);
      expect(await balance(tx, ids.source)).toBe("8000");
      expect(await balance(tx, ids.foreign)).toBe("125");
      expect(
        (await tx.query("select exchange_rate::text, rate_source from transfers")).rows,
      ).toEqual([{ exchange_rate: "0.012500000000000000", rate_source: "transfer" }]);
      await tx.query("delete from transactions where id = $1", [rows[0].id]);
      expect(await balance(tx, ids.source)).toBe("10000");
      expect(await balance(tx, ids.foreign)).toBe("100");
      expect((await tx.query("select id from transfers")).rows).toEqual([]);
    });
  });

  it("rejects cross-owner reads and writes even for a known account ID", async () => {
    const first = await identity();
    const second = await identity();
    const privateWallet = await asUser(first, (tx) => account(tx, "Private ledger", "USD", 500));
    await asUser(second, async (tx) => {
      expect(
        (await tx.query("select * from account_balances where id = $1", [privateWallet])).rows,
      ).toEqual([]);
      expect((await tx.query("select * from account_balances_before('2025-02-01')")).rows).toEqual(
        [],
      );
      expect(
        (
          await tx.query("update accounts set name = 'Other' where id = $1 returning id", [
            privateWallet,
          ])
        ).rows,
      ).toEqual([]);
      expect((await tx.query("select * from notifications")).rows).toEqual([]);
    });
    await expect(
      asUser(second, (tx) =>
        tx.query(
          `insert into transactions(kind, account_id, currency, amount_minor, description, occurred_on)
      values ('income', $1, 'USD', 100, 'Wrong wallet', '2025-01-10')`,
          [privateWallet],
        ),
      ),
    ).rejects.toMatchObject({ code: "23503" });
    await expect(
      asUser(second, (tx) =>
        tx.query(
          "insert into accounts(user_id,name,kind,currency) values ($1,'Forged owner','cash','UZS')",
          [first],
        ),
      ),
    ).rejects.toMatchObject({ code: "42501" });
    await asUser(first, async (tx) => {
      expect(await balance(tx, privateWallet)).toBe("500");
    });
  });

  it("rejects dates outside the supported reporting calendar at the data boundary", async () => {
    const owner = await identity();
    const wallet = await asUser(owner, (tx) => account(tx, "Date validation"));
    const insert = `insert into transactions(kind, account_id, currency, amount_minor, description, occurred_on)
      values ('income', $1, 'UZS', 100, 'Invalid date', '10000-01-01')`;
    await expect(asUser(owner, (tx) => tx.query(insert, [wallet]))).rejects.toMatchObject({
      code: "23514",
      constraint: "transactions_supported_date",
    });
    await asUser(owner, async (tx) => expect(await balance(tx, wallet)).toBe("0"));
  });

  it("deduplicates imports and keeps aggregates wider than safe JSON integers exact", async () => {
    await asUser(await identity(), async (tx) => {
      const wallet = await account(tx, "Imports");
      const importRows = `insert into transactions(kind, account_id, currency, amount_minor, description, occurred_on, import_key)
        select 'income', $1, 'UZS', 100000000000000, 'CSV row', '2025-01-10'::date, lpad(row_id::text, 64, '0')
        from generate_series(1, 100) row_id on conflict (user_id, import_key) do nothing`;
      await tx.query(importRows, [wallet]);
      await tx.query(importRows, [wallet]);
      expect(await balance(tx, wallet)).toBe("10000000000000000");
      const { rows } = await tx.query("select count(*)::int as count from transactions");
      expect(rows).toEqual([{ count: 100 }]);
    });
  });

  it("converts budget expenses per entry and preserves historical quotes when edited", async () => {
    const owner = await identity();
    await asUser(owner, async (tx) => {
      const dollars = await account(tx, "Dollars", "USD");
      const cash = await account(tx, "Cash");
      const food = await category(tx, "food");
      await tx.exec(
        "insert into exchange_rates(base_currency,quote_currency,rate,observed_at) values ('USD','UZS',0.15,'2025-01-02T00:00:00Z')",
      );
      await tx.query(
        `insert into transactions(kind, account_id, category_id, currency, amount_minor, description, occurred_on)
        values ('expense',$1,$3,'USD',30,'Old quote 1','2025-01-15'),
        ('expense',$1,$3,'USD',30,'Old quote 2','2025-01-15'),
        ('expense',$1,$3,'USD',5,'Missing quote','2025-01-01'),
        ('expense',$2,$3,'UZS',20,'Native amount','2025-01-15')`,
        [dollars, cash, food],
      );
      await tx.query(
        "insert into budgets(category_id,month,currency,limit_minor) values ($1,'2025-01-01','UZS',100)",
        [food],
      );
      const status = () =>
        tx.query(
          "select spent_minor, unconverted_count::int, stale_rate_count::int from budget_status",
        );
      expect((await status()).rows).toEqual([
        { spent_minor: "30", unconverted_count: 1, stale_rate_count: 2 },
      ]);
      await tx.exec(`insert into exchange_rates(base_currency,quote_currency,rate,observed_at) values
        ('USD','UZS',1,'2025-01-01T00:00:00Z'), ('USD','UZS',2,'2025-01-15T00:00:00Z');
        update transactions set amount_minor = 50, occurred_on = '2025-01-15' where description = 'Old quote 1';`);
      expect((await status()).rows).toEqual([
        { spent_minor: "38", unconverted_count: 0, stale_rate_count: 2 },
      ]);
    });
    await expect(
      asUser(owner, async (tx) =>
        tx.query(
          "insert into budgets(category_id,month,currency,limit_minor) values ($1,'2025-01-01','USD',100)",
          [await category(tx, "food")],
        ),
      ),
    ).rejects.toMatchObject({ code: "23505" });
  });

  it("accepts official FX quotes idempotently through the restricted service RPC", async () => {
    const owner = await identity();
    const quotes = JSON.stringify([
      {
        base_currency: "USD",
        rate: "12000.250000000000000001",
        observed_at: "2025-01-01T00:00:00Z",
      },
    ]);
    const sql = "select public.store_cbu_exchange_rates($1,$2) as written";
    await expect(asUser(owner, (tx) => tx.query(sql, [owner, quotes]))).rejects.toMatchObject({
      code: "42501",
    });
    await expect(
      asUser(owner, (tx) =>
        tx.query(`insert into exchange_rates(base_currency,quote_currency,rate,source,observed_at)
      values ('USD','UZS',12000,'cbu','2025-01-02T00:00:00Z')`),
      ),
    ).rejects.toMatchObject({ code: "42501" });
    await db.transaction(async (tx) => {
      await tx.exec("set local role service_role");
      expect((await tx.query(sql, [owner, quotes])).rows).toEqual([{ written: 1 }]);
      expect((await tx.query(sql, [owner, quotes])).rows).toEqual([{ written: 0 }]);
    });
    await asUser(owner, async (tx) => {
      expect((await tx.query("select rate::text, source from exchange_rates")).rows).toEqual([
        { rate: "12000.250000000000000001", source: "cbu" },
      ]);
    });
  });

  it("tracks goal allocations independently of account balances and rejects over-withdrawals", async () => {
    const owner = await identity();
    const { wallet, goal } = await asUser(owner, async (tx) => ({
      wallet: await account(tx, "Cash", "UZS", 1000),
      goal: (
        await tx.query<{ id: string }>(
          "insert into savings_goals(name,target_minor,currency) values ('Travel',500,'UZS') returning id",
        )
      ).rows[0].id,
    }));
    const write = `insert into savings_contributions(goal_id,kind,amount_minor,occurred_on) values ($1,$2,$3,'2025-01-15')`;
    await asUser(owner, async (tx) => {
      await tx.query(write, [goal, "contribution", 300]);
      await tx.query(write, [goal, "withdrawal", 50]);
      expect(
        (await tx.query("select saved_minor from savings_goal_balances where id = $1", [goal]))
          .rows,
      ).toEqual([{ saved_minor: "250" }]);
      expect(await balance(tx, wallet)).toBe("1000");
    });
    await expect(
      asUser(owner, (tx) => tx.query(write, [goal, "withdrawal", 251])),
    ).rejects.toMatchObject({ message: "insufficient_savings" });
    await asUser(owner, async (tx) => {
      await tx.query("update savings_goals set archived_at = now() where id = $1", [goal]);
    });
    await expect(
      asUser(owner, (tx) => tx.query(write, [goal, "contribution", 10])),
    ).rejects.toMatchObject({ message: "archived_goal" });
  });

  it("anchors monthly occurrences, restricts who can generate them, and survives job retries", async () => {
    const owner = await identity();
    const { rule, wallet } = await asUser(owner, async (tx) => {
      const wallet = await account(tx, "Salary wallet");
      const { rows } = await tx.query<{ id: string; next_on: string }>(
        `insert into recurring_rules(kind,account_id,currency,amount_minor,description,cadence,starts_on)
        values ('income',$1,'UZS',100,'Payday','monthly','2025-01-31') returning id,next_on::text`,
        [wallet],
      );
      expect(rows[0].next_on).toBe("2025-01-31");
      return { wallet, rule: rows[0].id };
    });
    await expect(
      asUser(owner, (tx) => tx.query("select public.run_finora_automation('2025-03-31')")),
    ).rejects.toMatchObject({ code: "42501" });
    expect(await runAutomation("2025-03-31")).toBe(3);
    expect(await runAutomation("2025-03-31")).toBe(0);
    await asUser(owner, async (tx) => {
      const { rows } = await tx.query<{ occurred_on: string; transaction_id: string }>(
        "select occurred_on::text,transaction_id from recurring_occurrences where rule_id = $1 order by occurred_on",
        [rule],
      );
      expect(rows.map((row) => row.occurred_on)).toEqual([
        "2025-01-31",
        "2025-02-28",
        "2025-03-31",
      ]);
      expect(await balance(tx, wallet)).toBe("300");
      await tx.query("delete from transactions where id = $1", [rows[0].transaction_id]);
      expect(await balance(tx, wallet)).toBe("200");
      await tx.query("update accounts set archived_at = now() where id = $1", [wallet]);
      expect(
        (await tx.query("select paused,next_on::text from recurring_rules where id = $1", [rule]))
          .rows,
      ).toEqual([{ paused: true, next_on: "2025-04-30" }]);
    });
    expect(await runAutomation("2025-04-30")).toBe(0);
    await expect(
      asUser(owner, (tx) =>
        tx.query("update recurring_rules set paused = false where id = $1", [rule]),
      ),
    ).rejects.toMatchObject({ message: "archived_account" });
  });

  it("provides durable budget and goal alerts and honors notification preferences", async () => {
    await asUser(await identity(), async (tx) => {
      const cash = await account(tx, "Wallet");
      const food = await category(tx, "food");
      const { rows: budgets } = await tx.query<{ id: string }>(
        `insert into budgets(category_id,month,currency,limit_minor,warning_percent)
        values ($1,date_trunc('month',now() at time zone 'Asia/Samarkand')::date,'UZS',1000,80) returning id`,
        [food],
      );
      await tx.query(
        `insert into transactions(kind,account_id,category_id,currency,amount_minor,description,occurred_on)
        values ('expense',$1,$2,'UZS',400,'Groceries',(now() at time zone 'Asia/Samarkand')::date),
        ('expense',$1,$2,'UZS',450,'Food',(now() at time zone 'Asia/Samarkand')::date)`,
        [cash, food],
      );
      const { rows: warnings } = await tx.query<{ id: string; percent: string }>(
        "select id, payload->>'percent' as percent from notifications where type = 'budget_threshold'",
      );
      expect(warnings).toHaveLength(1);
      expect(Number(warnings[0].percent)).toBe(85);
      await tx.query("update notifications set read_at = now() where id = $1", [warnings[0].id]);
      expect(
        (
          await tx.query("select id from notifications where id = $1 and read_at is not null", [
            warnings[0].id,
          ])
        ).rows,
      ).toHaveLength(1);
      await tx.query("delete from notifications where id = $1", [warnings[0].id]);
      await tx.query("update budgets set warning_percent = 81 where id = $1", [budgets[0].id]);
      expect(
        (await tx.query("select id from notifications where type = 'budget_threshold'")).rows,
      ).toEqual([]);
      await tx.query("update budgets set limit_minor = 800 where id = $1", [budgets[0].id]);
      expect(
        (await tx.query("select id from notifications where type = 'budget_exceeded'")).rows,
      ).toHaveLength(1);
      const { rows: goals } = await tx.query<{ id: string }>(
        "insert into savings_goals(name,target_minor,currency) values ('School',1000,'UZS') returning id",
      );
      await tx.query(
        "insert into savings_contributions(goal_id,kind,amount_minor,occurred_on) values ($1,'contribution',500,'2025-01-15')",
        [goals[0].id],
      );
      expect(
        (await tx.query("select id from notifications where type = 'goal_completed'")).rows,
      ).toEqual([]);
      await tx.query("update savings_goals set target_minor = 500 where id = $1", [goals[0].id]);
      expect(
        (await tx.query("select id from notifications where type = 'goal_completed'")).rows,
      ).toHaveLength(1);
      await tx.exec(
        "update profiles set notification_preferences = notification_preferences || '{\"account\":false}'::jsonb",
      );
      await account(tx, "Quiet account");
      expect(
        (await tx.query("select id from notifications where type = 'account_event'")).rows,
      ).toHaveLength(1);
    });
  });
});
