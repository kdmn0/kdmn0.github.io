import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'motion/react';
import { Award, Calendar, MapPin, RotateCw, User, X } from 'lucide-react';
import { badgesData } from '../data/badgesData';
import { resolveLocalizedField } from '../data/galleryData';
import SEO from '../components/SEO';
import GalleryTabs from '../components/GalleryTabs';
import './Badges.css';

const OWNER_NAME = 'Yiğit Arda Kıdıman';
const OWNER_INITIALS = 'YK';

function subscribeToViewport(callback) {
  const queries = ['(min-width: 640px)', '(min-width: 1024px)'].map((q) => window.matchMedia(q));
  queries.forEach((q) => q.addEventListener('change', callback));
  return () => queries.forEach((q) => q.removeEventListener('change', callback));
}

function getPerRowSnapshot() {
  if (window.innerWidth >= 1024) return 4;
  if (window.innerWidth >= 640) return 3;
  return 2;
}

function getServerPerRowSnapshot() {
  return 4;
}

function chunk(list, size) {
  const rows = [];
  for (let i = 0; i < list.length; i += size) rows.push(list.slice(i, i + size));
  return rows;
}

/** Front of a badge: the real photo if there is one, otherwise a drawn card. */
function AwardSeal({ badge, lang }) {
  if (!badge.award) return null;
  return (
    <span className="badge-award" title={resolveLocalizedField(badge.award, lang)}>
      <Award size="55%" strokeWidth={2.4} />
    </span>
  );
}

function BadgeFace({ badge, lang, alt, sizes, eager = false }) {
  const image = badge.cardImage;
  if (image) {
    return (
      <div className="badge-face badge-face--photo" style={{ aspectRatio: `${image.width} / ${image.height}` }}>
        <img
          src={image.src}
          srcSet={image.srcSet}
          sizes={sizes}
          width={image.width}
          height={image.height}
          alt={alt}
          className="badge-face-image"
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
        />
        <AwardSeal badge={badge} lang={lang} />
      </div>
    );
  }

  const organizer = resolveLocalizedField(badge.organizer, lang);

  return (
    <div className="badge-face" role="img" aria-label={alt}>
      <span className="badge-slot" />
      <AwardSeal badge={badge} lang={lang} />
      <div className="badge-head">
        {organizer && <div className="badge-organizer">{organizer}</div>}
        <div className="badge-event">{resolveLocalizedField(badge.event, lang)}</div>
      </div>
      <div className="badge-body">
        <div className="badge-avatar">{OWNER_INITIALS}</div>
        <div className="badge-name" lang="tr">{OWNER_NAME}</div>
      </div>
      {badge.year && <div className="badge-year">{badge.year}</div>}
      <div className="badge-role">{resolveLocalizedField(badge.role, lang)}</div>
    </div>
  );
}

// Pendulum tuning (per animation frame at ~60 fps): a card hangs still until
// the pointer brushes past it, then swings and settles like a real lanyard.
const SWING_STIFFNESS = 0.014; // pull back toward hanging straight
const SWING_DAMPING = 0.06; // energy lost per frame (settles in ~3 s)
const SWING_PUSH = 0.004; // deg/frame of spin per px of fast pointer movement
const SWING_MAX_VEL = 1.1; // deg/frame, caps a hard swipe at roughly 9 deg

/** Steps the pendulum each frame until it hangs still again. */
function runPendulum(s, elRef) {
  const tick = () => {
    s.vel += -SWING_STIFFNESS * s.angle - SWING_DAMPING * s.vel;
    s.angle += s.vel;
    const el = elRef.current;
    if (Math.abs(s.angle) < 0.02 && Math.abs(s.vel) < 0.01) {
      s.angle = 0;
      s.vel = 0;
      s.raf = 0;
      if (el) el.style.transform = '';
      return;
    }
    if (el) el.style.transform = `rotate(${s.angle.toFixed(3)}deg)`;
    s.raf = requestAnimationFrame(tick);
  };
  s.raf = requestAnimationFrame(tick);
}

