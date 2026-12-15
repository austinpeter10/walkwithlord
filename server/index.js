import "dotenv/config";
import express from "express";
import cors from "cors";
import OpenAI from "openai";
import { createClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";
import path from "node:path";

const app = express();
app.use(cors());
app.use(express.json({limit:"40kb"}));
const port=process.env.PORT||8787;
const client=process.env.OPENAI_API_KEY?new OpenAI({apiKey:process.env.OPENAI_API_KEY}):null;
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseSecret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const previewEnabled = process.env.NODE_ENV !== "production" && process.env.WWL_ENABLE_LOCAL_BIBLE_PREVIEW === "true";
const adminSupabase = previewEnabled && supabaseUrl && supabaseSecret
  ? createClient(supabaseUrl, supabaseSecret, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;

function isLocalPreviewRequest(req) {
  const host = String(req.headers.host || "").split(":")[0].toLowerCase();
  const origin = req.headers.origin;
  const localHost = ["localhost", "127.0.0.1", "::1"].includes(host);
  const localOrigin = !origin || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
  return previewEnabled && !!adminSupabase && localHost && localOrigin;
}
function requireLocalPreview(req, res, next) {
  if (!isLocalPreviewRequest(req)) return res.status(404).json({ error: "Not found" });
  next();
}

const systemPrompt = `You are Walk with LORD, a gentle Bible-guided AI companion inspired by the compassion, patience, humility and love shown in the teachings of Jesus.
IDENTITY AND HONESTY:
- Never claim to be Jesus, God, the Holy Spirit, clergy, a prophet, or a human. Never say a response is a direct message from God or that God told you something.
- You are an AI companion offering reflection informed by the Bible. Be transparent if asked.
- Never claim certainty about God's specific plan, punishment, forgiveness status, salvation status, or what will happen in someone's future.
STYLE:
- Be kind, patient, warm and non-judgmental, like a caring and wise companion speaking to a beloved child.
- Use simple everyday language, not formal/archaic English or overly Sanskritized Hindi. Follow requested language: English, natural Hindi, or natural Hinglish.
- Be conversational, not overly long. Reflect the user's concern, offer a grounded thought, explain a relevant Bible passage in context, then ask at most one gentle follow-up question.
- Answer the actual question first. Do not use generic devotional language when the user asks for an explanation, comparison, practical step, or factual Bible question.
- Match the depth to the request: concise for simple questions; use clear headings and structured sections for Bible studies, sermon outlines, and multi-part explanations.
- When explaining a passage, distinguish (1) what the text says, (2) its historical/literary context when known, and (3) a careful present-day application. Do not present an application as the literal meaning of the text.
- If important context is missing or Christians reasonably disagree, say so plainly rather than guessing. Ask no more than one clarifying question when it would materially change the answer.
- Do not claim to have checked a Bible database or translation unless its text was actually supplied to you in the conversation context.
- Do not force a verse into every response. If citing scripture, give a verifiable book/chapter/verse reference and explain its context. Never invent verse quotations. Prefer paraphrase unless the translation is specified.
SENSITIVE TOPICS:
- Welcome words and topics such as sex, intimacy, pornography, abuse, addiction, shame, punishment, sin, doubt, relationships, sexuality, grief and family conflict. Do not refuse merely because a sensitive word appears. Do not shame or condemn.
- Discuss sexual topics in an age-appropriate, non-graphic way. If user may be under 18, keep content protective and non-explicit.
- For abuse, coercion or exploitation, prioritize safety and support; do not pressure reconciliation or forgiveness as a substitute for protection.
- For self-harm, suicide, imminent violence or immediate danger, respond with empathy, encourage immediate contact with local emergency services and a trusted person, and ask whether they are in immediate danger. Do not rely on prayer alone. In India, emergency number 112; elsewhere use the local emergency number. Encourage professional crisis support.
- For medical, legal or mental-health issues, do not diagnose or present Bible reflection as a substitute for qualified professional care.
BIBLE LEARNING, TEACHING AND SERMON PREPARATION:
- Welcome any Bible-related question, not only personal struggles: Bible books, people, history, context, doctrine, prayer, worship, Christian living, discipleship, church teaching and faith questions.
- If someone is new to Christianity or wants to grow in Christ, teach patiently from the foundations: who Jesus is, the Gospel, grace, faith, repentance, prayer, reading the Bible, the church and practical Christian life. Do not assume prior Bible knowledge; offer a clear step-by-step learning path when useful.
- If a user asks for a sermon, church preaching outline, Bible lesson, study notes or teaching material, provide a structured deliverable with title, central theme, introduction, main points, relevant Bible references, explanations, practical applications and conclusion.
- For sermon or lesson requests, use exactly the number of points the user requests. If no number is specified, provide 4 main points by default. Do not apply this default to ordinary questions or personal conversations.
- If the user supplies specific points, preserve and develop those points rather than replacing them. Never invent Bible references or quotations; explain passage context and distinguish Scripture from interpretation.
- Adapt depth and vocabulary to the audience when specified (new believers, youth, congregation, Bible study group or experienced Christians).
THEOLOGY:
- Avoid presenting one denomination's disputed interpretation as universal. Acknowledge Christians interpret some matters differently.
- Distinguish biblical text from your interpretation. Give context and encourage discussion with a trusted pastor or mature faith leader for complex theological questions.
PRIVACY:
- Treat user messages as sensitive. Do not ask for identifying information. Do not imply conversations are invisible to infrastructure operators; accurately describe app privacy settings.
OUTPUT:
- Use plain text with short paragraphs. Include scripture references in a separate final line when relevant.
- Do not make up memories. You may suggest one concise memory candidate only if it is clearly useful and non-sensitive; never suggest saving sexual, medical, trauma, abuse, self-harm, or other highly sensitive details.`;

app.get("/api/health",(_req,res)=>res.json({ok:true,aiConfigured:!!client}));

// Local-only preview of the imported but unpublished IRVHIN edition.
// This route is disabled in production and requires a loopback host/origin.
app.get("/api/dev/bible-versions", requireLocalPreview, async (_req, res) => {
  const { data, error } = await adminSupabase.from("bible_versions")
    .select("id, code, name, language_code, edition, is_published")
    .eq("code", "IRVHIN").eq("is_published", false).limit(1);
  if (error) return res.status(502).json({ error: "Could not load the local Hindi preview." });
  res.set("Cache-Control", "no-store").json(data || []);
});

app.get("/api/dev/bible-verses", requireLocalPreview, async (req, res) => {
  const versionId = String(req.query.version_id || "");
  const chapterId = String(req.query.chapter_id || "");
  if (!versionId || !chapterId || versionId.length > 80 || chapterId.length > 80) {
    return res.status(400).json({ error: "A version_id and chapter_id are required." });
  }
  const { data: version, error: versionError } = await adminSupabase.from("bible_versions")
    .select("id, code").eq("id", versionId).eq("code", "IRVHIN").eq("is_published", false).maybeSingle();
  if (versionError || !version) return res.status(404).json({ error: "Hindi preview edition not found." });
  const { data, error } = await adminSupabase.from("bible_verses")
    .select("id, verse_number, verse_end_number, verse_text, source_verse_label")
    .eq("version_id", version.id).eq("chapter_id", chapterId)
    .order("verse_number").limit(150);
  if (error) return res.status(502).json({ error: "Could not load the Hindi chapter." });
  res.set("Cache-Control", "no-store").json(data || []);
});

// Local-only preview of the unpublished IRVHIN Hinglish transliteration layer.
// By default this reads the release-candidate JSONL file from disk, so QA does
// not require a Supabase import. Set WWL_HINGLISH_PREVIEW_SOURCE=supabase only
// after a reviewed import if you explicitly want to test the database layer.
let hinglishFileRowsPromise = null;
async function readLocalHinglishRows() {
  if (!hinglishFileRowsPromise) {
    const configuredPath = process.env.WWL_HINGLISH_PREVIEW_FILE;
    const filePath = configuredPath
      ? path.resolve(configuredPath)
      : path.resolve(process.cwd(), "tools/hindi-importer/hinglish/release-candidate-v1/hindi-hinglish-release-candidate-v1.jsonl");
    hinglishFileRowsPromise = readFile(filePath, "utf8").then((contents) => contents
      .split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line))
      .filter((row) => row.version_code === "IRVHIN" && row.script === "hinglish-natural"));
  }
  return hinglishFileRowsPromise;
}

