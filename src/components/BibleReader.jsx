import React, { useEffect, useMemo, useState } from "react";
import {
  BookOpen, Bookmark, Check, ChevronLeft, ChevronRight, Copy,
  Highlighter, Library, LockKeyhole
} from "lucide-react";
import "./BibleReader.css";

const PAGE_SIZE = 150;
export const WWL_BIBLE_STORAGE_KEY = "walkwithlord:bible-reader:v1";

function readSavedState() {
  const fallback = { bookmarks: [], highlights: [], completedChapters: [], lastRead: null };
  try {
    const raw = localStorage.getItem(WWL_BIBLE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    // Migrate Milestone 3's ID-only arrays into metadata objects.
    const migrate = (items) => (Array.isArray(items) ? items.map((item) =>
      typeof item === "string" ? { id: item, reference: "Saved verse", text: "", bookName: "", chapterNumber: null, verseLabel: "" } : item
    ) : []);
    return { ...fallback, ...parsed, bookmarks: migrate(parsed.bookmarks), highlights: migrate(parsed.highlights) };
  } catch {
    return fallback;
  }
}
function writeSavedState(state) {
  try { localStorage.setItem(WWL_BIBLE_STORAGE_KEY, JSON.stringify(state)); return true; }
  catch { return false; }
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

  useEffect(() => { writeSavedState(saved); }, [saved]);

  useEffect(() => {
    let cancelled = false;
    async function loadCatalogue() {
      setLoading(true); setError("");
      if (!supabase) { setError("The Supabase connection is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY."); setLoading(false); return; }
      const [versionResult, bookResult] = await Promise.all([
        supabase.from("bible_versions").select("id, code, name, language_code, edition").eq("is_published", true).order("name"),
        supabase.from("bible_books").select("id, stable_code, name_en, abbreviation, testament, display_order").order("display_order")
      ]);
      if (cancelled) return;
      if (versionResult.error || bookResult.error) { setError(versionResult.error?.message || bookResult.error?.message || "Unable to load the Bible catalogue."); setLoading(false); return; }
      const availableBooks = bookResult.data || [], availableVersions = versionResult.data || [];
      setBooks(availableBooks); setVersions(availableVersions);
      if (availableBooks.length) {
        const savedBook = saved.lastRead?.bookId;
        setBookId((current) => current && availableBooks.some((b) => b.id === current) ? current :
          (savedBook && availableBooks.some((b) => b.id === savedBook) ? savedBook : availableBooks[0].id));
      }
      if (availableVersions.length) setVersionId((current) => current && availableVersions.some((v) => v.id === current) ? current : availableVersions[0].id);
      setLoading(false);
    }
    loadCatalogue(); return () => { cancelled = true; };
  }, [supabase]);

  useEffect(() => {
    let cancelled = false;
    async function loadChapters() {
      setChapters([]); setChapterId(""); setVerses([]); setSelectedVerseId("");
      if (!supabase || !bookId) return;
      setChaptersLoading(true); setError("");
      const { data, error: queryError } = await supabase.from("bible_chapters")
        .select("id, chapter_number").eq("book_id", bookId).order("chapter_number");
      if (cancelled) return;
      if (queryError) setError(queryError.message);
      else {
        const rows = data || []; setChapters(rows);
        const savedChapter = saved.lastRead?.bookId === bookId ? saved.lastRead?.chapterNumber : null;
        const initial = rows.find((c) => c.chapter_number === savedChapter) || rows[0];
        if (initial) setChapterId(initial.id);
      }
      setChaptersLoading(false);
    }
    loadChapters(); return () => { cancelled = true; };
  }, [supabase, bookId]);

  useEffect(() => {
    let cancelled = false;
    async function loadVerses() {
      setVerses([]); setSelectedVerseId("");
      if (!supabase || !versionId || !chapterId) { setVersesLoading(false); return; }
      setVersesLoading(true); setError("");
      const { data, error: queryError } = await supabase.from("bible_verses")
        .select("id, verse_number, verse_end_number, verse_text, source_verse_label")
        .eq("version_id", versionId).eq("chapter_id", chapterId).eq("is_published", true)
        .order("verse_number").limit(PAGE_SIZE);
      if (cancelled) return;
      if (queryError) setError(queryError.message); else setVerses(data || []);
      setVersesLoading(false);
    }
    loadVerses(); return () => { cancelled = true; };
  }, [supabase, versionId, chapterId]);

  useEffect(() => {
    if (!bookId || !selectedChapter) return;
    setSaved((current) => ({ ...current, lastRead: {
      bookId, chapterNumber: selectedChapter.chapter_number, bookName: selectedBook?.name_en || ""
    }}));
  }, [bookId, selectedChapter?.chapter_number]);

  function verseLabel(verse) {
    if (verse.source_verse_label) return verse.source_verse_label;
    if (verse.verse_end_number && verse.verse_end_number > verse.verse_number) return `${verse.verse_number}–${verse.verse_end_number}`;
    return String(verse.verse_number);
  }
  function verseRecord(verse) {
    const label = verseLabel(verse);
    return {
      id: verse.id, reference: `${selectedBook?.name_en || "Bible"} ${selectedChapter?.chapter_number || ""}:${label}`,
      text: verse.verse_text || "", bookName: selectedBook?.name_en || "",
      chapterNumber: selectedChapter?.chapter_number || null, verseLabel: label
    };
  }
  function toggleSaved(field, verse) {
    const record = verseRecord(verse);
    setSaved((current) => {
      const values = current[field] || [];
      const exists = values.some((item) => item.id === verse.id);
      const next = exists ? values.filter((item) => item.id !== verse.id) : [...values, record];
      return { ...current, [field]: next };
    });
    setNotice(field === "bookmarks" ? "Bookmark updated on this device." : "Highlight updated on this device.");
  }
  async function copyVerse(verse) {
    const record = verseRecord(verse);
    try { await navigator.clipboard.writeText(`${record.reference} — ${record.text}`); setNotice("Verse copied to clipboard."); }
    catch { setNotice("Clipboard access is unavailable in this browser."); }
  }
  function toggleChapterComplete() {
    if (!chapterKey) return;
    setSaved((current) => {
      const values = current.completedChapters || [];
      return { ...current, completedChapters: values.includes(chapterKey) ? values.filter((k) => k !== chapterKey) : [...values, chapterKey] };
    });
    setNotice(currentCompleted ? "Chapter marked as not completed." : "Chapter marked as completed.");
  }
  function changeChapter(direction) {
    const index = chapters.findIndex((chapter) => chapter.id === chapterId);
    const next = chapters[index + direction]; if (next) setChapterId(next.id);
  }
  if (loading) return <section className="page bible-reader"><div className="bible-reader-loading">Preparing your Bible library…</div></section>;

  return <section className="page bible-reader">
    <div className="bible-reader-heading"><div><div className="eyebrow">SCRIPTURE, AT YOUR OWN PACE</div><h1>Read the Bible</h1><p className="muted">Choose a book and chapter. Read thoughtfully, one passage at a time.</p></div><div className="bible-reader-mark" aria-hidden="true"><BookOpen size={30}/></div></div>
    {error && <div className="bible-reader-alert" role="alert">{error}</div>}
    {notice && <div className="bible-reader-notice" role="status">{notice}<button type="button" onClick={() => setNotice("")} aria-label="Dismiss">×</button></div>}
    <div className="bible-reader-controls">
      <label><span>Bible book</span><select value={bookId} onChange={(e) => setBookId(e.target.value)} disabled={!books.length}>
        <option value="">Choose a book</option>
        {oldTestamentBooks.length > 0 && <optgroup label="Old Testament">{oldTestamentBooks.map((b) => <option key={b.id} value={b.id}>{b.name_en}</option>)}</optgroup>}
        {newTestamentBooks.length > 0 && <optgroup label="New Testament">{newTestamentBooks.map((b) => <option key={b.id} value={b.id}>{b.name_en}</option>)}</optgroup>}
        {otherBooks.length > 0 && <optgroup label="Other">{otherBooks.map((b) => <option key={b.id} value={b.id}>{b.name_en}</option>)}</optgroup>}
      </select></label>
      <label><span>Bible edition</span><select value={versionId} onChange={(e) => setVersionId(e.target.value)} disabled={!versions.length}>
        {versions.length === 0 ? <option value="">No published edition yet</option> : versions.map((v) => <option key={v.id} value={v.id}>{v.name} ({v.code})</option>)}
      </select></label>
    </div>
    <div className="bible-catalogue-summary"><div className="bible-catalogue-count"><Library size={17}/><span><strong>{books.length}</strong> books in the catalogue</span></div><span className="bible-catalogue-note">Bookmarks and reading progress are saved on this device.</span></div>
    <div className="bible-chapter-picker"><div className="bible-chapter-picker-top"><div><div className="bible-chapter-label">Choose a chapter</div><div className="bible-chapter-book">{selectedBook?.name_en || "Select a book"}</div></div>{chaptersLoading && <span className="bible-inline-loading">Loading…</span>}</div>
      {chapters.length ? <div className="bible-chapter-list">{chapters.map((chapter) => <button type="button" key={chapter.id} className={`${chapter.id === chapterId ? "active" : ""} ${saved.completedChapters.includes(`${bookId}:${chapter.chapter_number}`) ? "completed" : ""}`} onClick={() => setChapterId(chapter.id)} aria-pressed={chapter.id === chapterId}>{chapter.chapter_number}</button>)}</div> : <div className="bible-reader-empty bible-reader-empty-compact">{bookId && !chaptersLoading ? "No chapters were found for this book." : "Choose a book to see its chapters."}</div>}
    </div>
    <div className="bible-passage-card">
      {!selectedBook ? <div className="bible-reader-empty">Choose a book to begin.</div> : !selectedChapter ? <div className="bible-reader-empty">Choose a chapter to continue.</div> : <>
        <div className="bible-passage-title"><div><div className="bible-passage-kicker">HOLY SCRIPTURE</div><h2>{selectedBook.name_en} {selectedChapter.chapter_number}</h2></div>{selectedVersion && <small>{selectedVersion.name}</small>}</div>
        {versesLoading ? <div className="bible-reader-empty">Loading Scripture…</div> : versions.length === 0 ? <div className="bible-reader-unpublished-inline"><div className="bible-reader-lock"><LockKeyhole size={19}/></div><h3>The Scripture text is not published yet</h3><p>The WEBU edition has been imported and its structure verified. Its text will appear here after the final review and publication checks.</p><span className="bible-reader-status"><i/> WEBU · Not yet published</span></div> : verses.length === 0 ? <div className="bible-reader-empty">No published verses are available in this chapter.</div> :
          <div className="bible-verse-list">{verses.map((verse) => {
            const bookmarked = saved.bookmarks.some((item) => item.id === verse.id);
            const highlighted = saved.highlights.some((item) => item.id === verse.id);
            return <article key={verse.id} className={`bible-verse-card ${highlighted ? "is-highlighted" : ""}`}>
              <button type="button" className="bible-verse" onClick={() => setSelectedVerseId(selectedVerseId === verse.id ? "" : verse.id)} aria-pressed={selectedVerseId === verse.id}><sup>{verseLabel(verse)}</sup><span>{verse.verse_text}</span></button>
              {selectedVerseId === verse.id && <div className="bible-verse-actions">
                <button type="button" onClick={() => toggleSaved("bookmarks", verse)} aria-pressed={bookmarked}><Bookmark size={15}/>{bookmarked ? "Bookmarked" : "Bookmark"}</button>
                <button type="button" onClick={() => toggleSaved("highlights", verse)} aria-pressed={highlighted}><Highlighter size={15}/>{highlighted ? "Highlighted" : "Highlight"}</button>
                <button type="button" onClick={() => copyVerse(verse)}><Copy size={15}/>Copy</button>
              </div>}
            </article>;
          })}</div>}
        <div className="bible-chapter-completion"><button type="button" className={currentCompleted ? "completed" : ""} onClick={toggleChapterComplete}><Check size={16}/>{currentCompleted ? "Chapter completed" : "Mark chapter as completed"}</button><span>{saved.completedChapters.length} chapters completed</span></div>
        <div className="bible-passage-navigation"><button type="button" className="secondary" disabled={!chapters.length || chapters[0]?.id === chapterId} onClick={() => changeChapter(-1)}><ChevronLeft size={16}/> Previous chapter</button><button type="button" className="secondary" disabled={!chapters.length || chapters[chapters.length - 1]?.id === chapterId} onClick={() => changeChapter(1)}>Next chapter <ChevronRight size={16}/></button></div>
      </>}
    </div>
  </section>;
}