/** Damped-pendulum swing driven by how fast the pointer crosses the card. */
function usePendulum() {
  const swingRef = useRef(null);
  const state = useRef({ angle: 0, vel: 0, raf: 0, lastX: null, reduced: false });

  useEffect(() => {
    const s = state.current;
    s.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return () => cancelAnimationFrame(s.raf);
  }, []);

  const onPointerMove = useCallback(
    (e) => {
      const s = state.current;
      if (s.reduced) return;
      const dx = s.lastX == null ? 0 : e.clientX - s.lastX;
      s.lastX = e.clientX;
      if (!dx) return;
      // The pointer drags the card's lower part, so it tilts opposite to the pivot.
      // Slow movement barely nudges the card; a quick pass gives it a real push.
      const speed = Math.min(1, Math.abs(dx) / 14);
      s.vel = Math.max(-SWING_MAX_VEL, Math.min(SWING_MAX_VEL, s.vel + dx * SWING_PUSH * speed));
      if (!s.raf) runPendulum(s, swingRef);
    },
    []
  );

  const onPointerLeave = useCallback(() => {
    state.current.lastX = null;
  }, []);

  return { swingRef, onPointerMove, onPointerLeave };
}

/**
 * Hook on the rail, a folded fabric strap in the event's colour, a crimp,
 * a swivel ring and a bulldog clip that bites the top edge of the card.
 * `length` is the strap's drop in px; ids are per badge so SVG defs don't clash.
 */
