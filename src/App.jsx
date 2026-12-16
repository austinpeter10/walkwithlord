import React, { useEffect, useMemo, useRef, useState } from "react";
import MyBibleSpace from "./components/MyBibleSpace";
import BibleReader from "./components/BibleReader";
import LearningHub from "./components/LearningHub";
import AdminPanel from "./components/AdminPanel";
import { createClient } from "@supabase/supabase-js";
import {
  Heart, BookOpen, MessageCircle, PenLine, Compass, Settings, Plus, Send,
  Menu, X, Sun, Sparkles, LockKeyhole, LogIn, LogOut, Trash2, Bookmark,
  ChevronRight, ShieldCheck, Cross, CalendarDays, CircleHelp, UserRound,
  CheckCircle2, History, Globe2,
  Languages, MoreHorizontal, Check, Cloud, Feather, ArrowLeft, GraduationCap
} from "lucide-react";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnon = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseAnon ? createClient(supabaseUrl, supabaseAnon) : null;
const STORE = "wwl-local-v1";

const copy = {
  en: {
    benefitBible:"Free Bible guidance",
    benefitJournal:"Free prayer journal",
    benefitHistory:"Free chat history",
    benefitFree:"Free for everyone",
    motto:"A peaceful beginning. A new journey of faith.",
    back:"Back",
    yourName:"Your name",
    faithTagline:"Faith, reflection & hope",
    yourSpace:"YOUR SPACE",
    privateSpace:"Private space",
    personalSpace:"Personal space",
    momentPause:"A MOMENT TO PAUSE",
    heroEyebrow:"A SPACE TO TALK, LEARN & GROW",
    chatCompanion:"Talk with your Bible companion",
    chatCompanionSub:"Write in your own words. You don't need to choose a category.",
    homePlaceholder:"Share your story or ask a question…",
    notSure:"Not sure what to ask? Try something like:",
    example1:"I am struggling to find a job. What guidance can the Bible offer?",
    example2:"How can I learn about Christianity from the beginning?",
    example3:"Prepare a seven-point sermon on forgiveness with Bible references.",
    example4:"Explain the Gospel to me as a beginner.",
    examplesNote:"These are only examples. You can ask anything.",
    gentleReminder:"A gentle reminder",
    reminderText:"There is room here for honest questions, difficult feelings and new beginnings.",
    openJournal:"Open your journal",
    dailyPause:"A DAILY PAUSE",
    readContext:"Read in context",
    readContextText:"A verse is best understood alongside the surrounding passage, its original audience and the wider message of the Bible.",
    quietWrite:"A QUIET PLACE TO WRITE",
    yourEntries:"Your entries",
    privateYourSpace:"YOUR PRIVATE SPACE",
    conversation:"Conversation",
    messages:"messages",
    smallSteps:"SMALL STEPS MATTER",
    momentsSaved:"Moments saved",
    journalEntries:"Journal entries",
    conversations:"Conversations",
    momentRemember:"A moment worth remembering",
    journeyEmpty:"Your journey is made of small steps. Save the first one when you're ready.",
    yourPreferences:"YOUR PREFERENCES",
    settingsSub:"Make this space feel right for you.",
    privacyDesign:"Privacy by design",
    privacyText:"Guest data stays in this browser. Optional cloud accounts require Supabase configuration and strict row-level security.",
    clearDevice:"Clear this device",
    clearDeviceText:"Delete local conversations, journal entries, memories and profile data.",
    freeFooter:"Always free for everyone · No subscriptions · No premium plans",
    composerSafety:"Your honest words are welcome. Please seek immediate human help if you are in danger.",
    emptyPromptTitle:"ask, learn, explore or share.",
    comeAsYouAre:"Come as you are.",
    tagline:"A gentle place to find wisdom, hope and a way forward.",
    welcome:"Welcome to Walk with LORD", welcomeSub:"You are welcome here, just as you are.",
    language:"Choose your language", languageSub:"We'll use this for the app and Bible guidance. You can change it later.",
    english:"English", hindi:"हिंदी", both:"Both · Hinglish",
    name:"What should we call you?", age:"Your age", birthday:"Date of birth (optional)", birthdayPrivacy:"Used only to show a birthday greeting. Saved in this browser unless you choose account sync.", gender:"Gender (optional)",
    continue:"Continue", start:"Begin my journey", guest:"Continue as guest",
    readBible:"Read the Bible", learning:"Bible Learning", myBible:"My Bible Space",
    home:"Home", chat:"Bible chat", verse:"Daily verse", journal:"Prayer journal",
    history:"Conversations", journey:"Faith journey", settings:"Settings",
    greeting:"Hello", homeTitle:"What is on your heart today?",
    homeSub:"Share your story, ask any question about the Bible, explore Christianity from the basics, or prepare a Bible lesson or sermon. This is a space for everyday life and growing in faith.",
    prompt1:"I'm feeling lost and confused", prompt2:"I need help with a relationship",
    prompt3:"I'm carrying guilt or regret", prompt4:"I want to understand a Bible verse",
    startChat:"Start a conversation", verseTitle:"A moment in the Word",
    verseHint:"A small reminder to carry with you today.",
    chatTitle:"A safe place to talk", chatSub:"Share honestly. You will be met with compassion, not judgment.",
    input:"Write what is on your heart…", send:"Send", newChat:"New conversation",
    journalTitle:"My prayer journal", journalSub:"A private space for prayers, gratitude and honest thoughts.",
    journalPlaceholder:"Write a prayer, a worry, or something you're grateful for…",
    save:"Save entry", saved:"Saved", historyTitle:"Your conversations",
    noHistory:"Your conversations will appear here.", journeyTitle:"Your faith journey",
    journeySub:"Notice the small steps, questions and moments of hope along the way.",
    memory:"Personal memory", memorySub:"Choose what this companion may remember to make future conversations more helpful.",
    remember:"Allow helpful memory", rememberDesc:"Memory stays on this device in guest mode. Cloud sync requires your own account.",
    privacy:"Privacy & account", login:"Sign in / create account", logout:"Sign out",
    delete:"Delete local data", languageSetting:"App & Bible language", profile:"Your profile",
    disclaimer:"Walk with LORD is an AI companion, not Jesus, God, clergy or a mental-health professional. It offers reflections inspired by the Bible, not direct messages from God.",
    verseDisclaimer:"Verse wording may vary by Bible translation. Check the reference in your preferred Bible.",
    typing:"Taking a moment to reflect…", error:"I couldn't reach the guidance service. Please try again, or check that the server is running.",
    welcomeBack:"Welcome back", verseQuestion:"Ask about this verse", askBible:"Ask about the Bible",
    questionPlaceholder:"Ask a question about scripture…", emptyChat:"You can talk about relationships, sex, guilt, faith, family, money, fear or anything weighing on you. Sensitive words are welcome here.",
    journalEmpty:"Your saved reflections will appear here.", deleteConfirm:"Delete this entry?", local:"Saved on this device",
    online:"Private account sync", guestMode:"Guest mode", by:"Created by Austin Peter",
    agePlaceholder:"e.g. 24", choose:"Choose…", woman:"Woman", man:"Man", nonbinary:"Non-binary", prefer:"Prefer not to say",
    all:"All", reflect:"Reflection", prayer:"Prayer", gratitude:"Gratitude",
    mark:"Mark a moment", milestone:"A moment of faith", milestonePlaceholder:"What did you learn, notice or want to remember?",
    add:"Add moment", deleteChat:"Delete conversation", noMessages:"Start by sharing what's on your mind.",
    loginNote:"Optional sign-in enables private sync between your devices. Your email is handled by the authentication provider.",
    email:"Email", password:"Password", signIn:"Sign in", signUp:"Create account", cancel:"Cancel",
    source:"Scripture reference", notDirect:"This is a reflection based on scripture, not a divine message."
  },
  hi: {
    benefitBible:"मुफ़्त बाइबल मार्गदर्शन",
    benefitJournal:"मुफ़्त प्रार्थना डायरी",
    benefitHistory:"मुफ़्त बातचीत इतिहास",
    benefitFree:"सबके लिए मुफ़्त",
    motto:"एक शांत शुरुआत। विश्वास की एक नई यात्रा।",
    back:"वापस",
    yourName:"आपका नाम",
    faithTagline:"विश्वास, मनन और आशा",
    yourSpace:"आपकी जगह",
    privateSpace:"निजी जगह",
    personalSpace:"निजी स्पेस",
    momentPause:"एक पल ठहरें",
    heroEyebrow:"बात करें, सीखें और आगे बढ़ें",
    chatCompanion:"अपने बाइबल साथी से बात करें",
    chatCompanionSub:"अपनी बात अपने शब्दों में लिखें। कोई श्रेणी चुनने की ज़रूरत नहीं।",
    homePlaceholder:"अपनी बात साझा करें या सवाल पूछें…",
    notSure:"समझ नहीं आ रहा क्या पूछें? ऐसे शुरू कर सकते हैं:",
    example1:"मुझे नौकरी नहीं मिल रही, क्या करूँ?",
    example2:"ईसाई धर्म की शुरुआत कैसे समझूँ?",
    example3:"क्षमा पर बाइबल के वचनों के साथ 7 उपदेश बिंदु दें।",
    example4:"मुझे शुरुआत से सुसमाचार समझाइए।",
    examplesNote:"ये केवल उदाहरण हैं। आप कुछ भी पूछ सकते हैं।",
    gentleReminder:"एक प्यार भरी याद",
    reminderText:"यहाँ आप ईमानदारी से सवाल पूछ सकते हैं, मुश्किल भावनाएँ साझा कर सकते हैं और नई शुरुआत कर सकते हैं।",
    openJournal:"अपनी डायरी खोलें",
    dailyPause:"आज का एक शांत पल",
    readContext:"संदर्भ सहित पढ़ें",
    readContextText:"किसी वचन को अच्छी तरह समझने के लिए उसके आसपास के अंश, पहले पाठकों और बाइबल के व्यापक संदेश को भी समझना ज़रूरी है।",
    quietWrite:"लिखने के लिए एक शांत जगह",
    yourEntries:"आपकी एंट्रीज़",
    privateYourSpace:"आपकी निजी जगह",
    conversation:"बातचीत",
    messages:"संदेश",
    smallSteps:"छोटे कदम भी मायने रखते हैं",
    momentsSaved:"यादगार पल",
    journalEntries:"डायरी एंट्रीज़",
    conversations:"बातचीत",
    momentRemember:"याद रखने लायक एक पल",
    journeyEmpty:"आपकी यात्रा छोटे-छोटे कदमों से बनती है। जब तैयार हों, पहला पल सेव करें।",
    yourPreferences:"आपकी पसंद",
    settingsSub:"इस जगह को अपनी ज़रूरत के अनुसार बनाएँ।",
    privacyDesign:"प्राइवेसी का ध्यान",
    privacyText:"गेस्ट डेटा इसी ब्राउज़र में रहता है। क्लाउड अकाउंट के लिए Supabase सेटअप और सख़्त डेटा सुरक्षा ज़रूरी है।",
    clearDevice:"इस डिवाइस का डेटा मिटाएँ",
    clearDeviceText:"इस डिवाइस की बातचीत, डायरी, यादें और प्रोफ़ाइल मिटाएँ।",
    freeFooter:"सबके लिए हमेशा मुफ़्त · कोई सब्सक्रिप्शन नहीं · कोई प्रीमियम प्लान नहीं",
    composerSafety:"आप अपनी बात खुलकर कह सकते हैं। अगर आप खतरे में हैं, तो तुरंत किसी भरोसेमंद व्यक्ति या स्थानीय आपातकालीन सहायता से संपर्क करें।",
    emptyPromptTitle:"पूछें, सीखें, जानें या अपनी बात साझा करें।",
    comeAsYouAre:"जैसे हैं, वैसे ही आइए।",
    tagline:"ज़िंदगी के सवालों में उम्मीद, समझ और सही दिशा पाने की एक प्यारी जगह।",
    welcome:"Walk with LORD में आपका स्वागत है", welcomeSub:"आप जैसे हैं, वैसे ही यहाँ आपका स्वागत है।",
    language:"अपनी भाषा चुनें", languageSub:"ऐप और बाइबल से जुड़ी मदद इसी भाषा में मिलेगी। बाद में बदल सकते हैं।",
    english:"English", hindi:"हिंदी", both:"दोनों · Hinglish",
    name:"हम आपको किस नाम से बुलाएँ?", age:"आपकी उम्र", birthday:"जन्मतिथि (वैकल्पिक)", birthdayPrivacy:"इसका उपयोग केवल जन्मदिन की शुभकामना दिखाने के लिए होगा। यह जानकारी इस ब्राउज़र में सेव होगी।", gender:"लिंग (ज़रूरी नहीं)",
    continue:"आगे बढ़ें", start:"अपनी यात्रा शुरू करें", guest:"बिना अकाउंट आगे बढ़ें",
    readBible:"बाइबल पढ़ें", learning:"बाइबल सीखें", myBible:"मेरी बाइबल स्पेस",
    home:"होम", chat:"बाइबल चैट", verse:"आज का वचन", journal:"प्रार्थना डायरी",
    history:"पुरानी बातचीत", journey:"विश्वास की यात्रा", settings:"सेटिंग्स",
    greeting:"नमस्ते", homeTitle:"आज आपके दिल में क्या चल रहा है?",
    homeSub:"हर बात का जवाब आपको अकेले नहीं ढूँढना है। खुलकर बताइए और बाइबल की सीख के साथ सोचिए।",
    prompt1:"मैं रास्ता भटका हुआ महसूस कर रहा हूँ", prompt2:"रिश्ते को लेकर मदद चाहिए",
    prompt3:"मन में पछतावा या अपराधबोध है", prompt4:"बाइबल का कोई वचन समझना है",
    startChat:"बात शुरू करें", verseTitle:"आज के वचन पर एक पल", verseHint:"आज के लिए उम्मीद की एक छोटी सी याद।",
    chatTitle:"बात करने की एक सुरक्षित जगह", chatSub:"बिना डर अपनी बात कहें। यहाँ जज नहीं किया जाएगा।",
    input:"जो दिल में है, लिखिए…", send:"भेजें", newChat:"नई बातचीत",
    journalTitle:"मेरी प्रार्थना डायरी", journalSub:"प्रार्थना, शुक्रिया और दिल की बात लिखने की निजी जगह।",
    journalPlaceholder:"अपनी प्रार्थना, चिंता या शुक्रिया की कोई बात लिखें…",
    save:"सेव करें", saved:"सेव हो गया", historyTitle:"आपकी बातचीत",
    noHistory:"आपकी बातचीत यहाँ दिखेगी।", journeyTitle:"आपके विश्वास की यात्रा",
    journeySub:"अपने छोटे कदम, सवाल और उम्मीद के पल याद रखें।",
    memory:"पर्सनल मेमोरी", memorySub:"आप चुनें कि आगे की बातचीत के लिए यह साथी क्या याद रखे।",
    remember:"काम की बातें याद रखने दें", rememberDesc:"गेस्ट मोड में मेमोरी इसी डिवाइस पर रहेगी। क्लाउड सिंक के लिए अकाउंट चाहिए।",
    privacy:"प्राइवेसी और अकाउंट", login:"साइन इन / अकाउंट बनाएँ", logout:"साइन आउट",
    delete:"इस डिवाइस का डेटा मिटाएँ", languageSetting:"ऐप और बाइबल की भाषा", profile:"आपकी जानकारी",
    disclaimer:"Walk with LORD एक AI साथी है, यीशु, परमेश्वर, पादरी या मानसिक स्वास्थ्य विशेषज्ञ नहीं। यह बाइबल से प्रेरित विचार देता है, परमेश्वर का सीधा संदेश नहीं।",
    verseDisclaimer:"अलग-अलग बाइबल अनुवादों में शब्द बदल सकते हैं। अपने पसंदीदा बाइबल अनुवाद में वचन देखें।",
    typing:"आपकी बात समझने की कोशिश हो रही है…", error:"अभी जवाब नहीं मिल पाया। कृपया दोबारा कोशिश करें या सर्वर चेक करें।",
    welcomeBack:"फिर से स्वागत है", verseQuestion:"इस वचन के बारे में पूछें", askBible:"बाइबल के बारे में पूछें",
    questionPlaceholder:"बाइबल के किसी वचन के बारे में पूछें…", emptyChat:"रिश्ते, सेक्स, पछतावा, विश्वास, परिवार, पैसे, डर या कोई भी परेशानी खुलकर बता सकते हैं।",
    journalEmpty:"आपकी सेव की हुई बातें यहाँ दिखेंगी।", deleteConfirm:"यह एंट्री मिटाएँ?", local:"इस डिवाइस पर सेव",
    online:"प्राइवेट अकाउंट सिंक", guestMode:"गेस्ट मोड", by:"Created by Austin Peter",
    agePlaceholder:"जैसे 24", choose:"चुनें…", woman:"महिला", man:"पुरुष", nonbinary:"नॉन-बाइनरी", prefer:"बताना नहीं चाहते",
    all:"सभी", reflect:"विचार", prayer:"प्रार्थना", gratitude:"आभार",
    mark:"एक खास पल जोड़ें", milestone:"विश्वास का एक पल", milestonePlaceholder:"आपने क्या सीखा या क्या याद रखना चाहते हैं?",
    add:"जोड़ें", deleteChat:"बातचीत मिटाएँ", noMessages:"अपनी बात से शुरुआत करें।",
    loginNote:"साइन इन करने से आपकी बातचीत आपके डिवाइसों के बीच निजी रूप से सिंक हो सकती है।",
    email:"ईमेल", password:"पासवर्ड", signIn:"साइन इन", signUp:"अकाउंट बनाएँ", cancel:"रद्द करें",
    source:"बाइबल वचन", notDirect:"यह बाइबल पर आधारित विचार है, परमेश्वर का सीधा संदेश नहीं।"
  },
  both: {
    benefitBible:"Free Bible guidance",
    benefitJournal:"Free prayer journal",
    benefitHistory:"Free chat history",
    benefitFree:"Free for everyone",
    motto:"Ek peaceful beginning. Faith ki ek new journey.",
    back:"Back",
    yourName:"Aapka naam",
    faithTagline:"Faith, reflection & hope",
    yourSpace:"YOUR SPACE",
    privateSpace:"Private space",
    personalSpace:"Personal space",
    momentPause:"EK PAL THEHREIN",
    heroEyebrow:"BAAT KAREIN, SEEKHEIN AUR AAGE BADHEIN",
    chatCompanion:"Apne Bible companion se baat karein",
    chatCompanionSub:"Apne words mein likhein. Koi category choose karne ki zaroorat nahi.",
    homePlaceholder:"Apni story share karein ya question poochhein…",
    notSure:"Samajh nahi aa raha kya poochhein? Aise shuru karein:",
    example1:"Job nahi mil rahi, kya karun?",
    example2:"Christianity basics se kaise seekhun?",
    example3:"Forgiveness par Bible references ke saath 7 sermon points dein.",
    example4:"Mujhe beginner ki tarah Gospel samjhaiye.",
    examplesNote:"Yeh sirf examples hain. Aap kuch bhi pooch sakte hain.",
    gentleReminder:"Ek gentle reminder",
    reminderText:"Yahan honest questions, difficult feelings aur new beginnings ke liye jagah hai.",
    openJournal:"Apni journal kholein",
    dailyPause:"AAJ EK PAL THEHREIN",
    readContext:"Context ke saath padhein",
    readContextText:"Kisi verse ko samajhne ke liye surrounding passage, original audience aur Bible ka overall message bhi samajhna zaroori hai.",
    quietWrite:"Likhne ke liye ek shaant jagah",
    yourEntries:"Aapki entries",
    privateYourSpace:"YOUR PRIVATE SPACE",
    conversation:"Conversation",
    messages:"messages",
    smallSteps:"SMALL STEPS MATTER",
    momentsSaved:"Moments saved",
    journalEntries:"Journal entries",
    conversations:"Conversations",
    momentRemember:"Yaad rakhne layak ek moment",
    journeyEmpty:"Aapki journey chhote steps se banti hai. Ready hon toh pehla moment save karein.",
    yourPreferences:"YOUR PREFERENCES",
    settingsSub:"Is space ko apni comfort ke hisaab se set karein.",
    privacyDesign:"Privacy ka dhyan",
    privacyText:"Guest data isi browser mein rehta hai. Cloud account ke liye Supabase setup aur strict data security zaroori hai.",
    clearDevice:"Is device ka data clear karein",
    clearDeviceText:"Local conversations, journal entries, memories aur profile data delete karein.",
    freeFooter:"Sabke liye hamesha free · No subscriptions · No premium plans",
    composerSafety:"Aapki honest baat yahan welcome hai. Agar aap danger mein hain, turant kisi trusted person ya local emergency help se contact karein.",
    emptyPromptTitle:"poochhein, seekhein, explore karein ya share karein.",
    comeAsYouAre:"Come as you are.",
    tagline:"Life ke questions mein hope, wisdom aur ek gentle direction.",
    welcome:"Welcome to Walk with LORD", welcomeSub:"Aap jaise hain, waise hi yahan welcome hain.",
    language:"Choose your language", languageSub:"App aur Bible guidance isi language mein hogi. Baad mein change kar sakte hain.",
    english:"English", hindi:"हिंदी", both:"Both · Hinglish",
    name:"Hum aapko kis naam se bulayein?", age:"Aapki age", birthday:"Date of birth (optional)", birthdayPrivacy:"Sirf birthday greeting dikhane ke liye. Yeh isi browser mein save hogi.", gender:"Gender (optional)",
    continue:"Continue", start:"Apni journey shuru karein", guest:"Guest ke roop mein continue karein",
    readBible:"Bible padhein", learning:"Bible Learning", myBible:"Meri Bible Space",
    home:"Home", chat:"Bible chat", verse:"Daily verse", journal:"Prayer journal",
    history:"Conversations", journey:"Faith journey", settings:"Settings",
    greeting:"Hello", homeTitle:"Aaj aapke dil mein kya chal raha hai?",
    homeSub:"Apni story share karein, Bible ke baare mein kuch bhi poochhein, Christianity basics se seekhein, ya church ke liye sermon/Bible lesson prepare karein. Yahan life ke questions aur faith growth dono ke liye jagah hai.",
    prompt1:"Main life mein lost feel kar raha hoon", prompt2:"Relationship ko lekar help chahiye",
    prompt3:"Guilt ya regret feel ho raha hai", prompt4:"Mujhe Bible verse samajhna hai",
    startChat:"Conversation shuru karein", verseTitle:"Aaj ke Word ke saath ek moment", verseHint:"Aaj ke liye hope ki ek chhoti si yaad.",
    chatTitle:"A safe place to talk", chatSub:"Dil ki baat honestly share karein. Yahan judgment nahi hoga.",
    input:"Jo dil mein hai, likhein…", send:"Send", newChat:"New conversation",
    journalTitle:"My prayer journal", journalSub:"Prayers, gratitude aur honest thoughts ke liye private space.",
    journalPlaceholder:"Apni prayer, worry ya gratitude yahan likhein…",
    save:"Save karein", saved:"Saved", historyTitle:"Aapki conversations",
    noHistory:"Aapki conversations yahan dikhenge.", journeyTitle:"Your faith journey",
    journeySub:"Apne small steps, questions aur hope ke moments ko notice karein.",
    memory:"Personal memory", memorySub:"Aap choose karein ki future conversations ke liye kya yaad rakha jaye.",
    remember:"Helpful memory allow karein", rememberDesc:"Guest mode mein memory isi device par rahegi. Cloud sync ke liye account chahiye.",
    privacy:"Privacy & account", login:"Sign in / account banayein", logout:"Sign out",
    delete:"Local data delete karein", languageSetting:"App & Bible language", profile:"Your profile",
    disclaimer:"Walk with LORD ek AI companion hai, Jesus, God, clergy ya mental-health professional nahi. Yeh Bible-inspired reflection deta hai, God ka direct message nahi.",
    verseDisclaimer:"Bible translations mein wording different ho sakti hai. Apne preferred Bible translation mein reference check karein.",
    typing:"Aapki baat samajhne ki koshish ho rahi hai…", error:"Abhi response nahi mil paya. Dobara try karein ya server check karein.",
    welcomeBack:"Welcome back", verseQuestion:"Is verse ke baare mein poochhein", askBible:"Ask about the Bible",
    questionPlaceholder:"Scripture ke baare mein question poochhein…", emptyChat:"Aap apni life ki koi bhi baat share kar sakte hain, Bible ke kisi bhi topic par question pooch sakte hain, Christianity basics se seekh sakte hain, ya sermon, Bible study aur lecture prepare karwa sakte hain.",
    journalEmpty:"Aapke saved reflections yahan dikhenge.", deleteConfirm:"Is entry ko delete karein?", local:"Is device par saved",
    online:"Private account sync", guestMode:"Guest mode", by:"Created by Austin Peter",
    agePlaceholder:"e.g. 24", choose:"Choose…", woman:"Woman", man:"Man", nonbinary:"Non-binary", prefer:"Prefer not to say",
    all:"All", reflect:"Reflection", prayer:"Prayer", gratitude:"Gratitude",
    mark:"Ek moment add karein", milestone:"A faith moment", milestonePlaceholder:"Aapne kya seekha ya kya yaad rakhna chahte hain?",
    add:"Add karein", deleteChat:"Conversation delete karein", noMessages:"Apni baat se shuru karein.",
    loginNote:"Sign in karne se private sync aapke devices ke beech possible hoga.",
    email:"Email", password:"Password", signIn:"Sign in", signUp:"Create account", cancel:"Cancel",
    source:"Scripture reference", notDirect:"Yeh scripture-based reflection hai, divine message nahi."
  }
};

