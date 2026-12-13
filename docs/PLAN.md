# خطة بناء "جمعيتي" (Gam3eyti) لهاكاثون AWS Amplify Your Ideas

> الملف ده موجّه لـ Claude Code عشان يبدأ البناء. اقرأه كله قبل ما تكتب أي كود.

---

## ١. معلومات المسابقة

| البند | التفاصيل |
|---|---|
| الاسم | **Amplify Your Ideas** (AWS Builder Center) |
| الرابط | https://builder.aws.com/build/hackathons/f6996585-e410-3e91-911c-cffaf779e7ae/amplify-your-ideas |
| الشروط الرسمية | نفس الرابط، تبويب `?tab=rules` |
| المسار (Category) | `#daily-life-enhancement` |
| آخر معاد للتسليم | 15 يناير 2027، 11:59 PM PST، يعني **الجمعة 16 يناير 2027، 9:59 صباحاً بتوقيت القاهرة** |
| الجوايز | لكل فئة: البطل ياخد $15,000 كاش و$5,000 AWS credits، والوصيف ياخد $5,000 كاش و$5,000 credits |

### الأهلية
- لازم يكون عندك 18 سنة أو أكتر، وprofile على builder.aws.com.
- فيه دول مستثناة. **⚠️ قبل ما نبدأ: لازم نتأكد من تبويب Rules إن مصر مش من ضمنها.**

### شروط التسليم (الـ ٨ كلهم إلزاميين)
1. **Agent Toolkit:** دليل إن الـ Amplify skill اتثبت في `AWS Agent Toolkit` واتستخدم في بناء الـ app.
2. **Amplify deployment:** الـ app معمول له deploy على AWS Amplify وشغال على الـ **free tier**.
3. **Live app:** رابط public يفضل شغال طول فترة التحكيم. أي app مش live مش هيدخل التحكيم.
4. **GitHub repo:** فيه الكود وملف `README`.
5. **Demo video:** أقل من 3 دقايق.
6. **Article:** 500 كلمة أو أكتر، وتغطي: نظرة عامة على البناء، وليه مهم والمشكلة اللي بيحلها، ولحظة "aha"، ونصيحة أو مصدر مفيد للمجتمع، واللي اتعلمناه وكنا هنغيّره، و**تكلفة تشغيل الـ app**.
7. **Category tag:** تاج واحد بس، وهو `#daily-life-enhancement`.
8. **Original work:** الشغل أصلي ومتنشرش قبل كده.

### التحكيم
- **Gate 1:** تقييم بالـ AI والبشر، ويطلع منه أحسن 100 (أسبوع 18 يناير).
- **Gate 2:** خبراء AWS يختاروا 50 (أسبوع 25 يناير).
- **التعديلات:** المتأهلين ياخدوا feedback وأسبوع للتحسين (أسبوع 1 فبراير).
- **Gate 3:** يتختار 10 فايزين، اتنين من كل فئة (أسبوع 8 فبراير). النتايج بتتعلن أسبوع 22 فبراير.
- **معايير التقييم (كل واحد 25%):**
  - Technical innovation & originality
  - Craft & execution
  - Usefulness & impact
  - Creativity & storytelling

---

## ٢. الفكرة

### المشكلة
"الجمعية" نظام ادخار شائع في مصر والمنطقة: مجموعة ناس كل واحد يدفع مبلغ ثابت كل شهر، وكل شهر واحد منهم ياخد المبلغ كله بالدور. المشكلة إن إدارتها كلها ورق وواتساب، وده بيعمل مشاكل:
- محدش متأكد مين دفع ومين لأ.
- ترتيب القبض بيعمل خناقات، وفيه شك في العدالة.
- المنظّم بيتعب في المتابعة والتذكير.
- لما حد يحتاج يبدّل دوره مع حد تاني، مفيش سجل واضح للتبديل.

### الحل
web app عربي (RTL) اسمه **جمعيتي**. وظيفته تنظيم وتسجيل الجمعية بس، و**الفلوس الحقيقية مش بتعدّي من خلاله** (Tracking only).

