import React, { useEffect, useState } from "react";
import { ArrowRight, Bookmark, BookOpen, CheckCircle2, Highlighter, Trash2 } from "lucide-react";
import { WWL_BIBLE_STORAGE_KEY } from "./BibleReader";
import "./MyBibleSpace.css";

const SPACE_COPY = {
  en: {
    eyebrow:"YOUR PERSONAL SCRIPTURE SPACE", title:"My Bible Space",
    subtitle:"Keep meaningful passages close and continue your reading journey.",
    continue:"CONTINUE READING", start:"Your reading journey starts here",
    return:"Return to the chapter you last opened.", first:"Open the Bible Reader to choose your first chapter.",
    continueButton:"Continue", open:"Open Bible", bookmarks:"Bookmarks", highlights:"Highlights",
    completed:"Chapters completed", journey:"AAPKI READING JOURNEY", progress:"Reading progress",
    completedCount:"chapters marked complete", saved:"Saved Scripture", noBookmarks:"No bookmarks yet",
    noHighlights:"No highlights yet", empty:"When you save a verse while reading, it will appear here for you to revisit.",
    goReader:"Go to the Bible Reader", removedBookmark:"Bookmark removed.", removedHighlight:"Highlight removed.",
    privacy:"Your bookmarks, highlights and reading progress are stored locally in this browser on this device. They are not yet synchronised across devices.",
    edition:"Edition"
  },
  hi: {
    eyebrow:"आपकी निजी बाइबल जगह", title:"मेरी बाइबल स्पेस",
    subtitle:"महत्वपूर्ण वचनों को संभालकर रखें और अपनी पढ़ने की यात्रा जारी रखें।",
    continue:"पढ़ना जारी रखें", start:"आपकी बाइबल यात्रा यहाँ से शुरू होती है",
    return:"पिछली बार खोला गया अध्याय फिर से पढ़ें।", first:"पहला अध्याय चुनने के लिए बाइबल रीडर खोलें।",
    continueButton:"जारी रखें", open:"बाइबल खोलें", bookmarks:"बुकमार्क", highlights:"हाइलाइट",
    completed:"पूरे किए अध्याय", journey:"आपकी पढ़ने की यात्रा", progress:"पढ़ने की प्रगति",
    completedCount:"अध्याय पूरे चिह्नित किए गए", saved:"सेव किए गए वचन", noBookmarks:"अभी कोई बुकमार्क नहीं",
    noHighlights:"अभी कोई हाइलाइट नहीं", empty:"पढ़ते समय सेव किए गए वचन यहाँ दिखाई देंगे।",
    goReader:"बाइबल रीडर खोलें", removedBookmark:"बुकमार्क हटा दिया गया।", removedHighlight:"हाइलाइट हटा दिया गया।",
    privacy:"आपके बुकमार्क, हाइलाइट और पढ़ने की प्रगति इसी डिवाइस के ब्राउज़र में सेव हैं। अभी दूसरे डिवाइस से सिंक नहीं होते।",
    edition:"अनुवाद"
  },
  both: {
    eyebrow:"AAPKI PERSONAL BIBLE SPACE", title:"Meri Bible Space",
    subtitle:"Meaningful passages save karein aur apni reading journey continue karein.",
    continue:"PADHNA JAARI RAKHEIN", start:"Aapki Bible reading journey yahan se shuru hoti hai",
    return:"Last opened chapter par wapas jaayein.", first:"Pehla chapter choose karne ke liye Bible Reader kholein.",
    continueButton:"Continue", open:"Bible kholein", bookmarks:"Bookmarks", highlights:"Highlights",
    completed:"Chapters completed", journey:"AAPKI READING JOURNEY", progress:"Reading progress",
    completedCount:"chapters complete mark kiye gaye", saved:"Saved Scripture", noBookmarks:"Abhi koi bookmark nahi hai",
    noHighlights:"Abhi koi highlight nahi hai", empty:"Reading ke dauran save kiye gaye verses yahan dikhenge.",
    goReader:"Bible Reader par jaayein", removedBookmark:"Bookmark remove ho gaya.", removedHighlight:"Highlight remove ho gaya.",
    privacy:"Bookmarks, highlights aur reading progress isi device ke browser mein locally saved hain. Abhi devices ke beech sync nahi hote.",
    edition:"Edition"
  }
};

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

