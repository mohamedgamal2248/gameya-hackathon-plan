import { LinkButton, Card } from "@/components/ui";
import { Logo } from "@/components/site-header";

const steps = [
  { title: "اعمل الجمعية", body: "حدد القسط والأعضاء وتاريخ البداية، وابعت رابط الدعوة على واتساب." },
  { title: "قرعة محدش يقدر يلعب فيها", body: "كل عضو بيساهم برقم عشوائي من موبايله، والسيرفر بيقفل سرّه قبلها. الترتيب بيطلع من الاتنين مع بعض." },
  { title: "اتحقق بنفسك", body: "أي عضو يقدر يعيد حساب القرعة في المتصفح ويشوف إن الترتيب محدش غيّره." },
  { title: "كل دفعة متسجلة", body: "العضو يرفع صورة الإيصال، والمنظّم يأكد، وكل حاجة بتتسجل في سجل مينفعش يتمسح." },
];

export default function Home() {
  return (
    <div className="space-y-10">
      <section className="text-center pt-4 sm:pt-8">
        <Logo className="size-16 mx-auto mb-5" />
        <h1 className="text-3xl sm:text-5xl font-bold text-brand-900 leading-tight">
          الجمعية بتاعتك،
          <br />
          <span className="text-brand-600">من غير ورق ولا خناقات</span>
        </h1>
        <p className="mt-5 text-lg text-ink/70 max-w-xl mx-auto">
          مين دفع؟ مين عليه الدور؟ والقرعة كانت عادلة ولا لأ؟ جمعيتي بتنظّم الجمعية وبتخلّي الثقة فيها بالحساب، مش بالكلام.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <LinkButton href="/circles/new" variant="gold" className="text-lg px-7">
            ابدأ جمعية
          </LinkButton>
          <LinkButton href="/circles" variant="secondary">
            جمعياتي
          </LinkButton>
        </div>
      </section>

      <section className="grid sm:grid-cols-2 gap-4">
        {steps.map((s, i) => (
          <Card key={s.title}>
            <div className="flex gap-4">
              <span className="shrink-0 size-10 rounded-full bg-brand-100 text-brand-800 font-bold grid place-items-center">
                {(i + 1).toLocaleString("ar-EG")}
              </span>
              <div>
                <h2 className="font-bold text-lg text-brand-900">{s.title}</h2>
                <p className="mt-1 text-ink/70">{s.body}</p>
              </div>
            </div>
          </Card>
        ))}
      </section>

      <Card className="bg-brand-800 text-white border-0">
        <h2 className="text-xl font-bold">ليه القرعة هنا مختلفة؟</h2>
        <p className="mt-2 text-white/85">
          أول ما الجمعية تتعمل، السيرفر بيعلن &quot;بصمة&quot; لرقم سري. ومع انضمام كل عضو، موبايله بيضيف رقم عشوائي من عنده. وقت القرعة بس،
          الرقم السري بيتكشف والترتيب بيتحسب من كل الأرقام مع بعض. يعني لا المنظّم ولا إحنا نقدر نختار مين يقبض الأول.
        </p>
      </Card>
    </div>
  );
}
