// Server-only helpers for phone OTP, social login and password reset
// (src/app/api/auth/{login,otp/*,oauth}). Self-check: node scripts/check-auth.mjs
import crypto from "crypto";
import prisma from "./prisma.js";

const SEC = 1000, MIN = 60 * SEC, HOUR = 60 * MIN, DAY = 24 * HOUR;
export const OTP_TTL_MS = 5 * MIN;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_SEC = 30;     // between two sends to the same number/email
const OTP_COOLDOWN_MS = OTP_RESEND_SEC * SEC;
const OTP_MAX_PER_HOUR = 5;
const OTP_MAX_PER_DAY = 10;
const OTP_MAX_PER_IP_HOUR = 20;
const PW_MAX_FAILS = 8;               // wrong passwords per identifier per 15 min
const PW_WINDOW_MS = 15 * MIN;

export const err = (error, status, extra = {}) => Response.json({ error, ...extra }, { status });

// ponytail: TEMPORARY, no SMS provider yet, so any 4 digits log into any phone number.
// Switches itself off once the MSG91 env vars are set (always on in `npm run dev`).
export const otpBypass = () =>
    process.env.NODE_ENV === "development" || !process.env.MSG91_AUTH_KEY || !process.env.MSG91_OTP_TEMPLATE_ID;

// ── Inputs ───────────────────────────────────────────────────────────────
// ponytail: India-only numbers (+91, starts 6-9); add a country picker if the app goes abroad.
export function normalizePhone(input) {
    const d = String(input || "").replace(/\D/g, "").replace(/^(?:91|0)(?=\d{10}$)/, "");
    return /^[6-9]\d{9}$/.test(d) ? d : null;
}

export function normalizeEmail(input) {
    const e = String(input || "").trim().toLowerCase();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : null;
}

// "9876543210" / "+91 98765 43210" → phone, "a@b.com" → email, else null.
export function parseIdentifier(input) {
    const raw = String(input || "").trim();
    if (raw.includes("@")) {
        const email = normalizeEmail(raw);
        return email && { channel: "email", target: email };
    }
    const p = normalizePhone(raw);
    return p && { channel: "sms", target: "+91" + p, phone10: p };
}

export function clientIp(request) {
    return request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip") || "unknown";
}

// Never send password columns to a client.
export function publicUser(u) {
    if (!u) return u;
    const { password, passwordHash, ...rest } = u;
    return rest;
}

// ── Hashing ──────────────────────────────────────────────────────────────
function secret() {
    const s = process.env.AUTH_SECRET;
    if (!s) throw new Error("AUTH_SECRET is not set");
    return s;
}
export const hashOtp = (target, code) => crypto.createHmac("sha256", secret()).update(`${target}:${code}`).digest("hex");

export function safeEqual(a, b) {
    const x = Buffer.from(String(a)), y = Buffer.from(String(b));
    return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export function hashPassword(pw) {
    const salt = crypto.randomBytes(16).toString("hex");
    return `${salt}:${crypto.scryptSync(pw, salt, 64).toString("hex")}`;
}

export function checkPassword(pw, stored) {
    const [salt, hash] = String(stored || "").split(":");
    if (!salt || !hash) return false;
    const a = crypto.scryptSync(String(pw), salt, 64), b = Buffer.from(hash, "hex");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// ── Rate limits ──────────────────────────────────────────────────────────
// Pure: given earlier send times (ms) for one target, seconds until the next
// send is allowed (0 = allowed now).
export function otpRetryAfter(times, now) {
    const t = times.filter((x) => now - x < DAY).sort((a, b) => b - a);
    if (t[0] !== undefined && now - t[0] < OTP_COOLDOWN_MS) return Math.ceil((OTP_COOLDOWN_MS - (now - t[0])) / SEC);
    const hour = t.filter((x) => now - x < HOUR);
    if (hour.length >= OTP_MAX_PER_HOUR) return Math.ceil((hour[hour.length - 1] + HOUR - now) / SEC);
    if (t.length >= OTP_MAX_PER_DAY) return Math.ceil((t[t.length - 1] + DAY - now) / SEC);
    return 0;
}

// ponytail: check-then-insert, two truly simultaneous sends can both pass; fine for SMS cost, use a DB lock if abused.
export async function otpSendBlockedFor(target, ip) {
    const now = Date.now();
    const rows = await prisma.authCode.findMany({
        where: { kind: { startsWith: "otp_" }, target, createdAt: { gte: new Date(now - DAY) } },
        select: { createdAt: true },
    });
    const wait = otpRetryAfter(rows.map((r) => r.createdAt.getTime()), now);
    if (wait) return wait;
    const ipCount = await prisma.authCode.count({
        where: { kind: { startsWith: "otp_" }, ip, createdAt: { gte: new Date(now - HOUR) } },
    });
    return ipCount >= OTP_MAX_PER_IP_HOUR ? 3600 : 0;
}

export async function passwordBlocked(target) {
    const fails = await prisma.authCode.count({
        where: { kind: "pwfail", target, createdAt: { gte: new Date(Date.now() - PW_WINDOW_MS) } },
    });
    return fails >= PW_MAX_FAILS;
}

export const recordPasswordFail = (target, ip) =>
    prisma.authCode.create({ data: { kind: "pwfail", target, ip, expiresAt: new Date(Date.now() + PW_WINDOW_MS) } });

export const purgeOldCodes = () =>
    prisma.authCode.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 2 * DAY) } } });

