// `npm run eval`: runs the eval set against a throw-away in-memory database and prints the scorecard.
// Exit code 1 if fewer than 90% pass. Never calls a real AI provider.
import { MongoMemoryServer } from "mongodb-memory-server";

process.env.NODE_ENV = "test";
process.env.ACCESS_TOKEN_SECRET = "a".repeat(48);
process.env.REFRESH_TOKEN_SECRET = "b".repeat(48);
process.env.CLIENT_URL = "http://localhost:5173";
for (const k of ["GROQ_API_KEY", "GEMINI_API_KEY", "OPENROUTER_API_KEY"]) process.env[k] = "";

const mongod = await MongoMemoryServer.create();
process.env.MONGODB_URI = mongod.getUri("dwim_eval");
const mongoose = (await import("mongoose")).default;
await mongoose.connect(process.env.MONGODB_URI);
const { runEval } = await import("../src/eval/runner.js");

const result = await runEval();
const pad = (s, n) => String(s).padEnd(n);
console.log(`\nDwim eval: ${result.passed} of ${result.total} handled correctly (${Math.round((result.passed / result.total) * 100)}%) in ${(result.durationMs / 1000).toFixed(1)} s\n`);
for (const g of result.byGroup) console.log(`  ${pad(g.label, 38)} ${g.passed}/${g.total}`);
const failed = result.cases.filter((c) => !c.passed);
if (failed.length) {
    console.log("\nNot passing:");
    for (const c of failed) console.log(`  ${c.id} [${c.role}] "${c.text}"\n      expected: ${c.expected}\n      found:    ${c.actual}`);
}
await mongoose.disconnect();
await mongod.stop();
process.exit(result.passed / result.total >= 0.9 ? 0 : 1);
