import {
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  CreditCard,
  Landmark,
  PiggyBank,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { AccountEditor, ArchiveAccount } from "@/features/finance/account-controls";
import { getAccountBalances } from "@/features/finance/data";
import { money } from "@/features/finance/format";
import { fin } from "@/features/finance/messages";
import { currencies, type AccountBalance, type Currency } from "@/features/finance/model";
import { tr, type Locale } from "@/i18n/locales";
import { getWorkspace } from "@/lib/supabase/server";

const accountIcons = {
  cash: Banknote,
  bank: Landmark,
  debit_card: CreditCard,
  savings: PiggyBank,
  other: Wallet,
};

function AccountCard({
  account,
  locale,
  baseCurrency,
  canTransfer,
}: {
  account: AccountBalance;
  locale: Locale;
  baseCurrency: Currency;
  canTransfer: boolean;
}) {
  const Icon = accountIcons[account.kind];
  return (
    <article className="panel grid content-start gap-5">
      <header className="flex min-w-0 items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary">
          <Icon size={20} aria-hidden="true" />
        </span>
        <div className="min-w-0 grow">
          <h3 className="section-title wrap-anywhere">{account.name}</h3>
          <p className="muted mt-0.5 text-sm">{fin(locale, account.kind)}</p>
        </div>
        {account.archived_at ? (
          <span className="pill">{fin(locale, "archived")}</span>
        ) : (
          <div className="-me-1 -mt-1 flex shrink-0">
            <AccountEditor locale={locale} baseCurrency={baseCurrency} account={account} />
            <ArchiveAccount locale={locale} account={account} />
          </div>
        )}
      </header>
      <div className="border-b border-border pb-4">
        <p className="muted mb-1 text-xs font-medium">
          {tr(locale, "Balance", "Qoldiq", "Баланс")}
        </p>
        <p className="wrap-anywhere text-2xl font-semibold tracking-tight tabular-nums">
          {money(locale, account.balance_minor, account.currency)}
        </p>
      </div>
      <footer className="-mt-1 flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" asChild size="sm">
          <Link href={`/transactions?account=${account.id}`}>
            {tr(locale, "View history", "Tarixni ko‘rish", "История операций")}
            <ArrowUpRight aria-hidden="true" size={15} />
          </Link>
        </Button>
        {canTransfer && !account.archived_at && (
          <Button variant="outline" asChild size="sm">
            <Link href={`/transactions?new=transfer&account=${account.id}`}>
              <ArrowLeftRight aria-hidden="true" size={15} />
              {fin(locale, "transfer")}
            </Link>
          </Button>
        )}
      </footer>
    </article>
  );
}

export default async function AccountsPage() {
  const { supabase, user, profile, locale } = await getWorkspace();
  const accounts = await getAccountBalances(supabase, user.id);
  const active = accounts.filter((account) => !account.archived_at);
  const archived = accounts.filter((account) => account.archived_at);
  const totals = currencies
    .map((currency) => ({
      currency,
      list: active.filter((account) => account.currency === currency),
    }))
    .filter(({ list }) => list.length);
  const canTransfer = active.length > 1;
  return (
    <>
      <PageHeader
        title={tr(locale, "Accounts", "Hisoblar", "Счета")}
        description={tr(
          locale,
          "Track balances and move money between your financial accounts.",
          "Qoldiqlarni kuzating va moliyaviy hisoblaringiz orasida pul o‘tkazing.",
          "Следите за балансами и переводите деньги между своими счетами.",
        )}
        actions={<AccountEditor locale={locale} baseCurrency={profile.base_currency} />}
      />
      <div className="grid gap-6">
        {!active.length && (
          <div className="panel">
            <EmptyState
              icon={Wallet}
              title={tr(locale, "No active accounts", "Faol hisoblar yo‘q", "Нет активных счетов")}
              description={tr(
                locale,
                "Add a cash, bank, or savings account to start tracking your money.",
                "Mablag‘laringizni kuzatish uchun naqd pul, bank yoki jamg‘arma hisobini qo‘shing.",
                "Добавьте наличные, банковский или сберегательный счёт для учёта денег.",
              )}
            />
          </div>
        )}
        {totals.length > 0 && (
          <section className="grid gap-3">
            <h2 className="section-title">
              {tr(
                locale,
                "Active balances by currency",
                "Valyutalar bo‘yicha faol qoldiqlar",
                "Балансы активных счетов по валютам",
              )}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {totals.map(({ currency, list }) => (
                <div
                  key={currency}
                  className="panel min-w-0 bg-linear-to-br from-card to-primary/8"
                >
                  <span className="pill">{currency}</span>
                  <p className="mt-3 wrap-anywhere text-2xl font-semibold tracking-tight tabular-nums">
                    {money(
                      locale,
                      list.reduce((total, account) => total + BigInt(account.balance_minor), 0n),
                      currency,
                    )}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
        {active.length > 0 && (
          <section className="grid gap-3">
            <h2 className="section-title">
              {tr(locale, "Active accounts", "Faol hisoblar", "Активные счета")}
            </h2>
            <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
              {active.map((account) => (
                <AccountCard
                  key={account.id}
                  account={account}
                  locale={locale}
                  baseCurrency={profile.base_currency}
                  canTransfer={canTransfer}
                />
              ))}
            </div>
          </section>
        )}
        {archived.length > 0 && (
          <section className="grid gap-3">
            <h2 className="section-title">
              {tr(locale, "Archived accounts", "Arxivlangan hisoblar", "Архив счетов")}
            </h2>
            <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
              {archived.map((account) => (
                <AccountCard
                  key={account.id}
                  account={account}
                  locale={locale}
                  baseCurrency={profile.base_currency}
                  canTransfer={false}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}
