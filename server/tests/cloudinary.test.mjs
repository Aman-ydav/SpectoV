// Tests for profile photos (Cloudinary signed direct upload). No real Cloudinary calls: the service is given a
// fake config, and `fetch` to api.cloudinary.com is intercepted. Run: npm test
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { MongoMemoryServer } from "mongodb-memory-server";

process.env.NODE_ENV = "test";
process.env.ACCESS_TOKEN_SECRET = "a".repeat(48);
process.env.REFRESH_TOKEN_SECRET = "b".repeat(48);
process.env.CLIENT_URL = "http://localhost:5173";

const FAKE = { cloudName: "demo-cloud", apiKey: "123456789012345", apiSecret: "fake-secret-for-tests" };

let mongod, server, base, mongoose, C, User;
const realFetch = globalThis.fetch;
const cloudinaryCalls = [];
let cloudinaryMode = "ok"; // ok | down

class Jar {
    cookies = new Map();
    store(res) {
        for (const line of res.headers.getSetCookie()) {
            const [pair, ...attrs] = line.split(";").map((s) => s.trim());
            const [name, ...v] = pair.split("=");
            const value = v.join("=");
            const path = attrs.find((a) => a.toLowerCase().startsWith("path="))?.slice(5) ?? "/";
            if (!value || attrs.some((a) => /^max-age=0$/i.test(a)) || /expires=thu, 01 jan 1970/i.test(line)) this.cookies.delete(name);
            else this.cookies.set(name, { value, path });
        }
    }
    headerFor(url) {
        const p = new URL(url).pathname;
        return [...this.cookies.entries()].filter(([, c]) => p.startsWith(c.path)).map(([n, c]) => `${n}=${c.value}`).join("; ");
    }
}

async function call(method, path, { body, jar, headers = {}, csrf = true } = {}) {
    const url = `${base}/api/v1${path}`;
    const h = { ...(csrf ? { "X-Requested-With": "dwim-web" } : {}), ...headers };
    if (body !== undefined) h["Content-Type"] = "application/json";
    const cookie = jar?.headerFor(url);
    if (cookie) h.Cookie = cookie;
    const res = await realFetch(url, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    jar?.store(res);
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* not json */ }
    return { status: res.status, json, data: json?.data };
}

async function newUser(label) {
    const jar = new Jar();
    const r = await call("POST", "/auth/signup", { jar, body: { name: "Photo User", email: `${label}@example.com`, password: "correct-horse-9", acceptTerms: true } });
    assert.equal(r.status, 201, `signup ${label}`);
    return { jar, id: r.data.user.id };
}

before(async () => {
    mongod = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongod.getUri("dwim_test_cloudinary");
    await (await import("../src/config/db.js")).connectDB();
    ({ default: mongoose } = await import("mongoose"));
    C = await import("../src/services/cloudinary.service.js");
    User = (await import("../src/models/user.model.js")).User;
    C.__setCloudinaryConfigForTests(FAKE); // whatever is in server/.env, tests only ever see the fake config
    // Intercept only api.cloudinary.com; everything else (our own server) goes through.
    globalThis.fetch = async (url, init) => {
        if (String(url).startsWith("https://api.cloudinary.com/")) {
            cloudinaryCalls.push({ url: String(url), body: String(init?.body ?? "") });
            if (cloudinaryMode === "down") throw new Error("network down");
            return new Response(JSON.stringify({ result: "ok" }), { status: 200 });
        }
        return realFetch(url, init);
    };
    const { app } = await import("../src/app.js");
    server = app.listen(0);
    base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    globalThis.fetch = realFetch;
    server?.close();
    await mongoose?.disconnect();
    await mongod?.stop();
});