const verseBank = [
  { ref:"Psalm 34:18", en:"The LORD is near to the brokenhearted.", hi:"परमेश्वर टूटे हुए मन वालों के करीब है।", both:"The LORD brokenhearted logon ke kareeb hai." },
  { ref:"Matthew 11:28", en:"Come to me, all who are weary and burdened, and I will give you rest.", hi:"हे थके और बोझ से दबे लोगों, मेरे पास आओ; मैं तुम्हें विश्राम दूँगा।", both:"Jo thake hue aur bojh se dabey hain, woh mere paas aayein; main unhe rest doonga." },
  { ref:"Romans 8:1", en:"There is now no condemnation for those who are in Christ Jesus.", hi:"जो मसीह यीशु में हैं, उनके लिए अब दण्ड की आज्ञा नहीं।", both:"Christ Jesus mein rehne walon ke liye condemnation nahi hai." },
  { ref:"Proverbs 3:5–6", en:"Trust in the LORD with all your heart, and do not lean on your own understanding.", hi:"अपने पूरे मन से परमेश्वर पर भरोसा रखो और अपनी समझ का सहारा न लो।", both:"Apne poore dil se LORD par trust karo; sirf apni understanding par depend mat raho." },
  { ref:"1 John 4:19", en:"We love because he first loved us.", hi:"हम इसलिए प्रेम करते हैं क्योंकि उसने पहले हमसे प्रेम किया।", both:"Hum love karte hain kyunki God ne pehle humse love kiya." },
  { ref:"Philippians 4:6–7", en:"Do not be anxious about anything, but in everything, by prayer and petition, present your requests to God.", hi:"किसी बात की चिंता मत करो, बल्कि हर बात में प्रार्थना के द्वारा अपनी विनतियाँ परमेश्वर के सामने रखो।", both:"Har baat ki anxiety mein doobne ke bajay prayer mein apni baat God ko batao." },
  { ref:"Micah 6:8", en:"Act justly, love mercy, and walk humbly with your God.", hi:"न्याय से काम करो, दया से प्रेम रखो और अपने परमेश्वर के साथ नम्रता से चलो।", both:"Justice karo, mercy se love karo aur God ke saath humility mein chalo." }
];

