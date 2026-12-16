import "dotenv/config";
import express from "express";
import cors from "cors";
import { createClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";
import path from "node:path";

const app = express();
app.use(cors());
app.use(express.json({limit:"40kb"}));
const port=process.env.PORT||8787;
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseSecret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
// Server-only client for published companion knowledge and protected admin work.
// Never expose this credential through a VITE_ variable or to the browser.
const companionSupabase = supabaseUrl && supabaseSecret
  ? createClient(supabaseUrl, supabaseSecret, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;
const previewEnabled = process.env.NODE_ENV !== "production" && process.env.WWL_ENABLE_LOCAL_BIBLE_PREVIEW === "true";
const adminSupabase = previewEnabled ? companionSupabase : null;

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

function safeDiagnosticValue(value, depth = 0) {
  if (value === null || value === undefined) return value;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (depth >= 3) return `[nested ${typeof value}]`;
  if (Array.isArray(value)) {
    return value.slice(0, 10).map((item) => safeDiagnosticValue(item, depth + 1));
  }
  if (typeof value === "object") {
    const output = {};
    // Explicit allow-list: never inspect/log request headers, URLs, tokens or config.
    for (const key of ["name", "message", "code", "details", "hint", "status", "statusCode", "cause"]) {
      if (Object.prototype.hasOwnProperty.call(value, key)) {
        output[key] = safeDiagnosticValue(value[key], depth + 1);
      }
    }
    if (!Object.keys(output).length) {
      output.type = "object";
      output.keys = Object.keys(value).slice(0, 15);
    }
    return output;
  }
  return String(value);
}

app.get("/api/health", async (_req, res) => {
  const health = {
    ok: true,
    engine: "local-bible-companion",
    aiConfigured: false,
    supabaseConfigured: Boolean(companionSupabase),
    knowledgeDatabase: "not_checked"
  };

  if (!companionSupabase) {
    health.knowledgeDatabase = "not_configured";
    return res.set("Cache-Control", "no-store").json(health);
  }

  try {
    const result = await companionSupabase
      .from("companion_knowledge_entries")
      .select("id", { count: "exact", head: true })
      .limit(1);

    if (result?.error) {
      console.error(
        "Companion knowledge health check failed:",
        JSON.stringify(safeDiagnosticValue(result.error))
      );
      health.knowledgeDatabase = "error";
    } else {
      health.knowledgeDatabase = "connected";
    }
  } catch (error) {
    console.error(
      "Companion knowledge health check threw:",
      JSON.stringify(safeDiagnosticValue(error))
    );
    health.knowledgeDatabase = "error";
  }

  return res.set("Cache-Control", "no-store").json(health);
});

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

const greetingReplies = {
  en: {
    praise: "Praise the Lord! May God's peace and grace be with you. What would you like to talk or learn about today?",
    hello: "Hello! Welcome to Walk with LORD. You can ask a Bible question, explore a topic, or share what's on your heart.",
    blessing: "God bless you! May you find encouragement and wisdom as you continue your journey of faith.",
  },
  hi: {
    praise: "प्रभु की स्तुति हो! परमेश्वर की शांति और अनुग्रह आपके साथ रहे। आज आप किस बारे में बात करना या सीखना चाहेंगे?",
    hello: "नमस्ते! Walk with LORD में आपका स्वागत है। आप बाइबल से जुड़ा सवाल पूछ सकते हैं, कोई विषय जान सकते हैं या अपने मन की बात साझा कर सकते हैं।",
    blessing: "परमेश्वर आपको आशीष दे! आपकी विश्वास की यात्रा में आपको हिम्मत, शांति और बुद्धि मिले।",
  },
  both: {
    praise: "Praise the Lord! Parmeshwar ki shanti aur grace aapke saath rahe. Aaj aap kis baare mein baat ya Bible study karna chahenge?",
    hello: "Hello! Walk with LORD mein welcome hain. Aap Bible ka question pooch sakte hain, koi topic explore kar sakte hain, ya apne dil ki baat share kar sakte hain.",
    blessing: "God bless you! Aapki faith journey mein Parmeshwar aapko encouragement, peace aur wisdom de.",
  }
};

const knowledge = {
  en: {
    faith: { title:"Faith", text:"In the Bible, faith means trusting God and relying on Him. It is not pretending that life is easy; it is choosing to depend on God while taking faithful steps. Hebrews 11:1 is a key passage to study. Our current short-answer library does not yet contain its full text, so please read the passage in your Bible." },
    anxiety: { title:"Fear and anxiety", text:"The Bible invites people to bring their worries to God in prayer. Philippians 4:6–7 is a helpful passage to read in context. This does not mean anxiety disappears instantly or that prayer replaces practical or professional support. You can take one small step and reach out to someone trustworthy." },
    love: { title:"Love", text:"Christian love is more than a feeling; it is expressed through patience, kindness, truth and care for others. 1 John 4:19 reminds Christians that God's love comes first. Read 1 John 4 in context to explore this theme." },
    hope: { title:"Hope", text:"Biblical hope is confidence rooted in God's character and promises, not a guarantee that every situation will change immediately. Romans 15:13 is a useful passage to explore. Read the surrounding verses for context." },
    prayer: { title:"Prayer", text:"Prayer is an honest conversation with God. You can bring gratitude, questions, fear and requests to Him. Philippians 4:6–7 and Matthew 6:5–13 are useful passages to read in context. Prayer does not require perfect words." },
    suffering: { title:"Suffering", text:"The Bible does not give one simple explanation for every person's suffering. It shows lament, compassion, endurance and hope. Psalm 34:18 says the Lord is near to the brokenhearted. This does not mean pain is your fault or that you must face danger alone. If you are unsafe, seek immediate human help." },
    forgiveness: { title:"Forgiveness", text:"Christian forgiveness involves releasing vengeance and seeking what is good, but it does not require denying harm, trusting an unsafe person, or returning to an abusive situation. Safety, boundaries and accountability matter. Ephesians 4:31–32 is a passage to study in context." },
    salvation: { title:"Salvation", text:"In Christian teaching, salvation is God's gift of grace received through faith, not something people earn by good works. Ephesians 2:8–10 is a key passage to read in full, including how good works follow as a response to grace." },
  },
  hi: {
    faith: { title:"विश्वास", text:"बाइबल में विश्वास का अर्थ परमेश्वर पर भरोसा रखना और उस पर निर्भर रहना है। इसका मतलब यह दिखावा करना नहीं कि जीवन आसान है, बल्कि भरोसे के साथ सही कदम उठाना है। इब्रानियों 11:1 इस विषय का एक मुख्य वचन है। कृपया इसका पूरा पाठ अपनी बाइबल में पढ़ें।" },
    anxiety: { title:"डर और चिंता", text:"बाइबल हमें अपनी चिंताएँ प्रार्थना में परमेश्वर के सामने रखने के लिए प्रोत्साहित करती है। फिलिप्पियों 4:6–7 को संदर्भ सहित पढ़ें। इसका अर्थ यह नहीं कि चिंता तुरंत समाप्त हो जाएगी या प्रार्थना व्यावहारिक और पेशेवर सहायता का विकल्प है। किसी भरोसेमंद व्यक्ति से बात करना भी मददगार हो सकता है।" },
    love: { title:"प्रेम", text:"मसीही प्रेम केवल भावना नहीं है; यह धैर्य, दया, सच्चाई और दूसरों की परवाह में दिखाई देता है। 1 यूहन्ना 4:19 याद दिलाता है कि परमेश्वर ने पहले हमसे प्रेम किया। इस विषय को समझने के लिए 1 यूहन्ना 4 पूरा पढ़ें।" },
    hope: { title:"आशा", text:"बाइबल की आशा परमेश्वर के स्वभाव और उसकी प्रतिज्ञाओं पर भरोसा है। इसका अर्थ यह गारंटी नहीं कि हर परिस्थिति तुरंत बदल जाएगी। रोमियों 15:13 को आसपास के वचनों के साथ पढ़ें।" },
    prayer: { title:"प्रार्थना", text:"प्रार्थना परमेश्वर से सच्ची बातचीत है। आप उसके सामने धन्यवाद, सवाल, डर और अपनी ज़रूरतें रख सकते हैं। फिलिप्पियों 4:6–7 और मत्ती 6:5–13 को संदर्भ सहित पढ़ें। प्रार्थना के लिए कठिन या परिपूर्ण शब्दों की आवश्यकता नहीं है।" },
    suffering: { title:"दुःख", text:"बाइबल हर व्यक्ति के दुःख का एक ही सरल कारण नहीं बताती। इसमें विलाप, करुणा, धीरज और आशा दिखाई देती है। भजन संहिता 34:18 कहता है कि परमेश्वर टूटे मन वालों के निकट है। इसका अर्थ यह नहीं कि आपका दर्द आपकी गलती है या आपको खतरे में अकेले रहना चाहिए।" },
    forgiveness: { title:"क्षमा", text:"मसीही क्षमा बदला लेने की भावना छोड़ने और भलाई चाहने से जुड़ी है। लेकिन इसका अर्थ चोट को नकारना, असुरक्षित व्यक्ति पर भरोसा करना या हिंसक परिस्थिति में लौटना नहीं है। सुरक्षा, सीमाएँ और जवाबदेही भी ज़रूरी हैं। इफिसियों 4:31–32 को संदर्भ सहित पढ़ें।" },
    salvation: { title:"उद्धार", text:"मसीही शिक्षा के अनुसार उद्धार परमेश्वर का अनुग्रहपूर्ण उपहार है, जिसे विश्वास से ग्रहण किया जाता है; इसे अच्छे कामों से कमाया नहीं जाता। इफिसियों 2:8–10 पूरा पढ़ें। अच्छे काम अनुग्रह के बाद आने वाली प्रतिक्रिया हैं।" },
  },
  both: {
    faith: { title:"Faith", text:"Bible mein faith ka matlab God par trust rakhna aur us par depend karna hai. Iska matlab yeh pretend karna nahi ki life easy hai; balki God par bharosa rakhte hue faithful steps lena hai. Hebrews 11:1 is topic ka important passage hai. Iska full text apni Bible mein padhein." },
    anxiety: { title:"Fear and anxiety", text:"Bible humein apni worries prayer mein God ke saamne rakhne ke liye encourage karti hai. Philippians 4:6–7 ko context ke saath padhein. Iska matlab yeh nahi ki anxiety instantly khatam ho jayegi ya prayer practical/professional help ka replacement hai. Kisi trusted person se baat karna bhi helpful ho sakta hai." },
    love: { title:"Love", text:"Christian love sirf feeling nahi hai; patience, kindness, truth aur care ke through dikhai deta hai. 1 John 4:19 yaad dilata hai ki God ne pehle humse love kiya. Is topic ko samajhne ke liye 1 John 4 padhein." },
    hope: { title:"Hope", text:"Bible ki hope God ke character aur promises par based trust hai. Iska matlab yeh guarantee nahi ki har situation instantly change hogi. Romans 15:13 ko surrounding verses ke saath padhein." },
    prayer: { title:"Prayer", text:"Prayer God ke saath honest conversation hai. Aap gratitude, questions, fear aur requests unke saamne rakh sakte hain. Philippians 4:6–7 aur Matthew 6:5–13 context ke saath padhein. Prayer ke liye perfect words zaroori nahi hain." },
    suffering: { title:"Suffering", text:"Bible har person ke suffering ka ek simple reason nahi deti. Ismein lament, compassion, endurance aur hope dikhte hain. Psalm 34:18 kehta hai ki LORD brokenhearted logon ke kareeb hain. Iska matlab yeh nahi ki pain aapki galti hai ya unsafe situation mein akele rehna chahiye." },
    forgiveness: { title:"Forgiveness", text:"Christian forgiveness ka matlab revenge chhodna aur good seek karna hai. Lekin iska matlab harm ko deny karna, unsafe person par trust karna, ya abusive situation mein wapas jaana nahi hai. Safety, boundaries aur accountability important hain. Ephesians 4:31–32 context ke saath padhein." },
    salvation: { title:"Salvation", text:"Christian teaching mein salvation God ka grace-filled gift hai, jo faith se receive hota hai; good works se earn nahi hota. Ephesians 2:8–10 poora padhein. Good works grace ka result hain, uski price nahi." },
  }
};


function buildLocalReply(message, language, profile = {}, history = []) {
  const lang = ["en", "hi", "both"].includes(language) ? language : "en";
  // Normalize copied/listed prompts before intent detection (e.g. "1. Praise the Lord!").
  const text = String(message || "").toLowerCase().normalize("NFKC").trim()
    .replace(/^\s*\d{1,2}[.)、:-]\s*/, "")
    .replace(/^['"“”‘’]+|['"“”‘’]+$/g, "")
    .trim();
  const name = typeof profile?.name === "string" ? profile.name.trim().slice(0, 50) : "";
  const greet = (key) => `${name ? `${name}, ` : ""}${greetingReplies[lang][key]}`;
  const recent = Array.isArray(history) ? history.slice(-12) : [];
  const lastAssistant = [...recent].reverse().find(m => m?.role === "assistant" && typeof m.content === "string")?.content || "";
  const lastUser = [...recent].reverse().find(m => m?.role === "user" && typeof m.content === "string")?.content || "";
  const latinPraise = /^(praise the lord|hallelujah|amen|god bless you?)[!.\s]*$/i.test(text);
  const hindiPraise = /^(प्रभु\s*की\s*स्तुति(?:\s*हो)?|परमेश्वर\s*की\s*स्तुति(?:\s*हो)?|जय\s*मसीह\s*की|प्रभु\s*यीशु\s*की\s*जय|हालेलूयाह|हल्लेलूयाह|आमीन)[!।\s]*$/u.test(text);
  const hinglishPraise = /^(prabhu ki stuti|parmeshwar ki stuti|jai masih ki|prabhu yeshu ki jai)[!.\s]*$/i.test(text);
  if (latinPraise || hindiPraise || hinglishPraise) {
    const key = /god bless/i.test(text) ? "blessing" : "praise";
    return { reply: greet(key), references: [], intent: "greeting" };
  }
  if (/^(hi|hello|hey|namaste|नमस्ते|हेलो|नमस्कार)[!.\s]*$/i.test(text)) {
    return { reply: greet("hello"), references: [], intent: "greeting" };
  }

  const intents = [
    ["salvation", /salvation|saved|born again|eternal life|उद्धार|मोक्ष|नया जन्म/],
    ["forgiveness", /forgiv|forgive|resent|क्षमा|माफ|maaf|बदला/],
    ["anxiety", /anx|worr|fear|stress|panic|overthink|चिंता|डर|घबराहट|तनाव/],
    ["suffering", /suffer|pain|grief|loss|brokenheart|lonely|दुःख|दर्द|पीड़ा|अकेला|टूटे मन/],
    ["prayer", /pray|prayer|talk to god|प्रार्थना|दुआ|परमेश्वर से बात/],
    ["faith", /faith|believ|trust god|doubt|विश्वास|भरोसा|संदेह/],
    ["love", /\blove\b|relationship|marriage|प्यार|प्रेम|रिश्ता|विवाह/],
    ["hope", /\bhope\b|future|discourag|आशा|उम्मीद|भविष्य|निराश/],
  ];
  let match = intents.find(([, pattern]) => pattern.test(text));

  // Short and explicit follow-ups inherit the most recent recognised topic.
  const followUp = /^(why|how|what about|what does (?:the )?bible say about (?:this|that|it)|what should i do(?: next)?|what now|explain|tell me more|can you explain|and then|example|is that|does that mean|how does that apply|और|क्यों|कैसे|समझाइए|थोड़ा और|फिर क्या|अब क्या|इस बारे में|इसका क्या मतलब|iska matlab|aur batao|thoda aur|kaise|kyun)(?:\b|$)/i.test(text)
    || /\b(about this|about that|about it|what next|what should i do next)\??$/i.test(text)
    || text.length < 48;

  // Search backwards through recent user turns so context survives several follow-ups.
  if (!match && followUp && recent.length) {
    const priorUserMessages = [...recent].reverse()
      .filter(m => m?.role === "user" && typeof m.content === "string");
    for (const priorMessage of priorUserMessages) {
      const priorText = priorMessage.content.toLowerCase().normalize("NFKC")
        .replace(/^\s*\d{1,2}[.)、:-]\s*/, "");
      const prior = intents.find(([, pattern]) => pattern.test(priorText));
      if (prior) {
        match = prior;
        break;
      }
    }
  }

  if (match) {
    const item = knowledge[lang][match[0]];
    let body = item.text;
    const refs = body.match(/(?:Hebrews|Philippians|1 John|Romans|Psalm|Ephesians|Matthew|इब्रानियों|फिलिप्पियों|यूहन्ना|रोमियों|भजन संहिता|इफिसियों|मत्ती)\s+[0-9]+(?::[0-9]+(?:[–-][0-9]+)?)?/gi) || [];
    const priorText = recent.map(m => String(m?.content || "")).join(" ").toLowerCase();
    const alreadyUsed = refs.some(ref => priorText.includes(ref.toLowerCase()));
    if (alreadyUsed && refs.length) {
      body = body.replace(new RegExp(refs[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"),
        lang === "hi" ? "पहले चर्चा किए गए बाइबल के अंश" : lang === "both" ? "Bible ka woh passage jiska humne pehle zikr kiya" : "the passage we discussed earlier");
    }
    const opening = followUp && lastAssistant
      ? (lang === "hi" ? "हाँ, इसे थोड़ा और सरल तरीके से देखें।" : lang === "both" ? "Haan, ise thoda aur simply samajhte hain." : "Let's look at that a little more closely.")
      : "";
    const closing = lang === "hi" ? "आप चाहें तो अपनी परिस्थिति बताइए; हम इसे साथ में समझ सकते हैं।"
      : lang === "both" ? "Aap chahein toh apni situation bata sakte hain; hum isse saath mein samajh sakte hain."
      : "If you tell me a little about your situation, we can explore how this applies.";
    return { reply: `${opening ? opening + "\n\n" : ""}${item.title}\n\n${body}\n\n${closing}`, references: alreadyUsed ? [] : refs, intent: match[0] };
  }

  // A natural conversational response for personal sharing, without a repeated "thank you" template.
  const emotional = /sad|hurt|upset|tired|lonely|afraid|scared|confused| परेशान|दुखी|आहत|थका|अकेला|डर|उलझन/.test(text);
  if (emotional) {
    const reply = lang === "hi"
      ? "यह सुनकर लगता है कि आप कठिन समय से गुजर रहे हैं। आपको अपनी बात सही शब्दों में कहने की ज़रूरत नहीं है। अभी सबसे ज़्यादा क्या भारी लग रहा है?"
      : lang === "both"
      ? "Lagta hai aap ek difficult time se guzar rahe hain. Perfect words ki zaroorat nahi hai. Abhi sabse zyada kya heavy feel ho raha hai?"
      : "It sounds like things have been difficult. You don't need to find perfect words here. What has been weighing on you the most?";
    return { reply, references: [], intent: "emotional_support" };
  }

  const unknown = {
    en: "I may need a little more context to answer that well. Are you asking what the Bible teaches about it, or how it connects with something happening in your life?",
    hi: "मैं इसे सही तरह समझना चाहता हूँ। क्या आप जानना चाहते हैं कि बाइबल इस विषय में क्या सिखाती है, या यह आपकी जीवन की किसी परिस्थिति से कैसे जुड़ता है?",
    both: "Main aapki baat sahi samajhna chahta hoon. Aap Bible is topic ke baare mein kya sikhati hai yeh pooch rahe hain, ya yeh aapki personal situation se kaise juda hai?",
  };
  return { reply: unknown[lang], references: [], intent: "clarify" };
}

// Published knowledge is data, not application code. Cache it briefly so
// editors can publish updates without requiring a Render redeployment.
let companionKnowledgeCache = { expiresAt: 0, value: null };
let companionKnowledgeLoad = null;
const KNOWLEDGE_CACHE_MS = 60 * 1000;

async function fetchAllRows(table, select, filters = []) {
  const pageSize = 500;
  const rows = [];
  for (let from = 0; ; from += pageSize) {
    let query = companionSupabase.from(table).select(select);
    for (const [method, column, value] of filters) query = query[method](column, value);
    const { data, error } = await query.range(from, from + pageSize - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < pageSize) break;
  }
  return rows;
}


// Protected Knowledge Admin API. Every request must carry a valid Supabase
// access token, and the authenticated user must be on companion_admins.
async function requireKnowledgeAdmin(req, res, next) {
  if (!companionSupabase) return res.status(503).json({ error: "Knowledge service is unavailable." });
  const authorization = String(req.headers.authorization || "");
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token || token.length > 8192) return res.status(401).json({ error: "Please sign in to continue." });

  try {
    const { data: userResult, error: userError } = await companionSupabase.auth.getUser(token);
    const user = userResult?.user;
    if (userError || !user) return res.status(401).json({ error: "Your session is invalid. Please sign in again." });

    const { data: admin, error: adminError } = await companionSupabase
      .from("companion_admins")
      .select("user_id,is_active")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle();

    if (adminError) {
      console.error("Knowledge admin authorization check failed:", JSON.stringify(safeDiagnosticValue(adminError)));
      return res.status(503).json({ error: "Admin access could not be verified. Check the Phase 4 admin SQL permissions." });
    }
    if (!admin) return res.status(403).json({ error: "This account is not authorised to manage knowledge." });
    req.knowledgeAdmin = { id: user.id, email: user.email || "" };
    next();
  } catch (error) {
    console.error("Knowledge admin authentication failed:", JSON.stringify(safeDiagnosticValue(error)));
    return res.status(401).json({ error: "Could not verify your sign-in. Please sign in again." });
  }
}

function validateKnowledgePayload(body) {
  const text = value => typeof value === "string" ? value.trim() : "";
  const slug = text(body?.slug).toLowerCase();
  const canonical = text(body?.canonical_question);
  const intent = text(body?.intent_key);
  const topic = text(body?.topic_slug).toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !canonical || !intent || !topic) {
    return "Provide a valid slug, topic, canonical question and intent key.";
  }
  const languages = new Set(["en", "hi", "hinglish"]);
  const contents = Array.isArray(body.contents) ? body.contents : [];
  if (!contents.length || contents.some(row => !languages.has(row.language_code) || !text(row.title) || !text(row.answer))) {
    return "Add a title and answer for each selected language.";
  }
  const variations = Array.isArray(body.variations) ? body.variations : [];
  if (variations.some(row => !languages.has(row.language_code) || !text(row.phrase))) {
    return "One or more alternative question phrases are invalid.";
  }
  const refs = Array.isArray(body.scriptureRefs) ? body.scriptureRefs : [];
  if (refs.some(row => !text(row.book_name) || !Number.isInteger(Number(row.chapter_number)) ||
    !Number.isInteger(Number(row.verse_start)) || !Number.isInteger(Number(row.verse_end)) ||
    Number(row.chapter_number) < 1 || Number(row.verse_start) < 1 || Number(row.verse_end) < Number(row.verse_start))) {
    return "Check the Bible book, chapter and verse range.";
  }
  return null;
}

function normalizedAdminPhrase(value) {
  return String(value || "").toLowerCase().normalize("NFKC")
    .replace(/[’']/g, "").replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ").trim();
}

async function saveKnowledgeChildren(entryId, body) {
  const contentRows = (body.contents || []).map(row => ({
    entry_id: entryId, language_code: row.language_code, title: row.title.trim(),
    answer: row.answer.trim(), short_answer: row.short_answer?.trim() || null,
    follow_up_question: row.follow_up_question?.trim() || null
  }));
  if (contentRows.length) {
    const { error } = await companionSupabase.from("companion_knowledge_content").insert(contentRows);
    if (error) throw error;
  }

  const variationRows = (body.variations || []).filter(row => row.phrase?.trim()).map(row => ({
    entry_id: entryId, language_code: row.language_code, phrase: row.phrase.trim(),
    normalized_phrase: normalizedAdminPhrase(row.phrase)
  }));
  if (variationRows.length) {
    const { error } = await companionSupabase.from("companion_knowledge_variations").insert(variationRows);
    if (error) throw error;
  }

  for (let index = 0; index < (body.scriptureRefs || []).length; index++) {
    const row = body.scriptureRefs[index];
    const { data: book, error: bookError } = await companionSupabase.from("bible_books")
      .select("id").ilike("name_en", row.book_name.trim()).limit(1).maybeSingle();
    if (bookError) throw bookError;
    if (!book) throw new Error(`Bible book not found: ${row.book_name}`);
    const { error } = await companionSupabase.from("companion_knowledge_scripture_refs").insert({
      entry_id: entryId, book_id: book.id,
      chapter_number: Number(row.chapter_number), verse_start: Number(row.verse_start),
      verse_end: Number(row.verse_end), reference_role: row.reference_role || "supporting",
      explanation: row.explanation?.trim() || null, sort_order: index
    });
    if (error) throw error;
  }
}

app.get("/api/admin/me", requireKnowledgeAdmin, (req, res) => {
  res.set("Cache-Control", "no-store").json({ isAdmin: true, email: req.knowledgeAdmin.email });
});

app.get("/api/admin/books", requireKnowledgeAdmin, async (_req, res) => {
  const { data, error } = await companionSupabase.from("bible_books")
    .select("id,name_en").order("name_en").limit(100);
  if (error) return res.status(502).json({ error: "Could not load Bible book names." });
  res.set("Cache-Control", "no-store").json(data || []);
});

app.get("/api/admin/knowledge", requireKnowledgeAdmin, async (_req, res) => {
  try {
    const [entries, contents, variations, refs] = await Promise.all([
      fetchAllRows("companion_knowledge_entries", "id,slug,topic_slug,entry_type,canonical_question,intent_key,status,created_at,updated_at,published_at"),
      fetchAllRows("companion_knowledge_content", "entry_id,language_code,title,answer,short_answer,follow_up_question"),
      fetchAllRows("companion_knowledge_variations", "entry_id,language_code,phrase"),
      fetchAllRows("companion_knowledge_scripture_refs", "entry_id,chapter_number,verse_start,verse_end,reference_role,explanation,sort_order,bible_books(name_en)")
    ]);
    const byEntry = new Map(entries.map(entry => [entry.id, { ...entry, contents: [], variations: [], scriptureRefs: [] }]));
    contents.forEach(row => byEntry.get(row.entry_id)?.contents.push(row));
    variations.forEach(row => byEntry.get(row.entry_id)?.variations.push(row));
    refs.forEach(row => byEntry.get(row.entry_id)?.scriptureRefs.push({
      book_name: row.bible_books?.name_en || "", chapter_number: row.chapter_number,
      verse_start: row.verse_start, verse_end: row.verse_end,
      reference_role: row.reference_role, explanation: row.explanation
    }));
    res.set("Cache-Control", "no-store").json([...byEntry.values()]);
  } catch (error) {
    console.error("Knowledge admin list failed:", JSON.stringify(safeDiagnosticValue(error)));
    res.status(502).json({ error: "Could not load the knowledge library." });
  }
});

app.post("/api/admin/knowledge", requireKnowledgeAdmin, async (req, res) => {
  const validationError = validateKnowledgePayload(req.body);
  if (validationError) return res.status(400).json({ error: validationError });
  const body = req.body;
  const status = ["draft", "review"].includes(body.status) ? body.status : "draft";
  const { data: entry, error } = await companionSupabase.from("companion_knowledge_entries").insert({
    slug: body.slug.trim().toLowerCase(), topic_slug: body.topic_slug.trim().toLowerCase(),
    entry_type: body.entry_type || "answer", canonical_question: body.canonical_question.trim(),
    intent_key: body.intent_key.trim(), status
  }).select("id").single();
  if (error) return res.status(400).json({ error: error.code === "23505" ? "That knowledge slug already exists." : "Could not create the knowledge entry." });

  try {
    await saveKnowledgeChildren(entry.id, body);
    companionKnowledgeCache = { expiresAt: 0, value: null };
    return res.status(201).json({ id: entry.id, saved: true });
  } catch (childError) {
    await companionSupabase.from("companion_knowledge_entries").delete().eq("id", entry.id);
    console.error("Knowledge entry save failed:", JSON.stringify(safeDiagnosticValue(childError)));
    return res.status(400).json({ error: "The entry could not be saved. Check language content and Bible references, then try again." });
  }
});

app.patch("/api/admin/knowledge/:id", requireKnowledgeAdmin, async (req, res) => {
  const validationError = validateKnowledgePayload(req.body);
  if (validationError) return res.status(400).json({ error: validationError });
  const { data: existing, error: lookupError } = await companionSupabase.from("companion_knowledge_entries")
    .select("id,status").eq("id", req.params.id).maybeSingle();
  if (lookupError || !existing) return res.status(404).json({ error: "Knowledge entry not found." });
  if (existing.status === "published") return res.status(403).json({ error: "Published knowledge entries cannot be edited here. Unpublish the entry first." });

  const body = req.body;
  const nextStatus = ["draft", "review"].includes(body.status) ? body.status : "draft";
  const tables = ["companion_knowledge_content", "companion_knowledge_variations", "companion_knowledge_scripture_refs"];
  const previous = {};
  try {
    for (const table of tables) {
      const { data, error } = await companionSupabase.from(table).select("*").eq("entry_id", existing.id);
      if (error) throw error;
      previous[table] = data || [];
    }
    for (const table of tables) {
      const { error } = await companionSupabase.from(table).delete().eq("entry_id", existing.id);
      if (error) throw error;
    }
    await saveKnowledgeChildren(existing.id, body);
    const { data: updated, error: updateError } = await companionSupabase.from("companion_knowledge_entries")
      .update({
        slug: body.slug.trim().toLowerCase(), topic_slug: body.topic_slug.trim().toLowerCase(),
        entry_type: body.entry_type || "answer", canonical_question: body.canonical_question.trim(),
        intent_key: body.intent_key.trim(), status: nextStatus, published_at: null
      }).eq("id", existing.id).neq("status", "published").select("id,status").maybeSingle();
    if (updateError || !updated) throw updateError || new Error("Entry status changed while saving.");
    companionKnowledgeCache = { expiresAt: 0, value: null };
    return res.json({ saved: true, ...updated });
  } catch (updateError) {
    // Restore the previous child records if replacement fails, avoiding a partially edited entry.
    for (const table of tables) {
      await companionSupabase.from(table).delete().eq("entry_id", existing.id);
      const rows = (previous[table] || []).map(({ id, created_at, updated_at, ...row }) => row);
      if (rows.length) await companionSupabase.from(table).insert(rows);
    }
    console.error("Knowledge entry update failed:", JSON.stringify(safeDiagnosticValue(updateError)));
    return res.status(400).json({ error: "Could not update the entry. The previous content has been restored; please check the fields and try again." });
  }
});

app.patch("/api/admin/knowledge/:id/status", requireKnowledgeAdmin, async (req, res) => {
  const status = req.body?.status;
  if (!["draft", "review", "published", "archived"].includes(status)) {
    return res.status(400).json({ error: "Invalid publishing status." });
  }
  const update = { status, published_at: status === "published" ? new Date().toISOString() : null };
  const { data, error } = await companionSupabase.from("companion_knowledge_entries")
    .update(update).eq("id", req.params.id).select("id,status").maybeSingle();
  if (error || !data) return res.status(400).json({ error: "Could not update the publishing status." });
  companionKnowledgeCache = { expiresAt: 0, value: null };
  res.json({ saved: true, ...data });
});

async function loadPublishedCompanionKnowledge() {
  if (!companionSupabase) return null;
  if (companionKnowledgeCache.value && companionKnowledgeCache.expiresAt > Date.now()) {
    return companionKnowledgeCache.value;
  }
  if (companionKnowledgeLoad) return companionKnowledgeLoad;
  companionKnowledgeLoad = (async () => {
    const entries = await fetchAllRows("companion_knowledge_entries",
      "id,slug,topic_slug,entry_type,canonical_question,intent_key,status", [["eq", "status", "published"]]);
    if (!entries.length) return [];
    const ids = entries.map(row => row.id);
    const contents = [];
    const variations = [];
    const scriptureRefs = [];
    // Keep PostgREST URL sizes bounded while supporting a growing knowledge base.
    for (let offset = 0; offset < ids.length; offset += 250) {
      const idBatch = ids.slice(offset, offset + 250);
      const [contentRows, variationRows, referenceRows] = await Promise.all([
        fetchAllRows("companion_knowledge_content", "entry_id,language_code,title,answer,short_answer,follow_up_question", [["in", "entry_id", idBatch]]),
        fetchAllRows("companion_knowledge_variations", "entry_id,language_code,phrase,normalized_phrase", [["in", "entry_id", idBatch]]),
        fetchAllRows("companion_knowledge_scripture_refs", "entry_id,chapter_number,verse_start,verse_end,reference_role,explanation,sort_order,bible_books(name_en)", [["in", "entry_id", idBatch]])
      ]);
      contents.push(...contentRows);
      variations.push(...variationRows);
      scriptureRefs.push(...referenceRows);
    }
    const contentByEntry = new Map();
    for (const row of contents) {
      if (!contentByEntry.has(row.entry_id)) contentByEntry.set(row.entry_id, {});
      contentByEntry.get(row.entry_id)[row.language_code] = row;
    }
    const variationsByEntry = new Map();
    for (const row of variations) {
      if (!variationsByEntry.has(row.entry_id)) variationsByEntry.set(row.entry_id, []);
      variationsByEntry.get(row.entry_id).push(row);
    }
    const refsByEntry = new Map();
    for (const row of scriptureRefs) {
      if (!refsByEntry.has(row.entry_id)) refsByEntry.set(row.entry_id, []);
      refsByEntry.get(row.entry_id).push(row);
    }
    return entries.map(entry => ({
      ...entry,
      content: contentByEntry.get(entry.id) || {},
      variations: variationsByEntry.get(entry.id) || [],
      scriptureRefs: (refsByEntry.get(entry.id) || []).sort((a, b) => a.sort_order - b.sort_order)
    }));
  })();
  try {
    const value = await companionKnowledgeLoad;
    companionKnowledgeCache = { value, expiresAt: Date.now() + KNOWLEDGE_CACHE_MS };
    return value;
  } finally {
    companionKnowledgeLoad = null;
  }
}

function normalizeKnowledgePhrase(value) {
  return String(value || "").toLowerCase().normalize("NFKC")
    .replace(/^\s*\d{1,2}[.)、:-]\s*/, "")
    .replace(/[’']/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ").trim();
}

const KNOWLEDGE_STOP_WORDS = new Set([
  "the","and","for","with","that","this","what","does","about","from","your","you","are","how","can","could","would","should","tell","please","bible","say","mean","मेरे","मुझे","क्या","कैसे","और","है","हैं","का","की","के","बताओ","बताइए"
]);

function scoreKnowledgeEntry(entry, phrase, languageCode) {
  const normalized = normalizeKnowledgePhrase(phrase);
  if (!normalized) return 0;
  const candidates = [entry.canonical_question, ...(entry.variations || [])
    .filter(v => v.language_code === languageCode).map(v => v.normalized_phrase || v.phrase)];
  let best = 0;
  const inputTokens = new Set(normalized.split(" ").filter(t => t.length > 1 && !KNOWLEDGE_STOP_WORDS.has(t)));
  for (const candidate of candidates) {
    const value = normalizeKnowledgePhrase(candidate);
    if (!value) continue;
    if (normalized === value) best = Math.max(best, 1);
    else if (normalized.includes(value) || value.includes(normalized)) best = Math.max(best, 0.88);
    const tokens = value.split(" ").filter(t => t.length > 1 && !KNOWLEDGE_STOP_WORDS.has(t));
    if (tokens.length && inputTokens.size) {
      const overlap = tokens.filter(t => inputTokens.has(t)).length / Math.max(1, Math.min(tokens.length, inputTokens.size));
      best = Math.max(best, overlap * 0.78);
    }
  }
  return best;
}

const FOLLOW_UP_PATTERN = /^(why|how|what about|what does (?:the )?bible say about (?:this|that|it)|what should i do(?: next)?|what now|explain|tell me more|can you explain|and then|example|is that|does that mean|how does that apply|और|क्यों|कैसे|समझाइए|थोड़ा और|फिर क्या|अब क्या|इस बारे में|इसका क्या मतलब|iska matlab|aur batao|thoda aur|kaise|kyun)(?:\b|$)/i;

async function buildDatabaseKnowledgeReply(message, language, history = []) {
  const languageCode = language === "hi" ? "hi" : language === "both" ? "hinglish" : "en";
  const entries = await loadPublishedCompanionKnowledge();
  if (!entries?.length) return null;
  const current = normalizeKnowledgePhrase(message);
  let ranked = entries.map(entry => ({ entry, score: scoreKnowledgeEntry(entry, current, languageCode) }))
    .sort((a, b) => b.score - a.score);
  let selected = ranked[0]?.score >= 0.52 ? ranked[0].entry : null;
  const isFollowUp = FOLLOW_UP_PATTERN.test(current) || current.split(" ").length < 5;
  if (!selected && isFollowUp) {
    const previousUsers = [...(Array.isArray(history) ? history : [])].reverse()
      .filter(item => item?.role === "user" && typeof item.content === "string");
    for (const previous of previousUsers) {
      const priorPhrase = normalizeKnowledgePhrase(previous.content);
      if (!priorPhrase || priorPhrase === current) continue;
      const priorRanked = entries.map(entry => ({ entry, score: scoreKnowledgeEntry(entry, priorPhrase, languageCode) }))
        .sort((a, b) => b.score - a.score);
      if (priorRanked[0]?.score >= 0.52) {
        selected = priorRanked[0].entry;
        break;
      }
    }
  }
  if (!selected) return null;
  const localized = selected.content?.[languageCode];
  if (!localized?.answer) return null;
  const refs = (selected.scriptureRefs || []).map(ref => {
    const book = ref.bible_books?.name_en;
    if (!book) return null;
    const range = ref.verse_start === ref.verse_end ? `${ref.verse_start}` : `${ref.verse_start}–${ref.verse_end}`;
    return `${book} ${ref.chapter_number}:${range}`;
  }).filter(Boolean);
  const opening = isFollowUp
    ? language === "hi" ? "हाँ, इसे थोड़ा और समझते हैं।" : language === "both" ? "Haan, ise thoda aur samajhte hain." : "Let's explore that a little further."
    : "";
  const answer = localized.answer.trim();
  const reply = [opening, localized.title?.trim(), answer,
    refs.length ? (language === "hi" ? `बाइबल में पढ़ें: ${refs.join(", ")}` : language === "both" ? `Bible mein padhein: ${refs.join(", ")}` : `Read in the Bible: ${refs.join(", ")}`) : "",
    localized.follow_up_question?.trim()].filter(Boolean).join("\n\n");
  return { reply, references: refs, intent: selected.intent_key, knowledgeSource: "published_database" };
}

app.post("/api/chat", async (req, res) => {
  const { message, language = "en", profile = {}, history = [] } = req.body || {};
  if (typeof message !== "string" || !message.trim() || message.length > 8000) {
    return res.status(400).json({ error: "A message between 1 and 8000 characters is required." });
  }
  try {
    let result = null;
    if (companionSupabase) {
      try {
        result = await buildDatabaseKnowledgeReply(message.trim(), language, history);
      } catch (knowledgeError) {
        // A temporary knowledge-store issue must not take down the existing companion.
        console.error("Published companion knowledge lookup failed:", knowledgeError?.message || knowledgeError);
      }
    }
    if (!result) result = buildLocalReply(message.trim(), language, profile, history);
    return res.set("Cache-Control", "no-store").json(result);
  } catch (error) {
    console.error("Bible companion failed:", error?.message || error);
    return res.status(500).json({ error: "The Bible companion could not prepare a response. Please try again." });
  }
});
const listenHost = previewEnabled ? "127.0.0.1" : undefined;
app.listen(port, listenHost, () => console.log(`Walk with LORD API listening on ${listenHost || "all interfaces"}:${port}`));