### المستخدمين
- **المنظّم (Organizer):** يعمل الجمعية، ويعزم الأعضاء، ويأكد إن الدفع وصل.
- **العضو (Member):** يشوف دوره، ويسجّل إنه دفع ويرفع صورة الإيصال، ويطلب يبدّل دوره.

---

## ٣. نطاق الـ MVP

### لازم يكون موجود (Must have)
1. **التسجيل والدخول:** بالإيميل، ومعاه email verification.
2. **إنشاء جمعية:** الاسم، والمبلغ الشهري بالجنيه المصري، وعدد الأعضاء، وتاريخ البداية، والتكرار (شهري كـ default).
3. **دعوة الأعضاء:** رابط دعوة فريد، وزرار "ابعت على واتساب" يفتح `wa.me` برسالة جاهزة. مش محتاجين WhatsApp API.
4. **قرعة الترتيب العادلة (الميزة الأساسية ⭐):**
   - المنظّم يضغط "اعمل القرعة" لما كل الأعضاء ينضموا.
   - الترتيب بيطلع عشوائي، لكن **يقدر أي حد يتحقق منه**: بنسجّل الـ seed والـ timestamp، وأي عضو يقدر يعيد الحساب ويتأكد إن محدش لعب في النتيجة.
   - بعد القرعة الترتيب بيتقفل ومحدش يقدر يعدّله، إلا عن طريق طلب تبديل الأدوار.
5. **لوحة الشهر الحالي:** مين بيقبض الشهر ده، ومين دفع ومين لسه، ونسبة التحصيل.
6. **تسجيل الدفع:** العضو يضغط "دفعت" ويرفع صورة الإيصال (على S3)، والمنظّم يأكد. حالات الدفع: `pending` ثم `claimed` ثم `confirmed`.
7. **تذكير بالواتساب:** زرار عند المنظّم يطلّع رسالة تذكير جاهزة للي متأخرين.
8. **السجل (Ledger):** سجل كامل لكل الدفعات والأحداث، ومينفعش يتمسح (append-only).
9. **عربي بالكامل:** RTL، وأرقام وعملة بتنسيق `ar-EG`.

### لو الوقت سمح (Nice to have)
- طلب تبديل الأدوار بين عضوين، ومحتاج موافقة الاتنين والمنظّم.
- "درجة الالتزام" لكل عضو، محسوبة من دفعاته اللي فاتت.
- تصدير السجل PDF.
- تبديل اللغة لإنجليزي.

### خارج النطاق (مش هنعمله)
- أي تعامل بفلوس حقيقية أو payment gateway.
- تطبيق موبايل native.
- إرسال إشعارات تلقائية بالـ SMS أو بـ WhatsApp API.

---

## ٤. الـ Tech Stack

> **مهم:** لازم نستخدم **Amplify الجديد** (`aws amplifygen3`)، **مش Gen 2 القديم**. اعتمد على الـ Amplify skill في كل الأوامر، ومتخمّنش أوامر من عندك.

| الطبقة | الاختيار |
|---|---|
| Frontend | Next.js (App Router) + TypeScript + Tailwind CSS |
| Hosting | AWS Amplify (الجديد)، free tier |
| Database | Amplify managed PostgreSQL + migrations |
| Auth | Better Auth (المدمج في Amplify backend) + email verification |
| Data API | PostgREST (من Amplify backend) |
| Authorization | Postgres **Row-Level Security** |
| Storage | S3 لصور الإيصالات |
| Validation | Zod |
| Font | خط عربي واضح (مثلاً IBM Plex Sans Arabic أو Cairo) |

