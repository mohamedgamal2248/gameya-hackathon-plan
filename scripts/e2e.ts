/* eslint-disable @typescript-eslint/no-explicit-any -- Playwright is loaded untyped from the machine's global install */
// Browser end-to-end run of the whole story, as three people in three separate browsers.
// Local stack only (reads verification emails from Mailpit). Saves screenshots to docs/screenshots/.
//
//   E2E_PASSWORD="$(openssl rand -base64 18)" node scripts/e2e.ts
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";

const { chromium } = createRequire(import.meta.url)("playwright");
const app = process.env.APP_URL ?? "http://localhost:3000";
const mailpit = process.env.MAILPIT_URL ?? "http://localhost:8025";
const password = process.env.E2E_PASSWORD;
if (!password) throw new Error("set E2E_PASSWORD");
const shots = "docs/screenshots";
mkdirSync(shots, { recursive: true });
const run = Date.now();
const step = (s: string) => console.log(`• ${s}`);

async function verificationLink(email: string): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const list = await (await fetch(`${mailpit}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json();
    const id = list.messages?.[0]?.ID;
    if (id) {
      const msg = await (await fetch(`${mailpit}/api/v1/message/${id}`)).json();
      return String(msg.Text).match(/https?:\/\/\S*verify-email\S*/)![0];
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`no email for ${email}`);
}

const browser = await chromium.launch();
async function person(name: string, tag: string) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "ar-EG", timezoneId: "Africa/Cairo" });
  const page = await context.newPage();
  page.on("pageerror", (e: Error) => console.log(`  [${name} page error]`, e.message));
  page.on("console", (m: any) => m.type() === "error" && console.log(`  [${name} console]`, m.text()));
  return { name, email: `e2e-${tag}-${run}@example.com`, page, context };
}
type Person = Awaited<ReturnType<typeof person>>;

async function signUp(p: Person, startPath: string, phone?: string) {
  const { page } = p;
  await page.goto(`${app}/sign-up?next=${encodeURIComponent(startPath)}`);
  await page.getByLabel("اسمك").fill(p.name);
  await page.getByLabel("الإيميل").fill(p.email);
  await page.getByLabel("كلمة السر").fill(password!);
  await page.getByRole("button", { name: "اعمل الحساب" }).click();
  await page.getByText("فاضل خطوة واحدة").waitFor();
  await page.goto(await verificationLink(p.email));
  await page.waitForLoadState("networkidle");
  if (page.url().includes("/sign-in")) {
    await page.getByLabel("الإيميل").fill(p.email);
    await page.getByLabel("كلمة السر").fill(password!);
    await page.getByRole("button", { name: "دخول" }).click();
  }
  await page.waitForFunction(() => location.pathname === "/onboarding");
  if (phone) await page.getByLabel("رقم الموبايل (اختياري)").fill(phone);
  await page.getByRole("button", { name: "يلا بينا" }).click();
  await page.waitForFunction((path: string) => location.pathname === path, startPath);
}

// A receipt photo to upload, rendered by the browser itself.
async function makeReceipt(path: string) {
  const page = await browser.newPage({ viewport: { width: 420, height: 560 } });
  await page.setContent(`<body style="margin:0;font-family:sans-serif;background:#eee;display:grid;place-items:center;height:100vh">
    <div style="background:#fff;padding:28px;width:300px;box-shadow:0 2px 8px #0002" dir="rtl">
      <h2 style="margin:0 0 8px">إيصال تحويل</h2><p>InstaPay</p><p>المبلغ: ١٬٠٠٠ ج.م</p><p>إلى: المنظّم</p>
      <p style="color:#888">رقم العملية 7741-2209</p></div></body>`);
  await page.screenshot({ path });
  await page.close();
}

const people: Person[] = [];
try {
  const organizer = await person("سارة", "sara");
  const mona = await person("منى", "mona");
  const karim = await person("كريم", "karim");
  people.push(organizer, mona, karim);

  step("landing page");
  await organizer.page.goto(app);
  await organizer.page.screenshot({ path: `${shots}/01-landing.png`, fullPage: true });

  step("organizer signs up and creates a circle");
  await signUp(organizer, "/circles/new", "01001234567");
  await organizer.page.getByLabel("اسم الجمعية").fill("جمعية العيلة");
  await organizer.page.getByLabel("عدد الأعضاء (وانت منهم)").fill("3");
  await organizer.page.screenshot({ path: `${shots}/02-new-circle.png`, fullPage: true });
  await organizer.page.getByRole("button", { name: "اعمل الجمعية" }).click();
  await organizer.page.getByText("ادعي الأعضاء").waitFor();
  const invite = (await organizer.page.locator("code.ltr-code").textContent())!.trim();
  const wa = await organizer.page.getByRole("link", { name: "ابعت الدعوة على واتساب" }).getAttribute("href");
  if (!wa?.startsWith("https://wa.me/?text=")) throw new Error(`bad WhatsApp link ${wa}`);
  await organizer.page.screenshot({ path: `${shots}/03-invite.png`, fullPage: true });

  step("two members open the invite, sign up and join");
  const invitePath = new URL(invite).pathname;
  for (const [i, m] of [mona, karim].entries()) {
    await m.page.goto(invite);
    await m.page.getByText("دعوة لجمعية").waitFor();
    if (i === 0) await m.page.screenshot({ path: `${shots}/04-join-preview.png`, fullPage: true });
    await m.page.getByRole("link", { name: "اعمل حساب وانضم" }).click();
    await signUp(m, invitePath, i === 0 ? "01111111111" : undefined);
    await m.page.getByRole("button", { name: "انضم للجمعية" }).click();
    await m.page.getByText("المنظّم هيعمل القرعة").waitFor();
  }

  step("organizer runs the draw");
  await organizer.page.reload();
  await organizer.page.getByText("كل الأعضاء انضموا").waitFor();
  organizer.page.once("dialog", (d: any) => d.accept());
  await organizer.page.getByRole("button", { name: "اعمل القرعة" }).click();
  await organizer.page.getByText("بيقبض الشهر ده").waitFor();
  await organizer.page.screenshot({ path: `${shots}/05-dashboard.png`, fullPage: true });

  step("a member verifies the draw in their own browser");
  await mona.page.reload();
  await mona.page.getByRole("link", { name: "تحقق من القرعة" }).click();
  await mona.page.getByText("القرعة سليمة").waitFor();
  const ticks = await mona.page.getByText("✅").count();
  if (ticks < 5) throw new Error(`expected all checks green, got ${ticks}`);
  await mona.page.screenshot({ path: `${shots}/06-verify-draw.png`, fullPage: true });

  step("member claims a payment with a receipt photo");
  await makeReceipt(`${shots}/.receipt.png`);
  await mona.page.getByRole("link", { name: "الشهر الحالي" }).click();
  await mona.page.locator('input[type="file"]').setInputFiles(`${shots}/.receipt.png`);
  await mona.page.getByRole("button", { name: /^دفعت/ }).click();
  await mona.page.getByText("مستنيين المنظّم يأكد").waitFor();
  await mona.page.screenshot({ path: `${shots}/07-claimed.png`, fullPage: true });

  step("organizer views the receipt and confirms");
  await organizer.page.reload();
  await organizer.page.getByRole("button", { name: "شوف الإيصال", exact: true }).click();
  await organizer.page.getByRole("img", { name: /إيصال/ }).waitFor();
  await organizer.page.screenshot({ path: `${shots}/08-receipt.png` });
  await organizer.page.getByRole("dialog").click();
  const monaRow = organizer.page.locator("li", { hasText: "منى" }).filter({ hasText: "قال إنه دفع" });
  await monaRow.getByRole("button", { name: "أكّد الاستلام" }).click();
  await organizer.page.locator("li", { hasText: "منى" }).getByText("اتأكد ✓").waitFor();
  const remind = await organizer.page.locator("li", { hasText: "كريم" }).getByRole("link", { name: "فكّره" }).getAttribute("href");
  if (!remind?.startsWith("https://wa.me/?text=")) throw new Error(`bad reminder ${remind}`);
  await organizer.page.screenshot({ path: `${shots}/09-confirmed.png`, fullPage: true });

  step("ledger shows every event and its chain verifies");
  await karim.page.goto(`${app}${new URL(organizer.page.url()).pathname}/ledger`);
  await karim.page.getByText("السجل سليم").waitFor();
  await karim.page.screenshot({ path: `${shots}/10-ledger.png`, fullPage: true });
  await karim.page.getByRole("link", { name: "ترتيب القبض" }).click();
  await karim.page.getByText("الشهر الحالي").first().waitFor();
  await karim.page.screenshot({ path: `${shots}/11-schedule.png`, fullPage: true });

  step("two members swap turns (both agree + organizer approves), draw still verifies");
  const circlePath = new URL(organizer.page.url()).pathname;
  let requester: Person | undefined;
  for (const p of [mona, karim, organizer]) {
    await p.page.goto(`${app}${circlePath}/schedule`);
    await p.page.getByText("تبديل الأدوار").waitFor();
    const select = p.page.getByLabel("العضو اللي عايز تبدّل معاه");
    if ((await select.count()) && (await select.locator("option").count()) > 1) {
      await select.selectOption({ index: 1 });
      await p.page.getByRole("button", { name: "اطلب تبديل" }).click();
      await p.page.getByText(/مستني موافقة/).waitFor();
      requester = p;
      break;
    }
  }
  if (!requester) throw new Error("nobody could request a swap");
  for (const p of [mona, karim, organizer].filter((x) => x !== requester)) {
    await p.page.goto(`${app}${circlePath}/schedule`);
    await p.page.getByText("تبديل الأدوار").waitFor();
    const accept = p.page.getByRole("button", { name: "موافق", exact: true });
    if (await accept.count()) {
      await accept.click();
      break;
    }
  }
  await organizer.page.goto(`${app}${circlePath}/schedule`);
  await organizer.page.getByText("تبديل الأدوار").waitFor();
  const approve = organizer.page.getByRole("button", { name: "اعتمد التبديل" });
  if (await approve.count()) await approve.click();
  await organizer.page.getByText(/مستني موافقة/).waitFor({ state: "detached" });
  await organizer.page.screenshot({ path: `${shots}/12-swap.png`, fullPage: true });
  await mona.page.goto(`${app}${circlePath}/verify-draw`);
  await mona.page.getByText("القرعة سليمة").waitFor();
  await mona.page.getByText(/تبديل بعد القرعة/).waitFor();
  await mona.page.screenshot({ path: `${shots}/13-verify-after-swap.png`, fullPage: true });

  console.log("\nE2E passed. Test users:", [organizer, mona, karim].map((p) => p.email).join(", "));
} catch (e) {
  for (const p of people) {
    console.log(`\n[${p.name}] ${p.page.url()}\n${(await p.page.locator("main").innerText().catch(() => "")).slice(0, 400)}`);
    await p.page.screenshot({ path: `${shots}/.failure-${p.email.split("-")[1]}.png`, fullPage: true }).catch(() => {});
  }
  throw e;
} finally {
  await browser.close();
}
