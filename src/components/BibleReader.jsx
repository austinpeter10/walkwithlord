import React, { useEffect, useMemo, useState } from "react";
import {
  BookOpen, Bookmark, Check, ChevronLeft, ChevronRight, Copy,
  Highlighter, Library, LockKeyhole, Sun, Moon, Type
} from "lucide-react";
import "./BibleReader.css";

const PAGE_SIZE = 150;
export const WWL_BIBLE_STORAGE_KEY = "walkwithlord:bible-reader:v1";

const READER_COPY = {
  en: {
    loading:"Preparing your Bible library…", eyebrow:"READ SCRIPTURE AT YOUR OWN PACE", title:"Read the Bible",
    subtitle:"Choose a book and chapter. Take time to reflect on each passage.", dismiss:"Dismiss",
    book:"Bible book", chooseBook:"Choose a book", old:"Old Testament", new:"New Testament", other:"Other",
    edition:"Bible edition", noEdition:"No published edition yet", catalogue:"books in the catalogue",
    savedLocal:"Bookmarks and reading progress are saved on this device.",
    chapter:"Choose a chapter", selectBook:"Select a book", loadingShort:"Loading…",
    noChapters:"No chapters were found for this book.", chooseChapters:"Choose a book to see its chapters.",
    begin:"Choose a book to begin reading.", continue:"Choose a chapter to continue reading.", holy:"HOLY SCRIPTURE",
    preferences:"Reading preferences", textSize:"Text size", theme:"Reading theme",
    light:"Light", sepia:"Sepia", dark:"Dark", loadingText:"Loading Scripture…",
    unpublished:"The Scripture text is not published yet",
    unpublishedText:"This Bible edition is awaiting its publication review.",
    noVerses:"No published verses are available in this chapter.",
    bookmarked:"Bookmarked", bookmark:"Bookmark", highlighted:"Highlighted", highlight:"Highlight", copy:"Copy",
    bookmarkNotice:"Bookmark updated on this device.", highlightNotice:"Highlight updated on this device.",
    copied:"Verse copied to clipboard.", clipboard:"Clipboard access is unavailable in this browser.",
    completed:"Chapter completed", markComplete:"Mark chapter as completed", chaptersCompleted:"chapters completed",
    uncomplete:"Chapter marked as not completed.", completeNotice:"Chapter marked as completed.",
    previous:"Previous chapter", next:"Next chapter", script:"Script", hindiScript:"हिंदी", hinglishScript:"Hinglish", hinglishMissing:"Hinglish text is not available for this chapter yet. Showing original Hindi."
  },
  hi: {
    loading:"आपकी बाइबल लाइब्रेरी तैयार हो रही है…", eyebrow:"अपनी गति से पवित्रशास्त्र पढ़ें", title:"बाइबल पढ़ें",
    subtitle:"एक पुस्तक और अध्याय चुनें। हर अंश को ध्यान से पढ़ें।", dismiss:"बंद करें",
    book:"बाइबल की पुस्तक", chooseBook:"पुस्तक चुनें", old:"पुराना नियम", new:"नया नियम", other:"अन्य",
    edition:"बाइबल अनुवाद", noEdition:"अभी कोई प्रकाशित अनुवाद नहीं", catalogue:"पुस्तकें उपलब्ध",
    savedLocal:"बुकमार्क और पढ़ने की प्रगति इसी डिवाइस पर सेव होती है।",
    chapter:"अध्याय चुनें", selectBook:"पुस्तक चुनें", loadingShort:"लोड हो रहा है…",
    noChapters:"इस पुस्तक के अध्याय नहीं मिले।", chooseChapters:"अध्याय देखने के लिए पुस्तक चुनें।",
    begin:"शुरू करने के लिए पुस्तक चुनें।", continue:"जारी रखने के लिए अध्याय चुनें।", holy:"पवित्रशास्त्र",
    preferences:"पढ़ने की सेटिंग", textSize:"अक्षरों का आकार", theme:"पढ़ने की थीम",
    light:"हल्का", sepia:"सेपिया", dark:"डार्क", loadingText:"बाइबल का पाठ लोड हो रहा है…",
    unpublished:"बाइबल का पाठ अभी प्रकाशित नहीं है",
    unpublishedText:"यह बाइबल संस्करण प्रकाशन समीक्षा की प्रतीक्षा में है।",
    noVerses:"इस अध्याय में कोई प्रकाशित वचन उपलब्ध नहीं है।",
    bookmarked:"बुकमार्क किया", bookmark:"बुकमार्क", highlighted:"हाइलाइट किया", highlight:"हाइलाइट", copy:"कॉपी",
    bookmarkNotice:"बुकमार्क इस डिवाइस पर अपडेट हुआ।", highlightNotice:"हाइलाइट इस डिवाइस पर अपडेट हुआ।",
    copied:"वचन कॉपी हो गया।", clipboard:"इस ब्राउज़र में क्लिपबोर्ड उपलब्ध नहीं है।",
    completed:"अध्याय पूरा हुआ", markComplete:"अध्याय पूरा चिह्नित करें", chaptersCompleted:"अध्याय पूरे हुए",
    uncomplete:"अध्याय को अधूरा चिह्नित किया गया।", completeNotice:"अध्याय पूरा चिह्नित किया गया।",
    previous:"पिछला अध्याय", next:"अगला अध्याय", script:"लिपि", hindiScript:"हिंदी", hinglishScript:"हिंग्लिश", hinglishMissing:"इस अध्याय के लिए हिंग्लिश पाठ अभी उपलब्ध नहीं है। मूल हिंदी दिखाई जा रही है।"
  },
  both: {
    loading:"Aapki Bible library ready ho rahi hai…", eyebrow:"SCRIPTURE, APNI PACE PAR", title:"Bible padhein",
    subtitle:"Book aur chapter choose karein. Har passage ko dhyan se padhein.", dismiss:"Band karein",
    book:"Bible book", chooseBook:"Book choose karein", old:"Old Testament", new:"New Testament", other:"Other",
    edition:"Bible edition", noEdition:"Abhi koi published edition nahi", catalogue:"books catalogue mein",
    savedLocal:"Bookmarks aur reading progress isi device par save hote hain.",
    chapter:"Chapter choose karein", selectBook:"Book choose karein", loadingShort:"Load ho raha hai…",
    noChapters:"Is book ke chapters nahi mile.", chooseChapters:"Chapters dekhne ke liye book choose karein.",
    begin:"Shuru karne ke liye book choose karein.", continue:"Continue karne ke liye chapter choose karein.", holy:"HOLY SCRIPTURE",
    preferences:"Reading settings", textSize:"Text size", theme:"Reading theme",
    light:"Light", sepia:"Sepia", dark:"Dark", loadingText:"Scripture load ho raha hai…",
    unpublished:"Scripture text abhi published nahi hai",
    unpublishedText:"Yeh Bible edition publication review ka wait kar raha hai.",
    noVerses:"Is chapter mein published verses available nahi hain.",
    bookmarked:"Bookmarked", bookmark:"Bookmark", highlighted:"Highlighted", highlight:"Highlight", copy:"Copy",
    bookmarkNotice:"Bookmark is device par update hua.", highlightNotice:"Highlight is device par update hua.",
    copied:"Verse clipboard par copy ho gaya.", clipboard:"Is browser mein clipboard available nahi hai.",
    completed:"Chapter complete", markComplete:"Chapter complete mark karein", chaptersCompleted:"chapters complete",
    uncomplete:"Chapter ko incomplete mark kiya gaya.", completeNotice:"Chapter complete mark kiya gaya.",
    previous:"Previous chapter", next:"Next chapter", script:"Script", hindiScript:"Hindi", hinglishScript:"Hinglish", hinglishMissing:"Hinglish text is not available for this chapter yet. Showing original Hindi."
  }
};


