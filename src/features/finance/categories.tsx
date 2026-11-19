import {
  Building2,
  BriefcaseBusiness,
  CarFront,
  Ellipsis,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Laptop,
  ShoppingBag,
  Ticket,
  Utensils,
  Zap,
} from "lucide-react";
import { fin } from "./messages";
import { tr, type Locale } from "@/i18n/locales";
import type { Category } from "./model";

const defaults: Record<string, [string, string, string]> = {
  salary: ["Salary", "Maosh", "Зарплата"],
  freelance: ["Freelance", "Frilans", "Фриланс"],
  business: ["Business", "Biznes", "Бизнес"],
  gifts: ["Gifts", "Sovg‘alar", "Подарки"],
  otherIncome: ["Other income", "Boshqa daromad", "Другие доходы"],
  food: ["Food", "Oziq-ovqat", "Еда"],
  transportation: ["Transportation", "Transport", "Транспорт"],
  shopping: ["Shopping", "Xaridlar", "Покупки"],
  education: ["Education", "Ta’lim", "Образование"],
  housing: ["Housing", "Uy-joy", "Жильё"],
  utilities: ["Utilities", "Kommunal xizmatlar", "Коммунальные услуги"],
  entertainment: ["Entertainment", "Ko‘ngilochar xizmatlar", "Развлечения"],
  healthcare: ["Healthcare", "Sog‘liqni saqlash", "Здоровье"],
  otherExpense: ["Other expenses", "Boshqa xarajatlar", "Другие расходы"],
};

export function categoryName(locale: Locale, category: Pick<Category, "name" | "default_key">) {
  const copy = category.default_key && defaults[category.default_key];
  return copy ? tr(locale, copy[0], copy[1], copy[2]) : category.name;
}

const icons = {
  ellipsis: Ellipsis,
  briefcase: BriefcaseBusiness,
  laptop: Laptop,
  building: Building2,
  gift: Gift,
  utensils: Utensils,
  car: CarFront,
  "shopping-bag": ShoppingBag,
  "graduation-cap": GraduationCap,
  house: House,
  zap: Zap,
  ticket: Ticket,
  "heart-pulse": HeartPulse,
};

export function iconChoices(locale: Locale) {
  return [
    ["ellipsis", fin(locale, "other")],
    ["briefcase", tr(locale, "Briefcase", "Portfel", "Портфель")],
    ["laptop", tr(locale, "Laptop", "Noutbuk", "Ноутбук")],
    ["building", tr(locale, "Building", "Bino", "Здание")],
    ["gift", tr(locale, "Gift", "Sovg‘a", "Подарок")],
    ["utensils", tr(locale, "Utensils", "Oshxona anjomlari", "Столовые приборы")],
    ["car", tr(locale, "Car", "Avtomobil", "Автомобиль")],
    ["shopping-bag", tr(locale, "Shopping bag", "Xarid sumkasi", "Сумка для покупок")],
    ["graduation-cap", tr(locale, "Graduation cap", "Bitiruv qalpog‘i", "Академическая шапочка")],
    ["house", tr(locale, "House", "Uy", "Дом")],
    ["zap", tr(locale, "Lightning", "Chaqmoq", "Молния")],
    ["ticket", tr(locale, "Ticket", "Chipta", "Билет")],
    ["heart-pulse", tr(locale, "Heart pulse", "Yurak urishi", "Пульс")],
  ].map(([value, label]) => ({ value, label }));
}

export function CategoryIcon({ icon, color }: Pick<Category, "icon" | "color">) {
  const Icon = Object.hasOwn(icons, icon) ? icons[icon as keyof typeof icons] : Ellipsis;
  return (
    <span
      className="grid size-9 shrink-0 place-items-center rounded-xl"
      style={{ color, background: color + "26" }}
    >
      <Icon size={17} aria-hidden="true" />
    </span>
  );
}
