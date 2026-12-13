import React, { useEffect, useMemo, useState } from "react";
import {
  BookOpen, Bookmark, Check, ChevronLeft, ChevronRight, Copy,
  Highlighter, Library, LockKeyhole
} from "lucide-react";
import "./BibleReader.css";

const PAGE_SIZE = 150;
const STORAGE_KEY = "walkwithlord:bible-reader:v1";

function readSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : { bookmarks: [], highlights: [], completedChapters: [], lastRead: null };
  } catch {
    return { bookmarks: [], highlights: [], completedChapters: [], lastRead: null };
  }
}

function writeSavedState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export default function BibleReader({ supabase }) {
  const [versions, setVersions] = useState([]);
  const [books, setBooks] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [verses, setVerses] = useState([]);
  const [versionId, setVersionId] = useState("");
  const [bookId, setBookId] = useState("");
  const [chapterId, setChapterId] = useState("");
  const [loading, setLoading] = useState(true);
  const [chaptersLoading, setChaptersLoading] = useState(false);
  const [versesLoading, setVersesLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedVerseId, setSelectedVerseId] = useState("");
  const [saved, setSaved] = useState(readSavedState);
  const [notice, setNotice] = useState("");

  const selectedBook = useMemo(() => books.find((book) => book.id === bookId) || null, [books, bookId]);
  const selectedChapter = useMemo(() => chapters.find((chapter) => chapter.id === chapterId) || null, [chapters, chapterId]);
  const selectedVersion = useMemo(() => versions.find((version) => version.id === versionId) || null, [versions, versionId]);
  const oldTestamentBooks = useMemo(() => books.filter((book) => book.testament === "old"), [books]);
  const newTestamentBooks = useMemo(() => books.filter((book) => book.testament === "new"), [books]);
  const otherBooks = useMemo(() => books.filter((book) => !["old", "new"].includes(book.testament)), [books]);

  const chapterKey = bookId && selectedChapter ? `${bookId}:${selectedChapter.chapter_number}` : "";
  const currentCompleted = chapterKey && saved.completedChapters.includes(chapterKey);

  useEffect(() => {
    writeSavedState(saved);
  }, [saved]);

  useEffect(() => {
    let cancelled = false;
    async function loadCatalogue() {
      setLoading(true);
      setError("");
      if (!supabase) {
        setError("The Supabase connection is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
        setLoading(false);
        return;
      }
      const [versionResult, bookResult] = await Promise.all([
        supabase.from("bible_versions").select("id, code, name, language_code, edition").eq("is_published", true).order("name"),
        supabase.from("bible_books").select("id, stable_code, name_en, abbreviation, testament, display_order").order("display_order")
      ]);
      if (cancelled) return;
      if (versionResult.error || bookResult.error) {
        setError(versionResult.error?.message || bookResult.error?.message || "Unable to load the Bible catalogue.");
        setLoading(false);
        return;
      }
      const availableBooks = bookResult.data || [];
      const availableVersions = versionResult.data || [];
      setBooks(availableBooks);
      setVersions(availableVersions);
      if (availableBooks.length) {
        const savedBook = saved.lastRead?.bookId;
        setBookId((current) => current && availableBooks.some((book) => book.id === current)
          ? current : (savedBook && availableBooks.some((book) => book.id === savedBook) ? savedBook : availableBooks[0].id));
      }
      if (availableVersions.length) {
        setVersionId((current) => current && availableVersions.some((version) => version.id === current)
          ? current : availableVersions[0].id);
      }
      setLoading(false);
    }
    loadCatalogue();
    return () => { cancelled = true; };
  }, [supabase]); // initial catalogue load

  useEffect(() => {
    let cancelled = false;
    async function loadChapters() {
      setChapters([]);
      setChapterId("");
      setVerses([]);
      setSelectedVerseId("");
      if (!supabase || !bookId) return;
      setChaptersLoading(true);
      setError("");
      const { data, error: queryError } = await supabase.from("bible_chapters")
        .select("id, chapter_number").eq("book_id", bookId).order("chapter_number");
      if (cancelled) return;
      if (queryError) setError(queryError.message);
      else {
        const rows = data || [];
        setChapters(rows);
        const savedChapter = saved.lastRead?.bookId === bookId ? saved.lastRead?.chapterNumber : null;
        const initial = rows.find((chapter) => chapter.chapter_number === savedChapter) || rows[0];
        if (initial) setChapterId(initial.id);
      }
      setChaptersLoading(false);
    }
    loadChapters();
    return () => { cancelled = true; };
  }, [supabase, bookId]);

  useEffect(() => {
    let cancelled = false;
    async function loadVerses() {
      setVerses([]);
      setSelectedVerseId("");
      if (!supabase || !versionId || !chapterId) {
        setVersesLoading(false);
        return;
      }
      setVersesLoading(true);
      setError("");
      const { data, error: queryError } = await supabase.from("bible_verses")
        .select("id, verse_number, verse_end_number, verse_text, source_verse_label")
        .eq("version_id", versionId).eq("chapter_id", chapterId)
        .eq("is_published", true).order("verse_number").limit(PAGE_SIZE);
      if (cancelled) return;
      if (queryError) setError(queryError.message);
      else setVerses(data || []);
      setVersesLoading(false);
    }
    loadVerses();
    return () => { cancelled = true; };
  }, [supabase, versionId, chapterId]);

  useEffect(() => {
    if (!bookId || !selectedChapter) return;
    setSaved((current) => ({
      ...current,
      lastRead: { bookId, chapterNumber: selectedChapter.chapter_number, bookName: selectedBook?.name_en || "" }
    }));
  }, [bookId, selectedChapter?.chapter_number]);

  function changeChapter(direction) {
    const index = chapters.findIndex((chapter) => chapter.id === chapterId);
    const next = chapters[index + direction];
    if (next) setChapterId(next.id);
  }

  function verseLabel(verse) {
    if (verse.source_verse_label) return verse.source_verse_label;
    if (verse.verse_end_number && verse.verse_end_number > verse.verse_number) return `${verse.verse_number}–${verse.verse_end_number}`;
    return verse.verse_number;
  }

  function isBookmarked(verseId) { return saved.bookmarks.includes(verseId); }
  function isHighlighted(verseId) { return saved.highlights.includes(verseId); }

  function toggleSaved(field, verseId) {
    setSaved((current) => {
      const values = current[field] || [];
      const next = values.includes(verseId) ? values.filter((id) => id !== verseId) : [...values, verseId];
      return { ...current, [field]: next };
    });
    setNotice(field === "bookmarks" ? "Bookmark updated on this device." : "Highlight updated on this device.");
  }

  async function copyVerse(verse) {
    const reference = `${selectedBook?.name_en || ""} ${selectedChapter?.chapter_number || ""}:${verseLabel(verse)}`;
    const text = `${reference} — ${verse.verse_text}`;
    try {
      await navigator.clipboard.writeText(text);
      setNotice("Verse copied to clipboard.");
    } catch {
      setNotice("Clipboard access is unavailable in this browser.");
    }
  }

  function toggleChapterComplete() {
    if (!chapterKey) return;
    setSaved((current) => {
      const values = current.completedChapters || [];
      const next = values.includes(chapterKey) ? values.filter((key) => key !== chapterKey) : [...values, chapterKey];
      return { ...current, completedChapters: next };
    });
    setNotice(currentCompleted ? "Chapter marked as not completed." : "Chapter marked as completed.");
  }

  if (loading) return <section className="page bible-reader"><div className="bible-reader-loading">Preparing your Bible library…</div></section>;

  return (
    <section className="page bible-reader">
      <div className="bible-reader-heading">
        <div>
          <div className="eyebrow">SCRIPTURE, AT YOUR OWN PACE</div>
          <h1>Read the Bible</h1>
          <p className="muted">Choose a book and chapter. Read thoughtfully, one passage at a time.</p>
        </div>
        <div className="bible-reader-mark" aria-hidden="true"><BookOpen size={30} /></div>
      </div>

      {error && <div className="bible-reader-alert" role="alert">{error}</div>}
      {notice && <div className="bible-reader-notice" role="status">{notice}<button type="button" onClick={() => setNotice("")} aria-label="Dismiss">×</button></div>}

      <div className="bible-reader-controls">
        <label><span>Bible book</span>
          <select value={bookId} onChange={(event) => setBookId(event.target.value)} disabled={!books.length}>
            <option value="">Choose a book</option>
            {oldTestamentBooks.length > 0 && <optgroup label="Old Testament">{oldTestamentBooks.map((book) => <option key={book.id} value={book.id}>{book.name_en}</option>)}</optgroup>}
            {newTestamentBooks.length > 0 && <optgroup label="New Testament">{newTestamentBooks.map((book) => <option key={book.id} value={book.id}>{book.name_en}</option>)}</optgroup>}
            {otherBooks.length > 0 && <optgroup label="Other">{otherBooks.map((book) => <option key={book.id} value={book.id}>{book.name_en}</option>)}</optgroup>}
          </select>
        </label>
        <label><span>Bible edition</span>
          <select value={versionId} onChange={(event) => setVersionId(event.target.value)} disabled={!versions.length}>
            {versions.length === 0 ? <option value="">No published edition yet</option> : versions.map((version) => <option key={version.id} value={version.id}>{version.name} ({version.code})</option>)}
          </select>
        </label>
      </div>

      <div className="bible-catalogue-summary">
        <div className="bible-catalogue-count"><Library size={17}/><span><strong>{books.length}</strong> books in the catalogue</span></div>
        <span className="bible-catalogue-note">Your bookmarks and reading progress are saved on this device.</span>
      </div>

      <div className="bible-chapter-picker">
        <div className="bible-chapter-picker-top">
          <div><div className="bible-chapter-label">Choose a chapter</div><div className="bible-chapter-book">{selectedBook?.name_en || "Select a book"}</div></div>
          {chaptersLoading && <span className="bible-inline-loading">Loading…</span>}
        </div>
        {chapters.length > 0 ? <div className="bible-chapter-list">
          {chapters.map((chapter) => <button type="button" key={chapter.id}
            className={`${chapter.id === chapterId ? "active" : ""} ${saved.completedChapters.includes(`${bookId}:${chapter.chapter_number}`) ? "completed" : ""}`}
            onClick={() => setChapterId(chapter.id)} aria-pressed={chapter.id === chapterId}>
            {chapter.chapter_number}
          </button>)}
        </div> : <div className="bible-reader-empty bible-reader-empty-compact">{bookId && !chaptersLoading ? "No chapters were found for this book." : "Choose a book to see its chapters."}</div>}
      </div>

      <div className="bible-passage-card">
        {!selectedBook ? <div className="bible-reader-empty">Choose a book to begin.</div> :
         !selectedChapter ? <div className="bible-reader-empty">Choose a chapter to continue.</div> : <>
          <div className="bible-passage-title">
            <div><div className="bible-passage-kicker">HOLY SCRIPTURE</div><h2>{selectedBook.name_en} {selectedChapter.chapter_number}</h2></div>
            {selectedVersion && <small>{selectedVersion.name}</small>}
          </div>

          {versesLoading ? <div className="bible-reader-empty">Loading Scripture…</div> :
           versions.length === 0 ? <div className="bible-reader-unpublished-inline">
            <div className="bible-reader-lock"><LockKeyhole size={19}/></div>
            <h3>The Scripture text is not published yet</h3>
            <p>The WEBU edition has been imported and its structure verified. Its text will appear here after the final review and publication checks.</p>
            <span className="bible-reader-status"><i/> WEBU · Not yet published</span>
           </div> :
           verses.length === 0 ? <div className="bible-reader-empty">No published verses are available in this chapter.</div> :
           <div className="bible-verse-list">
            {verses.map((verse) => <article key={verse.id} className={`bible-verse-card ${isHighlighted(verse.id) ? "is-highlighted" : ""}`}>
              <button type="button" className="bible-verse" onClick={() => setSelectedVerseId(selectedVerseId === verse.id ? "" : verse.id)} aria-pressed={selectedVerseId === verse.id}>
                <sup>{verseLabel(verse)}</sup><span>{verse.verse_text}</span>
              </button>
              {selectedVerseId === verse.id && <div className="bible-verse-actions">
                <button type="button" onClick={() => toggleSaved("bookmarks", verse.id)} aria-pressed={isBookmarked(verse.id)}><Bookmark size={15}/>{isBookmarked(verse.id) ? "Bookmarked" : "Bookmark"}</button>
                <button type="button" onClick={() => toggleSaved("highlights", verse.id)} aria-pressed={isHighlighted(verse.id)}><Highlighter size={15}/>{isHighlighted(verse.id) ? "Highlighted" : "Highlight"}</button>
                <button type="button" onClick={() => copyVerse(verse)}><Copy size={15}/>Copy</button>
              </div>}
            </article>)}
           </div>}

          <div className="bible-chapter-completion">
            <button type="button" className={currentCompleted ? "completed" : ""} onClick={toggleChapterComplete} disabled={!chapterKey}>
              <Check size={16}/>{currentCompleted ? "Chapter completed" : "Mark chapter as completed"}
            </button>
            <span>{saved.completedChapters.length} chapters completed</span>
          </div>
          <div className="bible-passage-navigation">
            <button type="button" className="secondary" disabled={!chapters.length || chapters[0]?.id === chapterId} onClick={() => changeChapter(-1)}><ChevronLeft size={16}/> Previous chapter</button>
            <button type="button" className="secondary" disabled={!chapters.length || chapters[chapters.length - 1]?.id === chapterId} onClick={() => changeChapter(1)}>Next chapter <ChevronRight size={16}/></button>
          </div>
         </>}
      </div>
    </section>
  );
}
