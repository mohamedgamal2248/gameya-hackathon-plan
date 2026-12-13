// Maps backend error codes (auth codes and our own `raise exception` codes) to Arabic sentences.
const messages: Record<string, string> = {
  // auth
  INVALID_EMAIL_OR_PASSWORD: "الإيميل أو كلمة السر غلط.",
  EMAIL_NOT_VERIFIED: "لازم تأكد إيميلك الأول. بعتنالك رابط التأكيد تاني.",
  PASSWORD_TOO_SHORT: "كلمة السر لازم تكون ٨ حروف على الأقل.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "الإيميل ده متسجل قبل كده.",
  over_request_rate_limit: "طلبات كتير ورا بعض. استنى دقيقة وجرب تاني.",
  // app
  not_signed_in: "لازم تسجل دخول الأول.",
  profile_required: "كمّل بياناتك الأول.",
  invalid_nonce: "حصلت مشكلة في تجهيز مساهمتك في القرعة. حدّث الصفحة وجرب تاني.",
  invite_not_found: "رابط الدعوة ده مش موجود.",
  circle_not_forming: "الجمعية دي بدأت خلاص ومبقتش بتقبل أعضاء جداد.",
  circle_full: "الجمعية اكتملت.",
  only_organizer: "المنظّم بس هو اللي يقدر يعمل كده.",
  already_drawn: "القرعة اتعملت خلاص.",
  circle_not_full: "لازم كل الأعضاء ينضموا الأول.",
  circle_not_active: "الجمعية لسه مبدأتش.",
  payment_already_confirmed: "الدفعة دي اتأكدت خلاص.",
  only_payer_claims: "صاحب الدفعة بس هو اللي يسجل إنه دفع.",
  only_organizer_confirms: "المنظّم بس هو اللي يأكد الدفع.",
  only_organizer_rejects: "المنظّم بس هو اللي يرفض.",
  only_payer_sets_receipt: "صاحب الدفعة بس هو اللي يرفع الإيصال.",
  receipt_not_found: "الإيصال مش موجود.",
  invalid_transition: "مينفعش تغيّر حالة الدفعة بالشكل ده.",
  not_a_member: "انت مش عضو في الجمعية دي.",
  invalid_swap_target: "اختار عضو تاني في نفس الجمعية.",
  turn_already_due: "الدور ده جه معاده خلاص ومينفعش يتبدل.",
  swap_already_open: "فيه طلب تبديل مفتوح لواحد منكم. خلّصوه الأول.",
  only_swap_peer: "العضو التاني بس هو اللي يوافق على التبديل.",
  only_swap_requester: "صاحب الطلب بس هو اللي يلغيه.",
  swap_not_open: "الطلب ده اتقفل خلاص.",
};

export type BackendError = { code?: string; message?: string; status?: number } | null | undefined;

export function arabicError(error: BackendError): string {
  if (!error) return "";
  if (error.status === 0) return "مش قادرين نوصل للسيرفر. اتأكد من النت وجرب تاني.";
  const byCode = error.code && messages[error.code];
  if (byCode) return byCode;
  const byMessage = error.message && messages[error.message];
  if (byMessage) return byMessage;
  return "حصلت مشكلة. جرب تاني بعد شوية.";
}