// ── Users ────────────────────────────────────────────────────────────────
// Finds the account for a phone/email identifier. A phone also matches one
// legacy account whose unverified `mobile` is that number (and claims it).
export async function findUser(id) {
    if (id.channel === "email") {
        return prisma.user.findFirst({ where: { email: { equals: id.target, mode: "insensitive" } } });
    }
    const user = await prisma.user.findUnique({ where: { phone: id.target } });
    if (user) return user;
    const legacy = await prisma.user.findMany({ where: { mobile: id.phone10, phone: null }, take: 2 });
    if (legacy.length !== 1) return null;
    return prisma.user.update({ where: { id: legacy[0].id }, data: { phone: id.target } });
}

export async function findOrCreatePhoneUser(id) {
    const found = await findUser(id);
    if (found) return found;
    try {
        return await prisma.user.create({ data: { phone: id.target, mobile: id.phone10, fullName: "", gender: "" } });
    } catch (e) {
        if (e?.code === "P2002") return prisma.user.findUnique({ where: { phone: id.target } }); // created by a parallel request
        throw e;
    }
}

// ── Sending ──────────────────────────────────────────────────────────────
// App Store / Play reviewers log in with AUTH_TEST_PHONE + AUTH_TEST_OTP (no SMS sent).
export function testOtpFor(id) {
    const phone = normalizePhone(process.env.AUTH_TEST_PHONE);
    const otp = process.env.AUTH_TEST_OTP;
    return phone && otp && id.phone10 === phone ? otp : null;
}

function notConfigured(what, to, code) {
    if (process.env.NODE_ENV === "production") throw new Error(`${what} is not configured`);
    console.log(`[auth] DEV ${what} to ${to}: ${code}`);
}

async function sendSms(phone10, code) {
    const key = process.env.MSG91_AUTH_KEY, template = process.env.MSG91_OTP_TEMPLATE_ID;
    if (!key || !template) return notConfigured("SMS", phone10, code);
    // MSG91 OTP API: the DLT template must contain ##OTP##.
    const qs = new URLSearchParams({ template_id: template, mobile: "91" + phone10, otp: code, otp_expiry: "5" });
    const res = await fetch(`https://control.msg91.com/api/v5/otp?${qs}`, {
        method: "POST",
        headers: { authkey: key, "Content-Type": "application/json" },
        body: "{}",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.type === "error") throw new Error(`MSG91: ${data.message || res.status}`);
}

async function sendEmail(to, code) {
    const key = process.env.RESEND_API_KEY, from = process.env.AUTH_EMAIL_FROM;
    if (!key || !from) return notConfigured("Email", to, code);
    const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
            from,
            to,
            subject: `${code} is your Raahe Hidayat code`,
            text: `Assalamu Alaikum,\n\nYour Raahe Hidayat verification code is ${code}.\nIt expires in 5 minutes. Do not share it with anyone.\n\nIf you did not request this, ignore this email.`,
        }),
    });
    if (!res.ok) throw new Error(`Resend: ${res.status} ${await res.text().catch(() => "")}`);
}

export const sendOtp = (id, code) => (id.channel === "sms" ? sendSms(id.phone10, code) : sendEmail(id.target, code));
