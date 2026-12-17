import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Images, IdCard } from 'lucide-react';

// Switch between the photo gallery and the badge wall; both live under "Galeri".
export default function GalleryTabs({ active }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'tr';

  const tabs = [
    { key: 'photos', label: t('gallery.tabs.photos'), path: `/${lang}/gallery`, icon: Images },
    { key: 'badges', label: t('gallery.tabs.badges'), path: `/${lang}/badges`, icon: IdCard },
  ];

  return (
    <nav aria-label={t('gallery.tabs.label')} className="flex justify-center mt-6 mb-8">
      <div className="inline-flex gap-1 p-1 rounded-full bg-white/[0.03] border border-white/10">
        {tabs.map(({ key, label, path, icon: Icon }) => {
          const isActive = key === active;
          return (
            <Link
              key={key}
              to={path}
              aria-current={isActive ? 'page' : undefined}
              className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                isActive ? 'bg-white/10 text-white' : 'text-textMuted hover:text-textMain'
              }`}
            >
              <Icon size={16} />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
