export type Rule = { id: string; keyword: string; reply: string; enabled: boolean };
export type Template = { id: string; name: string; body: string; status: "Draft" | "Sample approved" };
export type Contact = { id: string; name: string; topic: string; consent: boolean; handover: boolean; closed: boolean };
export type Message = { id: string; contactId: string; from: "Customer" | "Team" | "Assistant"; body: string };
export function matchReply(rules: Rule[], message: string) {
  const input = message.trim().toLocaleLowerCase();
  return rules.find(r => r.enabled && r.keyword.trim() && input.includes(r.keyword.trim().toLocaleLowerCase()))?.reply;
}
export function optedOut(message: string) {
  return /^(stop|unsubscribe|opt[ -]?out|बंद करें)[.!\s]*$/iu.test(message.trim());
}
export function canSimulateCampaign(contact: Contact, template: Template) {
  return contact.consent && template.status === "Sample approved";
}
export function renderTemplate(template: Template, contact: Contact) {
  return template.body.replaceAll("{{name}}", contact.name);
}
export function previewAgent(message: string, rules: Rule[], knowledge: string, fallback: string) {
  if (optedOut(message)) return { text: "Opt-out recorded. Automated replies paused.", handover: true };
  if (/\b(human|agent|person|complaint)\b|इंसान|शिकायत/iu.test(message)) return { text: "Your enquiry has been assigned to the sample team.", handover: true };
  const matched = matchReply(rules, message);
  if (matched) return {text: matched, handover: false};
  if (knowledge.trim() && /\b(hours|time|open|address|location|service|booking)\b|समय|पता|बुकिंग/iu.test(message)) {
    return { text: knowledge.trim(), handover: false };
  }
  return { text: fallback.trim() || "The sample team will reply shortly.", handover: true };
}
