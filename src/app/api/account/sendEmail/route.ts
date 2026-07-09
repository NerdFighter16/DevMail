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
        const { accountId, to, cc, bcc, subject, body: emailBody, threadId } = body;

        const account = await authoriseAccountAccess(accountId, userId);
        
        if (!account.access_token || !account.refresh_token) {
            return NextResponse.json({ error: "Missing access or refresh token" }, { status: 400 });
        }

        const gmailAccount = new GmailAccount(account.access_token, account.refresh_token, account.id);
        
        await gmailAccount.sendEmail({
            to,
            from: { name: account.name, address: account.emailAdress },
            cc,
            bcc,
            subject: subject ?? '',
            body: emailBody ?? '',
            threadId,
        });

        // Sync emails after sending
        gmailAccount.syncEmails().catch(console.error);
        
        return NextResponse.json({ success: true });
    } catch (error: any) {
        if (error.message?.includes('invalid_grant') || error.message?.includes('Authentication expired')) {
            return NextResponse.json({ error: 'Your Gmail authentication has expired. Please reconnect your account.' }, { status: 401 });
        }
        return NextResponse.json({ error: `Error sending email: ${error.message}` }, { status: 500 });
    }
}
