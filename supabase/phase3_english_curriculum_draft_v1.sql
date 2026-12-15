-- Walk with LORD | Phase 3 | English curriculum draft v1
-- Inserts English lesson content as DRAFT only. Does not publish any lesson.
-- Scripture quotations are intentionally not duplicated here; the Bible Reader should load exact WEBU/IRVHIN verse text.
begin;
insert into public.learning_lesson_content
  (lesson_id, language_code, title, short_description, body_json, reflection_questions, optional_prayer, status)
select id, 'en',
  'Who Is God?',
  'Begin with the central question of the Christian faith: who God is and what Scripture reveals about his character.',
  '{"sections": [{"heading": "Begin with the question", "body": "Christianity begins with God, not with a list of rules. The Bible presents God as the Creator and sustainer of all things. He is not a part of creation and is not limited by time or place. Scripture describes God as eternal, wise, powerful, faithful, just and loving."}, {"heading": "What can we know about God?", "body": "The Bible invites people to know God while also recognising that no human explanation can contain everything about him. Psalm 90 points to God''s eternity. Isaiah 40 emphasises his unmatched wisdom and power. These passages are meant to lead to trust and humility, not to the idea that we can fully explain God."}, {"heading": "God''s character and our response", "body": "God''s holiness means he is wholly good and set apart from evil. His love is not indifference to wrongdoing; his justice and mercy belong together in the biblical story. A growing understanding of God can shape worship, gratitude, honesty, compassion and trust."}, {"heading": "A question to carry with you", "body": "Rather than trying to answer every question at once, begin by reading the suggested passages slowly. Notice what each passage says about God, what it does not say, and what response it invites."}]}'::jsonb,
  '["Which description of God in these passages stands out to you, and why?", "What is the difference between knowing facts about God and growing in a relationship with God?", "What question about God would you like to explore next?"]'::jsonb,
  'God, help me approach Scripture with humility and an open heart. Help me understand what it teaches about you and shape my life through truth, wisdom and love. Amen.',
  'draft'
from public.learning_lessons
where slug = 'who-is-god'
on conflict (lesson_id, language_code) do update set
  title = excluded.title,
  short_description = excluded.short_description,
  body_json = excluded.body_json,
  reflection_questions = excluded.reflection_questions,
  optional_prayer = excluded.optional_prayer,
  status = 'draft',
  reviewed_by = null,
  reviewed_at = null;

insert into public.learning_lesson_content
  (lesson_id, language_code, title, short_description, body_json, reflection_questions, optional_prayer, status)
select id, 'en',
  'Understanding Creation',
  'Explore the Bible''s opening account of creation and what it teaches about God, the world and human dignity.',
  '{"sections": [{"heading": "The Bible''s opening story", "body": "Genesis begins by presenting God as the source of the heavens and the earth. Creation is described as intentional and ordered. The opening chapter repeatedly presents creation as something God sees as good. The passage establishes that the world is not ultimate or self-created in the biblical account; it depends on its Creator."}, {"heading": "Human dignity and responsibility", "body": "Genesis describes human beings as made in God''s image. Christians have understood this as a foundation for human dignity and for responsibility toward other people and the created world. People are not described as disposable or valuable only because of their achievements."}, {"heading": "Reading the passage carefully", "body": "Genesis 1 is a theological text that tells readers who creation belongs to and how it relates to God. Christians hold different views about how to understand the chapter''s literary structure and its relationship to scientific accounts. This lesson focuses on the passage''s clear theological themes rather than claiming to settle every scientific or interpretive question."}, {"heading": "A response of care", "body": "If creation belongs to God, gratitude and responsible care matter. The passage can prompt respect for human life, care for neighbours and thoughtful stewardship of the world."}]}'::jsonb,
  '["What does the repeated description of creation as good communicate?", "How might the idea that every person bears God''s image change the way you treat others?", "Name one practical way to care for the world or another person this week."]'::jsonb,
  'Creator God, thank you for the world and for the dignity of every person. Teach me gratitude, responsibility and care for what you have made. Amen.',
  'draft'
from public.learning_lessons
where slug = 'understanding-creation'
on conflict (lesson_id, language_code) do update set
  title = excluded.title,
  short_description = excluded.short_description,
  body_json = excluded.body_json,
  reflection_questions = excluded.reflection_questions,
  optional_prayer = excluded.optional_prayer,
  status = 'draft',
  reviewed_by = null,
  reviewed_at = null;

