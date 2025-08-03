import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";
import GmailAccount from "@/lib/gmail-account";
import { syncEmailsToDatabase } from "@/lib/sync-to-db";

export const POST = async (req: NextRequest) => {
    const { accountId, userId } = await req.json();
    if (!accountId || !userId) return NextResponse.json({ error: "Missing accountId or userId" }, { status: 400 });

    const dbAccount = await db.account.findUnique({ where: { id: accountId, userId } });
    if (!dbAccount)
        return NextResponse.json({ error: "Account not found" }, { status: 404 });

    try {
        if (!dbAccount.refresh_token) {
            return NextResponse.json({ error: "Invalid Gmail account" }, { status: 400 });
        }

        // This is a Gmail account
        const account = new GmailAccount(dbAccount.access_token, dbAccount.refresh_token, accountId);
        await account.syncEmails();

        return NextResponse.json({ success: true }, { status: 200 });
    } catch (error) {
        console.error('Error during initial sync:', error);
        return NextResponse.json({ error: "Initial sync failed" }, { status: 500 });
    }
};