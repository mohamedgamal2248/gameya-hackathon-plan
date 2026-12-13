// wa.me links with ready-made Arabic messages. No WhatsApp API: the user's own app sends them.
import { formatDate, formatMoney } from "./format.ts";

export function whatsappLink(text: string, phone?: string | null): string {
  const target = phone ? phone.replace(/\D/g, "") : "";
  return `https://wa.me/${target}?text=${encodeURIComponent(text)}`;
}

export function inviteMessage(opts: { circleName: string; amount: number | string; memberCount: number; link: string }) {
  return [
    `انضم لجمعية "${opts.circleName}" على جمعيتي 🤝`,
    `القسط: ${formatMoney(opts.amount)} في الشهر، و${opts.memberCount} أعضاء.`,
    `ترتيب القبض هيطلع بقرعة عادلة وأي حد يقدر يتحقق منها.`,
    opts.link,
  ].join("\n");
}

export function reminderMessage(opts: { name: string; circleName: string; amount: number | string; dueDate: string; link: string }) {
  return [
    `أهلاً ${opts.name} 👋`,
    `فاكرك بقسط جمعية "${opts.circleName}": ${formatMoney(opts.amount)}، معاده ${formatDate(opts.dueDate)}.`,
    `لما تدفع، سجّل الدفع وارفع الإيصال من هنا:`,
    opts.link,
  ].join("\n");
}
