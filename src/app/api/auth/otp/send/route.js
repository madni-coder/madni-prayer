import crypto from "crypto";
import prisma from "../../../../../../lib/prisma";
import {
    err, parseIdentifier, clientIp, otpSendBlockedFor, findUser, hashOtp,
    sendOtp, testOtpFor, purgeOldCodes, OTP_TTL_MS,
} from "../../../../../../lib/auth";

export const dynamic = "force-dynamic";

// POST { phone | email, purpose: "login" | "reset" } → sends a 6-digit OTP.
// login = phone only (creates the account on verify); reset = phone or email of an existing account.
// 429 { error, retryAfter } when sent too often (60 s cooldown, 5/hour, 10/day per number, 20/hour per IP).
export async function POST(request) {
    try {
        const body = await request.json().catch(() => ({}));
        const purpose = body.purpose === "reset" ? "reset" : "login";
        const id = parseIdentifier(body.phone || body.email);
        if (!id) return err("Please enter a valid 10-digit mobile number or email.", 400);
        if (purpose === "login" && id.channel !== "sms") return err("OTP login works with a mobile number.", 400);

        if (purpose === "reset" && !(await findUser(id))) {
            return err(id.channel === "sms" ? "No account found with this mobile number." : "No account found with this email.", 404);
        }

        // `npm run dev` only: no SMS, no rate limit — verify accepts any 6 digits.
        if (process.env.NODE_ENV === "development" && purpose === "login") {
            return Response.json({ ok: true, channel: id.channel, resendIn: 60, expiresIn: OTP_TTL_MS / 1000 });
        }

        const ip = clientIp(request);
        const wait = await otpSendBlockedFor(id.target, ip);
        if (wait) {
            const mins = Math.ceil(wait / 60);
            return err(wait <= 60 ? `Please wait ${wait}s before requesting another OTP.` : `Too many OTP requests. Try again in ${mins} min.`, 429, { retryAfter: wait });
        }

        const code = testOtpFor(id) || String(crypto.randomInt(100000, 1000000));
        await prisma.authCode.create({
            data: { kind: `otp_${purpose}`, target: id.target, codeHash: hashOtp(id.target, code), ip, expiresAt: new Date(Date.now() + OTP_TTL_MS) },
        });
        if (!testOtpFor(id)) await sendOtp(id, code);
        purgeOldCodes().catch(() => {});

        return Response.json({ ok: true, channel: id.channel, resendIn: 60, expiresIn: OTP_TTL_MS / 1000 });
    } catch (e) {
        console.error("otp/send", e);
        return err("Could not send OTP. Please try again.", 500);
    }
}
