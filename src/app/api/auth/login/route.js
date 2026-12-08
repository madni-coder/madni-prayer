import { NextResponse } from 'next/server';
import prisma from "../../../../../lib/prisma";
import { supabase } from "../../../../../lib/supabase";
import { parseIdentifier, findUser, checkPassword, passwordBlocked, recordPasswordFail, clientIp, publicUser } from "../../../../../lib/auth";

// ─── CORS helpers ─────────────────────────────────────────────────────────────
const CORS_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function corsResponse(body, init = {}) {
    const { status = 200, headers = {} } = init;
    return NextResponse.json(body, {
        status,
        headers: { ...CORS_HEADERS, ...headers },
    });
}

export async function OPTIONS() {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
}
// ──────────────────────────────────────────────────────────────────────────────

// POST { email | phone | identifier, password } → { message, user, session }.
// Old app builds send { email, password }; keep that shape working.
// Accounts with passwordHash (new signups / reset via OTP) are checked here;
// older email accounts fall back to Supabase Auth.
export async function POST(request) {
    try {
        const body = await request.json();
        const { password } = body;
        const raw = body.identifier ?? body.email ?? body.phone;
        const id = parseIdentifier(raw);

        if (!raw || !password) {
            return corsResponse({ error: 'Email/mobile and password are required' }, { status: 400 });
        }
        if (!id) {
            return corsResponse({ error: 'Enter a valid email or 10-digit mobile number' }, { status: 400 });
        }
        if (await passwordBlocked(id.target)) {
            return corsResponse({ error: 'Too many wrong attempts. Try again in 15 minutes or use Forgot Password.' }, { status: 429 });
        }

        const user = await findUser(id);
        const fail = async () => {
            await recordPasswordFail(id.target, clientIp(request));
            return corsResponse({ error: 'Invalid email/mobile or password' }, { status: 401 });
        };

        if (user?.passwordHash) {
            if (!checkPassword(password, user.passwordHash)) return fail();
            return corsResponse({ message: 'Login successful', user: publicUser(user), session: null }, { status: 200 });
        }

        // Legacy email accounts: password lives in Supabase Auth.
        if (id.channel !== 'email' || !user?.email) return fail();
        if (!supabase) {
            return corsResponse({ error: 'Supabase authentication is not configured.' }, { status: 500 });
        }
        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({ email: user.email, password });
        if (authError) return fail();

        return corsResponse(
            { message: 'Login successful', user: publicUser(user), session: authData.session },
            { status: 200 }
        );
    } catch (error) {
        console.error('Error logging in:', error);
        return corsResponse({ error: 'Failed to login' }, { status: 500 });
    }
}
