import {
  ArrowLeftRight,
  Bell,
  ChartNoAxesCombined,
  FileText,
  Gauge,
  LayoutGrid,
  PiggyBank,
  Repeat2,
  Settings,
  ShieldCheck,
  Tags,
  UserRound,
  Wallet,
} from "lucide-react";
import { tr, type Locale } from "@/i18n/locales";

export function workspaceNavigation(locale: Locale) {
  return [
    {
      label: tr(locale, "Workspace", "Ish maydoni", "Рабочая область"),
      links: [
        {
          href: "/dashboard",
          label: tr(locale, "Overview", "Umumiy ko‘rinish", "Обзор"),
          icon: LayoutGrid,
        },
        {
          href: "/transactions",
          label: tr(locale, "Transactions", "Tranzaksiyalar", "Операции"),
          icon: ArrowLeftRight,
        },
        { href: "/accounts", label: tr(locale, "Accounts", "Hisoblar", "Счета"), icon: Wallet },
        {
          href: "/categories",
          label: tr(locale, "Categories", "Toifalar", "Категории"),
          icon: Tags,
        },
        { href: "/budgets", label: tr(locale, "Budgets", "Byudjetlar", "Бюджеты"), icon: Gauge },
        {
          href: "/goals",
          label: tr(locale, "Savings goals", "Jamg‘arma maqsadlari", "Цели накоплений"),
          icon: PiggyBank,
        },
        {
          href: "/recurring",
          label: tr(locale, "Recurring", "Takroriy to‘lovlar", "Регулярные операции"),
          icon: Repeat2,
        },
      ],
    },
    {
      label: tr(locale, "Insights", "Tahlil va hisobotlar", "Аналитика и отчёты"),
      links: [
        {
          href: "/analytics",
          label: tr(locale, "Analytics", "Tahlil", "Аналитика"),
          icon: ChartNoAxesCombined,
        },
        { href: "/reports", label: tr(locale, "Reports", "Hisobotlar", "Отчёты"), icon: FileText },
      ],
    },
    {
      label: tr(locale, "Preferences", "Sozlamalar", "Настройки"),
      links: [
        {
          href: "/notifications",
          label: tr(locale, "Notifications", "Bildirishnomalar", "Уведомления"),
          icon: Bell,
        },
        {
          href: "/settings",
          label: tr(locale, "Settings", "Sozlamalar", "Настройки"),
          icon: Settings,
        },
      ],
    },
  ];
}

export function accountNavigation(locale: Locale) {
  return [
    { href: "/profile", label: tr(locale, "Profile", "Profil", "Профиль"), icon: UserRound },
    {
      href: "/security",
      label: tr(locale, "Security", "Xavfsizlik", "Безопасность"),
      icon: ShieldCheck,
    },
  ];
}