insert into public.learning_lesson_content
  (lesson_id, language_code, title, short_description, body_json, reflection_questions, optional_prayer, status)
select id, 'en',
  'What Is the Bible?',
  'Learn how the Bible is organised, why Christians read it and how to approach it responsibly.',
  '{"sections": [{"heading": "A library of writings", "body": "The Bible is a collection of writings formed across many generations and literary settings. It contains different kinds of writing, including history, poetry, wisdom, prophecy, Gospel accounts, letters and apocalyptic literature. Christians receive the Old Testament and New Testament as Scripture, while traditions differ in the exact contents of the Old Testament canon."}, {"heading": "The two testaments", "body": "The Old Testament tells of creation, Israel, covenant, law, worship, wisdom and the prophets. The New Testament centres on Jesus Christ and the beginnings of the Christian movement, including the Gospels, Acts, letters and Revelation. Reading a passage in its book and wider context helps prevent misunderstanding."}, {"heading": "Why Christians read it", "body": "Second Timothy 3 describes Scripture as useful for teaching, correction and training in righteousness. Christians read the Bible to learn God''s story, understand the life and teaching of Jesus, grow in wisdom and shape their lives. Reading is more than collecting isolated sentences; it involves attention, context and reflection."}, {"heading": "A simple reading method", "body": "Start by asking: Who is speaking? To whom? What is happening? What kind of writing is this? What does the passage say in its context? What response might be appropriate? Compare related passages carefully and avoid building a major belief on a phrase taken out of context."}]}'::jsonb,
  '["Which part of the Bible have you read before, if any?", "Why is it important to understand the context of a verse?", "What book or Bible story would you like to read first?"]'::jsonb,
  'God, guide me as I read the Bible. Give me patience to understand its context, wisdom to recognise its message and courage to live out what is true. Amen.',
  'draft'
from public.learning_lessons
where slug = 'what-is-the-bible'
on conflict (lesson_id, language_code) do update set
  title = excluded.title,
  short_description = excluded.short_description,
  body_json = excluded.body_json,
  reflection_questions = excluded.reflection_questions,
  optional_prayer = excluded.optional_prayer,
  status = 'draft',
  reviewed_by = null,
  reviewed_at = null;

insert into public.learning_lesson_content
  (lesson_id, language_code, title, short_description, body_json, reflection_questions, optional_prayer, status)
select id, 'en',
  'Who Is Jesus Christ?',
  'Explore how the New Testament presents Jesus and why he is at the centre of Christian faith.',
  '{"sections": [{"heading": "Jesus at the centre", "body": "The New Testament presents Jesus of Nazareth as the Christ, the promised Messiah, and the Son of God. The opening of John''s Gospel describes the Word and connects the Word with Jesus. Christian belief about Jesus is grounded in the witness of the Gospels and the wider New Testament."}, {"heading": "Jesus'' life and ministry", "body": "The Gospels describe Jesus teaching about God''s kingdom, welcoming people, healing, confronting hypocrisy and showing compassion. His actions and words belong together. To understand Jesus, read the Gospel accounts as complete narratives rather than relying only on isolated sayings."}, {"heading": "What Christians mean by Lord and Christ", "body": "Christ is a title meaning Messiah or Anointed One. Christians confess Jesus as Lord and understand his identity in relation to God in a unique way. Different Christian traditions explain some theological details with different language, but the central place of Jesus is shared across historic Christianity."}, {"heading": "Read and observe", "body": "John 1 and Colossians 1 are substantial passages about Jesus'' identity and significance. Read them slowly. Notice the claims each passage makes, how they connect Jesus with creation and reconciliation, and what response they invite."}]}'::jsonb,
  '["What do the suggested passages say about Jesus'' identity?", "Which part of Jesus'' teaching or actions would you like to understand better?", "What questions do you have about the titles Christ, Son of God or Lord?"]'::jsonb,
  'Jesus, help me understand who you are through the witness of Scripture. Teach me to listen carefully to your words and to follow the way of love, truth and compassion. Amen.',
  'draft'
from public.learning_lessons
where slug = 'who-is-jesus-christ'
on conflict (lesson_id, language_code) do update set
  title = excluded.title,
  short_description = excluded.short_description,
  body_json = excluded.body_json,
  reflection_questions = excluded.reflection_questions,
  optional_prayer = excluded.optional_prayer,
  status = 'draft',
  reviewed_by = null,
  reviewed_at = null;

insert into public.learning_lesson_content
  (lesson_id, language_code, title, short_description, body_json, reflection_questions, optional_prayer, status)
