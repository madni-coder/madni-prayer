import prisma from "../../../../../../lib/prisma";
import {
    err, parseIdentifier, hashOtp, safeEqual, findUser, findOrCreatePhoneUser,
    hashPassword, publicUser, OTP_MAX_ATTEMPTS,
} from "../../../../../../lib/auth";

export const dynamic = "force-dynamic";

// POST { phone | email, code, purpose: "login" | "reset", newPassword? }
// → { user, needsProfile }. "reset" also sets the new password and logs in.
export async function POST(request) {
    try {
        const body = await request.json().catch(() => ({}));
        const purpose = body.purpose === "reset" ? "reset" : "login";
        const id = parseIdentifier(body.phone || body.email);
        const code = String(body.code || "").trim();
        if (!id || !/^\d{6}$/.test(code)) return err("Enter the 6-digit OTP.", 400);
        if (purpose === "reset" && String(body.newPassword || "").length < 6) {
            return err("New password must be at least 6 characters.", 400);
        }

        // `npm run dev` only: any 6 digits log in (see otp/send).
        if (process.env.NODE_ENV === "development" && purpose === "login") {
            const user = await findOrCreatePhoneUser(id);
            return Response.json({ message: "Verified", user: publicUser(user), needsProfile: !user.fullName });
        }

        const row = await prisma.authCode.findFirst({
            where: { kind: `otp_${purpose}`, target: id.target, codeHash: { not: null } },
            orderBy: { createdAt: "desc" },
        });
        if (!row || row.expiresAt < new Date()) return err("OTP expired. Please request a new one.", 400);
        if (row.attempts >= OTP_MAX_ATTEMPTS) return err("Too many wrong attempts. Please request a new OTP.", 429);

        if (!safeEqual(hashOtp(id.target, code), row.codeHash)) {
            await prisma.authCode.update({ where: { id: row.id }, data: { attempts: { increment: 1 } } });
            const left = OTP_MAX_ATTEMPTS - row.attempts - 1;
            return left > 0
                ? err(`Wrong OTP. ${left} attempt${left === 1 ? "" : "s"} left.`, 400)
                : err("Too many wrong attempts. Please request a new OTP.", 429);
        }

        // Single use: only the request that flips codeHash to null wins.
        const used = await prisma.authCode.updateMany({ where: { id: row.id, codeHash: row.codeHash }, data: { codeHash: null } });
        if (!used.count) return err("OTP expired. Please request a new one.", 400);

        let user;
        if (purpose === "login") {
            user = await findOrCreatePhoneUser(id);
        } else {
            user = await findUser(id);
            if (!user) return err("Account not found.", 404);
            user = await prisma.user.update({
                where: { id: user.id },
                data: { passwordHash: hashPassword(String(body.newPassword)), password: null },
            });
        }

        return Response.json({ message: "Verified", user: publicUser(user), needsProfile: !user.fullName });
    } catch (e) {
        console.error("otp/verify", e);
        return err("Verification failed. Please try again.", 500);
    }
}
