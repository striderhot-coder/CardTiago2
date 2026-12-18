import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  FaBookOpen,
  FaChevronLeft,
  FaChevronRight,
  FaListUl,
  FaTimes,
  FaScroll,
  FaExpand,
  FaRedo,
  FaExternalLinkAlt,
  FaImages,
  FaArrowRight,
  FaCheck,
} from 'react-icons/fa'
import { BOOK_META, CHAPTERS, TOTAL_READING_MINUTES } from '../data/convergingRealityData'
import './ConvergeReality.css'

const STORAGE_KEY = 'tiago_converging_reality_reader_v1'
const FONT_SIZES = ['sm', 'md', 'lg', 'xl']
const FONT_LABELS = { sm: 'Small', md: 'Medium', lg: 'Large', xl: 'X-Large' }
const THEMES = [
  { id: 'night', label: 'Night' },
  { id: 'sepia', label: 'Sepia' },
  { id: 'paper', label: 'Paper' },
]

// Page indices: 0 = cover, 1..CHAPTERS.length = chapters, CHAPTERS.length + 1 = finale
const TOTAL_PAGES = CHAPTERS.length + 2
const FINALE_INDEX = TOTAL_PAGES - 1

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

const ALL_ARTWORKS = [
  {
    src: BOOK_META.cover,
    title: 'Cover — Converging Reality',
    chapterLabel: 'Book Cover',
    alt: BOOK_META.coverAlt,
  },
  ...CHAPTERS.flatMap((ch) => {
    const items = []
    if (ch.inlineBanner) {
      items.push({
        src: ch.inlineBanner.src,
        title: ch.inlineBanner.title,
        chapterLabel: `${ch.label} · ${ch.title}`,
        alt: ch.inlineBanner.alt,
      })
    }
    if (ch.illustration) {
      items.push({
        src: ch.illustration.src,
        title: ch.illustration.title,
        chapterLabel: `${ch.label} · ${ch.title}`,
        alt: ch.illustration.alt,
      })
    }
    return items
  }),
]