function LanyardStrap({ id, length }) {
  const L = length;
  const metal = `metal-${id}`;
  const metalV = `metal-v-${id}`;
  const weave = `weave-${id}`;
  const shade = `shade-${id}`;
  const tuck = `tuck-${id}`;
  const h = L + 40;

  return (
    <svg
      className="lanyard-svg"
      width="64"
      height={h}
      viewBox={`0 0 64 ${h}`}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={metal} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#71717a" />
          <stop offset="0.35" stopColor="#f4f4f5" />
          <stop offset="0.6" stopColor="#a1a1aa" />
          <stop offset="1" stopColor="#52525b" />
        </linearGradient>
        <linearGradient id={metalV} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#e4e4e7" />
          <stop offset="0.45" stopColor="#a1a1aa" />
          <stop offset="1" stopColor="#3f3f46" />
        </linearGradient>
        <pattern id={weave} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="4" height="4" fill="transparent" />
          <rect width="1.2" height="4" fill="rgba(255,255,255,0.13)" />
        </pattern>
        <linearGradient id={shade} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="rgba(0,0,0,0.28)" />
          <stop offset="0.5" stopColor="rgba(255,255,255,0.08)" />
          <stop offset="1" stopColor="rgba(0,0,0,0.3)" />
        </linearGradient>
        <linearGradient id={tuck} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="rgba(0,0,0,0.55)" />
          <stop offset="1" stopColor="rgba(0,0,0,0)" />
        </linearGradient>
      </defs>

      {/* Two strands running straight out of the shelf (the plank covers the svg
          above y≈4) and converging into the crimp. */}
      <g className="lanyard-strand">
        <polygon points={`22,0 29.5,0 31.5,${L} 25.5,${L}`} />
        <polygon points={`34.5,0 42,0 38.5,${L} 32.5,${L}`} />
      </g>
      <g fill={`url(#${weave})`}>
        <polygon points={`22,0 29.5,0 31.5,${L} 25.5,${L}`} />
        <polygon points={`34.5,0 42,0 38.5,${L} 32.5,${L}`} />
      </g>
      <g fill={`url(#${shade})`}>
        <polygon points={`22,0 29.5,0 31.5,${L} 25.5,${L}`} />
        <polygon points={`34.5,0 42,0 38.5,${L} 32.5,${L}`} opacity="0.8" />
      </g>
      {/* shadow of the shelf on the straps, right where they come out of it */}
      <g fill={`url(#${tuck})`}>
        <polygon points="22,4 29.6,4 29.8,10 22.4,10" />
        <polygon points="34.4,4 42,4 41.6,10 34.2,10" />
      </g>
      {/* stitched edges */}
      <g stroke="rgba(255,255,255,0.35)" strokeWidth="0.7" strokeDasharray="2 2">
        <line x1="23.3" y1="7" x2="26.6" y2={L - 2} />
        <line x1="28.3" y1="7" x2="30.4" y2={L - 2} />
        <line x1="35.7" y1="7" x2="33.6" y2={L - 2} />
        <line x1="40.7" y1="7" x2="37.4" y2={L - 2} />
      </g>

      {/* Crimp ferrule */}
      <rect x="23.5" y={L - 3} width="17" height="10" rx="2.5" fill={`url(#${metal})`} />
      <line x1="24.5" y1={L + 1} x2="39.5" y2={L + 1} stroke="rgba(0,0,0,0.25)" strokeWidth="0.8" />
      <line x1="24.5" y1={L + 3.5} x2="39.5" y2={L + 3.5} stroke="rgba(0,0,0,0.25)" strokeWidth="0.8" />

      {/* Swivel ring */}
      <circle cx="32" cy={L + 12} r="4.2" fill="none" stroke={`url(#${metal})`} strokeWidth="2.4" />

      {/* Bulldog clip: hinge, jaw plate and the grip teeth */}
      <rect x="27" y={L + 15} width="10" height="5" rx="1.5" fill={`url(#${metalV})`} />
      <path
        d={`M21 ${L + 19} H43 a2 2 0 0 1 2 2 V${L + 35} a3 3 0 0 1 -3 3 H22 a3 3 0 0 1 -3 -3 V${L + 21} a2 2 0 0 1 2 -2 Z`}
        fill={`url(#${metal})`}
        stroke="rgba(0,0,0,0.35)"
        strokeWidth="0.6"
      />
      <rect x="24" y={L + 23} width="16" height="2" rx="1" fill="rgba(0,0,0,0.22)" />
      <rect x="24" y={L + 27} width="16" height="2" rx="1" fill="rgba(0,0,0,0.22)" />
      <rect x="24" y={L + 31} width="16" height="2" rx="1" fill="rgba(0,0,0,0.22)" />
    </svg>
  );
}

function BadgeHanger({ badge, index, lang, alt, onOpen }) {
  const { swingRef, onPointerMove, onPointerLeave } = usePendulum();
  return (
    <li>
      <button
        type="button"
        className="badge-hanger"
        data-no-snow
        onClick={onOpen}
        aria-haspopup="dialog"
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        style={{ '--accent': badge.accent }}
      >
        <span className="badge-swing" ref={swingRef}>
          <LanyardStrap id={badge.id} length={56 + ((index * 3) % 4) * 8} />
          <span className="badge-card">
            <BadgeFace badge={badge} lang={lang} alt={alt} sizes="(max-width: 640px) 45vw, 210px" />
          </span>
        </span>
      </button>
    </li>
  );
}

function DetailRow({ icon: Icon, label, value }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-2.5">
      <Icon size={15} className="mt-0.5 shrink-0 text-zinc-500" aria-hidden="true" />
      <div className="min-w-0">
        <div className="text-[11px] uppercase tracking-wider text-zinc-500">{label}</div>
        <div className="text-sm text-zinc-100">{value}</div>
      </div>
    </div>
  );
}

