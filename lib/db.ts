import {Pool} from "pg";
const globalForPg=globalThis as unknown as {pool?:Pool};
export function getPool(){const url=process.env.DATABASE_URL;if(!url)throw new Error("DATABASE_URL is not configured");if(!globalForPg.pool)globalForPg.pool=new Pool({connectionString:url,ssl:{rejectUnauthorized:false},max:5,idleTimeoutMillis:30000,connectionTimeoutMillis:10000});return globalForPg.pool;}