const ConvergeReality = () => {
  const saved = useMemo(() => loadSavedState(), [])

  const [viewMode, setViewMode] = useState(
    saved?.viewMode === 'scroll' ? 'scroll' : 'paged'
  )
  const [theme, setTheme] = useState(
    THEMES.some((t) => t.id === saved?.theme) ? saved.theme : 'night'
  )
  const [fontSize, setFontSize] = useState(
    FONT_SIZES.includes(saved?.fontSize) ? saved.fontSize : 'md'
  )
  const [currentPage, setCurrentPage] = useState(() => {
    const p = Number(saved?.lastPage)
    return Number.isInteger(p) && p >= 0 && p < TOTAL_PAGES ? p : 0
  })
  const [resumeCandidate] = useState(() => {
    const p = Number(saved?.lastPage)
    return Number.isInteger(p) && p >= 1 && p < FINALE_INDEX ? p : null
  })
  const [tocOpen, setTocOpen] = useState(false)
  const [lightboxIdx, setLightboxIdx] = useState(null)
  const [pageDir, setPageDir] = useState('next')
  const [scrollProgress, setScrollProgress] = useState(0)
  const [activeScrollChapter, setActiveScrollChapter] = useState(0)

  const readerTopRef = useRef(null)
  const touchStartRef = useRef(null)

  // Persist reader preferences & progress
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          viewMode,
          theme,
          fontSize,
          lastPage: currentPage,
        })
      )
    } catch {
      // Ignore storage quota or private mode errors
    }
  }, [viewMode, theme, fontSize, currentPage])

  const scrollToReaderTop = useCallback(() => {
    if (!readerTopRef.current) return
    const rect = readerTopRef.current.getBoundingClientRect()
    const targetTop = window.scrollY + rect.top - 88
    window.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' })
  }, [])

  const goToPage = useCallback(
    (nextIndex, shouldScroll = true) => {
      const clamped = Math.max(0, Math.min(FINALE_INDEX, nextIndex))
      setPageDir(clamped >= currentPage ? 'next' : 'prev')
      setCurrentPage(clamped)
      setTocOpen(false)
      if (shouldScroll) {
        requestAnimationFrame(scrollToReaderTop)
      }
    },
    [currentPage, scrollToReaderTop]
  )

  const jumpToTarget = useCallback(
    (pageIndex) => {
      setTocOpen(false)
      if (viewMode === 'paged') {
        goToPage(pageIndex, true)
      } else {
        setCurrentPage(pageIndex)
        const targetId =
          pageIndex === 0
            ? 'cr-scroll-cover'
            : pageIndex === FINALE_INDEX
            ? 'cr-scroll-finale'
            : CHAPTERS[pageIndex - 1].id
        const el = document.getElementById(targetId)
        if (el) {
          const top = el.getBoundingClientRect().top + window.scrollY - 150
          window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
        }
      }
    },
    [viewMode, goToPage]
  )

  const openArtworkBySrc = useCallback((src) => {
    const idx = ALL_ARTWORKS.findIndex((a) => a.src === src)
    if (idx !== -1) setLightboxIdx(idx)
  }, [])

  const stepFontSize = (delta) => {
    const idx = FONT_SIZES.indexOf(fontSize)
    const next = Math.max(0, Math.min(FONT_SIZES.length - 1, idx + delta))
    setFontSize(FONT_SIZES[next])
  }

  // Track continuous scroll progress & active chapter in Scroll Mode
  useEffect(() => {
    if (viewMode !== 'scroll') return

    const handleScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight
      if (docHeight > 0) {
        const pct = Math.max(0, Math.min(100, (window.scrollY / docHeight) * 100))
        setScrollProgress(pct)
      }

      const probeY = window.scrollY + 210
      let activeIdx = 0
      CHAPTERS.forEach((ch, i) => {
        const el = document.getElementById(ch.id)
        if (el && el.offsetTop <= probeY) {
          activeIdx = i + 1
        }
      })
      const finaleEl = document.getElementById('cr-scroll-finale')
      if (finaleEl && finaleEl.offsetTop <= probeY) {
        activeIdx = FINALE_INDEX
      }
      setActiveScrollChapter(activeIdx)
    }

    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('resize', handleScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('resize', handleScroll)
    }
  }, [viewMode])

  // Keyboard navigation for reader, drawer & lightbox
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return

      if (lightboxIdx !== null) {
        if (e.key === 'Escape') setLightboxIdx(null)
        else if (e.key === 'ArrowRight')
          setLightboxIdx((i) => (i + 1) % ALL_ARTWORKS.length)
        else if (e.key === 'ArrowLeft')
          setLightboxIdx((i) => (i - 1 + ALL_ARTWORKS.length) % ALL_ARTWORKS.length)
        return
      }

      if (tocOpen) {
        if (e.key === 'Escape') setTocOpen(false)
        return
      }

      if (viewMode === 'paged') {
        if (e.key === 'ArrowRight') goToPage(currentPage + 1)
        else if (e.key === 'ArrowLeft') goToPage(currentPage - 1)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [lightboxIdx, tocOpen, viewMode, currentPage, goToPage])

  // Lock body scroll when modal/drawer open
  useEffect(() => {
    if (tocOpen || lightboxIdx !== null) {
      const prev = document.body.style.overflow
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = prev
      }
    }
  }, [tocOpen, lightboxIdx])

  // Touch swipe handlers for paged mode
  const handleTouchStart = (e) => {
    if (viewMode !== 'paged' || e.touches.length !== 1) return
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      time: Date.now(),
    }
  }

  const handleTouchEnd = (e) => {
    if (viewMode !== 'paged' || !touchStartRef.current) return
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y
    const dt = Date.now() - touchStartRef.current.time
    touchStartRef.current = null

    // Ignore vertical scrolls or slow drags
    if (dt > 600 || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.6) return

    if (dx < 0 && currentPage < FINALE_INDEX) {
      goToPage(currentPage + 1)
    } else if (dx > 0 && currentPage > 0) {
      goToPage(currentPage - 1)
    }
  }

  const progressPercent =
    viewMode === 'scroll'
      ? scrollProgress
      : Math.round((currentPage / FINALE_INDEX) * 100)

  const currentLabel = (() => {
    const idx = viewMode === 'scroll' ? activeScrollChapter : currentPage
    if (idx === 0) return 'Cover'
    if (idx === FINALE_INDEX) return 'End of Part 1'
    return `${CHAPTERS[idx - 1].label}: ${CHAPTERS[idx - 1].title}`
  })()

  const activeChapterObj =
    currentPage >= 1 && currentPage <= CHAPTERS.length
      ? CHAPTERS[currentPage - 1]
      : null

  const renderArtworkPlate = (art, className = '') => (
    <figure className={`cr-figure ${className}`}>
      <button
        type="button"
        className="cr-figure-btn"
        onClick={() => openArtworkBySrc(art.src)}
        aria-label={`View ${art.title} artwork full screen`}
      >
        <img src={art.src} alt={art.alt} loading="lazy" decoding="async" />
        <span className="cr-figure-zoom" aria-hidden="true">
          <FaExpand /> Enlarge
        </span>
      </button>
      <figcaption className="cr-figcaption">
        <span className="cr-figcaption-title">{art.title}</span>
        <span className="cr-figcaption-hint">Tap to zoom</span>
      </figcaption>
    </figure>
  )

  const renderCover = (isScrollMode = false) => (
    <section
      id={isScrollMode ? 'cr-scroll-cover' : undefined}
      className="cr-sheet cr-cover-sheet"
    >
      <div className="cr-cover-grid">
        <div className="cr-cover-art-col">
          <button
            type="button"
            className="cr-cover-frame"
            onClick={() => openArtworkBySrc(BOOK_META.cover)}
            aria-label="Enlarge book cover illustration"
          >
            <img
              src={BOOK_META.cover}
              alt={BOOK_META.coverAlt}
              decoding="async"
            />
            <span className="cr-figure-zoom" aria-hidden="true">
              <FaExpand /> View Cover
            </span>
          </button>
        </div>

        <div className="cr-cover-info-col">
          <span className="cr-kicker">{BOOK_META.subtitle}</span>
          <h1 className="cr-book-title">{BOOK_META.title}</h1>
          <p className="cr-book-author">
            Written &amp; Illustrated by <strong>{BOOK_META.author}</strong>
          </p>
          <p className="cr-book-tagline">{BOOK_META.tagline}</p>

          <div className="cr-cover-meta">
            <span>{CHAPTERS.length} Chapters</span>
            <span className="cr-dot" aria-hidden="true">
              •
            </span>
            <span>{ALL_ARTWORKS.length} Illustrations</span>
            <span className="cr-dot" aria-hidden="true">
              •
            </span>
            <span>~{TOTAL_READING_MINUTES} min read</span>
          </div>

          <div className="cr-cover-actions">
            <button
              type="button"
              className="cr-btn cr-btn-primary"
              onClick={() => jumpToTarget(1)}
            >
              <FaBookOpen /> Start Reading
            </button>

            {resumeCandidate && viewMode === 'paged' && currentPage === 0 && (
              <button
                type="button"
                className="cr-btn cr-btn-secondary"
                onClick={() => goToPage(resumeCandidate)}
              >
                Resume {CHAPTERS[resumeCandidate - 1].label}
              </button>
            )}
          </div>

          <div className="cr-cover-toc">
            <div className="cr-cover-toc-heading">Contents</div>
            <div className="cr-cover-toc-list">
              {CHAPTERS.map((ch, idx) => (
                <button
                  key={ch.id}
                  type="button"
                  className="cr-cover-toc-item"
                  onClick={() => jumpToTarget(idx + 1)}
                >
                  <span className="cr-toc-num">{String(ch.number).padStart(2, '0')}</span>
                  <span className="cr-toc-name">{ch.title}</span>
                  <span className="cr-toc-time">{ch.readTime}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )

  const renderChapter = (chapter, isScrollMode = false) => (
    <article
      key={chapter.id}
      id={isScrollMode ? chapter.id : undefined}
      className="cr-sheet cr-chapter-sheet"
    >
      <header className="cr-chapter-header">
        <div className="cr-chapter-eyebrow">
          <span className="cr-chapter-badge">{chapter.label}</span>
          <span className="cr-chapter-readtime">{chapter.readTime}</span>
        </div>
        <h2 className="cr-chapter-title">{chapter.title}</h2>
        <div className="cr-ornament" aria-hidden="true">
          <span className="cr-ornament-line" />
          <span className="cr-ornament-diamond" />
          <span className="cr-ornament-line" />
        </div>
      </header>

      <div className="cr-prose">
        {chapter.paragraphs.map((para, pIdx) => {
          const isDialogue =
            para.startsWith('“--') || para.startsWith('"--') || para.startsWith('—')
          return (
            <p
              key={pIdx}
              className={`${pIdx === 0 ? 'cr-dropcap' : ''} ${
                isDialogue ? 'cr-dialogue' : ''
              }`.trim()}
            >
              {para}
            </p>
          )
        })}
      </div>

      {chapter.inlineBanner &&
        renderArtworkPlate(chapter.inlineBanner, 'cr-figure-banner')}

      {chapter.illustration &&
        renderArtworkPlate(chapter.illustration, 'cr-figure-plate')}
    </article>
  )

  const renderFinale = (isScrollMode = false) => (
    <section
      id={isScrollMode ? 'cr-scroll-finale' : undefined}
      className="cr-sheet cr-finale-sheet"
    >
      <div className="cr-finale-header">
        <span className="cr-kicker">End of Part 1</span>
        <h2 className="cr-finale-title">To Be Continued…</h2>
        <p className="cr-finale-copy">
          Thank you for reading <strong>{BOOK_META.title}</strong>. Explore the
          full gallery of artwork from this chapter below or discover more of the
          universe across the portfolio.
        </p>
      </div>

      <div className="cr-gallery-heading">
        <FaImages aria-hidden="true" /> Book Artwork Gallery
      </div>
      <div className="cr-gallery-grid">
        {ALL_ARTWORKS.map((art, idx) => (
          <button
            key={art.src}
            type="button"
            className="cr-gallery-card"
            onClick={() => setLightboxIdx(idx)}
          >
            <img src={art.src} alt={art.alt} loading="lazy" decoding="async" />
            <div className="cr-gallery-card-meta">
              <strong>{art.title}</strong>
              <span>{art.chapterLabel}</span>
            </div>
          </button>
        ))}
      </div>

      <div className="cr-finale-actions">
        <button
          type="button"
          className="cr-btn cr-btn-primary"
          onClick={() => jumpToTarget(0)}
        >
          <FaRedo /> Read Again
        </button>
        <Link to="/universe" className="cr-btn cr-btn-secondary">
          Explore Scenario &amp; Cards <FaArrowRight />
        </Link>
        <a
          href={BOOK_META.legacyUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="cr-btn cr-btn-ghost"
        >
          Original PDF Export <FaExternalLinkAlt />
        </a>
      </div>
    </section>
  )

  return (
    <div
      ref={readerTopRef}
      className={`cr-reader cr-theme-${theme} cr-font-${fontSize}`}
    >
      {/* Sticky Reader Toolbar */}
      <div className="cr-toolbar" role="region" aria-label="Book reader controls">
        <div className="cr-toolbar-inner">
          <div className="cr-toolbar-left">
            <button
              type="button"
              className="cr-tool-btn cr-toc-trigger"
              onClick={() => setTocOpen(true)}
              aria-expanded={tocOpen}
              aria-controls="cr-toc-drawer"
            >
              <FaListUl />
              <span>Chapters</span>
            </button>
            <span className="cr-current-indicator" title={currentLabel}>
              {currentLabel}
            </span>
          </div>

          <div className="cr-toolbar-right">
            {/* View Mode Switcher */}
            <div className="cr-segmented" role="group" aria-label="Reading mode">
              <button
                type="button"
                className={`cr-seg-btn ${viewMode === 'paged' ? 'active' : ''}`}
                onClick={() => setViewMode('paged')}
                aria-pressed={viewMode === 'paged'}
                title="Page-by-page book view"
              >
                <FaBookOpen />
                <span className="cr-hide-xs">Pages</span>
              </button>
              <button
                type="button"
                className={`cr-seg-btn ${viewMode === 'scroll' ? 'active' : ''}`}
                onClick={() => setViewMode('scroll')}
                aria-pressed={viewMode === 'scroll'}
                title="Continuous scroll view"
              >
                <FaScroll />
                <span className="cr-hide-xs">Scroll</span>
              </button>
            </div>

            {/* Theme Swatches */}
            <div className="cr-theme-pills" role="group" aria-label="Reading theme">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`cr-theme-dot cr-swatch-${t.id} ${
                    theme === t.id ? 'active' : ''
                  }`}
                  onClick={() => setTheme(t.id)}
                  aria-label={`${t.label} theme`}
                  aria-pressed={theme === t.id}
                  title={`${t.label} theme`}
                />
              ))}
            </div>

            {/* Font Size Controls */}
            <div className="cr-font-controls" role="group" aria-label="Text size">
              <button
                type="button"
                className="cr-tool-btn cr-font-btn"
                onClick={() => stepFontSize(-1)}
                disabled={fontSize === FONT_SIZES[0]}
                aria-label="Decrease text size"
                title="Smaller text"
              >
                A-
              </button>
              <span className="cr-font-label" aria-live="polite">
                {FONT_LABELS[fontSize]}
              </span>
              <button
                type="button"
                className="cr-tool-btn cr-font-btn"
                onClick={() => stepFontSize(1)}
                disabled={fontSize === FONT_SIZES[FONT_SIZES.length - 1]}
                aria-label="Increase text size"
                title="Larger text"
              >
                A+
              </button>
            </div>
          </div>
        </div>

        <div className="cr-progress-track" aria-hidden="true">
          <div
            className="cr-progress-fill"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Main Book Stage */}
      <div
        className="cr-stage"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {viewMode === 'paged' ? (
          <>
            <div
              key={`page-${currentPage}`}
              className={`cr-page-animated cr-dir-${pageDir}`}
            >
              {currentPage === 0 && renderCover(false)}
              {activeChapterObj && renderChapter(activeChapterObj, false)}
              {currentPage === FINALE_INDEX && renderFinale(false)}
            </div>

            {/* Bottom Page Navigation Bar */}
            <nav className="cr-pager" aria-label="Book page navigation">
              <button
                type="button"
                className="cr-pager-btn"
                onClick={() => goToPage(currentPage - 1)}
                disabled={currentPage === 0}
              >
                <FaChevronLeft />
                <span>Previous</span>
              </button>

              <div className="cr-pager-status">
                <span className="cr-pager-dots" aria-hidden="true">
                  {Array.from({ length: TOTAL_PAGES }).map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      className={`cr-pager-dot ${i === currentPage ? 'active' : ''}`}
                      onClick={() => goToPage(i)}
                      aria-label={
                        i === 0
                          ? 'Go to Cover'
                          : i === FINALE_INDEX
                          ? 'Go to End of Part 1'
                          : `Go to ${CHAPTERS[i - 1].label}`
                      }
                    />
                  ))}
                </span>
                <span className="cr-pager-count">
                  Page {currentPage + 1} of {TOTAL_PAGES}
                </span>
              </div>

              <button
                type="button"
                className="cr-pager-btn"
                onClick={() => goToPage(currentPage + 1)}
                disabled={currentPage === FINALE_INDEX}
              >
                <span>Next</span>
                <FaChevronRight />
              </button>
            </nav>

            <p className="cr-swipe-hint">
              Tip: Use <kbd>←</kbd> <kbd>→</kbd> arrow keys or swipe left/right to turn
              pages.
            </p>
          </>
        ) : (
          <div className="cr-scroll-stack">
            {renderCover(true)}
            {CHAPTERS.map((ch) => renderChapter(ch, true))}
            {renderFinale(true)}
          </div>
        )}
      </div>

      {/* Table of Contents Slide-over Drawer */}
      {tocOpen && (
        <div
          className="cr-drawer-backdrop"
          onClick={() => setTocOpen(false)}
          role="presentation"
        >
          <aside
            id="cr-toc-drawer"
            className="cr-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Table of contents"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="cr-drawer-header">
              <div>
                <div className="cr-drawer-title">{BOOK_META.title}</div>
                <div className="cr-drawer-sub">{BOOK_META.subtitle}</div>
              </div>
              <button
                type="button"
                className="cr-icon-close"
                onClick={() => setTocOpen(false)}
                aria-label="Close chapters menu"
              >
                <FaTimes />
              </button>
            </div>

            <div className="cr-drawer-list">
              <button
                type="button"
                className={`cr-drawer-item ${
                  (viewMode === 'scroll' ? activeScrollChapter : currentPage) === 0
                    ? 'active'
                    : ''
                }`}
                onClick={() => jumpToTarget(0)}
              >
                <span className="cr-drawer-num">00</span>
                <span className="cr-drawer-item-text">
                  <strong>Cover</strong>
                  <small>Introduction &amp; Overview</small>
                </span>
                {(viewMode === 'scroll' ? activeScrollChapter : currentPage) === 0 && (
                  <FaCheck className="cr-drawer-check" />
                )}
              </button>

              {CHAPTERS.map((ch, idx) => {
                const pageNum = idx + 1
                const isActive =
                  (viewMode === 'scroll' ? activeScrollChapter : currentPage) ===
                  pageNum
                return (
                  <button
                    key={ch.id}
                    type="button"
                    className={`cr-drawer-item ${isActive ? 'active' : ''}`}
                    onClick={() => jumpToTarget(pageNum)}
                  >
                    <span className="cr-drawer-num">
                      {String(ch.number).padStart(2, '0')}
                    </span>
                    <span className="cr-drawer-item-text">
                      <strong>{ch.title}</strong>
                      <small>
                        {ch.label} · {ch.readTime}
                      </small>
                    </span>
                    {isActive && <FaCheck className="cr-drawer-check" />}
                  </button>
                )
              })}

              <button
                type="button"
                className={`cr-drawer-item ${
                  (viewMode === 'scroll' ? activeScrollChapter : currentPage) ===
                  FINALE_INDEX
                    ? 'active'
                    : ''
                }`}
                onClick={() => jumpToTarget(FINALE_INDEX)}
              >
                <span className="cr-drawer-num">★</span>
                <span className="cr-drawer-item-text">
                  <strong>Artwork Gallery</strong>
                  <small>All {ALL_ARTWORKS.length} illustrations</small>
                </span>
                {(viewMode === 'scroll' ? activeScrollChapter : currentPage) ===
                  FINALE_INDEX && <FaCheck className="cr-drawer-check" />}
              </button>
            </div>

            <div className="cr-drawer-footer">
              <div className="cr-drawer-progress-label">
                Reading progress: <strong>{Math.round(progressPercent)}%</strong>
              </div>
              <div className="cr-progress-track">
                <div
                  className="cr-progress-fill"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <a
                href={BOOK_META.legacyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="cr-drawer-legacy"
              >
                <FaExternalLinkAlt /> Open original PDF export
              </a>
            </div>
          </aside>
        </div>
      )}

      {/* Full-screen Artwork Lightbox */}
      {lightboxIdx !== null && (
        <div
          className="cr-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={ALL_ARTWORKS[lightboxIdx].title}
          onClick={() => setLightboxIdx(null)}
        >
          <button
            type="button"
            className="cr-lb-close"
            onClick={() => setLightboxIdx(null)}
            aria-label="Close artwork viewer"
          >
            <FaTimes />
          </button>

          <button
            type="button"
            className="cr-lb-nav cr-lb-prev"
            onClick={(e) => {
              e.stopPropagation()
              setLightboxIdx(
                (i) => (i - 1 + ALL_ARTWORKS.length) % ALL_ARTWORKS.length
              )
            }}
            aria-label="Previous artwork"
          >
            <FaChevronLeft />
          </button>

          <div
            className="cr-lb-content"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={ALL_ARTWORKS[lightboxIdx].src}
              alt={ALL_ARTWORKS[lightboxIdx].alt}
            />
            <div className="cr-lb-caption">
              <div>
                <strong>{ALL_ARTWORKS[lightboxIdx].title}</strong>
                <span>{ALL_ARTWORKS[lightboxIdx].chapterLabel}</span>
              </div>
              <span className="cr-lb-counter">
                {lightboxIdx + 1} / {ALL_ARTWORKS.length}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="cr-lb-nav cr-lb-next"
            onClick={(e) => {
              e.stopPropagation()
              setLightboxIdx((i) => (i + 1) % ALL_ARTWORKS.length)
            }}
            aria-label="Next artwork"
          >
            <FaChevronRight />
          </button>
        </div>
      )}
    </div>
  )
}

export default ConvergeReality
