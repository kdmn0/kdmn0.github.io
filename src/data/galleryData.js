// Fotoğraflarınızı public/gallery/ klasörüne ekleyip
// bu listeye dosya adını, boyutlarını ve iki dilli açıklamasını (caption / alt) yazarak kolayca galeriye ekleyebilirsiniz.

export const galleryData = [
  {
    id: 1,
    src: '/gallery/1.webp',
    srcSet: '/gallery/1-400w.webp 400w, /gallery/1-800w.webp 800w, /gallery/1.webp 900w',
    width: 900,
    height: 1600,
    caption: {
      tr: 'Mindbricks Hackathon — Ekip yaka kartları',
      en: 'Mindbricks Hackathon — Team hacker badges',
    },
    alt: {
      tr: 'Mindbricks Hackathon etkinliğinde Yiğit Arda Kıdıman ve takım arkadaşlarının katılımcı yaka kartları',
      en: 'Mindbricks Hackathon participant badges held by Yiğit Arda Kıdıman and teammates',
    },
  },
  {
    id: 2,
    src: '/gallery/2.webp',
    srcSet: '/gallery/2-400w.webp 400w, /gallery/2-800w.webp 800w, /gallery/2.webp 1600w',
    width: 1600,
    height: 1200,
    caption: {
      tr: 'CoZone Growth Circuit — Girişimcilik ve ortak çalışma alanı',
      en: 'CoZone Growth Circuit — Coworking and startup hub',
    },
    alt: {
      tr: 'CoZone Growth Circuit ortak çalışma alanındaki duvar logosu ve oturma bölümü',
      en: 'CoZone Growth Circuit coworking space wall signage and seating lounge',
    },
  },
  {
    id: 3,
    src: '/gallery/3.webp',
    srcSet: '/gallery/3-400w.webp 400w, /gallery/3-800w.webp 800w, /gallery/3.webp 1200w',
    width: 1200,
    height: 1600,
    caption: {
      tr: 'TEDxOSTİMTECH — OSTİM Teknik Üniversitesi konferans sahnesi',
      en: 'TEDxOSTİMTECH — Main stage at OSTİM Technical University',
    },
    alt: {
      tr: 'OSTİM Teknik Üniversitesi konferans salonunda TEDxOSTİMTECH sahnesi ve izleyiciler',
      en: 'TEDxOSTİMTECH stage and audience inside OSTİM Technical University auditorium',
    },
  },
  {
    id: 4,
    src: '/gallery/4.webp',
    srcSet: '/gallery/4-400w.webp 400w, /gallery/4-800w.webp 800w, /gallery/4.webp 900w',
    width: 900,
    height: 1600,
    caption: {
      tr: 'TEDxOSTİMTECH "İnsanlığın Yeni Şifreleri" katılımcı kartı',
      en: 'TEDxOSTİMTECH "New Codes of Humanity" attendee badge',
    },
    alt: {
      tr: 'Yiğit Arda Kıdıman adına düzenlenmiş TEDxOSTİMTECH katılımcı yaka kartı',
      en: 'TEDxOSTİMTECH attendee badge with Yiğit Arda Kıdıman written on it',
    },
  },
  {
    id: 5,
    src: '/gallery/5.webp',
    srcSet: '/gallery/5-400w.webp 400w, /gallery/5-800w.webp 800w, /gallery/5.webp 1200w',
    width: 1200,
    height: 1600,
    caption: {
      tr: 'OSTİM Teknik Üniversitesi — Huawei Student Developers (HSD) etkinliği',
      en: 'OSTİM Technical University — Huawei Student Developers (HSD) event',
    },
    alt: {
      tr: 'Yiğit Arda Kıdıman, OSTİM Teknik Üniversitesi Huawei Student Developers afişi yanında',
      en: 'Yiğit Arda Kıdıman standing next to the Huawei Student Developers banner at OSTİM Technical University',
    },
  },
  {
    id: 6,
    src: '/gallery/6.webp',
    srcSet: '/gallery/6-400w.webp 400w, /gallery/6-800w.webp 800w, /gallery/6.webp 1200w',
    width: 1200,
    height: 1600,
    caption: {
      tr: 'Tarayıcı tabanlı gerçek zamanlı ASCII Kamera denemesi',
      en: 'Real-time browser-based ASCII Camera experiment',
    },
    alt: {
      tr: 'Monitör ekranında yeşil terminal karakterleriyle gerçek zamanlı görüntü oluşturan ASCII Kamera uygulaması',
      en: 'Monitor displaying a real-time green terminal ASCII art camera feed in the browser',
    },
  },
  {
    id: 13,
    src: '/gallery/13.webp',
    srcSet: '/gallery/13-400w.webp 400w, /gallery/13-800w.webp 800w, /gallery/13.webp 900w',
    width: 900,
    height: 1600,
    caption: {
      tr: 'Kışlık pixel-art avatarım ve robot yardımcısı',
      en: 'My winter pixel-art avatar and its robot sidekick',
    },
    alt: {
      tr: 'Laptop ekranında bere, atkı ve tulum giymiş, elinde İngiliz anahtarı tutan gözlüklü pixel-art Yiğit Arda Kıdıman karakteri ve yanında küçük bir robot',
      en: 'Laptop screen showing a pixel-art character of Yiğit Arda Kıdıman in glasses, a beanie, scarf and overalls holding a wrench, next to a small robot',
    },
  },
  {
    id: 7,
    src: '/gallery/7.webp',
    srcSet: '/gallery/7-400w.webp 400w, /gallery/7.webp 815w',
    width: 815,
    height: 1600,
    caption: {
      tr: 'Hackathon geliştirme masasında çalışma anı',
      en: 'Focused session during a hackathon',
    },
    alt: {
      tr: 'Hackathon sırasında çalışma masasında Yiğit Arda Kıdıman portresi',
      en: 'Portrait of Yiğit Arda Kıdıman at a desk during a hackathon',
    },
  },
  {
    id: 8,
    src: '/gallery/8.webp',
    srcSet: '/gallery/8-400w.webp 400w, /gallery/8-800w.webp 800w, /gallery/8.webp 1200w',
    width: 1200,
    height: 1600,
    caption: {
      tr: 'ODTÜ Teknokent Bilişim İnovasyon Merkezi, Ankara',
      en: 'METU Technopolis IT Innovation Center, Ankara',
    },
    alt: {
      tr: 'ODTÜ Teknokent Bilişim İnovasyon Merkezi binasının dış cephesi',
      en: 'Exterior view of the METU Technopolis IT Innovation Center building',
    },
  },
  {
    id: 9,
    src: '/gallery/9.webp',
    srcSet: '/gallery/9-400w.webp 400w, /gallery/9.webp 768w',
    width: 768,
    height: 1024,
    caption: {
      tr: 'ODTÜ Teknokent — Eğitim Teknolojileri Hackathonu',
      en: 'METU Technopolis — Educational Technologies Hackathon',
    },
    alt: {
      tr: 'ODTÜ Teknokent Eğitim Teknolojileri Hackathonu afişi yanında Yiğit Arda Kıdıman',
      en: 'Yiğit Arda Kıdıman standing next to the METU Technopolis Educational Technologies Hackathon banner',
    },
  },
  {
    id: 10,
    src: '/gallery/10.webp',
    srcSet: '/gallery/10-400w.webp 400w, /gallery/10.webp 768w',
    width: 768,
    height: 1024,
    caption: {
      tr: 'Eğitim Teknolojileri Hackathonu — ODTÜ Özel Ödülü',
      en: 'Educational Technologies Hackathon — METU Special Award',
    },
    alt: {
      tr: 'Eğitim Teknolojileri Hackathonu ODTÜ Özel Ödülü sahne töreni',
      en: 'METU Special Award stage ceremony at the Educational Technologies Hackathon',
    },
  },
  {
    id: 11,
    src: '/gallery/11.webp',
    srcSet: '/gallery/11-400w.webp 400w, /gallery/11.webp 576w',
    width: 576,
    height: 1024,
    caption: {
      tr: 'Medipol Meditek TEKMER — Teknoloji Geliştirme Merkezi, Ankara',
      en: 'Medipol Meditek TEKMER — Technology Development Center, Ankara',
    },
    alt: {
      tr: 'Ankara Medipol Meditek TEKMER Teknoloji Geliştirme Merkezi giriş kapısı ve sonbahar ağaçları',
      en: 'Entrance of Medipol Meditek TEKMER Technology Development Center in Ankara surrounded by autumn trees',
    },
  },
  {
    id: 12,
    src: '/gallery/12.webp',
    srcSet: '/gallery/12-400w.webp 400w, /gallery/12.webp 705w',
    width: 705,
    height: 1024,
    caption: {
      tr: 'HSD Hackathon 2025 — Core Team yaka kartı',
      en: 'HSD Hackathon 2025 — Core Team badge',
    },
    alt: {
      tr: 'Yiğit Arda Kıdıman adına düzenlenmiş, üzerinde "World\'s Number [0] Programmer" çıkartması bulunan HSD Hackathon 2025 Core Team yaka kartı',
      en: 'HSD Hackathon 2025 Core Team badge for Yiğit Arda Kıdıman featuring a "World\'s Number [0] Programmer" sticker',
    },
  },
];

export function resolveLocalizedField(field, lang = 'tr') {
  if (!field) return '';
  if (typeof field === 'string') return field;
  return field[lang] || field.tr || field.en || '';
}