### خطوات الإعداد
```bash
# 1. تأكد إن AWS CLI إصداره 2.36.0 أو أحدث
aws --version   # لو أقدم، شغّل: aws update

# 2. ثبّت الـ Amplify skill لـ Claude Code (ده الدليل المطلوب في التسليم)
aws agent-toolkit add-skill --skill-name aws-amplify --agent claude-code
# بعدها اعمل restart لـ Claude Code

# 3. ابدأ المشروع بـ backend كامل، والـ skill هو اللي يحدد الأوامر الدقيقة
aws amplifygen3 local init --type fullstack
```

**⚠️ خد screenshot لكل خطوة من دول واحفظها في `docs/proof/`، لأنها دليل التسليم.**

---

## ٥. نموذج البيانات (Data Model)

```sql
-- المستخدمين: بيديرهم Better Auth، وإحنا بنضيف profile
profiles (
  id uuid pk -> auth user,
  display_name text,
  phone text null,          -- عشان روابط واتساب بس
  created_at timestamptz
)

circles (                   -- الجمعية
  id uuid pk,
  name text,
  monthly_amount numeric(12,2),   -- بالجنيه المصري
  member_count int,
  start_date date,
  frequency text default 'monthly',
  status text,              -- 'forming' | 'active' | 'completed'
  organizer_id uuid -> profiles,
  invite_code text unique,
  draw_commitment text,     -- sha256 للـ server_seed، بيتعلن أول ما الجمعية تتعمل
  draw_server_seed text null, -- بيتكشف وقت القرعة بس
  draw_final_seed text null,  -- الـ seed النهائي اللي اتحسب منه الترتيب
  draw_at timestamptz null,
  created_at timestamptz
)

memberships (
  id uuid pk,
  circle_id uuid -> circles,
  user_id uuid -> profiles,
  role text,                -- 'organizer' | 'member'
  payout_order int null,    -- بيتحدد بعد القرعة
  join_nonce text,          -- 16 byte hex بيولّدها الـ browser بتاع العضو وقت الانضمام، ومتتغيرش
  joined_at timestamptz,
  unique (circle_id, user_id),
  unique (circle_id, payout_order)
)

cycles (                    -- كل شهر
  id uuid pk,
  circle_id uuid -> circles,
  cycle_number int,
  due_date date,
  recipient_membership_id uuid -> memberships
)

payments (
  id uuid pk,
  cycle_id uuid -> cycles,
  membership_id uuid -> memberships,
  status text,              -- 'pending' | 'claimed' | 'confirmed'
  receipt_key text null,    -- S3 key
  claimed_at timestamptz null,
  confirmed_at timestamptz null,
  confirmed_by uuid null
)

circle_secrets (            -- محدش يقدر يقراها خالص (ولا حتى المنظّم)، غير function القرعة
  circle_id uuid pk -> circles,
  server_seed text          -- 32 byte hex، بيتولّد في Postgres وقت إنشاء الجمعية
)

ledger_events (             -- append-only
  id bigserial pk,
  circle_id uuid,
  actor_id uuid,
  event_type text,          -- 'draw_committed' | 'joined' | 'draw' | 'payment_claimed' | 'payment_confirmed' | ...
  payload jsonb,
  created_at timestamptz
)
```

### قواعد الـ RLS (لازم تتطبق وتتعملها tests)
- **circles / cycles / memberships:** محدش يقدر يقراها غير أعضاء الجمعية نفسها.
- **circles:** التعديل للمنظّم بس، وبس طول ما الجمعية في حالة `forming`.
- **payments:** العضو يقدر يغيّر دفعته هو بس من `pending` لـ `claimed`. والتغيير لـ `confirmed` للمنظّم بس.
- **circle_secrets:** ممنوع select وupdate وdelete على أي حد. الوصول ليها بس من خلال function القرعة (`security definer`).
- **memberships:** الانضمام مسموح بس والجمعية `forming` ولسه فيها مكان. والـ `join_nonce` مينفعش يتعدّل بعد الانضمام.
- **ledger_events:** مسموح insert وselect لأعضاء الجمعية. ممنوع update أو delete على أي حد.
- **receipts في S3:** محدش يوصلها غير أعضاء الجمعية.

---

