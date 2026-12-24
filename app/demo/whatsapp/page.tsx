import { requireDemo } from "../../../lib/require-demo";
import Studio from "./Studio";
import "./studio.css";
export const dynamic = "force-dynamic";
export default async function Page() {
  await requireDemo("admin","whatsapp");
  return <Studio/>;
}
