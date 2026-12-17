// Yaka kartı koleksiyonu (/badges sayfasındaki askılık duvarı).
//
// Yeni kart eklemek için listeye bir nesne ekleyin:
// - year: etkinlik yılı (bilinmiyorsa null bırakın; kartta gösterilmez)
// - accent: kartın şerit rengi (hex)
// - cardImage: kartın kırpılmış fotoğrafı, public/badges/ altında. 640 px
//   genişlikte bir .webp ve yanında 320 px'lik bir "-320w.webp" sürümü olsun;
//   width / height 640 px'lik dosyanın boyutlarıdır. Fotoğraf yoksa cardImage'ı
//   null bırakın: kart, aşağıdaki bilgilerle çizilir.
// - photo: etkinlikten bir fotoğraf (isteğe bağlı), kartın arka yüzünde görünür.
// - award: ödül aldıysanız iki dilli ödül adı (isteğe bağlı).
//
// Not: Kart fotoğraflarında kişisel QR kod, barkod veya katılımcı numarası
// varsa yayınlamadan önce bulanıklaştırın.

function cardImage(name, width, height) {
  return {
    src: `/badges/${name}.webp`,
    srcSet: `/badges/${name}-320w.webp 320w, /badges/${name}.webp 640w`,
    width,
    height,
  };
}

