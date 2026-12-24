import { requireDemo } from "../../lib/require-demo";
import { adminDemoRecords } from "../../lib/demo-records";
import DemoOverview from "./DemoOverview";
export const dynamic = "force-dynamic";
export default async function Page() {
  await requireDemo("admin");
  return <DemoOverview {...adminDemoRecords()}/>;
}
