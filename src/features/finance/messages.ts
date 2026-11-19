import { tr, type Locale } from "@/i18n/locales";

const labels = {
  invalid: [
    "Check this field and try again.",
    "Bu maydonni tekshirib, qayta urinib ko‘ring.",
    "Проверьте поле и попробуйте снова.",
  ],
  invalidAmount: [
    "Enter a valid amount with up to two decimal places.",
    "Ko‘pi bilan ikki kasr xonali to‘g‘ri summani kiriting.",
    "Введите сумму с точностью до двух знаков после запятой.",
  ],
  invalidTags: [
    "Enter up to 20 tags, each at most 36 characters.",
    "Har biri 36 belgigacha bo‘lgan 20 tagacha teg kiriting.",
    "Введите до 20 тегов длиной до 36 символов каждый.",
  ],
  saveError: [
    "Couldn’t complete the request. Try again.",
    "Amalni bajarib bo‘lmadi. Qayta urinib ko‘ring.",
    "Не удалось выполнить запрос. Попробуйте снова.",
  ],
  notFound: [
    "This record is no longer available.",
    "Bu yozuv endi mavjud emas.",
    "Эта запись больше недоступна.",
  ],
  duplicate: [
    "A matching record already exists.",
    "Bunday yozuv allaqachon mavjud.",
    "Такая запись уже существует.",
  ],
  dbReference: [
    "One of the linked records is unavailable or in use.",
    "Bog‘langan yozuvlardan biri mavjud emas yoki foydalanilmoqda.",
    "Одна из связанных записей недоступна или используется.",
  ],
  archivedAccount: [
    "Choose an active account.",
    "Faol hisobni tanlang.",
    "Выберите активный счёт.",
  ],
  archivedCategory: [
    "Choose an active category.",
    "Faol toifani tanlang.",
    "Выберите активную категорию.",
  ],
  archivedGoal: ["This goal is archived.", "Bu maqsad arxivlangan.", "Эта цель в архиве."],
  invalidCategory: [
    "Choose a category that matches the transaction type.",
    "Tranzaksiya turiga mos toifani tanlang.",
    "Выберите категорию, соответствующую типу операции.",
  ],
  invalidTransfer: [
    "Choose two different accounts and enter the received amount when currencies differ.",
    "Ikki xil hisobni tanlang. Valyutalar farq qilsa, qabul qilingan summani kiriting.",
    "Выберите два разных счёта и укажите сумму зачисления, если валюты различаются.",
  ],
  immutableCurrency: [
    "The currency on this record is fixed.",
    "Bu yozuvning valyutasi o‘zgarmaydi.",
    "Валюту этой записи изменить нельзя.",
  ],
  insufficientSavings: [
    "The withdrawal exceeds the saved amount.",
    "Yechish summasi jamg‘arilgan mablag‘dan ko‘p.",
    "Сумма снятия превышает накопления.",
  ],
  invalidSchedule: [
    "Check the start date and schedule.",
    "Boshlanish sanasi va jadvalni tekshiring.",
    "Проверьте дату начала и расписание.",
  ],
  save: ["Save", "Saqlash", "Сохранить"],
  saved: ["Changes saved.", "O‘zgarishlar saqlandi.", "Изменения сохранены."],
  saving: ["Saving…", "Saqlanmoqda…", "Сохранение…"],
  cancel: ["Cancel", "Bekor qilish", "Отмена"],
  close: ["Close", "Yopish", "Закрыть"],
  confirm: ["Confirm", "Tasdiqlash", "Подтвердить"],
  done: ["Done.", "Tayyor.", "Готово."],
  delete: ["Delete", "O‘chirish", "Удалить"],
  edit: ["Edit", "Tahrirlash", "Изменить"],
  archive: ["Archive", "Arxivlash", "В архив"],
  archived: ["Archived", "Arxivlangan", "В архиве"],
  name: ["Name", "Nomi", "Название"],
  type: ["Type", "Turi", "Тип"],
  currency: ["Currency", "Valyuta", "Валюта"],
  amount: ["Amount", "Summa", "Сумма"],
  description: ["Description", "Tavsif", "Описание"],
  notes: ["Notes", "Izohlar", "Заметки"],
  tags: ["Tags", "Teglar", "Теги"],
  date: ["Date", "Sana", "Дата"],
  category: ["Category", "Toifa", "Категория"],
  account: ["Account", "Hisob", "Счёт"],
  income: ["Income", "Daromad", "Доход"],
  expense: ["Expense", "Xarajat", "Расход"],
  transfer: ["Transfer", "O‘tkazma", "Перевод"],
  cash: ["Cash", "Naqd pul", "Наличные"],
  bank: ["Bank account", "Bank hisobi", "Банковский счёт"],
  debit_card: ["Debit card", "Debet karta", "Дебетовая карта"],
  savings: ["Savings account", "Jamg‘arma hisobi", "Сберегательный счёт"],
  other: ["Other", "Boshqa", "Другое"],
  none: ["None", "Yo‘q", "Нет"],
  choose: ["Choose…", "Tanlang…", "Выберите…"],
} as const;

export type FinanceLabel = keyof typeof labels;
export type FinanceReply = { ok: true } | { ok: false; error: FinanceLabel };

export function fin(locale: Locale, key: FinanceLabel) {
  const [english, uzbek, russian] = labels[key];
  return tr(locale, english, uzbek, russian);
}

export function financeIssue(message: string): FinanceLabel {
  return Object.hasOwn(labels, message) ? (message as FinanceLabel) : "invalid";
}