## ٦. خوارزمية القرعة القابلة للتحقق (Commit-Reveal)

### ليه غيّرنا الطريقة القديمة؟
في النسخة الأولى السيرفر كان بيولّد الـ `seed` وقت القرعة. ده كان بيثبت إن الحساب صح، لكنه **ما كانش بيثبت إن محدش اختار الـ seed**. يعني كان ممكن حد يجرّب seeds كتير لحد ما يطلع ترتيب على مزاجه. الطريقة الجديدة بتقفل الباب ده: النتيجة بتعتمد على سر السيرفر **وعلى** مساهمة كل عضو، والسر بيتقفل قبل ما أي حد يعرف مساهمات الأعضاء.

### الخطوات
1. **الالتزام (Commit) وقت إنشاء الجمعية:**
   - Postgres بيولّد `server_seed` عشوائي (32 bytes hex، بـ `gen_random_bytes`) ويحفظه في `circle_secrets` اللي محدش يقدر يقراها.
   - بيتحسب `draw_commitment = sha256("gam3eyti:commit:v1:" + circle_id + ":" + server_seed)` ويتعلن في الجمعية وفي الـ ledger (event `draw_committed`).
2. **مساهمة الأعضاء وقت الانضمام:**
   - الـ browser بتاع كل عضو بيولّد `join_nonce` عشوائي (16 bytes hex) ويبعته مع طلب الانضمام. العضو يقدر يحتفظ بيه عنده.
   - الـ nonce بيتسجّل في الـ ledger مع event `joined`، ومينفعش يتعدّل بعد كده.
3. **القرعة (Reveal):** لما المنظّم يضغط "اعمل القرعة" وكل الأعضاء منضمين، function واحدة (`run_draw`) بتعمل الآتي في transaction واحدة:
   - تقرا الـ `server_seed` وتكشفه في `circles.draw_server_seed`.
   - تحسب الـ seed النهائي:
     ```
     final_seed = sha256(
       "gam3eyti:draw:v1\n" + server_seed + "\n" +
       join("\n", for each membership sorted by id: membership_id + ":" + join_nonce)
     )
     ```
   - لكل عضو تحسب `key = sha256(final_seed + ":" + membership_id)`، وترتّب الأعضاء تصاعدياً حسب الـ key، وده بيبقى `payout_order` (من 1).
   - تحفظ `draw_final_seed` و`draw_at`، وتعمل الـ cycles، وتسجّل event `draw` فيه الترتيب كامل.
4. **التحقق:** صفحة "تحقق من القرعة" بتعيد الحساب كله في الـ browser قدام المستخدم وبتعرض ٣ علامات ✅:
   - إن `sha256(server_seed)` المكشوف بيساوي الـ commitment اللي اتعلن من أول يوم.
   - إن الـ nonce بتاعي موجود في الحساب (العضو بيقارن بالرقم اللي معاه).
   - إن الترتيب المحسوب بيطابق الترتيب المتسجّل.
5. بعد القرعة الـ `payout_order` بيتقفل، ومحدش يقدر يغيّره غير عن طريق طلب تبديل معتمد.

### الضمانات وحدودها (نكون صريحين فيها في المقالة)
- **المنظّم** ما يقدرش يتحكم في الترتيب، لأنه مش شايف الـ `server_seed` ومش متحكم في nonces الأعضاء.
- **السيرفر** ما يقدرش يغيّر الـ seed بعد ما الأعضاء ينضموا، لأن الـ commitment متعلن من الأول.
- **عضو لوحده** ما يقدرش يختار nonce يفيده، لأنه مش عارف الـ `server_seed`.
- **الحد:** لو مشغّل السيرفر اتفق مع آخر عضو بينضم، يقدروا نظرياً يأثروا في النتيجة. ده مقبول لـ MVP، والتحسين المستقبلي هو إضافة مصدر عشوائية عام زي `drand` بعد آخر انضمام.

