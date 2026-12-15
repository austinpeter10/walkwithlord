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

app.get("/api/health",(_req,res)=>res.json({ok:true,engine:"local-bible-companion",aiConfigured:false}));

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

function buildLocalReply(message, language, profile = {}) {
  const lang = ["en", "hi", "both"].includes(language) ? language : "en";
  const text = String(message || "").toLowerCase().normalize("NFKC");
  const name = typeof profile?.name === "string" ? profile.name.trim().slice(0, 50) : "";
  const greet = (key) => `${name ? `${name}, ` : ""}${greetingReplies[lang][key]}`;
  // Match Latin-script greetings with word boundaries, but match Devanagari
  // phrases separately: JavaScript \b does not reliably create word
  // boundaries for Devanagari characters.
  const latinPraise = /\b(praise the lord|hallelujah|amen|god bless)\b/i.test(text);
  const hindiPraise = /(प्रभु\s*की\s*स्तुति(?:\s*हो)?|परमेश्वर\s*की\s*स्तुति(?:\s*हो)?|जय\s*मसीह\s*की|प्रभु\s*यीशु\s*की\s*जय|हालेलूयाह|हल्लेलूयाह|आमीन)/u.test(text);
  const hinglishPraise = /\b(prabhu ki stuti|parmeshwar ki stuti|jai masih ki|prabhu yeshu ki jai)\b/i.test(text);
  if (latinPraise || hindiPraise || hinglishPraise) {
    const key = /\b(god bless)\b/i.test(text) ? "blessing" : "praise";
    return { reply: greet(key), references: [], intent: "greeting" };
  }
  if (/^(hi|hello|hey|namaste|नमस्ते|हेलो|नमस्कार)[!.\s]*$/i.test(text)) {
    return { reply: greet("hello"), references: [], intent: "greeting" };
  }
  const intents = [
    ["salvation", /salvation|saved|उद्धार|मोक्ष/],
    ["forgiveness", /forgiv|क्षमा|माफ|maaf/],
    ["anxiety", /anx|worr|fear|stress|चिंता|डर|घबराहट/],
    ["suffering", /suffer|pain|grief|brokenheart|दुःख|दर्द|पीड़ा|टूटे मन/],
    ["prayer", /pray|prayer|प्रार्थना|दुआ/],
    ["faith", /faith|believ|trust god|विश्वास|भरोसा/],
    ["love", /\blove\b|प्रेम|प्यार/],
    ["hope", /\bhope\b|आशा|उम्मीद/],
  ];
  const match = intents.find(([, pattern]) => pattern.test(text));
  if (match) {
    const item = knowledge[lang][match[0]];
    const refs = item.text.match(/(?:Hebrews|Philippians|1 John|Romans|Psalm|Ephesians|इब्रानियों|फिलिप्पियों|यूहन्ना|रोमियों|भजन संहिता|इफिसियों)\s+[0-9]+(?::[0-9]+(?:[–-][0-9]+)?)?/gi) || [];
    return { reply: `${item.title}\n\n${item.text}\n\n${lang === "hi" ? "आप चाहें तो इस विषय पर एक और सवाल पूछ सकते हैं।" : lang === "both" ? "Aap chahein toh is topic par ek follow-up question pooch sakte hain." : "You can ask a follow-up question about this topic if you wish."}`, references: refs, intent: match[0] };
  }
  const unknown = {
    en: "Thank you for your question. Our Bible knowledge library is still growing, and I don't want to guess or give you an unreliable answer. Try asking about faith, prayer, love, hope, forgiveness, salvation, anxiety or suffering. You can also include a Bible reference you would like to explore.",
    hi: "आपके सवाल के लिए धन्यवाद। हमारी बाइबल ज्ञान लाइब्रेरी अभी विकसित हो रही है। मैं अनुमान लगाकर गलत जानकारी नहीं देना चाहता। आप विश्वास, प्रार्थना, प्रेम, आशा, क्षमा, उद्धार, चिंता या दुःख के बारे में पूछ सकते हैं।",
    both: "Aapke question ke liye thank you. Hamari Bible knowledge library abhi grow ho rahi hai, isliye main guess karke unreliable answer nahi dena chahta. Aap faith, prayer, love, hope, forgiveness, salvation, anxiety ya suffering ke baare mein pooch sakte hain.",
  };
  return { reply: unknown[lang], references: [], intent: "not_found" };
}

app.post("/api/chat", (req, res) => {
  const { message, language = "en", profile = {} } = req.body || {};
  if (typeof message !== "string" || !message.trim() || message.length > 8000) {
    return res.status(400).json({ error: "A message between 1 and 8000 characters is required." });
  }
  try {
    const result = buildLocalReply(message.trim(), language, profile);
    return res.set("Cache-Control", "no-store").json(result);
  } catch (error) {
    console.error("Local Bible companion failed:", error?.message || error);
    return res.status(500).json({ error: "The Bible companion could not prepare a response. Please try again." });
  }
});
const listenHost = previewEnabled ? "127.0.0.1" : undefined;
app.listen(port, listenHost, () => console.log(`Walk with LORD API listening on ${listenHost || "all interfaces"}:${port}`));
