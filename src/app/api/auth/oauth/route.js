import prisma from "../../../../../lib/prisma";
import { supabase } from "../../../../../lib/supabase";
import { err, clientIp, publicUser } from "../../../../../lib/auth";

export const dynamic = "force-dynamic";

const NONCE = /^[a-f0-9]{32,128}$/;
const HANDOFF_TTL_MS = 10 * 60 * 1000;

// Google / Apple login (Supabase OAuth, page: src/app/auth/social).
//   POST { access_token, nonce? } → verifies the Supabase token, finds/creates the user → { user, needsProfile }.
//        With a nonce (login started from the mobile app) the result is also parked for the app to poll.
//   POST { poll: nonce }          → 200 { user, needsProfile } once, or 202 { pending: true }.
// ponytail: app ↔ system-browser handoff is by polling a random nonce (no deep-link plugin, ships via OTA);
// switch to tauri-plugin-deep-link if the "go back to the app" step bothers users.
export async function POST(request) {
    try {
        const body = await request.json().catch(() => ({}));

        if (body.poll !== undefined) {
            if (!NONCE.test(String(body.poll))) return err("Invalid request.", 400);
            const row = await prisma.authCode.findFirst({
                where: { kind: "handoff", target: body.poll, expiresAt: { gt: new Date() } },
            });
            if (!row) return Response.json({ pending: true }, { status: 202 });
            await prisma.authCode.deleteMany({ where: { id: row.id } });
            return Response.json(row.payload);
        }

        if (!supabase) return err("Login is not configured.", 500);
        if (!body.access_token) return err("Missing token.", 400);
        if (body.nonce && !NONCE.test(String(body.nonce))) return err("Invalid request.", 400);

        const { data, error } = await supabase.auth.getUser(body.access_token);
        const au = data?.user;
        if (error || !au) return err("Login session expired. Please try again.", 401);
        const email = au.email?.toLowerCase();
        if (!email) return err("Your Google/Apple account did not share an email.", 400);
        const name = (au.user_metadata?.full_name || au.user_metadata?.name || "").trim();

        let user = await prisma.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });
        if (!user) user = await prisma.user.create({ data: { email, fullName: name, gender: "" } });
        else if (!user.fullName && name) user = await prisma.user.update({ where: { id: user.id }, data: { fullName: name } });

        const result = { message: "Login successful", user: publicUser(user), needsProfile: !user.fullName };
        if (body.nonce) {
            await prisma.authCode.create({
                data: { kind: "handoff", target: body.nonce, payload: JSON.parse(JSON.stringify(result)), ip: clientIp(request), expiresAt: new Date(Date.now() + HANDOFF_TTL_MS) },
            });
        }
        return Response.json(result);
    } catch (e) {
        console.error("auth/oauth", e);
        return err("Login failed. Please try again.", 500);
    }
}