const id = () => crypto.randomUUID();
const todayKey = () => new Date().toISOString().slice(0,10);
// One verse per local calendar day: stable on refresh, changes on the next day.
const dailyVerse = () => {
  const d = new Date();
  const start = new Date(d.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((d - start) / 86400000);
  return verseBank[(dayOfYear - 1) % verseBank.length];
};
const load = () => { try { return JSON.parse(localStorage.getItem(STORE)) || null; } catch { return null; } };
const save = data => localStorage.setItem(STORE, JSON.stringify(data));
const initial = () => ({
  profile:null, lang:null, chats:[], journal:[], moments:[], memoryEnabled:true, memories:[],
  activeChat:null, completedOnboarding:false
});


function getSeasonalGreeting(profile, lang, date = new Date()) {
  const name = profile?.name ? `${profile.name}, ` : "";
  const dob = profile?.dateOfBirth;
  const birthday = dob && /^\d{4}-\d{2}-\d{2}$/.test(dob) && Number(dob.slice(5,7)) === date.getMonth()+1 && Number(dob.slice(8,10)) === date.getDate();
  if (birthday) return lang === "hi" ? `${name}जन्मदिन की हार्दिक शुभकामनाएँ! परमेश्वर आपको प्रेम, शांति और बुद्धि से भरपूर करे।` : lang === "both" ? `${name}Happy Birthday! Parmeshwar aapko love, peace aur wisdom se bless kare.` : `${name}Happy Birthday! May God bless you with love, peace and wisdom in the year ahead.`;
  const month=date.getMonth()+1, day=date.getDate();
  if (month===12 && day===25) return lang === "hi" ? `${name}क्रिसमस की हार्दिक शुभकामनाएँ! यीशु मसीह के जन्म की खुशी और शांति आपके साथ रहे।` : lang === "both" ? `${name}Merry Christmas! Yeshu Masih ke janm ki khushi aur shanti aapke saath rahe.` : `${name}Merry Christmas! May the joy and peace of Jesus Christ be with you.`;
  if (month===1 && day===1) return lang === "hi" ? `${name}नया साल मुबारक हो! परमेश्वर इस वर्ष आपकी अगुवाई करे।` : lang === "both" ? `${name}Happy New Year! Parmeshwar is saal aapki aguvai kare.` : `${name}Happy New Year! May God guide you through the year ahead.`;
  // Western Easter date (Gregorian calendar); some Christian traditions use another calendar.
  const y=date.getFullYear(), a=y%19, b=Math.floor(y/100), c=y%100, d=Math.floor(b/4), e=b%4, f=Math.floor((b+8)/25), g=Math.floor((b-f+1)/3), h=(19*a+b-d-g+15)%30, i=Math.floor(c/4), k=c%4, l=(32+2*e+2*i-h-k)%7, m=Math.floor((a+11*h+22*l)/451), easterMonth=Math.floor((h+l-7*m+114)/31), easterDay=((h+l-7*m+114)%31)+1;
  if (month===easterMonth && day===easterDay) return lang === "hi" ? `${name}ईस्टर की हार्दिक शुभकामनाएँ! यीशु मसीह के पुनरुत्थान की आशा और आनंद आपके साथ रहे।` : lang === "both" ? `${name}Happy Easter! Yeshu Masih ke resurrection ki hope aur joy aapke saath rahe.` : `${name}Happy Easter! May the hope and joy of Jesus Christ's resurrection be with you.`;
  const hour=date.getHours();
  const time = hour<12 ? (lang==="hi"?"सुप्रभात":lang==="both"?"Good morning":"Good morning") : hour<17 ? (lang==="hi"?"नमस्कार":lang==="both"?"Good afternoon":"Good afternoon") : (lang==="hi"?"शुभ संध्या":lang==="both"?"Good evening":"Good evening");
  return lang === "hi" ? `${name}${time}! प्रभु की शांति और आशीष आज आपके साथ रहे।` : lang === "both" ? `${name}${time}! Prabhu ki shanti aur blessing aaj aapke saath rahe.` : `${name}${time}! May the Lord's peace and blessing be with you today.`;
}

function App() {
  const [data,setData] = useState(load() || initial());
  const [page,setPage] = useState(data.completedOnboarding ? "home" : "welcome");
  const [bibleTarget,setBibleTarget] = useState(null);
  const [mobileNav,setMobileNav] = useState(false);
  const [draft,setDraft] = useState("");
  const [homeDraft,setHomeDraft] = useState("");
  const [busy,setBusy] = useState(false);
  const [journalDraft,setJournalDraft] = useState("");
  const [journalType,setJournalType] = useState("prayer");
  const [momentDraft,setMomentDraft] = useState("");
  const [loginOpen,setLoginOpen] = useState(false);
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [authUser,setAuthUser] = useState(null);
  const [isKnowledgeAdmin,setIsKnowledgeAdmin] = useState(false);
  const [authMessage,setAuthMessage] = useState("");
  const [profileName,setProfileName] = useState("");
  const [profileAge,setProfileAge] = useState("");
  const [profileGender,setProfileGender] = useState("");
  const [profileDob,setProfileDob] = useState("");
  const [chosenLang,setChosenLang] = useState("en");
  const [filter,setFilter] = useState("all");
  const bottomRef = useRef(null);
  const pageHistory = useRef([]);
  const pageRef = useRef(page);
  const lang = data.lang || "en";
  const t = copy[lang];
  const chat = data.chats.find(c=>c.id===data.activeChat);
  const messages = chat?.messages || [];
  const verse = dailyVerse();

  useEffect(()=>{ save(data); },[data]);
  useEffect(()=>{
    window.history.replaceState({ walkWithLord: true, page: pageRef.current }, "", window.location.pathname + window.location.search);
    const onPopState = event => {
      const previous = pageHistory.current.pop();
      if (previous) {
        pageRef.current = previous;
        setPage(previous);
      } else {
        // Keep browser Back inside the app instead of leaving the visitor at the search page.
        window.history.pushState({ walkWithLord: true, page: pageRef.current }, "", `#${pageRef.current}`);
      }
    };
    window.addEventListener("popstate", onPopState);
    return ()=>window.removeEventListener("popstate", onPopState);
  },[]);
  useEffect(()=>{
    if (!supabase) return;
    supabase.auth.getSession().then(({data:{session}})=>setAuthUser(session?.user||null));
    const {data:sub}=supabase.auth.onAuthStateChange((_e,session)=>setAuthUser(session?.user||null));
    return ()=>sub.subscription.unsubscribe();
  },[]);
  useEffect(()=>{
    let active = true;
    if (!authUser || !supabase) { setIsKnowledgeAdmin(false); return; }
    supabase.auth.getSession().then(async ({data:{session}})=>{
      if (!session?.access_token) { if(active)setIsKnowledgeAdmin(false); return; }
      try {
        const response = await fetch(`${(import.meta.env.VITE_API_BASE_URL || "").replace(/\\/$/,"")}/api/admin/me`, {
          headers: { Authorization: `Bearer ${session.access_token}` }
        });
        if (active) setIsKnowledgeAdmin(response.ok);
      } catch { if (active) setIsKnowledgeAdmin(false); }
    });
    return ()=>{ active=false; };
  },[authUser]);
  useEffect(()=>{ bottomRef.current?.scrollIntoView({behavior:"smooth"}); },[messages.length,busy,page]);

  const update = fn => setData(old=>{ const next=fn({...old}); return next; });
  const navigate = nextPage => {
    if (nextPage !== pageRef.current) pageHistory.current.push(pageRef.current);
    pageRef.current = nextPage;
    window.history.pushState({ walkWithLord: true, page: nextPage }, "", `#${nextPage}`);
    setPage(nextPage);
    setMobileNav(false);
  };
  const goBack = () => {
    const previous = pageHistory.current.pop();
    if (previous) {
      pageRef.current = previous;
      setPage(previous);
    } else {
      const fallback = data.completedOnboarding ? "home" : (page === "profile" ? "language" : "welcome");
      pageRef.current = fallback;
      setPage(fallback);
    }
  };
  const setLang = value => { update(d=>({...d,lang:value})); setChosenLang(value); };
  const finishOnboarding = () => {
    if (!profileName.trim()) return;
    update(d=>({...d,lang:chosenLang,profile:{name:profileName.trim(),age:profileAge,gender:profileGender,dateOfBirth:profileDob || ""},completedOnboarding:true}));
    navigate("home");
  };
  const newChat = (firstText="") => {
    const c={id:id(),title:firstText.slice(0,42)||"New conversation",createdAt:new Date().toISOString(),messages:[]};
    update(d=>({...d,chats:[c,...d.chats],activeChat:c.id}));
    navigate("chat");
    if(firstText) setTimeout(()=>sendMessage(firstText,c.id),80);
  };
  const sendMessage = async (text, targetId=data.activeChat) => {
    const value=text.trim(); if(!value||busy)return;
    let current=targetId;
    let existing=data.chats.find(c=>c.id===targetId);
    if(!existing){
      const c={id:id(),title:value.slice(0,42),createdAt:new Date().toISOString(),messages:[]};
      current=c.id;
      update(d=>({...d,chats:[c,...d.chats],activeChat:c.id}));
    }
    const userMsg={id:id(),role:"user",content:value,createdAt:new Date().toISOString()};
    update(d=>({...d,chats:d.chats.map(c=>c.id===current?{...c,title:c.messages.length?c.title:value.slice(0,42),messages:[...c.messages,userMsg]}:c)}));
    setDraft(""); setBusy(true);
    try{
      const recent=(data.chats.find(c=>c.id===current)?.messages||[]).slice(-8).map(m=>({role:m.role,content:m.content}));
      const response=await fetch(`${import.meta.env.VITE_API_BASE_URL || ""}/api/chat`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        message:value,language:lang,profile:data.profile,history:recent,
        memories:data.memoryEnabled?data.memories:[], verseReferences:verseBank.map(v=>v.ref)
      })});
      if(!response.ok) throw new Error("API unavailable");
      const result=await response.json();
      const assistant={id:id(),role:"assistant",content:result.reply||"I’m here with you. Could you tell me a little more?",references:result.references||[],createdAt:new Date().toISOString()};
      update(d=>({...d,chats:d.chats.map(c=>c.id===current?{...c,messages:[...c.messages,assistant]}:c),
        memories:d.memoryEnabled&&result.memorySuggestion?[...d.memories,result.memorySuggestion].slice(-12):d.memories}));
    }catch(e){
      const failureText = lang === "hi" ? "अभी जवाब तैयार नहीं हो पाया। कृपया फिर कोशिश करें।" : lang === "both" ? "Abhi response prepare nahi ho paya. Please dobara try karein." : "I couldn't prepare a response just now. Please try again.";
      const failure={id:id(),role:"assistant",content:failureText,references:[],createdAt:new Date().toISOString()};
      update(d=>({...d,chats:d.chats.map(c=>c.id===current?{...c,messages:[...c.messages,failure]}:c)}));
    }finally{setBusy(false);}
  };
  const saveJournal=()=>{
    if(!journalDraft.trim())return;
    update(d=>({...d,journal:[{id:id(),text:journalDraft.trim(),type:journalType,createdAt:new Date().toISOString()},...d.journal]}));
    setJournalDraft("");
  };
  const addMoment=()=>{
    if(!momentDraft.trim())return;
    update(d=>({...d,moments:[{id:id(),text:momentDraft.trim(),createdAt:new Date().toISOString()},...d.moments]}));
    setMomentDraft("");
  };
  const signIn=async()=>{
    if(!supabase){setAuthMessage("Cloud sign-in isn't configured yet. You can keep using guest mode on this device.");return;}
    const {data:res,error}=await supabase.auth.signInWithPassword({email,password});
    if(error){setAuthMessage(error.message);return;}
    setAuthUser(res.user);setLoginOpen(false);setAuthMessage("");
  };
  const signUp=async()=>{
    if(!supabase){setAuthMessage("Cloud sign-in isn't configured yet. Add Supabase settings to enable it.");return;}
    const {data:res,error}=await supabase.auth.signUp({email,password});
    if(error){setAuthMessage(error.message);return;}
    setAuthMessage(res.session?"Account created and signed in.":"Check your email to confirm your account.");
  };
  const signOut=async()=>{if(supabase)await supabase.auth.signOut();setAuthUser(null);};
  const removeAll=()=>{
    if(!confirm("This permanently clears the app data saved in this browser. Continue?"))return;
    localStorage.removeItem(STORE);setData(initial());navigate("welcome");
  };

  
