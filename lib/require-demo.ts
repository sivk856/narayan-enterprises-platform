import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEMO_COOKIE, verifyDemoSession, type DemoRole } from "./demo-session";
export async function requireDemo(role: DemoRole, next: "overview" | "whatsapp" | "customer" = "overview") {
  const session=await verifyDemoSession((await cookies()).get(DEMO_COOKIE)?.value);
  if (!session || session.role!==role) {
    redirect("/demo/sign-in?next="+next+(session?"&error=role":""));
  }
  return session;
}
