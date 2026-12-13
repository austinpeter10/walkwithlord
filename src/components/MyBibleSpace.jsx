import React, { useEffect, useMemo, useState } from "react";
import { ArrowRight, Bookmark, BookOpen, CheckCircle2, Highlighter, Trash2 } from "lucide-react";
import { WWL_BIBLE_STORAGE_KEY } from "./BibleReader";
import "./MyBibleSpace.css";

function loadState() {
  try {
    const raw = localStorage.getItem(WWL_BIBLE_STORAGE_KEY);
    if (!raw) return { bookmarks: [], highlights: [], completedChapters: [], lastRead: null };
    const data = JSON.parse(raw);
    const normalize = (items) => (Array.isArray(items) ? items.map((item) =>
      typeof item === "string" ? { id: item, reference: "Saved verse", text: "", bookName: "", chapterNumber: null, verseLabel: "" } : item
    ) : []);
    return { bookmarks: normalize(data.bookmarks), highlights: normalize(data.highlights), completedChapters: data.completedChapters || [], lastRead: data.lastRead || null };
  } catch {
    return { bookmarks: [], highlights: [], completedChapters: [], lastRead: null };
  }
}
function persist(data) {
  try { localStorage.setItem(WWL_BIBLE_STORAGE_KEY, JSON.stringify(data)); return true; }
  catch { return false; }
}

export default function MyBibleSpace({ onContinueReading }) {
  const [data, setData] = useState(loadState);
  const [tab, setTab] = useState("bookmarks");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const refresh = () => setData(loadState());
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", refresh);
    return () => { window.removeEventListener("focus", refresh); window.removeEventListener("storage", refresh); };
  }, []);

  const totalBooks = 81;
  const completedCount = data.completedChapters.length;
  const progressPercent = Math.min(100, Math.round((completedCount / 1402) * 100));
  const activeItems = tab === "bookmarks" ? data.bookmarks : data.highlights;

  function removeItem(field, id) {
    const next = { ...data, [field]: data[field].filter((item) => item.id !== id) };
    setData(next); persist(next);
    setNotice(field === "bookmarks" ? "Bookmark removed." : "Highlight removed.");
  }

  return <section className="page my-bible-space">
    <div className="my-bible-heading">
      <div><div className="eyebrow">YOUR PERSONAL SCRIPTURE SPACE</div><h1>My Bible Space</h1><p className="muted">Keep meaningful passages close and continue your reading journey.</p></div>
      <div className="my-bible-heading-icon"><BookOpen size={28}/></div>
    </div>

    <div className="my-bible-continue">
      <div className="my-bible-continue-icon"><BookOpen size={20}/></div>
      <div className="my-bible-continue-copy">
        <span>CONTINUE READING</span>
        {data.lastRead ? <strong>{data.lastRead.bookName || "Bible"} {data.lastRead.chapterNumber || ""}</strong> : <strong>Your reading journey starts here</strong>}
        <small>{data.lastRead ? "Return to the chapter you last opened." : "Open the Bible Reader to choose your first chapter."}</small>
      </div>
      <button type="button" onClick={() => onContinueReading?.()}>{data.lastRead ? "Continue" : "Open Bible"} <ArrowRight size={16}/></button>
    </div>

    <div className="my-bible-stats">
      <article><div className="my-bible-stat-icon"><Bookmark size={18}/></div><strong>{data.bookmarks.length}</strong><span>Bookmarks</span></article>
      <article><div className="my-bible-stat-icon"><Highlighter size={18}/></div><strong>{data.highlights.length}</strong><span>Highlights</span></article>
      <article><div className="my-bible-stat-icon"><CheckCircle2 size={18}/></div><strong>{completedCount}</strong><span>Chapters completed</span></article>
    </div>

    <section className="my-bible-progress">
      <div className="my-bible-progress-head"><div><div className="eyebrow">YOUR READING JOURNEY</div><h2>Reading progress</h2></div><strong>{progressPercent}%</strong></div>
      <div className="my-bible-progress-track"><span style={{ width: `${progressPercent}%` }}/></div>
      <p>{completedCount} of 1,402 chapters marked complete across the Bible.</p>
    </section>

    <section className="my-bible-library">
      <div className="my-bible-tabs" role="tablist" aria-label="Saved Scripture">
        <button type="button" role="tab" aria-selected={tab === "bookmarks"} className={tab === "bookmarks" ? "active" : ""} onClick={() => setTab("bookmarks")}><Bookmark size={16}/> Bookmarks <span>{data.bookmarks.length}</span></button>
        <button type="button" role="tab" aria-selected={tab === "highlights"} className={tab === "highlights" ? "active" : ""} onClick={() => setTab("highlights")}><Highlighter size={16}/> Highlights <span>{data.highlights.length}</span></button>
      </div>
      {notice && <div className="my-bible-notice" role="status">{notice}<button onClick={() => setNotice("")} aria-label="Dismiss">×</button></div>}
      {activeItems.length === 0 ? <div className="my-bible-empty"><div><BookOpen size={24}/></div><h3>{tab === "bookmarks" ? "No bookmarks yet" : "No highlights yet"}</h3><p>When you save a verse while reading, it will appear here for you to revisit.</p><button type="button" onClick={() => onContinueReading?.()}>Go to the Bible Reader <ArrowRight size={15}/></button></div> :
        <div className="my-bible-saved-list">{activeItems.slice().reverse().map((item) => <article className="my-bible-saved-item" key={item.id}>
          <div className="my-bible-saved-top"><strong>{item.reference || "Saved verse"}</strong><button type="button" onClick={() => removeItem(tab, item.id)} aria-label={`Remove ${item.reference || "saved verse"}`}><Trash2 size={16}/></button></div>
          {item.text ? <p>{item.text}</p> : <p className="my-bible-legacy-note">This item was saved before verse details were added. It will remain in your saved list.</p>}
        </article>)}</div>}
    </section>
    <p className="my-bible-privacy-note">Your bookmarks, highlights and reading progress are stored locally in this browser on this device. They are not yet synchronised across devices.</p>
  </section>;
}
