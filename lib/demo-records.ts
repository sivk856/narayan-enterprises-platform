// Fictional records; imported by server pages only. Never query the production database.
export type DemoProduct={sku:string;name:string;stock:number;price:number;category:string};
export type DemoInvoice={id:string;customerId:string;customer:string;total:number;status:"Paid"|"Pending"};
export type DemoOrder={id:string;customerId:string;customer:string;item:string;quantity:number;total:number;status:string};
export const products:DemoProduct[]=[
 {sku:"DEMO-001",name:"Notebook",stock:24,price:80,category:"Shopping"},
 {sku:"DEMO-002",name:"Desk organizer",stock:4,price:240,category:"Shopping"},
 {sku:"DEMO-003",name:"Packing supplies",stock:15,price:120,category:"Shopping"},
];
const invoices:DemoInvoice[]=[
 {id:"DEMO-INV-001",customerId:"sample-a",customer:"Sample customer A",total:480,status:"Paid"},
 {id:"DEMO-INV-002",customerId:"sample-b",customer:"Sample customer B",total:320,status:"Pending"},
];
const orders:DemoOrder[]=[
 {id:"DEMO-ORD-001",customerId:"sample-a",customer:"Sample customer A",item:"Notebook",quantity:6,total:480,status:"Ready for pickup"},
 {id:"DEMO-ORD-002",customerId:"sample-b",customer:"Sample customer B",item:"Notebook",quantity:4,total:320,status:"Confirmed"},
];
export function adminDemoRecords() {return {products,orders,invoices};}
export function customerDemoRecords(account:string) {
 if(account!=="demo-user") throw new Error("Invalid sample customer");
 const customerId="sample-a";
 return {
  products:products.map(({sku,name,price,category})=>({sku,name,price,category})),
  orders:orders.filter(o=>o.customerId===customerId).map(({id,item,quantity,total,status})=>({id,item,quantity,total,status})),
  invoices:invoices.filter(i=>i.customerId===customerId).map(({id,total,status})=>({id,total,status})),
 };
}