function readSavedState() {
  const fallback = { bookmarks: [], highlights: [], completedChapters: [], lastRead: null, lastReadByVersion: {} };
  try {
    const raw = localStorage.getItem(WWL_BIBLE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    // Migrate Milestone 3's ID-only arrays into metadata objects.
    const migrate = (items) => (Array.isArray(items) ? items.map((item) =>
      typeof item === "string" ? { id: item, reference: "Saved verse", text: "", bookName: "", chapterNumber: null, verseLabel: "" } : item
    ) : []);
    return { ...fallback, ...parsed, bookmarks: migrate(parsed.bookmarks), highlights: migrate(parsed.highlights),
      lastReadByVersion: parsed.lastReadByVersion || (parsed.lastRead?.versionId ? { [parsed.lastRead.versionId]: parsed.lastRead } : {}) };
  } catch {
    return fallback;
  }
}
function writeSavedState(state) {
  try { localStorage.setItem(WWL_BIBLE_STORAGE_KEY, JSON.stringify(state)); return true; }
  catch { return false; }
}

export default function BibleReader({ supabase, appLanguage = "en", targetReference = null }) {
  const tx = READER_COPY[appLanguage] || READER_COPY.en;
  const [versions, setVersions] = useState([]);
  const [books, setBooks] = useState([]);
  const [localizedBookNames, setLocalizedBookNames] = useState({});
  const [chapters, setChapters] = useState([]);
  const [verses, setVerses] = useState([]);
  const [transliterations, setTransliterations] = useState({});
  // The selected app language controls the default Bible script.
  const [readingScript, setReadingScript] = useState(() => appLanguage === "both" ? "hinglish" : "hindi");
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
  const [readingFontSize, setReadingFontSize] = useState(() => {
    const value = Number(localStorage.getItem("walkwithlord:reader-font-size"));
    return Number.isFinite(value) && value >= 15 && value <= 24 ? value : 18;
  });
  const [readingTheme, setReadingTheme] = useState(() => {
    const value = localStorage.getItem("walkwithlord:reader-theme");
    return ["light", "sepia", "dark"].includes(value) ? value : "light";
  });

  useEffect(() => {
    localStorage.setItem("walkwithlord:reader-font-size", String(readingFontSize));
  }, [readingFontSize]);
  // Re-apply the app-language default whenever the user changes app language.
  // Manual Hindi/Hinglish switching remains available during the current session.
  useEffect(() => {
    setReadingScript(appLanguage === "both" ? "hinglish" : "hindi");
  }, [appLanguage]);
  useEffect(() => {
    localStorage.setItem("walkwithlord:reader-theme", readingTheme);
  }, [readingTheme]);

  const selectedBook = useMemo(() => books.find((book) => book.id === bookId) || null, [books, bookId]);
  const selectedChapter = useMemo(() => chapters.find((chapter) => chapter.id === chapterId) || null, [chapters, chapterId]);
  const selectedVersion = useMemo(() => versions.find((version) => version.id === versionId) || null, [versions, versionId]);
  useEffect(() => {
    if (!targetReference || !verses.length || !selectedChapter) return;
    if (selectedChapter.chapter_number !== targetReference.chapterNumber) return;
    const targetVerse = verses.find(v => v.verse_number === targetReference.verseStart);
    if (targetVerse) {
      setSelectedVerseId(targetVerse.id);
      requestAnimationFrame(() => document.getElementById(`bible-verse-${targetVerse.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
    }
  }, [targetReference, verses, selectedChapter]);


  // When opened from a learning reference, navigate to that exact book/chapter.
  useEffect(() => {
    if (!targetReference || !books.length || !versions.length) return;
    const wantedLang = targetReference.languageCode === "hi" || targetReference.languageCode === "hinglish" ? "hi" : "en";
    const matchingVersion = versions.find(v => v.language_code === wantedLang);
    if (matchingVersion && matchingVersion.id !== versionId) setVersionId(matchingVersion.id);
    const book = books.find(b =>
      (targetReference.stableCode && b.stable_code?.toLowerCase() === targetReference.stableCode.toLowerCase()) ||
      (targetReference.bookName && b.name_en?.toLowerCase() === targetReference.bookName.toLowerCase())
    );
    if (book && book.id !== bookId) setBookId(book.id);
  }, [targetReference, books, versions]);

  const oldTestamentBooks = useMemo(() => books.filter((book) => book.testament === "old"), [books]);
  const newTestamentBooks = useMemo(() => books.filter((book) => book.testament === "new"), [books]);
  const otherBooks = useMemo(() => books.filter((book) => !["old", "new"].includes(book.testament)), [books]);
  const chapterKey = versionId && bookId && selectedChapter ? `${versionId}:${bookId}:${selectedChapter.chapter_number}` : "";
  const displayBookName = (book) => book ? (localizedBookNames[book.id] || book.name_en) : "";
  const currentCompleted = chapterKey && saved.completedChapters.includes(chapterKey);

  useEffect(() => { writeSavedState(saved); }, [saved]);

  useEffect(() => {
    let cancelled = false;
    async function loadCatalogue() {
      setLoading(true); setError("");
      if (!supabase) { setError("The Supabase connection is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY."); setLoading(false); return; }
      const [versionResult, bookResult] = await Promise.all([
        supabase.from("bible_versions").select("id, code, name, language_code, edition, is_published").eq("is_published", true).order("name"),
        supabase.from("bible_books").select("id, stable_code, name_en, abbreviation, testament, display_order").order("display_order")
      ]);
      if (cancelled) return;
      if (versionResult.error || bookResult.error) { setError(versionResult.error?.message || bookResult.error?.message || "Unable to load the Bible catalogue."); setLoading(false); return; }
      let availableVersions = versionResult.data || [];
      // The unpublished Hindi edition is offered only by the local development API.
      if (import.meta.env.DEV) {
        try {
          const previewResponse = await fetch("/api/dev/bible-versions", { headers: { Accept: "application/json" } });
          if (previewResponse.ok) {
            const previewVersions = await previewResponse.json();
            availableVersions = [...availableVersions, ...(Array.isArray(previewVersions) ? previewVersions : [])];
          }
        } catch (previewError) {
          console.info("Local Hindi Bible preview is not enabled.", previewError?.message || previewError);
        }
      }
      const availableBooks = bookResult.data || [];
      setBooks(availableBooks); setVersions(availableVersions);
      if (availableBooks.length) {
        const rememberedRead = saved.lastReadByVersion?.[versionId] || saved.lastRead;
        const savedBook = rememberedRead?.bookId;
        setBookId((current) => current && availableBooks.some((b) => b.id === current) ? current :
          (savedBook && availableBooks.some((b) => b.id === savedBook) ? savedBook : availableBooks[0].id));
      }
      if (availableVersions.length) {
        // Prefer an edition matching the interface language when that edition is
        // actually available to this reader. Hinglish keeps the user's last choice.
        let editionPreferences = {};
        try {
          editionPreferences = JSON.parse(localStorage.getItem("walkwithlord:bible-edition-preference:v1") || "{}");
        } catch {
          editionPreferences = {};
        }
        // Hinglish app language uses the Hindi IRVHIN edition in Roman script.
        const languagePreference = appLanguage === "hi" || appLanguage === "both" ? "hi" : "en";
        const preferredByLanguage = languagePreference
          ? availableVersions.find((v) => v.language_code === languagePreference)
          : null;
        const rememberedPreference = editionPreferences[appLanguage]
          ? availableVersions.find((v) => v.id === editionPreferences[appLanguage])
          : null;
        const rememberedRead = saved.lastReadByVersion?.[versionId] || saved.lastRead;
        const previousEdition = availableVersions.find((v) => v.id === rememberedRead?.versionId);
        const defaultEnglish = availableVersions.find((v) => v.language_code === "en");
        const nextVersion = preferredByLanguage || rememberedPreference || previousEdition || defaultEnglish || availableVersions[0];
        setVersionId(nextVersion.id);
      }
      setLoading(false);
    }
    loadCatalogue(); return () => { cancelled = true; };
  }, [supabase, appLanguage]);

  useEffect(() => {
    let cancelled = false;
    async function loadLocalizedBookNames() {
      const languageCode = selectedVersion?.language_code || "en";
      if (!supabase || languageCode === "en") { setLocalizedBookNames({}); return; }
      const { data, error: namesError } = await supabase.from("bible_book_names")
        .select("book_id, name").eq("language_code", languageCode);
      if (cancelled) return;
      if (namesError) {
        console.warn("Could not load localized Bible book names; using English names.", namesError.message);
        setLocalizedBookNames({});
      } else {
        setLocalizedBookNames(Object.fromEntries((data || []).map((row) => [row.book_id, row.name])));
      }
    }
    loadLocalizedBookNames();
    return () => { cancelled = true; };
  }, [supabase, selectedVersion?.language_code]);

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
        const rememberedRead = saved.lastReadByVersion?.[versionId] || saved.lastRead;
        const savedChapter = rememberedRead?.bookId === bookId ? rememberedRead?.chapterNumber : null;
        const targetChapter = targetReference && books.find(b => b.id === bookId)?.stable_code?.toLowerCase() === targetReference.stableCode?.toLowerCase()
          ? targetReference.chapterNumber : null;
        const initial = rows.find((c) => c.chapter_number === targetChapter) || rows.find((c) => c.chapter_number === savedChapter) || rows[0];
        if (initial) setChapterId(initial.id);
      }
      setChaptersLoading(false);
    }
    loadChapters(); return () => { cancelled = true; };
  }, [supabase, bookId, targetReference, books]);

  useEffect(() => {
    let cancelled = false;
    async function loadVerses() {
      setVerses([]); setSelectedVerseId("");
      if (!supabase || !versionId || !chapterId) { setVersesLoading(false); return; }
      setVersesLoading(true); setError("");
      let data = null;
      let queryError = null;
      if (selectedVersion?.code === "IRVHIN" && import.meta.env.DEV && selectedVersion?.is_published === false) {
        try {
          const params = new URLSearchParams({ version_id: versionId, chapter_id: chapterId });
          const response = await fetch(`/api/dev/bible-verses?${params.toString()}`, { headers: { Accept: "application/json" } });
          const payload = await response.json();
          if (!response.ok) throw new Error(payload?.error || "Local Hindi preview is not available. Check the backend configuration.");
          data = payload;
        } catch (err) {
          queryError = { message: err?.message || "Unable to load the local Hindi preview." };
        }
      } else {
        const result = await supabase.from("bible_verses")
          .select("id, verse_number, verse_end_number, verse_text, source_verse_label")
          .eq("version_id", versionId).eq("chapter_id", chapterId).eq("is_published", true)
          .order("verse_number").limit(PAGE_SIZE);
        data = result.data;
        queryError = result.error;
      }
      if (cancelled) return;
      if (queryError) setError(queryError.message); else setVerses(data || []);
      setVersesLoading(false);
    }
    loadVerses(); return () => { cancelled = true; };
  }, [supabase, versionId, chapterId, selectedVersion?.code]);

  useEffect(() => {
    let cancelled = false;
    async function loadTransliterations() {
      setTransliterations({});
      if (readingScript !== "hinglish" || !versionId || !chapterId || selectedVersion?.language_code !== "hi") return;
      try {
        let rows = [];
        if (import.meta.env.DEV && selectedVersion?.code === "IRVHIN" && selectedVersion?.is_published === false) {
          const params = new URLSearchParams({ version_id: versionId, chapter_id: chapterId });
          const response = await fetch(`/api/dev/bible-transliterations?${params.toString()}`, { headers: { Accept: "application/json" } });
          if (!response.ok) throw new Error("Local Hinglish preview endpoint is unavailable.");
          rows = await response.json();
        } else {
          const { data, error: transliterationError } = await supabase
            .from("bible_verse_transliterations")
            .select("verse_number, verse_text")
            .eq("version_id", versionId)
            .eq("chapter_id", chapterId)
            .eq("script_code", "hinglish-natural")
            .order("verse_number");
          if (transliterationError) throw transliterationError;
          rows = data || [];
        }
        if (!cancelled) setTransliterations(Object.fromEntries((rows || []).map((row) => [row.verse_number, row.verse_text])));
      } catch (err) {
        if (!cancelled) {
          console.warn("Hinglish transliteration could not be loaded:", err?.message || err);
          setTransliterations({});
        }
      }
    }
    loadTransliterations();
    return () => { cancelled = true; };
  }, [supabase, readingScript, versionId, chapterId, selectedVersion?.code, selectedVersion?.language_code]);

  const displayVerseText = (verse) => readingScript === "hinglish" && selectedVersion?.language_code === "hi"
    ? (transliterations[verse.verse_number] || verse.verse_text || "")
    : (verse.verse_text || "");

  useEffect(() => {
    if (!bookId || !selectedChapter) return;
    setSaved((current) => {
      const lastRead = { versionId, versionCode: selectedVersion?.code || "", bookId,
        chapterNumber: selectedChapter.chapter_number, bookName: displayBookName(selectedBook) };
      return { ...current, lastRead, lastReadByVersion: { ...(current.lastReadByVersion || {}), [versionId]: lastRead } };
    });
  }, [versionId, selectedVersion?.code, bookId, selectedChapter?.chapter_number, localizedBookNames]);

  function verseLabel(verse) {
    if (verse.source_verse_label) return verse.source_verse_label;
    if (verse.verse_end_number && verse.verse_end_number > verse.verse_number) return `${verse.verse_number}–${verse.verse_end_number}`;
    return String(verse.verse_number);
  }
  function verseRecord(verse) {
    const label = verseLabel(verse);
    return {
      id: verse.id, versionId, versionCode: selectedVersion?.code || "",
      reference: `${displayBookName(selectedBook) || "Bible"} ${selectedChapter?.chapter_number || ""}:${label}`,
      text: displayVerseText(verse), bookName: displayBookName(selectedBook),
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
    setNotice(field === "bookmarks" ? tx.bookmarkNotice : tx.highlightNotice);
  }
  async function copyVerse(verse) {
    const record = verseRecord(verse);
    try { await navigator.clipboard.writeText(`${record.reference} — ${record.text}`); setNotice(tx.copied); }
    catch { setNotice(tx.clipboard); }
  }
  function toggleChapterComplete() {
    if (!chapterKey) return;
    setSaved((current) => {
      const values = current.completedChapters || [];
      return { ...current, completedChapters: values.includes(chapterKey) ? values.filter((k) => k !== chapterKey) : [...values, chapterKey] };
    });
    setNotice(currentCompleted ? tx.uncomplete : tx.completeNotice);
  }
  function changeChapter(direction) {
    const index = chapters.findIndex((chapter) => chapter.id === chapterId);
    const next = chapters[index + direction]; if (next) setChapterId(next.id);
  }
  if (loading) return <section className="page bible-reader"><div className="bible-reader-loading">{tx.loading}</div></section>;

  return <section className="page bible-reader">
    <div className="bible-reader-heading"><div><div className="eyebrow">{tx.eyebrow}</div><h1>{tx.title}</h1><p className="muted">{tx.subtitle}</p></div><div className="bible-reader-mark" aria-hidden="true"><BookOpen size={30}/></div></div>
    {error && <div className="bible-reader-alert" role="alert">{error}</div>}
    {notice && <div className="bible-reader-notice" role="status">{notice}<button type="button" onClick={() => setNotice("")} aria-label={tx.dismiss}>×</button></div>}
    <div className="bible-reader-controls">
      <label><span>{tx.book}</span><select value={bookId} onChange={(e) => setBookId(e.target.value)} disabled={!books.length}>
        <option value="">{tx.chooseBook}</option>
        {oldTestamentBooks.length > 0 && <optgroup label={tx.old}>{oldTestamentBooks.map((b) => <option key={b.id} value={b.id}>{displayBookName(b)}</option>)}</optgroup>}
        {newTestamentBooks.length > 0 && <optgroup label={tx.new}>{newTestamentBooks.map((b) => <option key={b.id} value={b.id}>{displayBookName(b)}</option>)}</optgroup>}
        {otherBooks.length > 0 && <optgroup label={tx.other}>{otherBooks.map((b) => <option key={b.id} value={b.id}>{displayBookName(b)}</option>)}</optgroup>}
      </select></label>
      <label><span>{tx.edition}</span><select value={versionId} onChange={(e) => {
        const nextId = e.target.value;
        setVersionId(nextId);
        try {
          const preferences = JSON.parse(localStorage.getItem("walkwithlord:bible-edition-preference:v1") || "{}");
          localStorage.setItem("walkwithlord:bible-edition-preference:v1", JSON.stringify({ ...preferences, [appLanguage]: nextId }));
        } catch {
          // Edition selection still works for this session if local storage is unavailable.
        }
      }} disabled={!versions.length}>
        {versions.length === 0 ? <option value="">{tx.noEdition}</option> : versions.map((v) => <option key={v.id} value={v.id}>{v.name} ({v.code})</option>)}
      </select></label>
    </div>
    <div className="bible-catalogue-summary"><div className="bible-catalogue-count"><Library size={17}/><span><strong>{books.length}</strong> {tx.catalogue}</span></div><span className="bible-catalogue-note">{tx.savedLocal}</span></div>
    <div className="bible-chapter-picker"><div className="bible-chapter-picker-top"><div><div className="bible-chapter-label">{tx.chapter}</div><div className="bible-chapter-book">{displayBookName(selectedBook) || tx.selectBook}</div></div>{chaptersLoading && <span className="bible-inline-loading">{tx.loadingShort}</span>}</div>
      {chapters.length ? <div className="bible-chapter-list">{chapters.map((chapter) => <button type="button" key={chapter.id} className={`${chapter.id === chapterId ? "active" : ""} ${saved.completedChapters.includes(`${versionId}:${bookId}:${chapter.chapter_number}`) ? "completed" : ""}`} onClick={() => setChapterId(chapter.id)} aria-pressed={chapter.id === chapterId}>{chapter.chapter_number}</button>)}</div> : <div className="bible-reader-empty bible-reader-empty-compact">{bookId && !chaptersLoading ? tx.noChapters : tx.chooseChapters}</div>}
    </div>
    <div className="bible-passage-card">
      {!selectedBook ? <div className="bible-reader-empty">{tx.begin}</div> : !selectedChapter ? <div className="bible-reader-empty">{tx.continue}</div> : <>
        <div className="bible-passage-title"><div><div className="bible-passage-kicker">{tx.holy}</div><h2>{displayBookName(selectedBook)} {selectedChapter.chapter_number}</h2></div>{selectedVersion && <small>{selectedVersion.name}</small>}</div>
        <div className="bible-reading-preferences" aria-label={tx.preferences}>
          <div className="bible-reading-font-control">
            <Type size={16} aria-hidden="true" />
            <label htmlFor="bible-reading-font-size">{tx.textSize}</label>
            <input id="bible-reading-font-size" type="range" min="15" max="24" step="1" value={readingFontSize} onChange={(e) => setReadingFontSize(Number(e.target.value))} />
            <output htmlFor="bible-reading-font-size">{readingFontSize}px</output>
          </div>
          <div className="bible-reading-theme-control" role="group" aria-label={tx.theme}>
            <button type="button" className={readingTheme === "light" ? "active" : ""} onClick={() => setReadingTheme("light")} aria-pressed={readingTheme === "light"}><Sun size={15}/> {tx.light}</button>
            <button type="button" className={readingTheme === "sepia" ? "active" : ""} onClick={() => setReadingTheme("sepia")} aria-pressed={readingTheme === "sepia"}>{tx.sepia}</button>
            <button type="button" className={readingTheme === "dark" ? "active" : ""} onClick={() => setReadingTheme("dark")} aria-pressed={readingTheme === "dark"}><Moon size={15}/> {tx.dark}</button>
          </div>
          {selectedVersion?.language_code === "hi" && <div className="bible-reading-theme-control" role="group" aria-label={tx.script}>
            <button type="button" className={readingScript === "hindi" ? "active" : ""} onClick={() => setReadingScript("hindi")} aria-pressed={readingScript === "hindi"}>{tx.hindiScript}</button>
            <button type="button" className={readingScript === "hinglish" ? "active" : ""} onClick={() => setReadingScript("hinglish")} aria-pressed={readingScript === "hinglish"}>{tx.hinglishScript}</button>
          </div>}
        </div>
        <div className={`bible-reading-content theme-${readingTheme}`} style={{ "--bible-reading-font-size": `${readingFontSize}px` }}>
        {versesLoading ? <div className="bible-reader-empty">{tx.loadingText}</div> : versions.length === 0 ? <div className="bible-reader-unpublished-inline"><div className="bible-reader-lock"><LockKeyhole size={19}/></div><h3>{tx.unpublished}</h3><p>{tx.unpublishedText}</p><span className="bible-reader-status"><i/> {selectedVersion?.code || "Bible edition"}</span></div> : verses.length === 0 ? <div className="bible-reader-empty">{tx.noVerses}</div> :
          <div className="bible-verse-list">{readingScript === "hinglish" && selectedVersion?.language_code === "hi" && verses.some((v) => !transliterations[v.verse_number]) && <p className="muted" role="status">{tx.hinglishMissing}</p>}{verses.map((verse) => {
            const bookmarked = saved.bookmarks.some((item) => item.id === verse.id);
            const highlighted = saved.highlights.some((item) => item.id === verse.id);
            return <article id={`bible-verse-${verse.id}`} key={verse.id} className={`bible-verse-card ${highlighted ? "is-highlighted" : ""}`}>
              <button type="button" className="bible-verse" onClick={() => setSelectedVerseId(selectedVerseId === verse.id ? "" : verse.id)} aria-pressed={selectedVerseId === verse.id}><sup>{verseLabel(verse)}</sup><span>{displayVerseText(verse)}</span></button>
              {selectedVerseId === verse.id && <div className="bible-verse-actions">
                <button type="button" onClick={() => toggleSaved("bookmarks", verse)} aria-pressed={bookmarked}><Bookmark size={15}/>{bookmarked ? tx.bookmarked : tx.bookmark}</button>
                <button type="button" onClick={() => toggleSaved("highlights", verse)} aria-pressed={highlighted}><Highlighter size={15}/>{highlighted ? tx.highlighted : tx.highlight}</button>
                <button type="button" onClick={() => copyVerse(verse)}><Copy size={15}/>{tx.copy}</button>
              </div>}
            </article>;
          })}</div>}
        </div>
        <div className="bible-chapter-completion"><button type="button" className={currentCompleted ? "completed" : ""} onClick={toggleChapterComplete}><Check size={16}/>{currentCompleted ? tx.completed : tx.markComplete}</button><span>{saved.completedChapters.filter((key) => key.startsWith(`${versionId}:`)).length} {tx.chaptersCompleted}</span></div>
        <div className="bible-passage-navigation"><button type="button" className="secondary" disabled={!chapters.length || chapters[0]?.id === chapterId} onClick={() => changeChapter(-1)}><ChevronLeft size={16}/> {tx.previous}</button><button type="button" className="secondary" disabled={!chapters.length || chapters[chapters.length - 1]?.id === chapterId} onClick={() => changeChapter(1)}>{tx.next} <ChevronRight size={16}/></button></div>
      </>}
    </div>
  </section>;
}