### الكود
المنطق كله في `lib/draw/draw.ts`، ومكتوب بـ Web Crypto عشان نفس الكود يشتغل في السيرفر وفي الـ browser. والـ SQL function لازم يطلع نفس النتيجة بالظبط، وده هيتغطّى بـ test بيقارن الاتنين على test vectors ثابتة.

> دي اللحظة اللي هنركز عليها في الفيديو وفي المقالة كلحظة الـ "aha": الثقة في الجمعية بقت بالرياضيات، مش بالكلام. **حتى إحنا كمطوّرين مش قادرين نلعب في الترتيب.**

---

## ٧. الصفحات

| المسار | الوظيفة |
|---|---|
| `/` | صفحة تعريفية بتشرح الفكرة + زرار "ابدأ جمعية" |
| `/sign-in` ، `/sign-up` | الدخول والتسجيل |
| `/circles` | جمعياتي |
| `/circles/new` | إنشاء جمعية |
| `/join/[inviteCode]` | الانضمام برابط الدعوة |
| `/circles/[id]` | لوحة الشهر الحالي |
| `/circles/[id]/schedule` | ترتيب القبض كامل |
| `/circles/[id]/ledger` | السجل |
| `/circles/[id]/verify-draw` | التحقق من القرعة |

---

## ٨. الجدول الزمني (من 14 ديسمبر لـ 15 يناير)

### الأسبوع الأول (14–20 ديسمبر): الأساس
- [ ] التأكد إن مصر مسموح لها تشارك.
- [x] الإعداد: تثبيت الـ skill، وتجهيز المشروع، وأخد screenshots للدليل.
- [x] Auth + profiles.
- [x] الـ schema والـ migrations والـ RLS، ومعاها tests للـ RLS.
- [ ] أول deploy على preview لأي صفحة بسيطة، عشان نتأكد إن الـ pipeline شغال.

### الأسبوع التاني (21–27 ديسمبر): الميزات الأساسية
- [x] إنشاء جمعية + دعوة + انضمام.
- [x] القرعة القابلة للتحقق + صفحة التحقق.
- [x] إنشاء الـ cycles أوتوماتيك بعد القرعة.

### الأسبوع التالت (28 ديسمبر – 3 يناير): الدفع والسجل
- [x] تسجيل الدفع + رفع الإيصال (في Postgres بدل S3، شوف تحت) + تأكيد المنظّم.
- [x] لوحة الشهر الحالي.
- [x] السجل.
- [x] روابط واتساب للدعوة والتذكير.

### الأسبوع الرابع (4–10 يناير): التشطيب
- [x] تحسين الـ UI والـ RTL، وتجربته على الموبايل.
- [x] بيانات demo جاهزة (seed data) لجمعية فيها 6 أعضاء.
- [ ] Deploy على production + اختبار كامل من حسابين مختلفين.
- [x] Nice-to-have واحدة لو فيه وقت (الأفضلية لتبديل الأدوار).

### الأيام الأخيرة (11–15 يناير): التسليم
- [x] كتابة `README` كامل.
- [ ] تسجيل الفيديو (أقل من 3 دقايق): السيناريو جاهز في `docs/VIDEO.md`.
- [x] كتابة المقالة (500 كلمة أو أكتر): مسودة في `docs/ARTICLE.md`، ناقصها الروابط والتكلفة.
- [ ] حساب تكلفة التشغيل الفعلية.
- [ ] التسليم **قبل 14 يناير** كهامش أمان.
- [ ] التأكد إن الـ app فاضل live لحد آخر فبراير.

### الحالة (13 ديسمبر 2026)
اتعمل كل الشغل اللي مش محتاج حساب AWS، واتختبر محلياً على الـ local stack:
- `npm test`: اختبارات القرعة (9 tests).
- `npm run check:rls`: ‏65 check كـ 5 مستخدمين حقيقيين عن طريق الـ Data API.
- `scripts/e2e.ts`: قصة كاملة بـ 3 browsers (إنشاء، دعوة، قرعة، دفع، تأكيد، تبديل أدوار).
- `scripts/seed-demo.ts`: جمعية demo فيها 6 أعضاء.