export default function MyBibleSpace({ onContinueReading, appLanguage = "en" }) {
  const tx = SPACE_COPY[appLanguage] || SPACE_COPY.en;
  const [data, setData] = useState(loadState);
  const [tab, setTab] = useState("bookmarks");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const refresh = () => setData(loadState());
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", refresh);
    return () => { window.removeEventListener("focus", refresh); window.removeEventListener("storage", refresh); };
  }, []);

  const completedCount = data.completedChapters.length;
  const activeItems = tab === "bookmarks" ? data.bookmarks : data.highlights;

  function removeItem(field, id) {
    const next = { ...data, [field]: data[field].filter((item) => item.id !== id) };
    setData(next); persist(next);
    setNotice(field === "bookmarks" ? tx.removedBookmark : tx.removedHighlight);
  }

  return <section className="page my-bible-space">
    <div className="my-bible-heading">
      <div><div className="eyebrow">{tx.eyebrow}</div><h1>{tx.title}</h1><p className="muted">{tx.subtitle}</p></div>
      <div className="my-bible-heading-icon"><BookOpen size={28}/></div>
    </div>

    <div className="my-bible-continue">
      <div className="my-bible-continue-icon"><BookOpen size={20}/></div>
      <div className="my-bible-continue-copy">
        <span>{tx.continue}</span>
        {data.lastRead ? <strong>{data.lastRead.bookName || "Bible"} {data.lastRead.chapterNumber || ""}</strong> : <strong>{tx.start}</strong>}
        <small>{data.lastRead ? tx.return : tx.first}</small>
        {data.lastRead?.versionCode && <small>{tx.edition}: {data.lastRead.versionCode}</small>}
      </div>
      <button type="button" onClick={() => onContinueReading?.()}>{data.lastRead ? tx.continueButton : tx.open} <ArrowRight size={16}/></button>
    </div>

    <div className="my-bible-stats">
      <article><div className="my-bible-stat-icon"><Bookmark size={18}/></div><strong>{data.bookmarks.length}</strong><span>{tx.bookmarks}</span></article>
      <article><div className="my-bible-stat-icon"><Highlighter size={18}/></div><strong>{data.highlights.length}</strong><span>{tx.highlights}</span></article>
      <article><div className="my-bible-stat-icon"><CheckCircle2 size={18}/></div><strong>{completedCount}</strong><span>{tx.completed}</span></article>
    </div>

    <section className="my-bible-progress">
      <div className="my-bible-progress-head"><div><div className="eyebrow">{tx.journey}</div><h2>{tx.progress}</h2></div><strong>{completedCount}</strong></div>
      <div className="my-bible-progress-track"><span style={{ width: `${Math.min(100, completedCount)}%` }}/></div>
      <p>{completedCount} {tx.completedCount}</p>
    </section>

    <section className="my-bible-library">
      <div className="my-bible-tabs" role="tablist" aria-label={tx.saved}>
        <button type="button" role="tab" aria-selected={tab === "bookmarks"} className={tab === "bookmarks" ? "active" : ""} onClick={() => setTab("bookmarks")}><Bookmark size={16}/> {tx.bookmarks} <span>{data.bookmarks.length}</span></button>
        <button type="button" role="tab" aria-selected={tab === "highlights"} className={tab === "highlights" ? "active" : ""} onClick={() => setTab("highlights")}><Highlighter size={16}/> {tx.highlights} <span>{data.highlights.length}</span></button>
      </div>
      {notice && <div className="my-bible-notice" role="status">{notice}<button onClick={() => setNotice("")} aria-label="Dismiss">×</button></div>}
      {activeItems.length === 0 ? <div className="my-bible-empty"><div><BookOpen size={24}/></div><h3>{tab === "bookmarks" ? tx.noBookmarks : tx.noHighlights}</h3><p>{tx.empty}</p><button type="button" onClick={() => onContinueReading?.()}>{tx.goReader} <ArrowRight size={15}/></button></div> :
        <div className="my-bible-saved-list">{activeItems.slice().reverse().map((item) => <article className="my-bible-saved-item" key={item.id}>
          <div className="my-bible-saved-top"><strong>{item.reference || "Saved verse"}</strong><button type="button" onClick={() => removeItem(tab, item.id)} aria-label={`Remove ${item.reference || "saved verse"}`}><Trash2 size={16}/></button></div>
          {item.versionCode && <small>{tx.edition}: {item.versionCode}</small>}
          {item.text ? <p>{item.text}</p> : <p className="my-bible-legacy-note">This item was saved before verse details were added. It will remain in your saved list.</p>}
        </article>)}</div>}
    </section>
    <p className="my-bible-privacy-note">{tx.privacy}</p>
  </section>;
}