export const badgesData = [
  {
    id: 'engineerium-26',
    event: { tr: "Engineerium'26", en: "Engineerium'26" },
    organizer: { tr: 'Mühendislik Zirvesi', en: 'Engineering Summit' },
    role: { tr: 'Katılımcı', en: 'Attendee' },
    year: 2026,
    city: 'Ankara',
    accent: '#be5a8c',
    cardImage: cardImage('engineerium-26', 640, 910),
    note: {
      tr: 'OSTİM Teknik Üniversitesi\'nde, Google Developer Groups On Campus ve OstimTech FlyTeam\'in de yer aldığı mühendislik zirvesi.',
      en: 'An engineering summit at OSTİM Technical University, with Google Developer Groups On Campus and OstimTech FlyTeam.',
    },
  },
  {
    id: 'tedx-ostimtech',
    event: { tr: 'TEDxOSTİMTECH', en: 'TEDxOSTİMTECH' },
    organizer: { tr: '"İnsanlığın Yeni Şifreleri"', en: '"New Codes of Humanity"' },
    role: { tr: 'Katılımcı', en: 'Attendee' },
    year: 2026,
    city: 'Ankara',
    accent: '#dc2626',
    cardImage: cardImage('tedx-ostimtech', 640, 922),
    photo: '/gallery/3.webp',
    note: {
      tr: '2 Nisan 2026\'da OSTİM Teknik Üniversitesi\'nde: "Vicdan ve Algoritma Arasında İnsanlığın Yeni Şifreleri".',
      en: 'April 2, 2026 at OSTİM Technical University: "New Codes of Humanity, Between Conscience and Algorithm".',
    },
  },
  {
    id: 'hsd-hackathon-2025',
    event: { tr: 'HSD Hackathon 2025', en: 'HSD Hackathon 2025' },
    organizer: { tr: 'Huawei Student Developers', en: 'Huawei Student Developers' },
    role: { tr: 'Core Team', en: 'Core Team' },
    year: 2025,
    city: 'Ankara',
    accent: '#6d28d9',
    cardImage: cardImage('hsd-hackathon-2025', 640, 922),
    photo: '/gallery/12.webp',
    note: {
      tr: 'Gençlik ve Spor Bakanlığı destekli hackathonda düzenleyen ekipteydim. Kartın üstündeki "World\'s Number [0] Programmer" çıkartması da cabası.',
      en: 'I was on the organizing team of this hackathon, supported by the Ministry of Youth and Sports. The "World\'s Number [0] Programmer" sticker came as a bonus.',
    },
  },
  {
    id: 'hsd-ostimtech-core-team',
    event: { tr: 'HSD OSTİMTECH', en: 'HSD OSTİMTECH' },
    organizer: { tr: 'Huawei Student Developers', en: 'Huawei Student Developers' },
    role: { tr: 'Core Team', en: 'Core Team' },
    year: null,
    city: 'Ankara',
    accent: '#1e3a8a',
    cardImage: cardImage('hsd-ostimtech-core', 640, 1008),
    photo: '/gallery/5.webp',
    note: {
      tr: 'OSTİM Teknik Üniversitesi Huawei Student Developers kulübünün core team kartı.',
      en: 'Core team badge of the Huawei Student Developers club at OSTİM Technical University.',
    },
  },
  {
    id: 'jingle-web-jam',
    event: { tr: 'Jingle Web Jam', en: 'Jingle Web Jam' },
    organizer: { tr: 'GDG On Campus TED Üniversitesi', en: 'GDG On Campus TED University' },
    role: { tr: 'Katılımcı', en: 'Participant' },
    year: null,
    city: 'Ankara',
    accent: '#16a34a',
    cardImage: cardImage('jingle-web-jam', 640, 928),
    note: {
      tr: 'Google Developer Groups On Campus TED Üniversitesi\'nin yılbaşı temalı web jam\'i.',
      en: 'A holiday-themed web jam by Google Developer Groups On Campus TED University.',
    },
  },
  {
    id: 'international-debate-event',
    event: { tr: '2. Uluslararası Münazara Etkinliği', en: '2nd International Debate Event' },
    organizer: { tr: 'OSTİM Teknik Ü. Yabancı Diller Y.O.', en: 'OSTİM Tech. Univ. School of Foreign Languages' },
    role: { tr: 'Team SC', en: 'Team SC' },
    year: null,
    city: 'Ankara',
    accent: '#6b7a3a',
    cardImage: cardImage('debate-event', 640, 904),
    note: {
      tr: 'Konu: "İklim Acil Durumu: Toplumsal Değişim mi, Teknolojik Yenilik mi?" Team SC\'de münazara yaptım.',
      en: 'Motion: "Climate Emergency: Social Change vs Technological Innovation". I debated on Team SC.',
    },
  },
  {
    id: 'egitim-teknolojileri-hackathonu',
    event: { tr: 'Eğitim Teknolojileri Hackathonu', en: 'Education Technologies Hackathon' },
    organizer: { tr: 'ODTÜ Teknokent', en: 'METU Technopolis' },
    role: { tr: 'Katılımcı', en: 'Participant' },
    year: null,
    city: 'Ankara',
    accent: '#f97316',
    cardImage: cardImage('egitim-teknolojileri', 640, 910),
    photo: '/gallery/10.webp',
    award: { tr: 'ODTÜ Özel Ödülü', en: 'METU Special Award' },
    note: {
      tr: 'ODTÜ Teknokent\'te eğitim teknolojileri üzerine bir hackathon. Sonunda ODTÜ Özel Ödülü\'nü aldık.',
      en: 'An education-technology hackathon at METU Technopolis, where we won the METU Special Award.',
    },
  },
  {
    id: 'mindbricks-hackathon',
    event: { tr: 'Mindbricks Hackathon', en: 'Mindbricks Hackathon' },
    organizer: { tr: 'Mindbricks', en: 'Mindbricks' },
    role: { tr: 'Hacker', en: 'Hacker' },
    year: null,
    city: null,
    accent: '#4338ca',
    cardImage: cardImage('mindbricks', 640, 868),
    photo: '/gallery/1.webp',
    note: {
      tr: 'Takım arkadaşlarımla katıldığım hackathon. Kartımda "frontend ve backend" alanı yazıyordu (yazım hatalarıyla birlikte).',
      en: 'A hackathon I joined with my teammates. My badge listed "frontend and backend" as my track, typos included.',
    },
  },
];