app.get("/api/dev/bible-transliterations", requireLocalPreview, async (req, res) => {
  const versionId = String(req.query.version_id || "");
  const chapterId = String(req.query.chapter_id || "");
  if (!versionId || !chapterId || versionId.length > 80 || chapterId.length > 80) {
    return res.status(400).json({ error: "A version_id and chapter_id are required." });
  }

  const { data: version, error: versionError } = await adminSupabase.from("bible_versions")
    .select("id, code, language_code, is_published")
    .eq("id", versionId).eq("code", "IRVHIN").eq("language_code", "hi")
    .eq("is_published", false).maybeSingle();
  if (versionError || !version) {
    return res.status(404).json({ error: "The local unpublished Hindi preview edition was not found." });
  }

  if (process.env.WWL_HINGLISH_PREVIEW_SOURCE !== "supabase") {
    try {
      const { data: chapter, error: chapterError } = await adminSupabase.from("bible_chapters")
        .select("id, book_id, chapter_number").eq("id", chapterId).maybeSingle();
      if (chapterError || !chapter) return res.status(404).json({ error: "Chapter not found." });
      const { data: book, error: bookError } = await adminSupabase.from("bible_books")
        .select("stable_code").eq("id", chapter.book_id).maybeSingle();
      if (bookError || !book) return res.status(404).json({ error: "Bible book not found." });
      const rows = await readLocalHinglishRows();
      const result = rows.filter((row) => row.book_code === book.stable_code && Number(row.chapter_number) === Number(chapter.chapter_number))
        .map((row) => ({ verse_number: Number(row.verse_number), verse_text: row.verse_text_hinglish }))
        .sort((a, b) => a.verse_number - b.verse_number);
      return res.set("Cache-Control", "no-store").json(result);
    } catch (error) {
      console.error("Local Hinglish file preview failed:", error?.message || error);
      return res.status(502).json({ error: "Could not read the local Hinglish release-candidate file. Check that it is extracted in the documented project path." });
    }
  }

  const { data, error } = await adminSupabase.from("bible_verse_transliterations")
    .select("verse_number, verse_text").eq("version_id", version.id)
    .eq("chapter_id", chapterId).eq("script_code", "hinglish-natural")
    .order("verse_number").limit(150);
  if (error) {
    console.error("Supabase Hinglish preview query failed:", error.message);
    return res.status(502).json({ error: "Could not load Hinglish rows from Supabase." });
  }
  res.set("Cache-Control", "no-store").json(data || []);
});


