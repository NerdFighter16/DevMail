import { NextResponse } from "next/server";
import { getAuthUserId, authoriseAccountAccess } from "../util";
import GmailAccount from "@/lib/gmail-account";

export async function POST(req: Request) {
    try {
        const userId = await getAuthUserId();
        if (!userId) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const body = await req.json();
        const { accountId } = body;

        const account = await authoriseAccountAccess(accountId, userId);
        
        if (account.refresh_token && account.access_token) {
            const acc = new GmailAccount(account.access_token, account.refresh_token, accountId);
            await acc.syncEmails();
        }
        
        return NextResponse.json({ success: true });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
