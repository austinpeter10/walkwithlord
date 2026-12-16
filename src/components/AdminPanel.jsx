import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Plus, RefreshCw, Search, ShieldCheck, Send, FileEdit, CheckCircle2, AlertCircle } from "lucide-react";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
const emptyContent = () => ({
  en: { language_code: "en", title: "", answer: "", short_answer: "", follow_up_question: "" },
  hi: { language_code: "hi", title: "", answer: "", short_answer: "", follow_up_question: "" },
  hinglish: { language_code: "hinglish", title: "", answer: "", short_answer: "", follow_up_question: "" }
});

export default function AdminPanel({ supabase, onBack }) {
  const [sessionUserId, setSessionUserId] = useState(null);
  const sessionRef = useRef(null);
  const [allowed, setAllowed] = useState(false);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [editing, setEditing] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [slug, setSlug] = useState("");
  const [topic, setTopic] = useState("");
  const [intent, setIntent] = useState("");
  const [question, setQuestion] = useState("");
  const [entryType, setEntryType] = useState("answer");
  const [status, setStatus] = useState("draft");
  const [language, setLanguage] = useState("en");
  const [content, setContent] = useState(emptyContent);
  const [variations, setVariations] = useState({ en: "", hi: "", hinglish: "" });
  const [references, setReferences] = useState([{ book_name: "", chapter_number: "1", verse_start: "1", verse_end: "1", reference_role: "key", explanation: "" }]);

  // Keep the newest access token without treating routine token refreshes as a new login.
  // Supabase emits TOKEN_REFRESHED when a browser tab becomes active again; that must not
  // cause the Admin screen to discard its loaded data and show the full loading state.
  useEffect(() => {
    let active = true;
    const applySession = next => {
      if (!active) return;
      const previousUserId = sessionRef.current?.user?.id || null;
      sessionRef.current = next || null;
      const nextUserId = next?.user?.id || null;
      if (previousUserId !== nextUserId) setSessionUserId(nextUserId);
    };
    supabase?.auth.getSession().then(({ data }) => applySession(data.session || null));
    const { data: sub } = supabase?.auth.onAuthStateChange((_event, next) => applySession(next)) || { data: { subscription: null } };
    return () => { active = false; sub?.subscription?.unsubscribe(); };
  }, [supabase]);

  const request = useCallback(async (path, options = {}) => {
    const accessToken = sessionRef.current?.access_token;
    if (!accessToken) throw new Error("Please sign in with your administrator account.");
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
        ...(options.headers || {})
      }
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || `Request failed (${response.status}).`);
    return payload;
  }, []);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!sessionRef.current?.access_token) {
      setLoading(false); setAllowed(false); setEntries([]); return;
    }
    if (!silent) setLoading(true);
    setError("");
    try {
      await request("/api/admin/me");
      setAllowed(true);
      setEntries(await request("/api/admin/knowledge"));
    } catch (e) {
      setAllowed(false);
      setError(e.message);
    } finally { if (!silent) setLoading(false); }
  }, [request]);

  // Run the access check only when the signed-in account changes, not on token refresh.
  useEffect(() => {
    if (sessionUserId) load();
    else { setLoading(false); setAllowed(false); setEntries([]); }
  }, [sessionUserId, load]);

  const filtered = useMemo(() => entries.filter(entry => {
    const matchesStatus = statusFilter === "all" || entry.status === statusFilter;
    const q = search.toLowerCase();
    const matchesSearch = !q || [entry.canonical_question, entry.slug, entry.topic_slug, entry.intent_key]
      .some(value => String(value || "").toLowerCase().includes(q));
    return matchesStatus && matchesSearch;
  }), [entries, search, statusFilter]);

  const resetForm = () => {
    setEditing(false); setEditingId(null); setSlug(""); setTopic(""); setIntent(""); setQuestion("");
    setEntryType("answer"); setStatus("draft"); setContent(emptyContent());
    setVariations({ en: "", hi: "", hinglish: "" });
    setReferences([{ book_name: "", chapter_number: "1", verse_start: "1", verse_end: "1", reference_role: "key", explanation: "" }]);
  };

  const save = async publish => {
    setSaving(true); setError(""); setNotice("");
    try {
      const payload = {
        slug, topic_slug: topic, intent_key: intent, canonical_question: question,
        entry_type: entryType, status: publish ? "review" : status,
        contents: Object.values(content).filter(row => row.title.trim() && row.answer.trim()),
        variations: Object.entries(variations).flatMap(([language_code, value]) =>
          value.split("\n").map(phrase => phrase.trim()).filter(Boolean).map(phrase => ({ language_code, phrase }))),
        scriptureRefs: references.filter(row => row.book_name.trim()).map(row => ({
          ...row, chapter_number: Number(row.chapter_number), verse_start: Number(row.verse_start),
          verse_end: Number(row.verse_end)
        }))
      };
      const isUpdate = Boolean(editingId);
      const result = await request(isUpdate ? `/api/admin/knowledge/${editingId}` : "/api/admin/knowledge", {
        method: isUpdate ? "PATCH" : "POST", body: JSON.stringify(payload)
      });
      setNotice(isUpdate ? "Knowledge entry updated successfully." : (publish ? "Saved and submitted for review. Publish it from the entry list after checking it." : "Draft saved successfully."));
      resetForm();
      await load();
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  };


  const editEntry = entry => {
    if (!entry || entry.status === "published") return;
    setEditingId(entry.id);
    setSlug(entry.slug || ""); setTopic(entry.topic_slug || "");
    setIntent(entry.intent_key || ""); setQuestion(entry.canonical_question || "");
    setEntryType(entry.entry_type || "answer"); setStatus(entry.status || "draft");
    const nextContent = emptyContent();
    (entry.contents || []).forEach(row => {
      if (nextContent[row.language_code]) nextContent[row.language_code] = {
        language_code: row.language_code, title: row.title || "", answer: row.answer || "",
        short_answer: row.short_answer || "", follow_up_question: row.follow_up_question || ""
      };
    });
    setContent(nextContent);
    const nextVariations = { en: "", hi: "", hinglish: "" };
    (entry.variations || []).forEach(row => {
      if (Object.prototype.hasOwnProperty.call(nextVariations, row.language_code)) {
        nextVariations[row.language_code] += `${nextVariations[row.language_code] ? "\n" : ""}${row.phrase || ""}`;
      }
    });
    setVariations(nextVariations);
    setReferences((entry.scriptureRefs || []).map(row => ({
      book_name: row.book_name || "", chapter_number: String(row.chapter_number || 1),
      verse_start: String(row.verse_start || 1), verse_end: String(row.verse_end || 1),
      reference_role: row.reference_role || "supporting", explanation: row.explanation || ""
    })).length ? (entry.scriptureRefs || []).map(row => ({
      book_name: row.book_name || "", chapter_number: String(row.chapter_number || 1),
      verse_start: String(row.verse_start || 1), verse_end: String(row.verse_end || 1),
      reference_role: row.reference_role || "supporting", explanation: row.explanation || ""
    })) : [{ book_name: "", chapter_number: "1", verse_start: "1", verse_end: "1", reference_role: "key", explanation: "" }]);
    setLanguage("en"); setError(""); setNotice(""); setEditing(true);
  };

  const changeStatus = async (id, nextStatus) => {
    setError(""); setNotice("");
    try {
      await request(`/api/admin/knowledge/${id}/status`, { method: "PATCH", body: JSON.stringify({ status: nextStatus }) });
      setNotice(`Entry ${nextStatus}.`);
      await load();
    } catch (e) { setError(e.message); }
  };

  const updateContent = (key, field, value) => setContent(old => ({
    ...old, [key]: { ...old[key], [field]: value }
  }));

  if (!sessionUserId) return <section className="page narrow-page wwl-admin">
    <button className="text-button" onClick={onBack}>← Back</button>
    <div className="admin-card"><ShieldCheck size={30}/><h1>Knowledge Admin</h1>
      <p>Please sign in with your administrator account first.</p>
      <p className="muted">Use the Sign in option in Settings, then return to Knowledge Admin.</p>
    </div>
  </section>;

  return <section className="page wwl-admin">
    <div className="admin-heading">
      <div><div className="eyebrow">WALK WITH LORD · PRIVATE WORKSPACE</div><h1>Knowledge Admin</h1>
        <p className="muted">Manage Bible Companion knowledge without editing application code.</p></div>
      <button className="secondary" onClick={load} disabled={loading}><RefreshCw size={16}/> Refresh</button>
    </div>
    {error && <div className="admin-alert error"><AlertCircle size={17}/>{error}</div>}
    {notice && <div className="admin-alert success"><CheckCircle2 size={17}/>{notice}</div>}
    {loading ? <div className="admin-card">Checking administrator access and loading knowledge…</div> :
      !allowed ? <div className="admin-card"><ShieldCheck size={28}/><h2>Administrator access required</h2>
        <p>{error || "This account is not authorised to manage knowledge."}</p>
        <p className="muted">Only accounts listed in the secure companion_admins table can use this workspace.</p>
      </div> : <>
      <div className="admin-stats">
        <div><strong>{entries.length}</strong><span>All entries</span></div>
        <div><strong>{entries.filter(e=>e.status==="published").length}</strong><span>Published</span></div>
        <div><strong>{entries.filter(e=>e.status==="review").length}</strong><span>In review</span></div>
        <div><strong>{entries.filter(e=>e.status==="draft").length}</strong><span>Drafts</span></div>
      </div>
      <div className="admin-grid">
        <div className="admin-card admin-list">
          <div className="admin-list-head"><h2>Knowledge library</h2><button className="primary" onClick={()=>{resetForm();setEditing(true);}}><Plus size={16}/> Add knowledge</button></div>
          <div className="admin-filters">
            <div className="admin-search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search questions, topics or slugs"/></div>
            <select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}>
              <option value="all">All statuses</option><option value="draft">Draft</option><option value="review">Review</option><option value="published">Published</option><option value="archived">Archived</option>
            </select>
          </div>
          {!filtered.length ? <p className="muted admin-empty">No knowledge entries yet. Add your first curated answer.</p> :
            <div className="admin-entry-list">{filtered.map(entry=><article className="admin-entry" key={entry.id}>
              <div><b>{entry.canonical_question}</b><small>{entry.topic_slug} · {entry.slug}</small></div>
              <span className={`admin-status ${entry.status}`}>{entry.status}</span>
              <div className="admin-entry-actions">
                {entry.status!=="published" && <button className="secondary small" onClick={()=>editEntry(entry)}><FileEdit size={14}/> Edit</button>}
                {entry.status!=="published" && <button className="secondary small" onClick={()=>changeStatus(entry.id,"published")}>Publish</button>}
                {entry.status==="published" && <button className="secondary small" onClick={()=>changeStatus(entry.id,"draft")}>Unpublish</button>}
              </div>
            </article>)}</div>}
        </div>
        {editing && <div className="admin-card admin-editor">
          <div className="admin-list-head"><h2><FileEdit size={18}/> {editingId ? "Edit knowledge entry" : "New knowledge entry"}</h2><button className="text-button" onClick={()=>setEditing(false)}>Close</button></div>
          <label>URL-friendly slug</label><input value={slug} onChange={e=>setSlug(e.target.value)} placeholder="forgiveness"/>
          <label>Topic slug</label><input value={topic} onChange={e=>setTopic(e.target.value)} placeholder="forgiveness"/>
          <label>Intent key</label><input value={intent} onChange={e=>setIntent(e.target.value)} placeholder="forgiveness_basics"/>
          <label>Canonical question</label><input value={question} onChange={e=>setQuestion(e.target.value)} placeholder="What does the Bible teach about forgiveness?"/>
          <label>Entry type</label><select value={entryType} onChange={e=>setEntryType(e.target.value)}>
            {["answer","bible_explanation","prayer_guidance","emotional_support","christian_living","theological_topic","sermon_resource","lesson"].map(x=><option key={x}>{x}</option>)}
          </select>
          <div className="admin-language-tabs">{["en","hi","hinglish"].map(code=><button key={code} className={language===code?"active":""} onClick={()=>setLanguage(code)}>{code==="en"?"English":code==="hi"?"हिंदी":"Hinglish"}</button>)}</div>
          <label>{language==="en"?"Answer title":language==="hi"?"उत्तर का शीर्षक":"Answer title"}</label>
          <input value={content[language].title} onChange={e=>updateContent(language,"title",e.target.value)} placeholder="A biblical understanding of forgiveness"/>
          <label>Answer</label><textarea rows="7" value={content[language].answer} onChange={e=>updateContent(language,"answer",e.target.value)} placeholder="Write a careful, Bible-grounded answer. Do not present this as a Bible quotation."/>
          <label>Short answer (optional)</label><textarea rows="2" value={content[language].short_answer} onChange={e=>updateContent(language,"short_answer",e.target.value)}/>
          <label>Suggested follow-up (optional)</label><input value={content[language].follow_up_question} onChange={e=>updateContent(language,"follow_up_question",e.target.value)}/>
          <label>Alternative question phrases · one per line</label><textarea rows="3" value={variations[language]} onChange={e=>setVariations(old=>({...old,[language]:e.target.value}))} placeholder={"How can I forgive?\nWhat does Jesus say about forgiveness?"}/>
          <div className="admin-reference-head"><label>Bible references</label><button className="secondary small" onClick={()=>setReferences(old=>[...old,{book_name:"",chapter_number:"1",verse_start:"1",verse_end:"1",reference_role:"supporting",explanation:""}])}><Plus size={14}/> Add reference</button></div>
          {references.map((ref,index)=><div className="admin-ref-row" key={index}>
            <input placeholder="Book (e.g. Ephesians)" value={ref.book_name} onChange={e=>setReferences(old=>old.map((r,i)=>i===index?{...r,book_name:e.target.value}:r))}/>
            <input aria-label="Chapter" type="number" min="1" placeholder="Ch." value={ref.chapter_number} onChange={e=>setReferences(old=>old.map((r,i)=>i===index?{...r,chapter_number:e.target.value}:r))}/>
            <input aria-label="Verse start" type="number" min="1" placeholder="From" value={ref.verse_start} onChange={e=>setReferences(old=>old.map((r,i)=>i===index?{...r,verse_start:e.target.value}:r))}/>
            <input aria-label="Verse end" type="number" min="1" placeholder="To" value={ref.verse_end} onChange={e=>setReferences(old=>old.map((r,i)=>i===index?{...r,verse_end:e.target.value}:r))}/>
            <button className="text-button" onClick={()=>setReferences(old=>old.filter((_,i)=>i!==index))}>Remove</button>
          </div>)}
          <div className="admin-save-actions">
            <button className="secondary" disabled={saving} onClick={()=>save(false)}>Save draft</button>
            <button className="primary" disabled={saving} onClick={()=>save(true)}><Send size={15}/>{saving?"Saving…":"Save for review"}</button>
          </div>
          <p className="muted admin-note">Entries are saved as drafts or sent for review. Publishing is a separate action in the library.</p>
        </div>}
      </div>
    </>}
  </section>;
}
