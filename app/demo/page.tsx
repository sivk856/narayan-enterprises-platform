import { requireDemo } from "../../lib/require-demo";
import DemoOverview from "./DemoOverview";
export const dynamic = "force-dynamic";
export default async function Page() {
  await requireDemo();
  return <DemoOverview/>;
}
