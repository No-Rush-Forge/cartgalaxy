import pg from "pg";
import dotenv from "dotenv";

const { Pool } = pg;

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,
});

// Prevent idle Supabase/PostgreSQL connection drops from crashing the Node process
pool.on("error", (err) => {
  console.error("⚠️ Unexpected PostgreSQL pool error (connection will be replaced):", err.message);
});

export default pool;