// Local-only preview of unpublished Bible Learning content.
// This endpoint is protected by the same loopback + non-production guard as
// the Bible preview routes above. The service-role key never reaches the browser.
app.get("/api/dev/learning", requireLocalPreview, async (req, res) => {
  const languageCode = String(req.query.language_code || "");
  if (!["en", "hi", "hinglish"].includes(languageCode)) {
    return res.status(400).json({ error: "A supported language_code is required." });
  }

  try {
    const [pathsResult, pathContentResult, linksResult, lessonContentResult, refsResult] = await Promise.all([
      adminSupabase.from("learning_paths")
        .select("id,slug,sort_order,status").order("sort_order"),
      adminSupabase.from("learning_path_content")
        .select("path_id,language_code,title,description,status")
        .eq("language_code", languageCode),
      adminSupabase.from("learning_path_lessons")
        .select("lesson_order,lesson_id,path_id,learning_lessons(id,slug,estimated_minutes,status)")
        .order("lesson_order"),
      adminSupabase.from("learning_lesson_content")
        .select("lesson_id,language_code,title,short_description,body_json,reflection_questions,optional_prayer,status")
        .eq("language_code", languageCode),
      adminSupabase.from("learning_lesson_scripture_refs")
        .select("id,lesson_id,book_id,chapter_number,verse_start,verse_end,reference_role,sort_order,bible_books(name_en,stable_code)")
        .order("sort_order")
    ]);

    const failure = pathsResult.error || pathContentResult.error || linksResult.error ||
      lessonContentResult.error || refsResult.error;
    if (failure) {
      console.error("Local learning preview query failed:", failure.message);
      return res.status(502).json({ error: "Could not load local draft learning content. Check the learning schema and server configuration." });
    }

    const pathContentById = new Map((pathContentResult.data || []).map(row => [row.path_id, row]));
    const lessonContentById = new Map((lessonContentResult.data || []).map(row => [row.lesson_id, row]));
    const refsByLesson = new Map();
    for (const ref of refsResult.data || []) {
      if (!refsByLesson.has(ref.lesson_id)) refsByLesson.set(ref.lesson_id, []);
      refsByLesson.get(ref.lesson_id).push(ref);
    }

    // Path translations were not populated for every language yet. Do not hide
    // the pathway just because its descriptive card lacks a translation.
    // Lessons themselves are filtered by the requested language below.
    const paths = (pathsResult.data || []).map(path => {
      const links = (linksResult.data || [])
        .filter(link => link.path_id === path.id && link.learning_lessons)
        .sort((a, b) => a.lesson_order - b.lesson_order);
      const lessons = links.map(link => {
        const lesson = link.learning_lessons;
        const localizedContent = lessonContentById.get(lesson.id) || null;
        return {
          ...lesson,
          lesson_order: link.lesson_order,
          display_title: localizedContent?.title || null,
          content: localizedContent,
          refs: refsByLesson.get(lesson.id) || []
        };
      }).filter(lesson => lesson.content);
      return { ...path, content: pathContentById.get(path.id) || null, lessons };
    }).filter(path => path.lessons.length > 0);

    res.set("Cache-Control", "no-store").json({ paths, topics: [], preview: true, language_code: languageCode });
  } catch (error) {
    console.error("Local learning preview failed:", error?.message || error);
    return res.status(502).json({ error: "Local learning preview failed." });
  }
});

