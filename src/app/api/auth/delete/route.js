import { NextResponse } from 'next/server';
import prisma from "../../../../../lib/prisma";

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

export async function DELETE(request) {
    try {
        const body = await request.json();
        const { id, email } = body;

        if (!id && !email) {
            return corsResponse({ error: 'User id or email is required' }, { status: 400 });
        }
        // Phone-only accounts have no email, so newer clients send the id.
        const where = id ? { id: Number(id) } : { email };

        // Verify user exists
        const user = await prisma.user.findUnique({ where });
        if (!user) {
            return corsResponse({ error: 'User not found' }, { status: 404 });
        }

        // Delete related tasbih users and zikr history where they match user's mobile or fullName
        const deleteConditions = [];
        if (user.mobile) deleteConditions.push({ mobileNumber: user.mobile });
        if (user.fullName) deleteConditions.push({ fullName: user.fullName });

        // Build zikr delete conditions (model fields: mobile, fullName)
        const zikrDeleteConditions = [];
        if (user.mobile) zikrDeleteConditions.push({ mobile: user.mobile });
        if (user.fullName) zikrDeleteConditions.push({ fullName: user.fullName });

        // Run deletes in a transaction: delete tasbih users, delete zikr rows, then delete user
        // Never deleteMany({ where: {} }): with no name/mobile that would wipe everyone's rows.
        await prisma.$transaction([
            ...(deleteConditions.length ? [prisma.tasbihUser.deleteMany({ where: { OR: deleteConditions } })] : []),
            ...(zikrDeleteConditions.length ? [prisma.zikr.deleteMany({ where: { OR: zikrDeleteConditions } })] : []),
            prisma.user.delete({ where: { id: user.id } })
        ]);

        return corsResponse({ message: 'User deleted' }, { status: 200 });
    } catch (error) {
        console.error('Error deleting user:', error);
        return corsResponse({ error: 'Failed to delete user' }, { status: 500 });
    }
}
