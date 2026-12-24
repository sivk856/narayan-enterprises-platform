import { requireDemo } from "../../../lib/require-demo";
import { customerDemoRecords } from "../../../lib/demo-records";
import CustomerDemo from "./CustomerDemo";
import "../workspace.css";
export const dynamic = "force-dynamic";
export default async function Page() {
 const identity=await requireDemo("customer","customer");
 return <CustomerDemo {...customerDemoRecords(identity.account)}/>;
}