const navItems = [
  ["home", HomeIcon, t.home],
  ["verse", BookOpen, t.verse],
  ["bible", BookOpen, t.readBible],
  ["learning", GraduationCap, t.learning],
  ["myBible", Bookmark, t.myBible],
  ["chat", MessageCircle, t.chat],
  ["history", CalendarDays, t.history],
  ["journey", Compass, t.journey],
  ["journal", PenLine, t.journal],
  ["settings", Settings, t.settings]
];
if (isKnowledgeAdmin) navItems.push(["admin", ShieldCheck, "Knowledge Admin"]);

  function go(p){navigate(p);}

  if(!data.completedOnboarding){
    return <div className="onboard-shell">
      <div className="onboard-card">
        <div className="welcome-brand-row">
          <div className="welcome-brand-copy">
            <div className="brand-name">Walk with LORD</div>
            <div className="brand-sub">{t.tagline}</div>
          </div>
          <div className="welcome-brand-cross christian-cross" aria-hidden="true"><span className="cross-stem"/><span className="cross-arm"/></div>
        </div>
        <div className="welcome-benefits">
          <div className="benefit-item"><BookOpen/><span>{t.benefitBible}</span></div>
          <div className="benefit-item"><Heart/><span>{t.benefitJournal}</span></div>
          <div className="benefit-item"><History/><span>{t.benefitHistory}</span></div>
          <div className="benefit-item"><Globe2/><span>{t.benefitFree}</span></div>
        </div>
        <div className="onboard-rule"/>
        {page==="welcome" ? <>
          <h1 className="welcome-title">{t.welcome}</h1>
          <p className="muted welcome-subtitle">{t.welcomeSub}</p>
          <div className="welcome-motto">
            <div>{copy[chosenLang].motto}</div>
            <span className="christian-cross motto-cross" aria-hidden="true"><span className="cross-stem"/><span className="cross-arm"/></span>
          </div>
          <button className="primary wide" onClick={()=>navigate("language")}>{t.continue}<ChevronRight size={17}/></button>
        </>:page==="language"?<>
          <button className="text-button onboarding-back" onClick={goBack}><ArrowLeft size={16}/> {t.back}</button><h1>{t.language}</h1><p className="muted">{t.languageSub}</p>
          <div className="language-options">
            {["en","hi","both"].map(v=><button key={v} className={"language-option "+(chosenLang===v?"selected":"")} onClick={()=>setChosenLang(v)}>
              <span className="language-symbol">{v==="en"?"A":v==="hi"?"अ":"Aa"}</span><span>{v==="en"?"English":v==="hi"?"हिंदी":"Both · Hinglish"}</span>{chosenLang===v&&<Check size={18}/>}
            </button>)}
          </div>
          <button className="primary wide" onClick={()=>navigate("profile")}>{copy[chosenLang].continue}<ChevronRight size={17}/></button>
        </>:<>
          <h1>{copy[chosenLang].name}</h1><p className="muted">{copy[chosenLang].welcomeSub}</p>
          <label>{copy[chosenLang].name}</label><input value={profileName} onChange={e=>setProfileName(e.target.value)} placeholder={copy[chosenLang].yourName} autoFocus/>
          <label>{copy[chosenLang].age}</label><input value={profileAge} onChange={e=>setProfileAge(e.target.value)} type="number" min="13" max="120" placeholder={copy[chosenLang].agePlaceholder}/>
          <label>{copy[chosenLang].birthday}</label><input type="date" value={profileDob} max={new Date().toISOString().slice(0,10)} onChange={e=>setProfileDob(e.target.value)}/><small className="muted">{copy[chosenLang].birthdayPrivacy}</small>
          <label>{copy[chosenLang].gender}</label><select value={profileGender} onChange={e=>setProfileGender(e.target.value)}><option value="">{copy[chosenLang].choose}</option><option>{copy[chosenLang].man}</option><option>{copy[chosenLang].woman}</option></select>
          <button className="primary wide" disabled={!profileName.trim()} onClick={finishOnboarding}>{copy[chosenLang].start}<ChevronRight size={17}/></button>
          <button className="text-button" onClick={()=>navigate("language")}>← {copy[chosenLang].language}</button>
        </>}
        <div className="created-by">{copy[chosenLang].by}</div>
      </div>
    </div>;
  }

  return <div className="app-shell">
    <aside className={"sidebar "+(mobileNav?"open":"")}>
      <div className="side-brand"><div className="brand-mark small"><span className="simple-cross sidebar-cross" aria-hidden="true"><span className="cross-stem"/><span className="cross-arm"/></span></div><div><b>Walk with LORD</b><small>{t.faithTagline}</small></div><button className="icon-btn mobile-close" onClick={()=>setMobileNav(false)}><X/></button></div>
      <button className="new-chat" onClick={()=>newChat()}><Plus size={17}/>{t.newChat}</button>
      <div className="nav-label">{t.yourSpace}</div>
      <nav>{navItems.map(([key,Icon,label])=><button key={key} onClick={()=>go(key)} className={"nav-link "+(page===key?"active":"")}><Icon size={18}/>{label}</button>)}</nav>
      <div className="sidebar-bottom">
        <div className="privacy-mini"><LockKeyhole size={15}/><span>{authUser?t.online:t.guestMode}</span></div>
        <div className="profile-mini"><div className="avatar">{(data.profile?.name||"Y").slice(0,1).toUpperCase()}</div><div><b>{data.profile?.name}</b><small>{authUser?authUser.email:t.personalSpace}</small></div><button className="icon-btn" onClick={()=>go("settings")}><MoreHorizontal size={18}/></button></div>
      </div>
    </aside>
    {mobileNav&&<div className="scrim" onClick={()=>setMobileNav(false)}/>}
    <main className="main">
      <header className="topbar"><button className="icon-btn page-back" onClick={goBack} aria-label="Go back"><ArrowLeft size={19}/></button><button className="icon-btn mobile-menu" onClick={()=>setMobileNav(true)}><Menu/></button><div className="breadcrumb">Walk with LORD <span>/</span> {navItems.find(n=>n[0]===page)?.[2]||t.chat}</div><div className="top-actions"><span className="secure-label"><ShieldCheck size={15}/> {t.privateSpace}</span><button className="icon-btn" onClick={()=>go("settings")}><Settings size={18}/></button></div></header>
      <div className="content">
        {page==="home"&&<section className="page home-page">
          <div className="welcome-line"><div><div className="eyebrow">{t.momentPause}</div><h1>{getSeasonalGreeting(data.profile,lang).split("!")[0]}!</h1><p className="muted">{t.homeTitle}</p></div><div className="welcome-icon"><Sun size={28}/></div></div>
          <div className="hero-panel"><div className="hero-copy"><div className="eyebrow light">{t.heroEyebrow}</div><h2>{t.homeTitle}</h2><p>{t.homeSub}</p></div><div className="hero-cross" aria-hidden="true"><span className="simple-cross hero-simple-cross"><span className="cross-stem"/><span className="cross-arm"/></span></div></div>
          <div className="home-chat-card">
            <div className="home-chat-heading"><MessageCircle size={20}/><div><h2>{t.chatCompanion}</h2><p>{t.chatCompanionSub}</p></div></div>
            <form className="home-composer" onSubmit={e=>{e.preventDefault();newChat(homeDraft);setHomeDraft("");}}>
              <textarea value={homeDraft} onChange={e=>setHomeDraft(e.target.value)} placeholder={t.homePlaceholder} rows={3}/>
              <button className="primary" disabled={!homeDraft.trim()}><Send size={16}/> {t.send}</button>
            </form>
            <div className="suggestion-area"><b>{t.notSure}</b>
              <div className="suggestion-chips"><span>“{t.example1}”</span><span>“{t.example2}”</span><span>“{t.example3}”</span><span>“{t.example4}”</span></div>
              <small>{t.examplesNote}</small>
            </div>
          </div>
          <div className="lower-grid"><div className="daily-card"><div className="card-top"><span><BookOpen size={17}/> {t.verseTitle}</span><span className="eyebrow">{t.verse}</span></div><div className="verse-quote">“{verse[lang]}”</div><b>{verse.ref}</b><p className="muted">{t.verseHint}</p><button className="inline-link" onClick={()=>go("verse")}>{t.verseQuestion}<ChevronRight size={15}/></button></div><div className="note-card"><Sparkles size={20}/><h3>{t.gentleReminder}</h3><p>{t.reminderText}</p><button className="inline-link" onClick={()=>go("journal")}>{t.openJournal} <ChevronRight size={15}/></button></div></div>
        </section>}
        {page==="chat"&&<section className="page chat-page">
          <div className="chat-heading"><div><div className="eyebrow">A CONVERSATION WITH COMPASSION</div><h1>{t.chatTitle}</h1><p className="muted">{t.chatSub}</p></div><button className="secondary" onClick={()=>newChat()}><Plus size={16}/>{t.newChat}</button></div>
          <div className="chat-disclaimer"><LockKeyhole size={15}/>{t.disclaimer}</div>
          <div className="messages">
            {messages.length===0&&<div className="empty-chat"><div className="empty-icon"><Heart size={25}/></div><h3>{getSeasonalGreeting(data.profile,lang)}</h3><p>{t.emptyChat}</p><span>“{t.comeAsYouAre}”</span></div>}
            {messages.map(m=><div className={"message-row "+m.role} key={m.id}>{m.role==="assistant"&&<div className="assistant-avatar"><Cross size={15}/></div>}<div className="message-bubble"><div className="message-text">{m.content}</div>{m.references?.length>0&&<div className="refs">{m.references.map(r=><span key={r}>{r}</span>)}</div>}<small>{new Date(m.createdAt).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</small></div></div>)}
            {busy&&<div className="message-row assistant"><div className="assistant-avatar"><Cross size={15}/></div><div className="message-bubble typing"><span/><span/><span/> {t.typing}</div></div>}
            <div ref={bottomRef}/>
          </div>
          <form className="composer" onSubmit={e=>{e.preventDefault();sendMessage(draft);}}>
            <textarea value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendMessage(draft);}}} placeholder={t.input} rows={2}/>
            <button className="send-btn" disabled={!draft.trim()||busy}><Send size={18}/></button>
          </form><div className="composer-note">{t.composerSafety}</div>
        </section>}
        {page==="bible"&&<BibleReader supabase={supabase} appLanguage={data.lang || "en"} targetReference={bibleTarget}/> }
        {page==="learning"&&<LearningHub supabase={supabase} appLanguage={data.lang || "en"} onLanguageChange={value=>update(d=>({...d,lang:value}))} onOpenBible={reference=>{setBibleTarget(reference);go("bible");}}/>}
        {page==="verse"&&<section className="page narrow-page"><div className="eyebrow">{t.dailyPause}</div><h1>{t.verseTitle}</h1><p className="muted">{t.verseHint}</p><div className="big-verse"><div className="verse-ornament">✝</div><div className="verse-quote">“{verse[lang]}”</div><b>{verse.ref}</b><p>{t.verseDisclaimer}</p><button className="primary" onClick={()=>newChat("Please help me understand "+verse.ref+" and how I might apply it in my life.")}>{t.verseQuestion}<ChevronRight size={16}/></button></div><div className="verse-note"><BookOpen size={20}/><div><b>{t.readContext}</b><p className="muted">{t.readContextText}</p></div></div></section>}
        {page==="journal"&&<section className="page narrow-page"><div className="eyebrow">{t.quietWrite}</div><h1>{t.journalTitle}</h1><p className="muted">{t.journalSub}</p><div className="journal-editor"><div className="journal-tabs">{["prayer","reflect","gratitude"].map(x=><button className={journalType===x?"selected":""} onClick={()=>setJournalType(x)} key={x}>{t[x]}</button>)}</div><textarea value={journalDraft} onChange={e=>setJournalDraft(e.target.value)} placeholder={t.journalPlaceholder} rows={6}/><div className="editor-bottom"><span><LockKeyhole size={14}/>{t.local}</span><button className="primary" disabled={!journalDraft.trim()} onClick={saveJournal}><Bookmark size={16}/>{t.save}</button></div></div><div className="section-heading"><h2>{t.yourEntries}</h2><span className="count">{data.journal.length}</span></div>{data.journal.length===0?<div className="empty-state">{t.journalEmpty}</div>:<div className="entry-list">{data.journal.map(e=><div className="entry-card" key={e.id}><div className="entry-meta"><span>{t[e.type]||e.type}</span><time>{new Date(e.createdAt).toLocaleDateString()}</time><button className="icon-btn" onClick={()=>update(d=>({...d,journal:d.journal.filter(x=>x.id!==e.id)}))}><Trash2 size={15}/></button></div><p>{e.text}</p></div>)}</div>}</section>}
        {page==="history"&&<section className="page narrow-page"><div className="eyebrow">{t.privateYourSpace}</div><h1>{t.historyTitle}</h1><p className="muted">{t.noHistory}</p>{data.chats.length===0?<div className="empty-state">{t.noHistory}</div>:<div className="history-list">{data.chats.map(c=><div className="history-item" key={c.id}><button className="history-main" onClick={()=>{update(d=>({...d,activeChat:c.id}));go("chat");}}><div className="history-icon"><MessageCircle size={18}/></div><div><b>{c.title||t.conversation}</b><small>{new Date(c.createdAt).toLocaleString()} · {c.messages.length} {t.messages}</small></div><ChevronRight size={17}/></button><button className="icon-btn" title={t.deleteChat} onClick={()=>{update(d=>({...d,chats:d.chats.filter(x=>x.id!==c.id),activeChat:d.activeChat===c.id?null:d.activeChat}));}}><Trash2 size={15}/></button></div>)}</div>}</section>}
        {page==="journey"&&<section className="page narrow-page"><div className="eyebrow">{t.smallSteps}</div><h1>{t.journeyTitle}</h1><p className="muted">{t.journeySub}</p><div className="journey-stats"><div><b>{data.moments.length}</b><span>{t.momentsSaved}</span></div><div><b>{data.journal.length}</b><span>{t.journalEntries}</span></div><div><b>{data.chats.length}</b><span>{t.conversations}</span></div></div><div className="journal-editor"><h3>{t.mark}</h3><textarea rows={3} value={momentDraft} onChange={e=>setMomentDraft(e.target.value)} placeholder={t.milestonePlaceholder}/><div className="editor-bottom"><span><Sparkles size={14}/> {t.momentRemember}</span><button className="primary" disabled={!momentDraft.trim()} onClick={addMoment}>{t.add}</button></div></div><div className="section-heading"><h2>{t.milestone}</h2></div>{data.moments.length===0?<div className="empty-state">{t.journeyEmpty}</div>:<div className="timeline">{data.moments.map(m=><div className="timeline-item" key={m.id}><div className="timeline-dot"/><div><small>{new Date(m.createdAt).toLocaleDateString()}</small><p>{m.text}</p></div></div>)}</div>}</section>}
        {page==="admin"&&isKnowledgeAdmin&&<AdminPanel supabase={supabase} onBack={()=>go("home")}/>}
        {page==="settings"&&<section className="page narrow-page"><div className="eyebrow">{t.yourPreferences}</div><h1>{t.settings}</h1><p className="muted">{t.settingsSub}</p><div className="settings-card"><div className="settings-row"><div className="setting-icon"><UserRound/></div><div className="setting-copy"><b>{t.profile}</b><p>{data.profile?.name}{data.profile?.age?` · ${data.profile.age}`:""}</p><small className="muted">{t.birthdayPrivacy}</small><input aria-label={t.birthday} type="date" value={data.profile?.dateOfBirth||""} max={new Date().toISOString().slice(0,10)} onChange={e=>update(d=>({...d,profile:{...d.profile,dateOfBirth:e.target.value}}))}/></div></div><div className="settings-row"><div className="setting-icon"><Languages/></div><div className="setting-copy"><b>{t.languageSetting}</b><p>{lang==="en"?"English":lang==="hi"?"हिंदी":"Hinglish"}</p></div><select value={lang} onChange={e=>update(d=>({...d,lang:e.target.value}))}><option value="en">English</option><option value="hi">हिंदी</option><option value="both">Hinglish</option></select></div><div className="settings-row"><div className="setting-icon"><Sparkles/></div><div className="setting-copy"><b>{t.memory}</b><p>{t.rememberDesc}</p></div><input type="checkbox" checked={data.memoryEnabled} onChange={e=>update(d=>({...d,memoryEnabled:e.target.checked}))}/></div><div className="settings-row"><div className="setting-icon"><LockKeyhole/></div><div className="setting-copy"><b>{t.privacy}</b><p>{authUser?authUser.email:t.guestMode}</p></div><button className="secondary small" onClick={()=>authUser?signOut():setLoginOpen(true)}>{authUser?t.logout:t.login}</button></div></div><div className="privacy-panel"><ShieldCheck size={21}/><div><b>{t.privacyDesign}</b><p>{t.privacyText}</p></div></div><div className="settings-card danger-zone"><div><b>{t.clearDevice}</b><p className="muted">{t.clearDeviceText}</p></div><button className="danger" onClick={removeAll}><Trash2 size={15}/>{t.delete}</button></div><p className="legal-note">{t.disclaimer}</p></section>}
        {page==="myBible" && (<MyBibleSpace appLanguage={lang} onContinueReading={() => go("bible")}/>)}
        
      </div>
      <footer className="footer"><b className="free-footer">{t.freeFooter}</b><br/>{t.by}</footer>
    </main>
    {loginOpen&&<div className="modal-backdrop" onClick={()=>setLoginOpen(false)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="modal-close icon-btn" onClick={()=>setLoginOpen(false)}><X/></button><div className="setting-icon"><LockKeyhole/></div><h2>{t.login}</h2><p className="muted">{t.loginNote}</p><label>{t.email}</label><input type="email" value={email} onChange={e=>setEmail(e.target.value)}/><label>{t.password}</label><input type="password" value={password} onChange={e=>setPassword(e.target.value)}/>{authMessage&&<p className="auth-message">{authMessage}</p>}<div className="modal-actions"><button className="secondary" onClick={signIn}>{t.signIn}</button><button className="primary" onClick={signUp}>{t.signUp}</button></div></div></div>}
  </div>;
}

function HomeIcon({size=18}) { return <Sun size={size}/>; }

export default App;