select id, 'en',
  'Why Did Jesus Come?',
  'Study the New Testament''s explanation of Jesus'' mission, including seeking the lost and serving others.',
  '{"sections": [{"heading": "The mission of Jesus", "body": "The Gospels describe Jesus announcing God''s kingdom and calling people to turn toward God. His ministry brought teaching, healing, welcome and a challenge to injustice and hypocrisy. Jesus'' mission was not simply to become a respected teacher; the New Testament connects his life with God''s saving work."}, {"heading": "Seeking and restoring", "body": "In Luke 19, the encounter with Zacchaeus illustrates Jesus'' concern for someone rejected by others and the change that follows the encounter. The story connects receiving Jesus with repentance expressed in practical action. It should not be reduced to a promise of instant perfection."}, {"heading": "The way of service", "body": "Mark 10 places Jesus'' teaching about greatness in the context of service. In the passage, leadership is contrasted with domination. Jesus presents service as central to the life of his followers."}, {"heading": "A response today", "body": "These passages invite readers to consider whom they overlook, how they use influence and whether their faith is reflected in actions. Christian service is not a way to earn God''s love; it is a response shaped by the example and teaching of Jesus."}]}'::jsonb,
  '["What do the stories show about the people Jesus chose to notice?", "How does Jesus redefine greatness in Mark 10?", "What would serving someone look like in your everyday life?"]'::jsonb,
  'Jesus, help me understand your mission and follow your example. Open my eyes to people who are overlooked and teach me to serve with humility and compassion. Amen.',
  'draft'
from public.learning_lessons
where slug = 'why-jesus-came'
on conflict (lesson_id, language_code) do update set
  title = excluded.title,
  short_description = excluded.short_description,
  body_json = excluded.body_json,
  reflection_questions = excluded.reflection_questions,
  optional_prayer = excluded.optional_prayer,
  status = 'draft',
  reviewed_by = null,
  reviewed_at = null;

insert into public.learning_lesson_content
  (lesson_id, language_code, title, short_description, body_json, reflection_questions, optional_prayer, status)
select id, 'en',
  'Understanding Sin',
  'Understand how the Bible describes sin, human brokenness and the need for grace without reducing people to their failures.',
  '{"sections": [{"heading": "What the Bible means by sin", "body": "In Scripture, sin includes actions, attitudes and patterns that turn people away from God and harm others. It is more than making a small mistake or breaking an arbitrary rule. Biblical writers describe sin as a rupture in our relationship with God, neighbour and the good purposes for which people were made."}, {"heading": "The human condition", "body": "Romans 3 belongs to Paul''s wider argument that all people stand in need of God''s grace. It should not be used to label one group as uniquely sinful or to excuse injustice. The passage levels human pride and points toward God''s gracious action."}, {"heading": "Responsibility and hope", "body": "Taking sin seriously means being honest about harm, accepting responsibility and seeking change. It does not mean that a person is beyond hope or that others should use shame to control them. The Bible''s teaching about sin is held together with its teaching about mercy, repentance and restoration."}, {"heading": "A truthful response", "body": "When reflecting on sin, ask what needs to be confessed, repaired or changed. Where another person has been harmed, spiritual language should not replace accountability, safety or practical steps toward justice."}]}'::jsonb,
  '["How is the Bible''s understanding of sin broader than simply making a mistake?", "Why should teaching about sin be held together with grace and hope?", "Is there a relationship or habit where honesty, repair or change may be needed?"]'::jsonb,
  'Merciful God, help me be honest about the ways I cause harm or turn away from what is good. Give me courage to take responsibility, seek forgiveness and make meaningful changes. Amen.',
  'draft'
from public.learning_lessons
where slug = 'understanding-sin'
on conflict (lesson_id, language_code) do update set
  title = excluded.title,
  short_description = excluded.short_description,
  body_json = excluded.body_json,
  reflection_questions = excluded.reflection_questions,
  optional_prayer = excluded.optional_prayer,
  status = 'draft',
  reviewed_by = null,
  reviewed_at = null;

insert into public.learning_lesson_content
  (lesson_id, language_code, title, short_description, body_json, reflection_questions, optional_prayer, status)