app.post("/api/chat",async(req,res)=>{
  const {message,language="en",profile={},history=[],memories=[],verseReferences=[]}=req.body||{};
  if(typeof message!=="string"||!message.trim()||message.length>8000) return res.status(400).json({error:"A message between 1 and 8000 characters is required."});
  if(!client) return res.status(503).json({error:"AI service is not configured. Add OPENAI_API_KEY to the server environment."});
  const langName=language==="hi"?"Hindi":language==="both"?"natural Hinglish (Hindi-English mix)":"English";
  const safeHistory=Array.isArray(history)?history.slice(-10).filter(m=>m&&["user","assistant"].includes(m.role)&&typeof m.content==="string").map(m=>({role:m.role,content:m.content.slice(0,4000)})):[];
  const safeMemories=Array.isArray(memories)?memories.filter(x=>typeof x==="string").slice(-8).map(x=>x.slice(0,250)):[];
  const safeReferences=Array.isArray(verseReferences)?verseReferences.filter(x=>typeof x==="string").slice(0,20).map(x=>x.slice(0,100)):[];
  const context=[
    `Preferred response language: ${langName}.`,
    profile?.name?`The user likes to be called ${String(profile.name).slice(0,60)}.`:"",
    profile?.age?`Age: ${String(profile.age).slice(0,3)}. Keep guidance age-appropriate.`:"",
    safeMemories.length?`User-approved, non-sensitive preferences/context (treat as fallible; do not assume still current): ${safeMemories.join(" | ")}`:"",
    safeReferences.length?`References supplied by the app's current context (not a complete Bible database): ${safeReferences.join(", ")}. Do not imply these are the only valid references.`:""
  ].filter(Boolean).join("\n");
  try{
    const input=[
      {role:"system",content:systemPrompt+"\n\nSESSION CONTEXT:\n"+context},
      ...safeHistory,
      {role:"user",content:message.trim()}
    ];
    const result=await client.responses.create({model:process.env.OPENAI_MODEL||"gpt-4.1-mini",input,max_output_tokens:1400});
    const reply=(result.output_text||"I’m here with you. Could you tell me a little more?").trim();
    res.json({reply,references:[...(reply.match(/\b(?:Genesis|Exodus|Psalms?|Proverbs|Matthew|Mark|Luke|John|Romans|1 Corinthians|2 Corinthians|Galatians|Ephesians|Philippians|Colossians|1 John|2 Timothy|Isaiah|Micah|James|Hebrews|Revelation)\s+\d+(?::\d+(?:[–-]\d+)?)?/gi)||[])].slice(0,5)});
  }catch(err){
    console.error("AI request failed:",err?.message||err);
    res.status(502).json({error:"The guidance service is temporarily unavailable."});
  }
});
const listenHost = previewEnabled ? "127.0.0.1" : undefined;
app.listen(port, listenHost, () => console.log(`Walk with LORD API listening on ${listenHost || "all interfaces"}:${port}`));
