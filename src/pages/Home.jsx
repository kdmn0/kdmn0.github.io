import { Component, Suspense, lazy, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { ArrowRight, FileText, Mail } from 'lucide-react';
import { FaGithub } from 'react-icons/fa';
import ProjectCard from '../components/ProjectCard';
import LanyardStaticFallback from '../components/LanyardStaticFallback';
import SEO from '../components/SEO';
import { getProjects } from '../data/projectsData';
import { SOCIAL_URLS } from '../data/socials';
import { markHeroLoading, markHeroReady, releaseHero } from '../lib/heroReady';

const Lanyard = lazy(() => import('../components/Lanyard'));

function shouldUseLightweightHero() {
  if (typeof window === 'undefined') return true;
  const isMobileViewport = window.matchMedia?.('(max-width: 767px)').matches ?? false;
  const prefersReducedMotion =
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const saveData = Boolean(navigator.connection?.saveData);
  const lowCores =
    typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 2;

  return isMobileViewport || prefersReducedMotion || saveData || lowCores || !hasWebGL();
}

// GPU blocklisted or hardware acceleration off: Three.js would only log
// "Error creating WebGL context" and leave the hero empty, so use the static badge.
let webglSupport;
function hasWebGL() {
  if (webglSupport !== undefined) return webglSupport;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    webglSupport = Boolean(gl);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    webglSupport = false;
  }
  return webglSupport;
}

class CanvasErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    markHeroReady();
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback ?? null;
    }
    return this.props.children;
  }
}

const LANYARD_PHOTO = '/img/lanyard-photo.webp';