function BadgeDetail({ badge, lang, alt, onClose }) {
  const { t } = useTranslation();
  const [flipped, setFlipped] = useState(false);
  const closeRef = useRef(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  const event = resolveLocalizedField(badge.event, lang);
  const note = resolveLocalizedField(badge.note, lang);

  return (
    <motion.div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={event}
      data-lenis-prevent
    >
      <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        className="absolute top-4 right-4 p-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        aria-label={t('badges.close')}
      >
        <X size={18} />
      </button>

      <motion.div
        className="flex flex-col items-center gap-5"
        initial={{ y: -40, rotate: -6, opacity: 0 }}
        animate={{ y: 0, rotate: 0, opacity: 1 }}
        exit={{ y: 30, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 160, damping: 14 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="badge-flip" style={{ '--accent': badge.accent }}>
          <div className={`badge-flip-inner ${flipped ? 'is-flipped' : ''}`}>
            <div className="badge-flip-side" aria-hidden={flipped}>
              <BadgeFace badge={badge} lang={lang} alt={alt} sizes="(max-width: 400px) 78vw, 300px" eager />
            </div>
            <div className="badge-flip-side badge-flip-back p-5 flex flex-col gap-4 text-left" aria-hidden={!flipped}>
              <h2 className="font-archivo font-extrabold text-xl leading-tight text-white">{event}</h2>
              <div className="flex flex-col gap-3">
                <DetailRow icon={User} label={t('badges.role')} value={resolveLocalizedField(badge.role, lang)} />
                <DetailRow icon={Calendar} label={t('badges.year')} value={badge.year} />
                <DetailRow icon={MapPin} label={t('badges.city')} value={badge.city} />
                <DetailRow icon={Award} label={t('badges.award')} value={resolveLocalizedField(badge.award, lang)} />
              </div>
              {note && <p className="text-sm leading-relaxed text-zinc-300">{note}</p>}
              {badge.photo && (
                <img
                  src={badge.photo}
                  alt={t('badges.eventPhoto', { event })}
                  className="mt-auto w-full aspect-[4/3] object-cover rounded-lg border border-white/10"
                  loading="lazy"
                  decoding="async"
                />
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setFlipped((f) => !f)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-sm font-medium text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <RotateCw size={15} />
          {flipped ? t('badges.flipFront') : t('badges.flipBack')}
        </button>
      </motion.div>
    </motion.div>
  );
}

export default function Badges() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'tr';
  const [openId, setOpenId] = useState(null);
  const perRow = useSyncExternalStore(subscribeToViewport, getPerRowSnapshot, getServerPerRowSnapshot);

  const rows = useMemo(() => chunk(badgesData, perRow), [perRow]);
  const closeDetail = useCallback(() => setOpenId(null), []);
  const openBadge = badgesData.find((b) => b.id === openId) || null;

  const altFor = (badge) => t('badges.cardAlt', { event: resolveLocalizedField(badge.event, lang) });

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <SEO
        title={t('seo.badges.title')}
        description={t('seo.badges.description')}
        keywords={t('seo.badges.keywords')}
        path="badges"
      />
      <GalleryTabs active="badges" />

      {/* The gallery tabs already name the page; keep the heading for screen readers only, like Gallery. */}
      <h1 className="sr-only">{t('badges.heading')} - {t('badges.subtitle')}</h1>

      <div className="flex flex-col gap-6">
        {rows.map((row, rowIndex) => (
          <section key={rowIndex} className="badge-row">
            {/* rounded-[3px] also lets Snowfall pile snow on the shelf */}
            <div className="badge-shelf rounded-[3px]">
              <span className="badge-shelf-bracket" style={{ left: '6%' }} />
              <span className="badge-shelf-bracket" style={{ left: '94%' }} />
            </div>
            <ul className="badge-row-grid" style={{ '--per-row': perRow }}>
              {row.map((badge, i) => (
                <BadgeHanger
                  key={badge.id}
                  badge={badge}
                  index={rowIndex * perRow + i}
                  lang={lang}
                  alt={altFor(badge)}
                  onOpen={() => setOpenId(badge.id)}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>

      <AnimatePresence>
        {openBadge && (
          <BadgeDetail
            key={openBadge.id}
            badge={openBadge}
            lang={lang}
            alt={altFor(openBadge)}
            onClose={closeDetail}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
