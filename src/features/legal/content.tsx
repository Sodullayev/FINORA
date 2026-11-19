import Link from "next/link";
import type { Locale } from "@/i18n/locales";

type LegalCopy = {
  title: string;
  intro: string;
  sections: Array<[title: string, body: string]>;
  link: string;
};

export const privacy: Record<Locale, LegalCopy> = {
  en: {
    title: "Privacy policy",
    intro: "FINORA stores the information you use to sign in and manage your personal finances.",
    sections: [
      [
        "Information you provide",
        "Your workspace holds your profile, preferences, account labels, transactions, categories, budgets, goals, recurring rules, and exchange rates. You can add descriptions, notes, and tags. Keep bank credentials, full card numbers, and other people’s personal information out of these fields.",
      ],
      [
        "How FINORA uses your information",
        "FINORA uses this information to maintain your workspace, calculate balances and reports, show notifications, and keep an audit trail of important actions. Account access controls associate your financial records with your signed-in identity.",
      ],
      [
        "Sign-in, infrastructure, and preferences",
        "Supabase provides authentication and database storage. FINORA uses session cookies to keep you signed in and stores preferences such as your selected language and theme. The hosting provider processes requests to serve the app. When Google sign-in is enabled and you choose it, the sign-in flow uses identity information from Google.",
      ],
      [
        "Access, exports, and account deletion",
        "You can update your profile and preferences, export transactions and financial reports, and delete your account in Security settings. Ask the operator of this FINORA deployment about backup retention, privacy requests, and any additional services configured for this installation.",
      ],
    ],
    link: "Terms of service",
  },
  uz: {
    title: "Maxfiylik siyosati",
    intro:
      "FINORA tizimga kirish va shaxsiy moliyangizni boshqarish uchun foydalanadigan ma’lumotlaringizni saqlaydi.",
    sections: [
      [
        "Siz kiritadigan ma’lumotlar",
        "Ish makoningizda profilingiz, sozlamalaringiz, hisob nomlari, tranzaksiyalar, toifalar, budjetlar, jamg‘arma maqsadlari, takroriy amallar qoidalari va valyuta kurslari saqlanadi. Tavsif, izoh va teglar qo‘shishingiz mumkin. Bu maydonlarga bankka kirish ma’lumotlari, to‘liq karta raqamlari yoki boshqa odamlarning shaxsiy ma’lumotlarini kiritmang.",
      ],
      [
        "FINORA ma’lumotlaringizdan qanday foydalanadi",
        "FINORA bu ma’lumotlardan ish makoningizni yuritish, balans va hisobotlarni hisoblash, bildirishnomalarni ko‘rsatish hamda muhim amallar tarixini saqlash uchun foydalanadi. Kirish nazorati moliyaviy yozuvlaringizni tizimga kirgan hisobingizga bog‘laydi.",
      ],
      [
        "Tizimga kirish, infratuzilma va sozlamalar",
        "Supabase autentifikatsiya va ma’lumotlar bazasini ta’minlaydi. FINORA sessiyani saqlash uchun cookie fayllaridan foydalanadi hamda tanlagan til va mavzu kabi sozlamalarni eslab qoladi. Xosting provayderi ilova ishlashi uchun so‘rovlarni qayta ishlaydi. Agar Google orqali kirish yoqilgan bo‘lsa va siz uni tanlasangiz, kirish jarayonida Google taqdim etgan shaxsga oid ma’lumotlardan foydalaniladi.",
      ],
      [
        "Ma’lumotlarga kirish, eksport va hisobni o‘chirish",
        "Profil va sozlamalarni yangilashingiz, tranzaksiyalar va moliyaviy hisobotlarni eksport qilishingiz hamda Xavfsizlik sozlamalarida hisobingizni o‘chirishingiz mumkin. Zaxira nusxalarini saqlash muddati, maxfiylikka oid so‘rovlar va qo‘shimcha xizmatlar haqida FINORA’ning ushbu nusxasini yurituvchi operatorga murojaat qiling.",
      ],
    ],
    link: "Foydalanish shartlari",
  },
  ru: {
    title: "Политика конфиденциальности",
    intro: "FINORA хранит данные, которые вы используете для входа и управления личными финансами.",
    sections: [
      [
        "Какие данные вы предоставляете",
        "В вашем рабочем пространстве хранятся профиль, настройки, названия счетов, операции, категории, бюджеты, цели накоплений, правила повторения и курсы валют. Вы можете добавлять описания, заметки и теги. Не вводите в эти поля данные для входа в банк, полные номера карт и персональные данные других людей.",
      ],
      [
        "Как FINORA использует ваши данные",
        "FINORA использует эти данные для ведения рабочего пространства, расчёта балансов и отчётов, отправки уведомлений в приложении и сохранения истории важных действий. Контроль доступа связывает финансовые записи с вашей учётной записью.",
      ],
      [
        "Вход, инфраструктура и настройки",
        "Supabase обеспечивает аутентификацию и хранение данных. FINORA использует файлы cookie для сохранения сеанса и запоминает настройки, например выбранный язык и тему. Хостинг-провайдер обрабатывает запросы к приложению. Если вход через Google доступен и вы его выбираете, для входа используются данные учётной записи Google.",
      ],
      [
        "Доступ, экспорт и удаление учётной записи",
        "Вы можете изменить профиль и настройки, выгрузить операции и финансовые отчёты, а также удалить учётную запись в настройках безопасности. О сроках хранения резервных копий, запросах о конфиденциальности и дополнительных сервисах можно узнать у оператора этой установки FINORA.",
      ],
    ],
    link: "Условия использования",
  },
};

