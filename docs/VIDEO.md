# سيناريو الفيديو (أقل من ٣ دقايق)

> التسجيل: شاشة موبايل (أو Chrome DevTools بمقاس موبايل) + صوتك. الأفضل يكون الكلام بالإنجليزي، أو بالعربي مع ترجمة إنجليزي (subtitles)، لأن المحكّمين دوليين.
> جهّز قبل التسجيل: جمعية demo من `scripts/seed-demo.ts`، وجمعية جديدة فاضية فيها ٣ أعضاء عشان تسجّل القرعة لايف، و٣ نوافذ browser (منظّم وعضوين).

| الوقت | اللي على الشاشة | الكلام (Narration) |
|---|---|---|
| 0:00–0:25 | صورة لكراسة جمعية أو شات واتساب مليان "دفعت؟" | "In Egypt, millions of people save through a *gam3eya*: everyone pays monthly, one person takes the pot each month. It runs on a notebook and trust, and trust breaks: who paid, and why does the organizer's sister always go first?" |
| 0:25–0:50 | إنشاء جمعية ← رابط الدعوة ← زرار واتساب ← عضو يفتح الرابط وينضم | "Gam3eyti is an Arabic-first app that organizes the circle. Create it, share the invite on WhatsApp, and members join with a verified email." |
| 0:50–1:30 | كارت "بصمة القرعة اتعلنت" ← المنظّم يضغط القرعة ← عضو يفتح "تحقق من القرعة" وتظهر العلامات الخضرا | "The payout order is where the fights start. On day one the server commits to a secret, and every member's phone adds its own random number. At draw time the secret is revealed, and any member's browser re-computes the order and checks that it matches. Not the organizer, not even us, can pick who gets paid first." **(لحظة الـ aha: ركّز هنا)** |
| 1:30–2:10 | عضو يصوّر الإيصال ويضغط "دفعت" ← المنظّم يشوف الإيصال ويأكد ← نسبة التحصيل تزيد ← صفحة السجل وعليها "السجل سليم" | "Members claim a payment with a receipt photo; the organizer confirms. Every step goes into an append-only, hash-chained ledger that your browser verifies." |
| 2:10–2:40 | لقطة من `migrations/` وسكريبت الـ RLS (65 passed) وأمر تثبيت الـ skill | "It's built on AWS Amplify Gen 3 with managed Postgres. All authorization is Row-Level Security in the database, tested as real users. I built it with Claude Code and the AWS Amplify skill." |
| 2:40–3:00 | الـ dashboard بتاع الـ demo + اللوجو | "Millions of gam3eyas, near-zero running cost, and trust that comes from math instead of someone's word. Gam3eyti." |

## تذكير
- الفيديو لازم يبقى **أقل من ٣ دقايق**.
- متعرضش إيميلات أو كلمات سر حقيقية على الشاشة. استخدم حسابات الـ demo بس.
