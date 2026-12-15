import React, { useEffect, useMemo, useState } from "react";
import { BookOpen, GraduationCap, Clock3, ChevronRight, ArrowLeft, Compass, BookMarked, Sparkles } from "lucide-react";
import "./LearningHub.css";

// This flag only enables the local preview client. The backend independently
// enforces NODE_ENV, loopback host and local Origin before using its service key.
const draftPreview = import.meta.env.DEV && import.meta.env.VITE_LEARNING_DRAFT_PREVIEW === "true";

const UI = {
  en: {
    eyebrow:"GROW IN UNDERSTANDING", title:"Bible Learning",
    subtitle:"Explore the Christian faith at your own pace, with Scripture at the centre.",
    guided:"Start from the Beginning", guidedSub:"A step-by-step introduction for anyone new to Christianity.",
    explore:"Explore a Bible Topic", exploreSub:"Choose a subject you want to understand from Scripture.",
    lessons:"Lessons", topics:"Topics", minutes:"min", start:"Start learning",
    continue:"Continue learning", open:"Open lesson", back:"Back to learning",
    refs:"Read in the Bible", reflection:"Reflect on this", prayer:"Optional prayer",
    noPaths:"The beginner journey is being prepared for publication.",
    noTopics:"Reviewed Bible topics will appear here soon.",
    noLessons:"No published lessons are available in this pathway yet.",
    noContent:"This lesson is not published yet. Please choose another lesson.",
    noRefs:"Scripture references are being prepared.",
    notConfigured:"Learning content could not be loaded. Please check the connection and try again.",
    loading:"Loading learning library…", review:"Only reviewed and published learning material is shown.",
    guidedLabel:"GUIDED JOURNEY", topicLabel:"TOPIC LIBRARY", step:"Lesson",
    questions:"Questions to reflect on", close:"Close", language:"Learning language"
  },
  hi: {
    eyebrow:"समझ और विश्वास में बढ़ें", title:"बाइबल सीखें",
    subtitle:"बाइबल को केंद्र में रखते हुए अपनी गति से मसीही विश्वास को समझें।",
    guided:"शुरुआत से सीखें", guidedSub:"मसीही विश्वास को पहली बार जानने वालों के लिए क्रमबद्ध यात्रा।",
    explore:"बाइबल के विषय खोजें", exploreSub:"उस विषय को चुनें जिसे आप पवित्रशास्त्र से समझना चाहते हैं।",
    lessons:"पाठ", topics:"विषय", minutes:"मिनट", start:"सीखना शुरू करें",
    continue:"सीखना जारी रखें", open:"पाठ खोलें", back:"सीखने पर वापस जाएँ",
    refs:"बाइबल में पढ़ें", reflection:"इस पर मनन करें", prayer:"वैकल्पिक प्रार्थना",
    noPaths:"शुरुआती सीखने की यात्रा प्रकाशन की तैयारी में है।",
    noTopics:"समीक्षित बाइबल विषय जल्द यहाँ दिखाई देंगे।",
    noLessons:"इस यात्रा में अभी कोई प्रकाशित पाठ उपलब्ध नहीं है।",
    noContent:"यह पाठ अभी प्रकाशित नहीं है। कृपया दूसरा पाठ चुनें।",
    noRefs:"बाइबल संदर्भ तैयार किए जा रहे हैं।",
    notConfigured:"सीखने की सामग्री लोड नहीं हो सकी। कनेक्शन जाँचें और फिर प्रयास करें।",
    loading:"सीखने की सामग्री लोड हो रही है…", review:"यहाँ केवल समीक्षित और प्रकाशित सामग्री दिखाई जाती है।",
    guidedLabel:"क्रमबद्ध यात्रा", topicLabel:"विषय सूची", step:"पाठ",
    questions:"मनन के प्रश्न", close:"बंद करें", language:"सीखने की भाषा"
  },
  both: {
    eyebrow:"UNDERSTANDING AUR FAITH MEIN GROW KAREIN", title:"Bible Learning",
    subtitle:"Scripture ko centre mein rakhkar apni pace par Christian faith explore karein.",
    guided:"Beginning se shuru karein", guidedSub:"Christianity ko pehli baar samajhne walon ke liye guided journey.",
    explore:"Bible topics explore karein", exploreSub:"Woh topic choose karein jise aap Scripture se samajhna chahte hain.",
    lessons:"Lessons", topics:"Topics", minutes:"min", start:"Learning shuru karein",
    continue:"Learning continue karein", open:"Lesson kholein", back:"Learning par wapas",
    refs:"Bible mein padhein", reflection:"Is par reflect karein", prayer:"Optional prayer",
    noPaths:"Beginner journey publication ke liye prepare ho rahi hai.",
    noTopics:"Reviewed Bible topics jald yahan dikhenge.",
    noLessons:"Is journey mein abhi published lessons available nahi hain.",
    noContent:"Yeh lesson abhi published nahi hai. Please doosra lesson choose karein.",
    noRefs:"Bible references prepare kiye ja rahe hain.",
    notConfigured:"Learning content load nahi ho saka. Connection check karke dobara try karein.",
    loading:"Learning library load ho rahi hai…", review:"Yahan sirf reviewed aur published learning content dikhaya jata hai.",
    guidedLabel:"GUIDED JOURNEY", topicLabel:"TOPIC LIBRARY", step:"Lesson",
    questions:"Reflect karne ke questions", close:"Close", language:"Learning ki language"
  }
};