export default function Home() {
  const { t, i18n } = useTranslation();
  const [heroMode, setHeroMode] = useState('ssr'); // 'ssr' | 'static' | '3d-idle'
  const lang = i18n.language?.startsWith('en') ? 'en' : 'tr';
  const resumeUrl = lang === 'tr' ? '/documents/resume-tr.pdf' : '/documents/resume.pdf';

  useEffect(() => {
    let idleHandle = null;
    let timeoutHandle = null;

    const evaluateMode = () => {
      if (shouldUseLightweightHero()) {
        setHeroMode('static');
        markHeroReady();
        return;
      }

      // Snowfall waits until the 3D card has finished its (blocking) setup.
      markHeroLoading();

      // Warm the badge photo cache so the 3D card can paint it on its first frames
      const photo = new Image();
      photo.src = LANYARD_PHOTO;

      // Defer Three.js Lanyard chunk download & WebGL initialization until browser is idle
      if (typeof window.requestIdleCallback === 'function') {
        idleHandle = window.requestIdleCallback(
          () => {
            setHeroMode('3d-idle');
          },
          { timeout: 1200 }
        );
      } else {
        timeoutHandle = window.setTimeout(() => {
          setHeroMode('3d-idle');
        }, 180);
      }
    };

    evaluateMode();

    const mq = window.matchMedia?.('(max-width: 767px)');
    const handleViewportChange = () => {
      if (shouldUseLightweightHero()) {
        setHeroMode('static');
        markHeroReady();
      } else {
        setHeroMode('3d-idle');
      }
    };
    mq?.addEventListener?.('change', handleViewportChange);

    return () => {
      if (idleHandle !== null && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleHandle);
      }
      if (timeoutHandle !== null) {
        window.clearTimeout(timeoutHandle);
      }
      mq?.removeEventListener?.('change', handleViewportChange);
      releaseHero();
    };
  }, []);

  const projectsData = getProjects(t, { featuredOnly: true });

  return (
    <div className="w-full space-y-16 pb-16">
      <SEO
        title={t('seo.home.title')}
        description={t('seo.home.description')}
        keywords={t('seo.home.keywords')}
        path=""
      />
      {/* 1. HERO SECTION */}
      <section className="w-full min-h-[calc(100vh-4rem)] flex items-center justify-center relative overflow-hidden">
        {/* Desktop 3D Lanyard Component (loaded on idle; skipped completely on mobile/low-power) */}
        {heroMode === '3d-idle' && (
          <div className="hidden md:block absolute inset-0 w-full h-full z-0">
            <CanvasErrorBoundary fallback={null}>
              <Suspense fallback={null}>
                <Lanyard
                  portraitImage={LANYARD_PHOTO}
                  cardColor="#e9e9e6"
                  anchor="left"
                  finish="matte"
                  metal="graphite"
                  size={0.56}
                  strapLength={0.48}
                />
              </Suspense>
            </CanvasErrorBoundary>
          </div>
        )}

        {/* Hero Content Grid - Aligned with max-w-6xl */}
        <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 relative z-10 flex flex-col md:flex-row items-center justify-between min-h-[calc(100vh-4rem)] py-8 md:py-0 pointer-events-none gap-6 md:gap-0">
          {/* Left column: empty space for 3D Lanyard on desktop, static badge fallback when in static mode on desktop */}
          <div className="hidden md:flex md:w-1/2 items-center justify-center pointer-events-none">
            {heroMode === 'static' && <LanyardStaticFallback />}
          </div>

          <div className="w-full md:w-1/2 flex flex-col items-center md:items-start text-center md:text-left space-y-4 sm:space-y-6 pointer-events-none">
            <motion.h1
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5 }}
              className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-black tracking-tight text-textMain pointer-events-auto"
            >
              {t('home.heading')}
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.15 }}
              className="text-base sm:text-xl md:text-2xl text-textMuted max-w-2xl pointer-events-auto font-light"
            >
              {t('home.subtitle')}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.28 }}
              className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 sm:gap-3 pt-1 pointer-events-auto"
            >
              <a
                href={resumeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 sm:px-6 sm:py-3 rounded-xl bg-brand hover:bg-brandHover text-white text-sm font-semibold shadow-[0_0_20px_rgba(37,99,235,0.4)] hover:shadow-[0_0_28px_rgba(37,99,235,0.65)] transition-all cursor-pointer"
              >
                <FileText size={16} />
                <span>{t('home.viewResume')}</span>
              </a>

              <a
                href={SOCIAL_URLS.github}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 sm:px-5 sm:py-3 rounded-xl bg-black/50 hover:bg-white/[0.1] backdrop-blur-md border border-white/15 hover:border-white/30 text-textMain text-sm font-semibold transition-all cursor-pointer"
              >
                <FaGithub size={16} />
                <span>{t('home.githubBtn')}</span>
              </a>

              <Link
                to={`/${lang}/contact`}
                className="inline-flex items-center gap-2 px-4 py-2.5 sm:px-5 sm:py-3 rounded-xl bg-black/50 hover:bg-brand/15 backdrop-blur-md border border-white/15 hover:border-brand/45 text-textMain hover:text-white text-sm font-semibold transition-all cursor-pointer"
              >
                <Mail size={16} />
                <span>{t('home.getInTouch')}</span>
              </Link>
            </motion.div>
          </div>

          {/* Mobile static badge fallback — zero Three.js / WebGL cost on phones */}
          <div className="md:hidden w-full flex justify-center">
            <LanyardStaticFallback />
          </div>
        </div>
      </section>

      <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 space-y-24">
        {/* 2. PROJECTS PREVIEW SECTION */}
        <section className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-2xl sm:text-3xl font-bold text-textMain tracking-tight">
                {t('home.projectsHeading')}
              </h2>
              <p className="text-sm sm:text-base text-textMuted max-w-xl">
                {t('home.projectsSubtitle')}
              </p>
            </div>

            <Link
              to={`/${lang}/projects`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-secondary/80 hover:bg-secondary text-sm font-semibold text-brand hover:text-white border border-brand/20 hover:border-brand/50 transition-all group self-start sm:self-auto shrink-0"
            >
              <span>{t('home.allProjects')}</span>
              <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projectsData.map((project) => (
              <ProjectCard key={project.id} {...project} />
            ))}
          </div>
        </section>

        <hr className="border-secondary/60" />

        {/* 3. CONTACT PREVIEW SECTION */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-1">
              <h2 className="text-2xl sm:text-3xl font-bold text-textMain tracking-tight">
                {t('home.contactHeading')}
              </h2>
              <p className="text-sm sm:text-base text-textMuted max-w-xl">
                {t('home.contactSubtitle')}
              </p>
            </div>

            <Link
              to={`/${lang}/contact`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-secondary/80 hover:bg-secondary text-sm font-semibold text-brand hover:text-white border border-brand/20 hover:border-brand/50 transition-all group self-start sm:self-auto shrink-0"
            >
              <span>{t('home.contactPageBtn')}</span>
              <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