اللي فاضل محتاج قرار أو حساب صاحب المشروع: التسجيل في المسابقة، وأول deploy على preview ثم production، وحساب التكلفة، والفيديو، والتسليم.

### تغييرات عن الخطة الأصلية
- **الإيصالات في Postgres مش S3:** الـ Gen 3 مفيهوش أوامر لإنشاء storage جديد (بس integration مع bucket موجود). الصورة بتتضغط في الـ browser لحوالي 300KB، وبتتحمى بنفس الـ RLS بتاعة الدفعات.
- **السجل بيتكتب بس من functions:** مفيش insert مباشر من الـ client، وكل صف فيه hash للصف اللي قبله (hash chain)، والـ browser بيتحقق من السلسلة.
- **التحقق من القرعة بعد التبديل:** المقارنة بتبقى مع الترتيب اللي القرعة كتبته في السجل، وكل تبديل بيظهر كحدث لوحده.
- **درجة الالتزام** اتعملت كمان (Nice to have تانية).
- **الـ keep-alive:** الخطة المجانية بتوقف الـ backend بعد 7 أيام من غير استخدام، فيه GitHub Action بيعمل ping كل يومين (`.github/workflows/keepalive.yml`). ده تخفيف مش ضمان.

---

## ٩. محتوى التسليم

### محتوى الـ README
- الفكرة والمشكلة في سطرين.
- رابط الـ app live.
- قسم **"Built with the Amplify skill"**: فيه أمر التثبيت والـ screenshots من `docs/proof/`.
- الـ Architecture.
- إزاي تشغّل المشروع محلياً.
- شرح القرعة القابلة للتحقق.
- تكلفة التشغيل.

### خطة الفيديو (أقل من 3 دقايق)
| الوقت | المحتوى |
|---|---|
| 0:00–0:25 | المشكلة: قصة حقيقية عن خناقة جمعية أو دفعة ضاعت |
| 0:25–0:50 | إنشاء جمعية ودعوة الأعضاء على واتساب |
| 0:50–1:30 | القرعة + صفحة التحقق (لحظة الـ "aha") |
| 1:30–2:10 | عضو يسجّل دفعه بصورة الإيصال، والمنظّم يأكد، والسجل يتحدث |
| 2:10–2:40 | Amplify + الـ skill + الـ RLS بشكل مختصر |
| 2:40–3:00 | التأثير: ملايين الجمعيات في المنطقة + التكلفة قريبة من صفر |

### هيكل المقالة
1. Overview: إيه هو "جمعيتي".
2. Why it matters: الجمعية كنظام ادخار شعبي، ومشكلة الثقة فيها.
3. Aha moment: القرعة القابلة للتحقق، أو أد إيه الـ RLS سهّل الأمان.
4. Tip / community resource: نصيحة من التجربة مع الـ Amplify skill وClaude Code.
5. What I learned & would change.
6. Running cost: الأرقام الحقيقية على الـ free tier.

---

## ١٠. تعليمات لـ Claude Code

1. **ابدأ بالتأكد إن الـ Amplify skill متثبت ومتفعّل.** لو مش متثبت، وقّف واطلب مني أثبّته.
2. استخدم **Amplify الجديد (`amplifygen3`) بس**. لو لقيت نفسك بتكتب `defineBackend` أو `amplify/backend.ts`، يبقى انت على Gen 2 القديم. وقّف وارجع للـ skill.
3. خلّي كل حاجة جوه حدود الـ **free tier**.
4. ابني بالترتيب اللي في الجدول الزمني، واعمل commit بعد كل ميزة برسالة واضحة.
5. اكتب tests للـ RLS قبل ما تبني الـ UI.
6. كل النصوص في الـ UI بالعربي، والكود والمتغيرات بالإنجليزي.
7. **اسألني قبل ما تعمل deploy على production.**
8. ماتحطش أي secrets في الـ repo.
