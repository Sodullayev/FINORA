import { tr, type Locale } from "@/i18n/locales";

const copy = {
  description: [
    "Upload a UTF-8 CSV file with 1 to 500 entries (up to 256 KiB).",
    "UTF-8 formatidagi 1 dan 500 tagacha yozuvli CSV fayl yuklang (256 KiB gacha).",
    "Загрузите CSV-файл в кодировке UTF-8 с 1–500 записями (до 256 КиБ).",
  ],
  requirements: ["CSV requirements", "CSV talablari", "Требования к CSV"],
  contract: [
    "Required columns are date (YYYY-MM-DD), type (income, expense, transfer), account (name or UUID), amount (positive decimal), and description. Use a header row.",
    "date (YYYY-MM-DD), type (income, expense, transfer), account (nom yoki UUID), amount (musbat o‘nli son) va description ustunlari majburiy. Sarlavha qatorini kiriting.",
    "Обязательные столбцы: date (YYYY-MM-DD), type (income, expense, transfer), account (название или UUID), amount (положительное число) и description. Добавьте строку заголовков.",
  ],
  optional: [
    "Optional columns are currency (UZS, USD, EUR), category (name or UUID), notes, and tags (comma-separated, in a quoted cell). Currency distinguishes accounts with the same name.",
    "currency (UZS, USD, EUR), category (nom yoki UUID), notes va tags (vergul bilan ajratib, qo‘shtirnoqqa olingan katakda) ustunlari ixtiyoriy. Valyuta bir xil nomli hisoblarni ajratadi.",
    "Дополнительные столбцы: currency (UZS, USD, EUR), category (название или UUID), notes и tags (через запятую в ячейке в кавычках). Валюта различает одноимённые счета.",
  ],
  transfer: [
    "Transfers need destination_account. Use destination_currency to distinguish accounts with the same name. Fill in received_amount when currencies differ and leave category blank.",
    "O‘tkazmalar uchun destination_account kerak. Bir xil nomli hisoblarni destination_currency orqali ajrating. Valyutalar farq qilsa, received_amount kiriting, category ustunini bo‘sh qoldiring.",
    "Для переводов нужен destination_account. Укажите destination_currency для различения одноимённых счетов. При разных валютах заполните received_amount и оставьте category пустым.",
  ],
  fileLabel: ["CSV file", "CSV fayl", "CSV-файл"],
  template: ["Download CSV template", "CSV shablonini yuklab olish", "Скачать шаблон CSV"],
  submit: ["Import transactions", "Tranzaksiyalarni import qilish", "Импортировать операции"],
  importing: ["Importing…", "Import qilinmoqda…", "Импорт…"],
  file: [
    "Choose a .csv file up to 256 KiB.",
    "256 KiB gacha bo‘lgan .csv faylni tanlang.",
    "Выберите файл .csv размером до 256 КиБ.",
  ],
  format: [
    "Check the UTF-8 encoding, delimiters, and quotes in your CSV.",
    "CSV faylidagi UTF-8 kodlashni, ajratgichlarni va qo‘shtirnoqlarni tekshiring.",
    "Проверьте кодировку UTF-8, разделители и кавычки в CSV.",
  ],
  headers: [
    "Check the column headers against the CSV template.",
    "Ustun sarlavhalarini CSV shabloni bilan solishtiring.",
    "Сверьте заголовки столбцов с шаблоном CSV.",
  ],
  limits: [
    "Include 1 to 500 entries in each file.",
    "Har bir faylga 1 dan 500 tagacha yozuv kiriting.",
    "Добавьте в каждый файл от 1 до 500 записей.",
  ],
  save: [
    "Import failed. Check that your accounts and categories are still active, then retry.",
    "Import amalga oshmadi. Hisob va toifalar hali faol ekanini tekshirib, qayta urinib ko‘ring.",
    "Импорт не выполнен. Проверьте, что счета и категории активны, и повторите попытку.",
  ],
} as const;

export function csvImportCopy(locale: Locale, key: keyof typeof copy | "row", row?: number) {
  if (key === "row") {
    return tr(
      locale,
      `Check CSV record ${row}. Use valid dates, amounts, and active account and category names.`,
      `CSV faylidagi ${row}-yozuvni tekshiring. To‘g‘ri sana va summa, faol hisob va toifa nomlarini kiriting.`,
      `Проверьте запись ${row} в CSV. Укажите действительные дату и сумму, активные счёт и категорию.`,
    );
  }
  const [english, uzbek, russian] = copy[key];
  return tr(locale, english, uzbek, russian);
}
