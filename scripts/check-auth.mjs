// Self-check for lib/auth.js (OTP rate limits, phone parsing, password hashing):
//   node scripts/check-auth.mjs
import assert from "node:assert";

process.env.DATABASE_URL ||= "postgresql://x:y@localhost:5432/x"; // prisma is imported but never queried here
process.env.AUTH_SECRET = "test-secret";
const a = await import("../lib/auth.js");

// phone / identifier parsing
assert.equal(a.normalizePhone("98765 43210"), "9876543210");
assert.equal(a.normalizePhone("+91-9876543210"), "9876543210");
assert.equal(a.normalizePhone("09876543210"), "9876543210");
assert.equal(a.normalizePhone("1234567890"), null); // must start 6-9
assert.equal(a.normalizePhone("98765"), null);
assert.deepEqual(a.parseIdentifier("9876543210"), { channel: "sms", target: "+919876543210", phone10: "9876543210" });
assert.deepEqual(a.parseIdentifier(" Ali@Mail.com "), { channel: "email", target: "ali@mail.com" });
assert.equal(a.parseIdentifier("ali@"), null);

// OTP send limits: 60 s cooldown, 5/hour, 10/day
const now = 10 * 24 * 3600e3, s = 1e3, m = 60e3, h = 3600e3;
assert.equal(a.otpRetryAfter([], now), 0);
assert.equal(a.otpRetryAfter([now - 20 * s], now), 40);
assert.equal(a.otpRetryAfter([now - 61 * s], now), 0);
const five = [1, 10, 20, 30, 40].map((x) => now - x * m);
assert.equal(a.otpRetryAfter(five, now), 20 * 60); // oldest in the hour leaves the window in 20 min
assert.equal(a.otpRetryAfter(five.slice(0, 4), now), 0);
const ten = [2, 3, 4, 5, 6, 7, 8, 9, 10, 23].map((x) => now - x * h);
assert.equal(a.otpRetryAfter(ten, now), 3600); // 10/day, oldest expires in 1 h
assert.equal(a.otpRetryAfter([now - 25 * h], now), 0); // older than a day ignored

// OTP hash + passwords
assert.ok(a.safeEqual(a.hashOtp("+919876543210", "123456"), a.hashOtp("+919876543210", "123456")));
assert.ok(!a.safeEqual(a.hashOtp("+919876543210", "123456"), a.hashOtp("+919876543211", "123456")));
const ph = a.hashPassword("secret12");
assert.ok(a.checkPassword("secret12", ph));
assert.ok(!a.checkPassword("secret13", ph));
assert.ok(!a.checkPassword("x", null));
assert.deepEqual(a.publicUser({ id: 1, password: "p", passwordHash: "h", fullName: "A" }), { id: 1, fullName: "A" });

console.log("check-auth: all good");
process.exit(0);
