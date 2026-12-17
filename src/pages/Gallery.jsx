import { useState, useEffect, useRef, useMemo, useCallback, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'motion/react';
import { Maximize2 } from 'lucide-react';
import { galleryData, resolveLocalizedField } from '../data/galleryData';
import LightboxModal from '../components/LightboxModal';
import SEO from '../components/SEO';
import GalleryTabs from '../components/GalleryTabs';

const LOCAL_GALLERY_FALLBACK = '/img/gallery-placeholder.svg';

function subscribeToViewport(callback) {
  const lgQuery = window.matchMedia('(min-width: 1024px)');
  const smQuery = window.matchMedia('(min-width: 640px)');
  lgQuery.addEventListener('change', callback);
  smQuery.addEventListener('change', callback);
  return () => {
    lgQuery.removeEventListener('change', callback);
    smQuery.removeEventListener('change', callback);
  };
}

function getColumnSnapshot() {
  if (window.innerWidth >= 1024) return 4;
  if (window.innerWidth >= 640) return 3;
  return 2;
}

function getServerColumnSnapshot() {
  return 4;
}

function GalleryImage({ item, index, columnCount, onClick, altFallback, lang }) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [hasError, setHasError] = useState(false);
  const ref = useRef(null);
  const isPriority = index < 4;

  const captionText = resolveLocalizedField(item.caption, lang) || resolveLocalizedField(item.title, lang);
  const altText = resolveLocalizedField(item.alt, lang) || captionText || altFallback;

  const handleImgRef = useCallback((imgEl) => {
    if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
      setIsLoaded(true);
    }
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(el);
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(el);
    return () => observer.unobserve(el);
  }, []);

  const colPosition = index % columnCount;

  return (
    <button
      type="button"
      ref={ref}
      onClick={onClick}
      aria-label={altText}
      className="w-full block text-left relative group rounded-xl md:rounded-2xl overflow-hidden bg-[#16161a] border border-white/[0.08] hover:border-brand/40 shadow-md hover:shadow-[0_6px_24px_rgba(37,99,235,0.15)] transition-all duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      style={{
        opacity: isVisible && isLoaded ? 1 : 0,
        transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
        transition: `opacity 0.4s ease ${colPosition * 0.05}s, transform 0.4s ease ${colPosition * 0.05}s`,
        willChange: 'opacity, transform',
      }}
    >
      <div
        className="w-full relative overflow-hidden bg-secondary/40"
        style={{
          aspectRatio: item.width && item.height ? `${item.width} / ${item.height}` : undefined,
        }}
      >
        {/* Shimmer skeleton placeholder while loading */}
        {!isLoaded && isVisible && (
          <div className="absolute inset-0 bg-gradient-to-r from-white/[0.03] via-white/[0.08] to-white/[0.03] animate-pulse" />
        )}

        <img
          ref={handleImgRef}
          src={hasError ? LOCAL_GALLERY_FALLBACK : isPriority || isVisible ? item.src : undefined}
          srcSet={!hasError && (isPriority || isVisible) ? item.srcSet : undefined}
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          width={item.width}
          height={item.height}
          alt={altText}
          loading={isPriority ? "eager" : "lazy"}
          fetchPriority={isPriority ? "high" : "auto"}
          decoding="async"
          onLoad={() => setIsLoaded(true)}
          className="w-full h-full object-cover rounded-xl md:rounded-2xl transition-transform duration-500 group-hover:scale-105"
          onError={(e) => {
            e.target.onerror = null;
            setHasError(true);
            setIsLoaded(true);
          }}
        />

        {/* Hover overlay with zoom icon */}
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center pointer-events-none">
          <div className="p-2.5 rounded-full bg-white/20 backdrop-blur-md text-white border border-white/20 transform scale-75 group-hover:scale-100 transition-transform duration-300">
            <Maximize2 size={18} />
          </div>
        </div>
      </div>
    </button>
  );
}

export default function Gallery() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'tr';
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const columnCount = useSyncExternalStore(
    subscribeToViewport,
    getColumnSnapshot,
    getServerColumnSnapshot
  );

  const columns = useMemo(() => {
    const cols = Array.from({ length: columnCount }, () => []);
    galleryData.forEach((item, index) => {
      cols[index % columnCount].push({ item, index });
    });
    return cols;
  }, [columnCount]);

  const openLightbox = (index) => {
    setSelectedImageIndex(index);
    setIsLightboxOpen(true);
  };

  const handlePrev = () => {
    setSelectedImageIndex((prev) => (prev === 0 ? galleryData.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setSelectedImageIndex((prev) => (prev === galleryData.length - 1 ? 0 : prev + 1));
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <SEO
        title={t('seo.gallery.title')}
        description={t('seo.gallery.description')}
        keywords={t('seo.gallery.keywords')}
        path="gallery"
      />
      <h1 className="sr-only">{t('gallery.heading')} - {t('gallery.subtitle')}</h1>
      <GalleryTabs active="photos" />

      {/* Row-first Masonry Grid */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 items-start"
      >
        {columns.map((colItems, colIndex) => (
          <div key={colIndex} className="flex flex-col gap-4">
            {colItems.map(({ item, index }) => (
              <GalleryImage
                key={item.id || index}
                item={item}
                index={index}
                columnCount={columnCount}
                lang={lang}
                altFallback={t('gallery.photoAlt', { index: index + 1 })}
                onClick={() => openLightbox(index)}
              />
            ))}
          </div>
        ))}
      </motion.div>

      {/* Lightbox Modal */}
      <LightboxModal
        isOpen={isLightboxOpen}
        onClose={() => setIsLightboxOpen(false)}
        images={galleryData}
        currentIndex={selectedImageIndex}
        onPrev={handlePrev}
        onNext={handleNext}
      />
    </div>
  );
}