select id, 'en',
  'Understanding Salvation',
  'Explore salvation as God''s gracious work and consider the place of faith, grace and a changed life.',
  '{"sections": [{"heading": "What salvation means", "body": "In Christian Scripture, salvation is God''s work of rescuing and restoring people. The New Testament connects it with forgiveness, reconciliation with God, new life and hope. It is not presented as a prize that people can purchase or earn through status."}, {"heading": "Grace and faith", "body": "Ephesians 2:1–10 places salvation within God''s grace and describes good works as part of the life that follows. The passage resists boasting: salvation is not a personal achievement. Christian traditions discuss the relationship between faith, grace, works and perseverance in different ways, so this passage should be read alongside the wider New Testament."}, {"heading": "A changed life", "body": "Grace does not mean that actions do not matter. The passage moves from God''s gift to a life shaped for good works. Good actions are not a payment that obligates God; they are a response to grace and a sign of a life being reshaped."}, {"heading": "Read the wider story", "body": "John 3:16–17 is often read as a concise expression of God''s love and the purpose of sending the Son. Read both verses together and notice the emphasis on God''s initiative and the purpose of saving rather than condemning."}]}'::jsonb,
  '["What does it mean that salvation is described as a gift of grace?", "How does Ephesians connect grace with a life of good works?", "What questions do you still have about faith, grace or salvation?"]'::jsonb,
  'God of grace, thank you for the hope offered through Jesus. Help me receive your grace with humility and let it shape the way I live, serve and treat others. Amen.',
  'draft'
from public.learning_lessons
where slug = 'understanding-salvation'
on conflict (lesson_id, language_code) do update set
  title = excluded.title,
  short_description = excluded.short_description,
  body_json = excluded.body_json,
  reflection_questions = excluded.reflection_questions,
  optional_prayer = excluded.optional_prayer,
  status = 'draft',
  reviewed_by = null,
  reviewed_at = null;

insert into public.learning_lesson_content
  (lesson_id, language_code, title, short_description, body_json, reflection_questions, optional_prayer, status)
select id, 'en',
  'The Death and Resurrection of Jesus',
  'Explore why Jesus'' death and resurrection are central to Christian faith and how the earliest Christians proclaimed them.',
  '{"sections": [{"heading": "The heart of the Christian message", "body": "The New Testament presents Jesus'' death and resurrection as central to the Gospel. In 1 Corinthians 15, Paul reminds the church of the message he received and passed on, and connects it with the witness of those who encountered the risen Jesus."}, {"heading": "The meaning of the cross", "body": "Christian traditions use several complementary ways to explain the meaning of Jesus'' death, including sacrifice, reconciliation, victory over evil and the revelation of God''s self-giving love. This lesson does not reduce the cross to only one explanation. Read the passage and consider how the wider New Testament speaks about it."}, {"heading": "The resurrection and Christian hope", "body": "The resurrection is not treated in the New Testament as merely a symbol that good ideas survive. It is proclaimed as God''s act in raising Jesus and as the foundation of Christian hope. Christians differ in how they explain some details, but the resurrection is central to historic Christian confession."}, {"heading": "Living in the light of hope", "body": "The resurrection gives Christians a reason for hope, courage and faithful service. It does not promise that followers will never experience grief or hardship. Instead, it frames suffering and death within the hope of God''s renewing work."}]}'::jsonb,
  '["Why does Paul treat the resurrection as central to the Christian message?", "What different themes do Christians use to explain the cross?", "How might resurrection hope shape the way someone faces hardship?"]'::jsonb,
  'God of hope, help me understand the significance of Jesus'' death and resurrection. Give me faith, courage and compassion as I learn to live in the hope of the Gospel. Amen.',
  'draft'
from public.learning_lessons
where slug = 'death-and-resurrection-of-jesus'
on conflict (lesson_id, language_code) do update set
  title = excluded.title,
  short_description = excluded.short_description,
  body_json = excluded.body_json,
  reflection_questions = excluded.reflection_questions,
  optional_prayer = excluded.optional_prayer,
  status = 'draft',
  reviewed_by = null,
  reviewed_at = null;

insert into public.learning_lesson_content
  (lesson_id, language_code, title, short_description, body_json, reflection_questions, optional_prayer, status)
