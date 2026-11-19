import { tr, type Locale } from "@/i18n/locales";

const recurringLabels = {
  page: ["Recurring transactions", "Takroriy tranzaksiyalar", "Регулярные операции"],
  intro: [
    "Schedule regular income and expenses and preview the next entries.",
    "Muntazam daromad va xarajatlarni rejalashtiring va keyingi yozuvlarni ko‘ring.",
    "Запланируйте регулярные доходы и расходы и просмотрите ближайшие записи.",
  ],
  new: ["New recurring rule", "Yangi takroriy qoida", "Новое правило повторения"],
  edit: ["Edit recurring rule", "Takroriy qoidani tahrirlash", "Изменить правило повторения"],
  formIntro: [
    "Choose the account, amount, and schedule for the automatic entries.",
    "Avtomatik yozuvlar uchun hisob, summa va jadvalni belgilang.",
    "Выберите счёт, сумму и расписание автоматических записей.",
  ],
  cadence: ["Frequency", "Takrorlanish", "Периодичность"],
  daily: ["Daily", "Har kuni", "Ежедневно"],
  weekly: ["Weekly", "Har hafta", "Еженедельно"],
  monthly: ["Monthly", "Har oy", "Ежемесячно"],
  yearly: ["Yearly", "Har yil", "Ежегодно"],
  start: ["Start date", "Boshlanish sanasi", "Дата начала"],
  startHelp: [
    "Monthly and yearly rules use the last calendar day when the scheduled day is missing.",
    "Oylik va yillik qoidalarda rejalashtirilgan kun bo‘lmasa, oyning oxirgi kuni qo‘llanadi.",
    "Для ежемесячных и ежегодных правил используется последний день месяца, если нужного дня нет.",
  ],
  active: ["Active", "Faol", "Активно"],
  paused: ["Paused", "To‘xtatilgan", "Приостановлено"],
  pause: ["Pause rule", "Qoidani to‘xtatish", "Приостановить правило"],
  resume: ["Resume rule", "Qoidani davom ettirish", "Возобновить правило"],
  delete: ["Delete recurring rule", "Takroriy qoidani o‘chirish", "Удалить правило повторения"],
  deleteDescription: [
    "This schedule will end. Transactions already created by this rule stay in your ledger.",
    "Bu jadval bekor qilinadi. Qoida yaratgan tranzaksiyalar ro‘yxatingizda saqlanadi.",
    "Расписание прекратит действовать. Уже созданные операции останутся в журнале.",
  ],
  saved: ["Schedule updated.", "Jadval yangilandi.", "Расписание обновлено."],
  rules: ["Rules", "Qoidalar", "Правила"],
  next: [
    "Next scheduled entries",
    "Keyingi rejalashtirilgan yozuvlar",
    "Ближайшие запланированные записи",
  ],
  nextDescription: [
    "The next pending occurrence for each active rule.",
    "Har bir faol qoida bo‘yicha keyingi kutilayotgan yozuv.",
    "Ближайшая ожидаемая запись для каждого активного правила.",
  ],
  nextDate: ["Next date", "Keyingi sana", "Следующая дата"],
  noUpcoming: [
    "No upcoming entries",
    "Rejalashtirilgan yozuvlar yo‘q",
    "Нет запланированных записей",
  ],
  noRules: ["No recurring rules yet", "Takroriy qoidalar hali yo‘q", "Правил повторения пока нет"],
  empty: [
    "Set up a rule for a regular bill or paycheck.",
    "Muntazam to‘lov yoki maosh uchun qoida yarating.",
    "Создайте правило для регулярного платежа или зарплаты.",
  ],
  needAccount: [
    "Create an account before scheduling a recurring transaction.",
    "Takroriy tranzaksiya rejalashtirishdan avval hisob yarating.",
    "Создайте счёт, прежде чем планировать регулярную операцию.",
  ],
  addAccount: ["Add an account", "Hisob qo‘shish", "Добавить счёт"],
} as const;

export function recur(locale: Locale, key: keyof typeof recurringLabels) {
  const [english, uzbek, russian] = recurringLabels[key];
  return tr(locale, english, uzbek, russian);
}