export default function LearningHub({ supabase, appLanguage="en", onOpenBible, onLanguageChange }) {
  const t = UI[appLanguage] || UI.en;
  const languageCode = appLanguage === "both" ? "hinglish" : appLanguage;
  const [paths,setPaths] = useState([]);
  const [topics,setTopics] = useState([]);
  const [selectedPath,setSelectedPath] = useState(null);
  const [selectedLesson,setSelectedLesson] = useState(null);
  const [selectedTopic,setSelectedTopic] = useState(null);
  const [lessonRows,setLessonRows] = useState([]);
  const [lessonContent,setLessonContent] = useState(null);
  const [lessonRefs,setLessonRefs] = useState([]);
  const [topicContent,setTopicContent] = useState(null);
  const [topicRefs,setTopicRefs] = useState([]);
  const [localizedBookNames,setLocalizedBookNames] = useState({});
  const [loading,setLoading] = useState(true);
  const [detailLoading,setDetailLoading] = useState(false);
  const [error,setError] = useState("");

  useEffect(() => {
    let alive = true;
    async function loadLocalizedBookNames() {
      if (!supabase || languageCode === "en") {
        setLocalizedBookNames({});
        return;
      }
      const { data, error: namesError } = await supabase
        .from("bible_book_names")
        .select("book_id,name")
        .eq("language_code", languageCode);
      if (!alive) return;
      if (namesError) {
        // Keep canonical English labels as a safe fallback if localization
        // data is temporarily unavailable; Bible navigation remains intact.
        setLocalizedBookNames({});
        return;
      }
      setLocalizedBookNames(Object.fromEntries((data || []).map(row => [row.book_id, row.name])));
    }
    loadLocalizedBookNames();
    return () => { alive = false; };
  }, [supabase, languageCode]);

  useEffect(() => {
    // Never leave content from the previous language visible while the new
    // language is loading or after the user switches language mid-lesson.
    setSelectedPath(null);
    setSelectedLesson(null);
    setSelectedTopic(null);
    setLessonRows([]);
    setLessonContent(null);
    setLessonRefs([]);
    setTopicContent(null);
    setTopicRefs([]);
    let alive=true;
    async function load() {
      setLoading(true); setError("");
      if (draftPreview) {
        try {
          const base = import.meta.env.VITE_API_BASE_URL || "";
          const response = await fetch(`${base}/api/dev/learning?language_code=${encodeURIComponent(languageCode)}`, { cache: "no-store" });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || "Local draft preview could not be loaded.");
          if (!alive) return;
          setPaths(result.paths || []);
          setTopics(result.topics || []);
          setLoading(false);
          return;
        } catch (previewError) {
          if (!alive) return;
          setError(previewError.message || t.notConfigured);
          setLoading(false);
          return;
        }
      }

      if (!supabase) { setError(t.notConfigured); setLoading(false); return; }
      const [p,pc,topic,topicContent] = await Promise.all([
        supabase.from("learning_paths").select("id,slug,sort_order,status").eq("status","published").order("sort_order"),
        supabase.from("learning_path_content").select("path_id,language_code,title,description,status").eq("language_code",languageCode).eq("status","published"),
        supabase.from("bible_topics").select("id,slug,name_en,description_en,is_published").eq("is_published",true).order("name_en"),
        supabase.from("learning_topic_content").select("topic_id,title,description,language_code,status")
          .eq("language_code",languageCode).eq("status","published")
      ]);
      if (!alive) return;
      const err=p.error||pc.error||topic.error||topicContent.error;
      if (err) { setError(err.message || t.notConfigured); setLoading(false); return; }
      const contentByPath=new Map((pc.data||[]).map(x=>[x.path_id,x]));
      setPaths((p.data||[]).filter(x=>contentByPath.has(x.id)).map(x=>({...x,content:contentByPath.get(x.id)})));
      const topicContentById=new Map((topicContent.data||[]).map(x=>[x.topic_id,x]));
      // A topic card is shown only when both the topic and its selected-language
      // content are published. This keeps drafts private and avoids English fallbacks.
      setTopics((topic.data||[])
        .filter(x=>topicContentById.has(x.id))
        .map(x=>({...x,display_title:topicContentById.get(x.id).title,display_description:topicContentById.get(x.id).description})));
      setLoading(false);
    }
    load();
    return ()=>{alive=false;};
  },[supabase,languageCode,t.notConfigured]);

  async function openPath(path) {
    setSelectedPath(path); setSelectedTopic(null); setSelectedLesson(null);
    setDetailLoading(true);
    if (draftPreview) {
      setLessonRows(path.lessons || []);
      setDetailLoading(false);
      return;
    }
    const {data,error:err}=await supabase.from("learning_path_lessons")
      .select("lesson_order,lesson_id,learning_lessons(id,slug,estimated_minutes,status)")
      .eq("path_id",path.id).order("lesson_order");

    if (err) {
      setError(err.message);
      setDetailLoading(false);
      return;
    }

    const mappedLessons = (data||[])
      .filter(x=>x.learning_lessons?.status==="published")
      .map(x=>({...x.learning_lessons,lesson_order:x.lesson_order}));

    // Load the title for the currently selected language. The lesson body
    // already uses this table; the journey list must use it as well instead
    // of falling back to the English slug.
    const lessonIds = mappedLessons.map(lesson=>lesson.id);
    if (!lessonIds.length) {
      setLessonRows([]);
      setDetailLoading(false);
      return;
    }

    const {data:localizedTitles,error:titleError}=await supabase
      .from("learning_lesson_content")
      .select("lesson_id,title,language_code")
      .in("lesson_id",lessonIds)
      .eq("language_code",languageCode)
      .eq("status","published");

    if (titleError) {
      setError(titleError.message);
      setLessonRows(mappedLessons);
    } else {
      const titleByLesson = new Map(
        (localizedTitles||[]).map(item=>[item.lesson_id,item.title])
      );
      setLessonRows(mappedLessons.map(lesson=>({
        ...lesson,
        display_title: titleByLesson.get(lesson.id)
          || lesson.slug.replaceAll("-"," ").replace(/\b\w/g,c=>c.toUpperCase())
      })));
    }
    setDetailLoading(false);
  }

  async function openLesson(lesson) {
    setSelectedLesson(lesson); setSelectedTopic(null); setDetailLoading(true); setLessonContent(null); setLessonRefs([]);
    if (draftPreview) {
      setLessonContent(lesson.content || null);
      setLessonRefs(lesson.refs || []);
      setDetailLoading(false);
      return;
    }
    const [content,refs]=await Promise.all([
      supabase.from("learning_lesson_content").select("title,short_description,body_json,reflection_questions,optional_prayer,status")
        .eq("lesson_id",lesson.id).eq("language_code",languageCode).eq("status","published").maybeSingle(),
      supabase.from("learning_lesson_scripture_refs").select("id,book_id,chapter_number,verse_start,verse_end,reference_role,sort_order,bible_books(name_en,stable_code)")
        .eq("lesson_id",lesson.id).order("sort_order")
    ]);
    if (content.error||refs.error) setError(content.error?.message||refs.error?.message||"Unable to load lesson.");
    setLessonContent(content.data||null); setLessonRefs(refs.data||[]); setDetailLoading(false);
  }

  async function openTopic(topic) {
    setSelectedTopic(topic); setSelectedPath(null); setSelectedLesson(null); setDetailLoading(true); setTopicContent(null); setTopicRefs([]);
    const [content,refs]=await Promise.all([
      supabase.from("learning_topic_content").select("title,description,study_guide_json,status")
        .eq("topic_id",topic.id).eq("language_code",languageCode).eq("status","published").maybeSingle(),
      supabase.from("learning_topic_scripture_refs").select("id,book_id,chapter_number,verse_start,verse_end,reference_role,sort_order,bible_books(name_en,stable_code)")
        .eq("topic_id",topic.id).order("sort_order")
    ]);
    if (content.error||refs.error) setError(content.error?.message||refs.error?.message||"Unable to load topic.");
    setTopicContent(content.data||null); setTopicRefs(refs.data||[]); setDetailLoading(false);
  }

  const bodySections = useMemo(() => {
    const body=lessonContent?.body_json;
    if (!body || typeof body!=="object") return [];
    if (Array.isArray(body.sections)) return body.sections;
    return Object.entries(body).map(([heading,text])=>({heading,body:text}));
  },[lessonContent]);

  const refLabel = (r) => {
    const localizedName = r.book_id ? localizedBookNames[r.book_id] : "";
    const bookName = localizedName || r.bible_books?.name_en || "Bible";
    return `${bookName} ${r.chapter_number}:${r.verse_start}${r.verse_end!==r.verse_start?`–${r.verse_end}`:""}`;
  };
  const pathTitle = (path) => path.content?.title || t.guided;
  const pathDescription = (path) => path.content?.description || t.guidedSub;
  const openReference = (r) => onOpenBible?.({
    bookName: r.bible_books?.name_en || "",
    stableCode: r.bible_books?.stable_code || "",
    chapterNumber: r.chapter_number,
    verseStart: r.verse_start,
    verseEnd: r.verse_end,
    languageCode
  });

  if (loading) return <section className="page learning-page"><p className="learning-status">{t.loading}</p></section>;
  if (error) return <section className="page learning-page"><div className="learning-alert">{error}</div></section>;

  return <section className="page learning-page">
    <header className="learning-heading">
      <div className="learning-icon"><GraduationCap size={25}/></div>
      <div className="learning-heading-copy"><div className="eyebrow">{t.eyebrow}</div><h1>{t.title}</h1><p className="muted">{t.subtitle}</p></div>
      <label className="learning-language-control">
        <span>{t.language}</span>
        <select aria-label={t.language} value={appLanguage} onChange={event=>onLanguageChange?.(event.target.value)}>
          <option value="en">English</option>
          <option value="hi">हिंदी</option>
          <option value="both">Hinglish</option>
        </select>
      </label>
    </header>

    {draftPreview && <div className="learning-preview-banner" role="status">
      <b>LOCAL PREVIEW MODE</b>
      <span>Development-only learning data is being loaded through your local backend. The published Supabase Learning Hub is bypassed while this preview is enabled.</span>
    </div>}

    {selectedLesson ? <div className="learning-detail">
      <button className="learning-back" onClick={()=>{setSelectedLesson(null);setLessonContent(null);}}><ArrowLeft size={16}/>{t.back}</button>
      {detailLoading ? <p className="learning-status">{t.loading}</p> : !lessonContent ? <div className="learning-empty">{t.noContent}</div> : <>
        <div className="learning-detail-kicker">{t.step} {selectedLesson.lesson_order}</div>
        <h2>{lessonContent.title}</h2><p className="muted">{lessonContent.short_description}</p>
        {bodySections.map((section,i)=><article className="learning-section" key={i}>
          {section.heading&&<h3>{section.heading}</h3>}
          <p>{typeof section.body==="string"?section.body:section.content||""}</p>
        </article>)}
        <div className="learning-reference-panel"><h3><BookOpen size={17}/>{t.refs}</h3>
          {lessonRefs.length?lessonRefs.map(r=><div className="learning-reference" key={r.id}><span>{refLabel(r)}</span><button className="inline-link" onClick={()=>openReference(r)}>{t.refs}<ChevronRight size={14}/></button></div>):<p className="muted">{t.noRefs}</p>}
        </div>
        {Array.isArray(lessonContent.reflection_questions)&&lessonContent.reflection_questions.length>0&&<div className="learning-questions"><h3>{t.questions}</h3>{lessonContent.reflection_questions.map((q,i)=><p key={i}>{typeof q==="string"?q:q.question}</p>)}</div>}
        {lessonContent.optional_prayer&&<div className="learning-prayer"><h3>{t.prayer}</h3><p>{lessonContent.optional_prayer}</p></div>}
      </>}
    </div> : selectedTopic ? <div className="learning-detail">
      <button className="learning-back" onClick={()=>setSelectedTopic(null)}><ArrowLeft size={16}/>{t.back}</button>
      {detailLoading ? <p className="learning-status">{t.loading}</p> : !topicContent ? <div className="learning-empty">{t.noContent}</div> : <>
        <div className="learning-detail-kicker">{t.topicLabel}</div><h2>{topicContent.title}</h2><p className="muted">{topicContent.description}</p>
        {Object.entries(topicContent.study_guide_json||{}).map(([heading,body])=><article className="learning-section" key={heading}><h3>{heading}</h3><p>{String(body)}</p></article>)}
        <div className="learning-reference-panel"><h3><BookOpen size={17}/>{t.refs}</h3>{topicRefs.length?topicRefs.map(r=><div className="learning-reference" key={r.id}><span>{refLabel(r)}</span><button className="inline-link" onClick={()=>openReference(r)}>{t.refs}<ChevronRight size={14}/></button></div>):<p className="muted">{t.noRefs}</p>}</div>
      </>}
    </div> : selectedPath ? <div className="learning-detail">
      <button className="learning-back" onClick={()=>setSelectedPath(null)}><ArrowLeft size={16}/>{t.back}</button>
      <div className="learning-detail-kicker">{t.guidedLabel}</div><h2>{pathTitle(selectedPath)}</h2><p className="muted">{pathDescription(selectedPath)}</p>
      {detailLoading?<p className="learning-status">{t.loading}</p>:lessonRows.length===0?<div className="learning-empty">{t.noLessons}</div>:
        <div className="learning-lesson-list">{lessonRows.map((lesson,i)=><button className="learning-lesson-row" key={lesson.id} onClick={()=>openLesson(lesson)}>
          <span className="learning-lesson-number">{i+1}</span><span className="learning-lesson-copy"><b>{lesson.display_title || lesson.content?.title || lesson.slug.replaceAll("-"," ").replace(/\b\w/g,c=>c.toUpperCase())}</b><small><Clock3 size={13}/>{lesson.estimated_minutes} {t.minutes}</small></span><ChevronRight size={18}/>
        </button>)}</div>}
    </div> : <>
      <div className="learning-feature-grid">
        <button className="learning-feature-card guided" onClick={()=>paths[0]&&openPath(paths[0])} disabled={!paths.length}>
          <span className="learning-feature-symbol"><BookOpen size={22}/></span><span className="learning-feature-label">{t.guidedLabel}</span>
          <h2>{paths[0]?pathTitle(paths[0]):t.guided}</h2><p>{paths[0]?pathDescription(paths[0]):t.guidedSub}</p><span className="learning-feature-action">{t.start}<ChevronRight size={15}/></span>
        </button>
        <div className="learning-feature-card explore">
          <span className="learning-feature-symbol"><Compass size={22}/></span><span className="learning-feature-label">{t.topicLabel}</span>
          <h2>{t.explore}</h2><p>{t.exploreSub}</p><span className="learning-feature-action">{topics.length} {t.topics}</span>
        </div>
      </div>
      <div className="learning-section-heading"><div><div className="eyebrow">{t.guidedLabel}</div><h2>{t.guided}</h2></div><span>{paths.length}</span></div>
      {paths.length?paths.map(path=><button className="learning-path-card" key={path.id} onClick={()=>openPath(path)}><span><BookMarked size={19}/></span><div><b>{pathTitle(path)}</b><p>{pathDescription(path)}</p></div><ChevronRight size={18}/></button>):<div className="learning-empty">{t.noPaths}</div>}
      <div className="learning-section-heading"><div><div className="eyebrow">{t.topicLabel}</div><h2>{t.explore}</h2></div><span>{topics.length}</span></div>
      {topics.length? <div className="learning-topic-grid">{topics.map(topic=><button className="learning-topic-card" key={topic.id} onClick={()=>openTopic(topic)}><Sparkles size={17}/><b>{topic.display_title}</b><small>{topic.display_description}</small></button>)}</div>:<div className="learning-empty">{t.noTopics}</div>}
    </>}
    <p className="learning-review-note">{t.review}</p>
  </section>;
}