select id, 'en',
  'Faith, Repentance and Forgiveness',
  'Explore how trust in God, turning toward what is right and receiving forgiveness belong together in Christian life.',
  '{"sections": [{"heading": "Faith as trust", "body": "In the Bible, faith is more than agreeing with an idea. It includes trust, loyalty and a willingness to respond to God. Faith can grow through questions and learning; honest questions do not have to be hidden."}, {"heading": "Repentance as turning", "body": "Repentance involves a change of direction: recognising wrongdoing and turning toward God and a different way of life. It is not merely feeling bad. Where harm has been done, repentance includes taking responsibility and making repair where possible and safe."}, {"heading": "Forgiveness and the parable of the lost son", "body": "Luke 15:11–32 is commonly called the parable of the prodigal son, though it also highlights the father and the older brother. The story explores lostness, welcome, resentment and restoration. It invites readers to consider both the joy of restoration and the difficulty of receiving it."}, {"heading": "Forgiveness does not erase boundaries", "body": "Forgiveness should not be used to pressure someone to remain in an unsafe situation, conceal abuse or abandon justice. Reconciliation requires truth, safety and accountability; it may not always be possible. Christian teaching about forgiveness should never be used to silence someone who has been harmed."}]}'::jsonb,
  '["How would you explain the difference between regret and repentance?", "What do the father and the older brother reveal in Luke 15?", "Why are forgiveness, reconciliation and safety not always the same thing?"]'::jsonb,
  'God, help me trust you, turn away from what causes harm and receive mercy with humility. Give me wisdom to forgive without denying truth, justice or safety. Amen.',
  'draft'
from public.learning_lessons
where slug = 'faith-repentance-and-forgiveness'
on conflict (lesson_id, language_code) do update set
  title = excluded.title,
  short_description = excluded.short_description,
  body_json = excluded.body_json,
  reflection_questions = excluded.reflection_questions,
  optional_prayer = excluded.optional_prayer,
  status = 'draft',
  reviewed_by = null,
  reviewed_at = null;

insert into public.learning_lesson_content
  (lesson_id, language_code, title, short_description, body_json, reflection_questions, optional_prayer, status)
select id, 'en',
  'The Holy Spirit and Prayer',
  'Meet the New Testament''s teaching about the Holy Spirit and learn simple, honest ways to pray.',
  '{"sections": [{"heading": "Who is the Holy Spirit?", "body": "Christian Scripture speaks of the Holy Spirit as God''s Spirit at work in creation, in the life of Jesus'' followers and in the church. Christians understand the Holy Spirit within the doctrine of the Trinity: one God, Father, Son and Holy Spirit. This is a central Christian belief, though traditions may explain its theological language in different ways."}, {"heading": "The Spirit and the church", "body": "Acts 2 describes the coming of the Holy Spirit at Pentecost and the beginning of a public witness by Jesus'' followers. Read the chapter in context: it describes a particular event in the early church and should not be used to claim that every believer must have an identical experience."}, {"heading": "What is prayer?", "body": "Prayer is communication with God that can include praise, thanksgiving, confession, asking for help, lament and silence. Luke 11 records Jesus teaching his disciples how to pray. Prayer is not a technique for controlling God or guaranteeing a particular outcome."}, {"heading": "A simple pattern for prayer", "body": "You may begin by addressing God, expressing gratitude, speaking honestly about what is difficult, asking for wisdom and help, and taking time to listen and reflect. There is no need to use impressive words. If you are unsure what to say, begin honestly and simply."}]}'::jsonb,
  '["What stands out to you in the account of Pentecost in Acts 2?", "What different kinds of prayer are described in this lesson?", "What would help you make a small, sustainable space for prayer?"]'::jsonb,
  'God, thank you for inviting me to know you. Help me understand the work of the Holy Spirit, teach me to pray honestly and guide me toward a life marked by love, wisdom and service. Amen.',
  'draft'
from public.learning_lessons
where slug = 'the-holy-spirit-and-prayer'
on conflict (lesson_id, language_code) do update set
  title = excluded.title,
  short_description = excluded.short_description,
  body_json = excluded.body_json,
  reflection_questions = excluded.reflection_questions,
  optional_prayer = excluded.optional_prayer,
  status = 'draft',
  reviewed_by = null,
  reviewed_at = null;

-- Verify all ten English lesson drafts were inserted.
select l.slug, c.title, c.status, jsonb_array_length(c.body_json->'sections') as sections,
       jsonb_array_length(c.reflection_questions) as reflection_questions
from public.learning_lessons l
join public.learning_lesson_content c on c.lesson_id = l.id and c.language_code = 'en'
where l.slug in ('who-is-god','understanding-creation','what-is-the-bible','who-is-jesus-christ','why-jesus-came','understanding-sin','understanding-salvation','death-and-resurrection-of-jesus','faith-repentance-and-forgiveness','the-holy-spirit-and-prayer')
order by l.slug;
commit;