export const terms: Record<Locale, LegalCopy> = {
  en: {
    title: "Terms of service",
    intro: "By creating an account or using FINORA, you agree to these terms.",
    sections: [
      [
        "Using FINORA",
        "FINORA helps you organize your financial records and calculate summaries from the information you enter. Review your entries, dates, and exchange rates before relying on a balance or report. Keep copies of exports when you need an independent record.",
      ],
      [
        "Your account",
        "Use a valid email address, keep your sign-in credentials private, and access only workspaces you are authorized to use. Submit records that you have permission to store. Use the service without interfering with its operation or other people’s access.",
      ],
      [
        "Connected services",
        "If you choose an external sign-in provider, that provider’s terms also apply to its sign-in service. The privacy policy explains how FINORA uses information from your workspace and sign-in.",
      ],
      [
        "Ending your use",
        "You can sign out at any time and delete your account in Security settings. Export the records you want to keep before closing the account.",
      ],
    ],
    link: "Privacy policy",
  },
  uz: {
    title: "Foydalanish shartlari",
    intro: "Hisob yaratish yoki FINORA’dan foydalanish orqali ushbu shartlarga rozilik bildirasiz.",
    sections: [
      [
        "FINORA’dan foydalanish",
        "FINORA moliyaviy yozuvlaringizni tartibga solish va kiritgan ma’lumotlaringiz asosida natijalarni hisoblashga yordam beradi. Balans yoki hisobotga tayanishdan oldin yozuvlar, sanalar va valyuta kurslarini tekshiring. Mustaqil nusxa kerak bo‘lsa, eksport qilingan fayllarni saqlang.",
      ],
      [
        "Hisobingiz",
        "Amaldagi elektron pochta manzilidan foydalaning, kirish ma’lumotlaringizni sir saqlang va faqat ruxsatingiz bor ish makonlariga kiring. Saqlash huquqiga ega bo‘lgan ma’lumotlarnigina kiriting. Xizmatning ishlashiga yoki boshqalarning undan foydalanishiga xalaqit bermang.",
      ],
      [
        "Ulangan xizmatlar",
        "Tashqi provayder orqali kirishni tanlasangiz, uning kirish xizmatiga o‘sha provayderning shartlari ham tatbiq etiladi. FINORA ish makoni va kirish ma’lumotlaridan qanday foydalanishi Maxfiylik siyosatida bayon qilingan.",
      ],
      [
        "Foydalanishni tugatish",
        "Istalgan vaqtda tizimdan chiqishingiz va Xavfsizlik sozlamalarida hisobni o‘chirishingiz mumkin. Hisobni yopishdan oldin saqlamoqchi bo‘lgan yozuvlaringizni eksport qiling.",
      ],
    ],
    link: "Maxfiylik siyosati",
  },
  ru: {
    title: "Условия использования",
    intro: "Создавая учётную запись или пользуясь FINORA, вы соглашаетесь с этими условиями.",
    sections: [
      [
        "Использование FINORA",
        "FINORA помогает систематизировать финансовые записи и рассчитывать показатели на основе введённых данных. Проверьте суммы, даты и курсы валют, прежде чем использовать баланс или отчёт. Сохраняйте выгрузки, если вам нужна отдельная копия данных.",
      ],
      [
        "Ваша учётная запись",
        "Используйте действующий адрес электронной почты, храните данные для входа в тайне и пользуйтесь только теми рабочими пространствами, к которым у вас есть доступ. Вносите данные, которые вы вправе хранить. Не мешайте работе сервиса и доступу других пользователей.",
      ],
      [
        "Подключённые сервисы",
        "Если вы выбираете вход через стороннего провайдера, к его сервису входа также применяются условия этого провайдера. В политике конфиденциальности описано, как FINORA использует сведения о входе и данные вашего рабочего пространства.",
      ],
      [
        "Прекращение использования",
        "Вы можете выйти из приложения в любое время и удалить учётную запись в настройках безопасности. Перед удалением выгрузите записи, которые хотите сохранить.",
      ],
    ],
    link: "Политика конфиденциальности",
  },
};

export function LegalDocument({ copy, href }: { copy: LegalCopy; href: string }) {
  return (
    <article className="legal-content">
      <h1>{copy.title}</h1>
      <p>{copy.intro}</p>
      {copy.sections.map(([title, body]) => (
        <section key={title}>
          <h2>{title}</h2>
          <p>{body}</p>
        </section>
      ))}
      <p>
        <Link href={href}>{copy.link}</Link>
      </p>
    </article>
  );
}
