import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEMO_COOKIE, verifyDemoSession } from "./demo-session";
export async function requireDemo(next?: "whatsapp") {
  if (!await verifyDemoSession((await cookies()).get(DEMO_COOKIE)?.value)) {
    redirect("/demo/sign-in" + (next === "whatsapp" ? "?next=whatsapp" : ""));
  }
}