describe("avatar signature", () => {
    it("signs exactly the user's own slot, and the signature recomputes", async () => {
        const { jar, id } = await newUser("sig1");
        const r = await call("POST", "/uploads/avatar-signature", { jar });
        assert.equal(r.status, 200);
        const d = r.data;
        assert.equal(d.cloudName, FAKE.cloudName);
        assert.equal(d.apiKey, FAKE.apiKey);
        assert.equal(d.maxBytes, 2 * 1024 * 1024);
        assert.deepEqual(d.params, {
            folder: "dwim/avatars",
            public_id: id,
            overwrite: "true",
            allowed_formats: "jpg,jpeg,png,webp",
            invalidate: "true",
        });
        const toSign = { ...d.params, timestamp: d.timestamp };
        const base = Object.keys(toSign).sort().map((k) => `${k}=${toSign[k]}`).join("&");
        const expected = crypto.createHash("sha1").update(base + FAKE.apiSecret).digest("hex");
        assert.equal(d.signature, expected);
        assert.ok(Math.abs(d.timestamp - Date.now() / 1000) < 30);
        assert.ok(!JSON.stringify(d).includes(FAKE.apiSecret), "the secret must never be returned");
    });

    it("different users get different public ids (nobody can sign someone else's slot)", async () => {
        const a = await newUser("sig-a");
        const b = await newUser("sig-b");
        const ra = await call("POST", "/uploads/avatar-signature", { jar: a.jar });
        const rb = await call("POST", "/uploads/avatar-signature", { jar: b.jar });
        assert.equal(ra.data.params.public_id, a.id);
        assert.equal(rb.data.params.public_id, b.id);
        assert.notEqual(ra.data.signature, rb.data.signature);
        // a body can't change what is signed
        const evil = await call("POST", "/uploads/avatar-signature", { jar: a.jar, body: { public_id: b.id, folder: "x" } });
        assert.equal(evil.data.params.public_id, a.id);
    });

    it("is 503 with a friendly message when Cloudinary isn't set up", async () => {
        const { jar } = await newUser("sig-503");
        C.__setCloudinaryConfigForTests(null);
        try {
            const r = await call("POST", "/uploads/avatar-signature", { jar });
            assert.equal(r.status, 503);
            assert.match(r.json.message, /isn't set up/i);
        } finally {
            C.__setCloudinaryConfigForTests(FAKE);
        }
    });

    it("needs a session and the CSRF header", async () => {
        assert.equal((await call("POST", "/uploads/avatar-signature")).status, 401);
        const { jar } = await newUser("sig-csrf");
        const r = await call("POST", "/uploads/avatar-signature", { jar, csrf: false });
        assert.ok([400, 403].includes(r.status), `got ${r.status}`);
    });
});

describe("saving and removing the avatar", () => {
    it("builds the URL itself from the version and the user's id", async () => {
        const { jar, id } = await newUser("av1");
        const r = await call("PATCH", "/auth/me/avatar", { jar, body: { version: 1712345678 } });
        assert.equal(r.status, 200);
        const url = `https://res.cloudinary.com/${FAKE.cloudName}/image/upload/c_fill,g_face,w_256,h_256,f_auto,q_auto/v1712345678/dwim/avatars/${id}`;
        assert.equal(r.data.user.avatarUrl, url);
        const me = await call("GET", "/auth/me", { jar });
        assert.equal(me.data.user.avatarUrl, url);
    });

    it("rejects client-supplied URLs, junk versions and extra keys (422)", async () => {
        const { jar } = await newUser("av2");
        for (const body of [
            { url: "https://evil.example/x.png" },
            { avatarUrl: "https://res.cloudinary.com/other/image/upload/x" },
            { version: "1712345678" },
            { version: 1.5 },
            { version: -3 },
            { version: 0 },
            { version: 99999999999 },
            { version: 5, url: "https://evil.example/x.png" },
            { remove: "yes" },
            { remove: false },
            {},
        ]) {
            const r = await call("PATCH", "/auth/me/avatar", { jar, body });
            assert.equal(r.status, 422, `body ${JSON.stringify(body)} gave ${r.status}`);
        }
        const me = await call("GET", "/auth/me", { jar });
        assert.equal(me.data.user.avatarUrl, null);
    });

    it("remove clears it and asks Cloudinary (signed) to delete the file", async () => {
        const { jar, id } = await newUser("av3");
        await call("PATCH", "/auth/me/avatar", { jar, body: { version: 11 } });
        cloudinaryCalls.length = 0;
        const r = await call("PATCH", "/auth/me/avatar", { jar, body: { remove: true } });
        assert.equal(r.status, 200);
        assert.equal(r.data.user.avatarUrl, null);
        assert.equal(cloudinaryCalls.length, 1);
        assert.match(cloudinaryCalls[0].url, /\/v1_1\/demo-cloud\/image\/destroy$/);
        const form = new URLSearchParams(cloudinaryCalls[0].body);
        assert.equal(form.get("public_id"), `dwim/avatars/${id}`);
        const expected = crypto
            .createHash("sha1")
            .update(`invalidate=true&public_id=dwim/avatars/${id}&timestamp=${form.get("timestamp")}${FAKE.apiSecret}`)
            .digest("hex");
        assert.equal(form.get("signature"), expected);
        assert.ok(!cloudinaryCalls[0].body.includes(FAKE.apiSecret));
    });

    it("removing still works when Cloudinary is unreachable", async () => {
        const { jar } = await newUser("av4");
        await call("PATCH", "/auth/me/avatar", { jar, body: { version: 12 } });
        cloudinaryMode = "down";
        try {
            const r = await call("PATCH", "/auth/me/avatar", { jar, body: { remove: true } });
            assert.equal(r.status, 200);
            assert.equal(r.data.user.avatarUrl, null);
        } finally {
            cloudinaryMode = "ok";
        }
    });

    it("saving a photo is 503 when Cloudinary isn't set up, and needs a session", async () => {
        const { jar } = await newUser("av5");
        C.__setCloudinaryConfigForTests(null);
        try {
            assert.equal((await call("PATCH", "/auth/me/avatar", { jar, body: { version: 5 } })).status, 503);
        } finally {
            C.__setCloudinaryConfigForTests(FAKE);
        }
        assert.equal((await call("PATCH", "/auth/me/avatar", { body: { version: 5 } })).status, 401);
    });

    it("a Google profile picture is left alone until the user changes or removes it", async () => {
        const { jar, id } = await newUser("av6");
        await User.updateOne({ _id: id }, { avatarUrl: "https://lh3.googleusercontent.com/a/pic" });
        cloudinaryCalls.length = 0;
        const r = await call("PATCH", "/auth/me/avatar", { jar, body: { remove: true } });
        assert.equal(r.status, 200);
        assert.equal(r.data.user.avatarUrl, null);
        assert.equal(cloudinaryCalls.length, 0, "no Cloudinary call for a picture that isn't ours");
    });
});

describe("erasing the account", () => {
    it("deletes the avatar best-effort, and never fails when Cloudinary is down", async () => {
        const a = await newUser("er1");
        await call("PATCH", "/auth/me/avatar", { jar: a.jar, body: { version: 21 } });
        cloudinaryCalls.length = 0;
        const ok = await call("DELETE", "/auth/me", { jar: a.jar, body: { confirm: "DELETE MY ACCOUNT" } });
        assert.equal(ok.status, 200);
        assert.equal(cloudinaryCalls.length, 1);
        assert.equal(await User.countDocuments({ _id: a.id }), 0);

        const b = await newUser("er2");
        await call("PATCH", "/auth/me/avatar", { jar: b.jar, body: { version: 22 } });
        cloudinaryMode = "down";
        try {
            const r = await call("DELETE", "/auth/me", { jar: b.jar, body: { confirm: "DELETE MY ACCOUNT" } });
            assert.equal(r.status, 200);
            assert.equal(await User.countDocuments({ _id: b.id }), 0);
        } finally {
            cloudinaryMode = "ok";
        }
    });
});
