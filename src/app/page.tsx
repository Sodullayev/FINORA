import Link from "next/link";
import { getLocale } from "next-intl/server";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChartColumn,
  LayoutGrid,
  List,
  ShieldCheck,
  Target,
  WalletCards,
} from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/layout/public";
import { buttonVariants } from "@/components/ui/button";
import { asLocale, intlLocale, tr, type Locale } from "@/i18n/locales";
import "./landing.css";

const previewActivity = [
  { income: 42, spending: 27 },
  { income: 54, spending: 34 },
  { income: 47, spending: 39 },
  { income: 72, spending: 32 },
  { income: 64, spending: 44 },
  { income: 87, spending: 37 },
];

function ProductPreview({ locale }: { locale: Locale }) {
  const t = (en: string, uz: string, ru: string) => tr(locale, en, uz, ru);
  const monthFormatter = new Intl.DateTimeFormat(intlLocale(locale), {
    month: "short",
    timeZone: "UTC",
  });

  return (
    <figure className="landing-preview">
      <div className="landing-preview-window" aria-hidden="true">
        <div className="landing-preview-rail">
          <span className="landing-preview-logo">
            <span />
            <span />
            <span />
          </span>
          <span className="landing-preview-rail-active">
            <LayoutGrid size={14} />
          </span>
          <WalletCards size={14} />
          <List size={14} />
          <Target size={14} />
        </div>
        <div className="landing-preview-content">
          <div className="landing-preview-heading">
            <span>{t("Overview", "Umumiy ko‘rinish", "Обзор")}</span>
            <span className="landing-preview-period">
              <CalendarDays size={11} />
              {t("Six months", "Olti oy", "Шесть месяцев")}
            </span>
          </div>

          <div className="landing-preview-metrics">
            <div className="landing-preview-metric landing-preview-metric-primary">
              <span>{t("Balance", "Qoldiq", "Баланс")}</span>
              <div className="landing-preview-placeholder" />
            </div>
            <div className="landing-preview-metric">
              <span>
                <ArrowDownRight size={12} className="landing-preview-income" />
                {t("Income", "Daromad", "Доходы")}
              </span>
              <div className="landing-preview-placeholder" />
            </div>
            <div className="landing-preview-metric">
              <span>
                <ArrowUpRight size={12} className="landing-preview-expense" />
                {t("Expenses", "Xarajatlar", "Расходы")}
              </span>
              <div className="landing-preview-placeholder" />
            </div>
          </div>

          <div className="landing-preview-chart">
            <div className="landing-preview-chart-title">
              {t("Cash flow", "Pul oqimi", "Денежный поток")}
              <ChartColumn size={13} />
            </div>
            <div className="landing-preview-bars">
              {previewActivity.map(({ income, spending }, month) => (
                <div className="landing-preview-bar-group" key={month}>
                  <div className="landing-preview-bar-space">
                    <span style={{ height: `${income}%` }} />
                    <span style={{ height: `${spending}%` }} />
                  </div>
                  <span className="landing-preview-axis">
                    {monthFormatter.format(new Date(Date.UTC(2026, month, 1)))}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <figcaption>
        {t("Illustrative workspace", "Ish sohasi namunasi", "Пример рабочего пространства")}
      </figcaption>
    </figure>
  );
}

export default async function Page() {
  const locale = asLocale(await getLocale());
  const t = (en: string, uz: string, ru: string) => tr(locale, en, uz, ru);
  const capabilities = [
    {
      icon: WalletCards,
      title: t("See every balance", "Har bir qoldiqni ko‘ring", "Следите за балансами"),
      description: t(
        "Track cash, cards, and bank accounts in UZS, USD, or EUR. Move money between accounts with a single transfer.",
        "Naqd pul, kartalar va bank hisoblarini UZS, USD yoki EURda kuzating. Hisoblar orasida bir amalda pul o‘tkazing.",
        "Учитывайте наличные, карты и банковские счета в UZS, USD или EUR. Перемещайте деньги между счетами одним переводом.",
      ),
    },
    {
      icon: ChartColumn,
      title: t("Spend with a plan", "Xarajatlarni rejalashtiring", "Планируйте расходы"),
      description: t(
        "Set monthly limits by category, see how much you’ve spent, and get an alert when you approach a limit.",
        "Toifalar bo‘yicha oylik limit belgilang, xarajatlaringizni ko‘ring va limitga yaqinlashganda bildirishnoma oling.",
        "Устанавливайте месячные лимиты по категориям, отслеживайте траты и получайте предупреждения при приближении к лимиту.",
      ),
    },
    {
      icon: Target,
      title: t("Save toward a goal", "Maqsad sari jamg‘aring", "Копите на цели"),
      description: t(
        "Give each goal a target and a date. Record contributions and withdrawals, and see how much is left to save.",
        "Har bir maqsad uchun summa va muddat belgilang. Kiritilgan va yechilgan mablag‘larni qayd eting va yana qancha jamg‘arish kerakligini ko‘ring.",
        "Задавайте сумму и срок для каждой цели. Записывайте пополнения и снятия и смотрите, сколько осталось накопить.",
      ),
    },
  ];

  return (
    <div className="landing">
      <PublicHeader locale={locale} />
      <main id="main-content">
        <section className="landing-hero landing-width">
          <div className="landing-hero-message">
            <h1>
              {t("Know where your", "Pulingiz qayerga", "Знайте, куда")}{" "}
              <span>{t("money goes.", "ketadi?", "уходят деньги.")}</span>
            </h1>
            <p>
              {t(
                "Track what comes in, plan what goes out, and save for what’s next. All in your own finance workspace.",
                "Daromadlaringizni kuzating, xarajatlaringizni rejalashtiring va kelajak uchun jamg‘aring. Barchasi shaxsiy moliya makoningizda.",
                "Следите за поступлениями, планируйте расходы и копите на будущее. Всё в личном финансовом пространстве.",
              )}
            </p>
            <div className="landing-actions">
              <Link href="/register" className={buttonVariants({ size: "lg" })}>
                {t("Create an account", "Ro‘yxatdan o‘tish", "Создать аккаунт")}
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <a href="#how-it-works" className={buttonVariants({ size: "lg", variant: "ghost" })}>
                {t("Explore features", "Imkoniyatlar", "Возможности")}
              </a>
            </div>
          </div>
          <ProductPreview locale={locale} />
        </section>

        <section className="landing-features landing-width" id="how-it-works">
          <h2>
            {t(
              "Make a plan for your money",
              "Pulingizni reja bilan boshqaring",
              "Составьте план для своих денег",
            )}
          </h2>
          <div className="landing-feature-grid">
            {capabilities.map(({ icon: Icon, title, description }) => (
              <article key={title} className="landing-feature">
                <span className="landing-feature-icon">
                  <Icon size={21} aria-hidden="true" />
                </span>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>

          <div className="landing-privacy">
            <ShieldCheck size={25} aria-hidden="true" />
            <div>
              <h2>
                {t(
                  "Your records stay in your workspace",
                  "Ma’lumotlaringiz ish sohangizda qoladi",
                  "Ваши данные остаются в вашем пространстве",
                )}
              </h2>
              <p>
                {t(
                  "Sign in to access your workspace and download your reports in PDF or CSV.",
                  "Ish sohangizga kirib, hisobotlaringizni PDF yoki CSV formatida yuklab oling.",
                  "Войдите в своё рабочее пространство и скачивайте отчёты в PDF или CSV.",
                )}
              </p>
            </div>
            <Link href="/privacy" className={buttonVariants({ variant: "outline" })}>
              {t("Privacy policy", "Maxfiylik siyosati", "Конфиденциальность")}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>
      <PublicFooter locale={locale} />
    </div>
  );
}
