import React, { useEffect, useMemo, useState } from "react";
import "./BibleReader.css";

const PAGE_SIZE = 100;

export default function BibleReader({ supabase }) {
  const [versions, setVersions] = useState([]);
  const [books, setBooks] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [verses, setVerses] = useState([]);
  const [versionId, setVersionId] = useState("");
  const [bookId, setBookId] = useState("");
  const [chapterId, setChapterId] = useState("");
  const [loading, setLoading] = useState(true);
  const [versesLoading, setVersesLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedVerse, setSelectedVerse] = useState(null);

  const selectedBook = useMemo(
    () => books.find((book) => book.id === bookId) || null,
    [books, bookId]
  );
  const selectedChapter = useMemo(
    () => chapters.find((chapter) => chapter.id === chapterId) || null,
    [chapters, chapterId]
  );
  const selectedVersion = useMemo(
    () => versions.find((version) => version.id === versionId) || null,
    [versions, versionId]
  );

  useEffect(() => {
    let cancelled = false;

    async function initialise() {
      setLoading(true);
      setError("");
      if (!supabase) {
        setError("The Bible database connection is not configured in this app yet.");
        setLoading(false);
        return;
      }

      const [versionResult, bookResult] = await Promise.all([
        supabase
          .from("bible_versions")
          .select("id, code, name, language_code, edition")
          .eq("is_published", true)
          .order("name"),
        supabase
          .from("bible_books")
          .select("id, stable_code, name_en, abbreviation, testament, display_order")
          .order("display_order")
      ]);

      if (cancelled) return;
      if (versionResult.error || bookResult.error) {
        setError(versionResult.error?.message || bookResult.error?.message || "Unable to load Bible catalogue.");
        setLoading(false);
        return;
      }

      const availableVersions = versionResult.data || [];
      setVersions(availableVersions);
      setBooks(bookResult.data || []);
      if (availableVersions.length) setVersionId(availableVersions[0].id);
      setLoading(false);
    }

    initialise();
    return () => { cancelled = true; };
  }, [supabase]);

  useEffect(() => {
    let cancelled = false;

    async function loadChapters() {
      setChapters([]);
      setChapterId("");
      setVerses([]);
      setSelectedVerse(null);
      if (!supabase || !bookId) return;

      const { data, error: queryError } = await supabase
        .from("bible_chapters")
        .select("id, chapter_number")
        .eq("book_id", bookId)
        .order("chapter_number");

      if (cancelled) return;
      if (queryError) {
        setError(queryError.message);
        return;
      }

      const rows = data || [];
      setChapters(rows);
      if (rows.length) setChapterId(rows[0].id);
    }

    loadChapters();
    return () => { cancelled = true; };
  }, [supabase, bookId]);

  useEffect(() => {
    let cancelled = false;

    async function loadVerses() {
      setVerses([]);
      setSelectedVerse(null);
      if (!supabase || !versionId || !chapterId) return;

      setVersesLoading(true);
      setError("");
      const { data, error: queryError } = await supabase
        .from("bible_verses")
        .select("id, verse_number, verse_text, source_verse_label")
        .eq("version_id", versionId)
        .eq("chapter_id", chapterId)
        .eq("is_published", true)
        .order("verse_number")
        .limit(PAGE_SIZE);

      if (cancelled) return;
      if (queryError) {
        setError(queryError.message);
      } else {
        setVerses(data || []);
      }
      setVersesLoading(false);
    }

    loadVerses();
    return () => { cancelled = true; };
  }, [supabase, versionId, chapterId]);

  const chooseChapter = (id) => {
    setChapterId(id);
    document.querySelector(".bible-reader")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const moveChapter = (direction) => {
    const currentIndex = chapters.findIndex((chapter) => chapter.id === chapterId);
    const next = chapters[currentIndex + direction];
    if (next) chooseChapter(next.id);
  };

  if (loading) {
    return <section className="page bible-reader"><div className="bible-reader-loading">Preparing your Bible library…</div></section>;
  }

  return (
    <section className="page bible-reader">
      <div className="bible-reader-heading">
        <div>
          <div className="eyebrow">SCRIPTURE, AT YOUR OWN PACE</div>
          <h1>Read the Bible</h1>
          <p className="muted">Explore the books and chapters of Scripture. Take your time with each passage.</p>
        </div>
        <div className="bible-reader-mark" aria-hidden="true">✝</div>
      </div>

      {error && <div className="bible-reader-alert" role="alert">{error}</div>}

      {versions.length === 0 ? (
        <div className="bible-reader-unpublished">
          <div className="bible-reader-symbol">📖</div>
          <h2>Your Bible library is being prepared</h2>
          <p>
            The WEBU Bible has been imported and verified, but it is intentionally not published yet.
            We will make the Scripture text available here after the final reader and content checks.
          </p>
          <div className="bible-reader-status"><span/> WEBU · Not yet published</div>
          <p className="bible-reader-small">This protects the Bible text from being shown to visitors before the edition is ready.</p>
        </div>
      ) : (
        <>
          <div className="bible-reader-controls">
            <label>
              <span>Bible edition</span>
              <select value={versionId} onChange={(event) => setVersionId(event.target.value)}>
                {versions.map((version) => (
                  <option key={version.id} value={version.id}>{version.name} ({version.code})</option>
                ))}
              </select>
            </label>
            <label>
              <span>Book</span>
              <select value={bookId} onChange={(event) => setBookId(event.target.value)}>
                <option value="">Choose a book</option>
                {books.map((book) => (
                  <option key={book.id} value={book.id}>{book.name_en}</option>
                ))}
              </select>
            </label>
          </div>

          {bookId && chapters.length > 0 && (
            <div className="bible-chapter-picker">
              <div className="bible-chapter-label">Chapter</div>
              <div className="bible-chapter-list">
                {chapters.map((chapter) => (
                  <button
                    type="button"
                    key={chapter.id}
                    className={chapter.id === chapterId ? "active" : ""}
                    onClick={() => chooseChapter(chapter.id)}
                    aria-pressed={chapter.id === chapterId}
                  >
                    {chapter.chapter_number}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="bible-passage-card">
            {!bookId ? (
              <div className="bible-reader-empty">Choose a book to begin reading.</div>
            ) : !chapterId ? (
              <div className="bible-reader-empty">No chapters are available for this book.</div>
            ) : versesLoading ? (
              <div className="bible-reader-empty">Loading Scripture…</div>
            ) : verses.length === 0 ? (
              <div className="bible-reader-empty">
                No published verses are available for this chapter yet.
              </div>
            ) : (
              <>
                <div className="bible-passage-title">
                  <span>{selectedBook?.name_en}</span>
                  <h2>{selectedChapter?.chapter_number}</h2>
                  <small>{selectedVersion?.name}</small>
                </div>
                <div className="bible-verse-list">
                  {verses.map((verse) => (
                    <button
                      type="button"
                      key={verse.id}
                      className={"bible-verse " + (selectedVerse?.id === verse.id ? "selected" : "")}
                      onClick={() => setSelectedVerse(selectedVerse?.id === verse.id ? null : verse)}
                      aria-pressed={selectedVerse?.id === verse.id}
                    >
                      <sup>{verse.verse_number}</sup>
                      <span>{verse.verse_text}</span>
                    </button>
                  ))}
                </div>
                {selectedVerse && (
                  <div className="bible-selected-note">
                    <b>{selectedBook?.name_en} {selectedChapter?.chapter_number}:{selectedVerse.verse_number}</b>
                    <p>Verse selected. In the next reader milestone, you will be able to save it, bookmark it, or ask your Bible companion about it.</p>
                  </div>
                )}
                <div className="bible-passage-navigation">
                  <button type="button" className="secondary" disabled={chapters[0]?.id === chapterId} onClick={() => moveChapter(-1)}>Previous chapter</button>
                  <button type="button" className="secondary" disabled={chapters[chapters.length - 1]?.id === chapterId} onClick={() => moveChapter(1)}>Next chapter</button>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}
