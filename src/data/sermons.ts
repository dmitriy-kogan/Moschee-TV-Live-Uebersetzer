export interface SermonSentence {
  original: string;
  lang: string;
}

export interface SermonPreset {
  id: string;
  topic: string;
  speaker: string;
  language: string;
  languageCode: string;
  sentences: SermonSentence[];
}

export const SERMON_PRESETS: SermonPreset[] = [
  {
    id: "tr_char",
    topic: "Guter Charakter und Nachbarschaft im Islam",
    speaker: "Imam (Türkçe)",
    language: "Türkisch",
    languageCode: "tr",
    sentences: [
      {
        original: "Sevgili kardeşlerim, bugün İslam'ın en temel direklerinden olan güzel ahlak ve komşuluk haklarından bahsedeceğiz.",
        lang: "tr"
      },
      {
        original: "Peygamber Efendimiz Muhammed Mustafa (Sallallahu Alayhi wa Sallam) şöyle buyurmuştur: 'Ben ancak güzel ahlakı tamamlamak üzere gönderildim.'",
        lang: "tr"
      },
      {
        original: "Bir müminin imanı en kamil olanı, ahlakı ve insanlara karşı davranışı en güzel olanıdır.",
        lang: "tr"
      },
      {
        original: "İslam dini sadece camide yapılan ibadetlerden ibaret değildir. İslam, hayattır, adalettir, dürüstlüktür.",
        lang: "tr"
      },
      {
        original: "Komşusu açken tok yatan bizden değildir buyurulmuştur. Bu düstur, sosyal adaletin en büyük teminatıdır.",
        lang: "tr"
      },
      {
        original: "Hz. Ali (Kerremallahu Vecheh) der ki: 'İnsanlar iki sınıftır; ya dinde kardeşiniz ya da hilkatte (yaratılışta) eşinizdir.'",
        lang: "tr"
      },
      {
        original: "Birbirimizin ayıplarını örtelim, komşularımıza merhamet edelim ve her zaman doğruluğun yanında yer alalım.",
        lang: "tr"
      },
      {
        original: "Rabbimiz Allah (Subhanahu wa Ta'ala) hepimize güzel ahlak ile yaşamayı nasip eylesin ve birlikteliğimizi daim kılsın. Amin.",
        lang: "tr"
      }
    ]
  },
  {
    id: "ar_mercy",
    topic: "Barmherzigkeit und Liebe unter den Menschen (الرحمة)",
    speaker: "Imam (العربية)",
    language: "Arabisch",
    languageCode: "ar",
    sentences: [
      {
        original: "الحمد لله رب العالمين، والصلاة والسلام على سيدنا محمد وعلى آله وصحبه أجمعين.",
        lang: "ar"
      },
      {
        original: "أيها الإخوة الأعزاء، إن ديننا الإسلام الحنيف هو رسالة السلام والرحمة والمحبة لجميع العالمين.",
        lang: "ar"
      },
      {
        original: "لقد قال الله سبحانه وتعالى في كتابه الكريم مخاطباً نبيه: 'وَمَا أَرْسَلْنَاكَ إِلَّا رَحْمَةً لِّلْعَالَمِينَ'.",
        lang: "ar"
      },
      {
        original: "إن من أهم صفات المؤمن الحق أن يكون هيناً ليناً، يبث المحبة والخير في المجتمع.",
        lang: "ar"
      },
      {
        original: "الراحمون يرحمهم الرحمن، فارحموا من في الأرض يرحمكم من في السماء كما علمنا رسول الله صلى الله عليه وسلم.",
        lang: "ar"
      },
      {
        original: "فالعدالة والإحسان هما أساس تقدم المجتمعات المسلمة، وعلينا أن ننشر التسامح أينما كنا.",
        lang: "ar"
      },
      {
        original: "نسأل الله عز وجل أن يملأ قلوبنا بالسكينة والرحمة، وأن يهدينا إلى أحسن الأخلاق. آمين.",
        lang: "ar"
      }
    ]
  },
  {
    id: "en_spiritual",
    topic: "Spiritual Mindfulness and Devotion in Daily Life",
    speaker: "Imam (English)",
    language: "Englisch",
    languageCode: "en",
    sentences: [
      {
        original: "Dear brothers and sisters, today we reflect on the essence of mindfulness of God, known as Taqwa.",
        lang: "en"
      },
      {
        original: "Allah (Subhanahu wa Ta'ala) reminds us in the Quran to stand firm in justice and to be beacons of truth.",
        lang: "en"
      },
      {
        original: "The Prophet Muhammad (Sallallahu Alayhi wa Sallam) taught us that smiling at your companion is an act of charity.",
        lang: "en"
      },
      {
        original: "Let us renew our intention (Niyyah) in everything we do, seeking only the pleasure of our Creator.",
        lang: "en"
      },
      {
        original: "May Allah almighty guide us to the path of peace, forgive our shortcomings, and unite our hearts.",
        lang: "en"
      }
    ]
  }
];

export interface PrayerTime {
  name: string;
  arabicName: string;
  time: string;
  description: string;
}

// Fixed realistic Kaltenkirchen prayer timings adjusted for the current date (Late June 2026, near Hamburg / North Germany)
export const KALTENKIRCHEN_PRAYER_TIMES: PrayerTime[] = [
  { name: "Fajr", arabicName: "الفجر", time: "02:54", description: "Morgengebet" },
  { name: "Shuruq", arabicName: "الشروق", time: "04:52", description: "Sonnenaufgang" },
  { name: "Dhuhr", arabicName: "الظهر", time: "13:28", description: "Mittagsgebet" },
  { name: "Asr", arabicName: "العصر", time: "17:52", description: "Nachmittagsgebet" },
  { name: "Maghrib", arabicName: "المغرب", time: "22:01", description: "Abendgebet" },
  { name: "Isha", arabicName: "العشاء", time: "23:40", description: "Nachtgebet" }
];
