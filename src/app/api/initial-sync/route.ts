import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";
import Account from "@/lib/accounts";
import { syncEmailsToDatabase } from "@/lib/sync-to-db";

export const POST = async (req: NextRequest) => {
    const { accountId, userId } = await req.json();
    if (!accountId || !userId) return NextResponse.json({ error: "Missing accountId or userId" }, { status: 400 });


    const dbAccount = await db.account.findUnique({ where: { id: accountId, userId } });
    if (!dbAccount)
        return NextResponse.json({ error: "Account not found" }, { status: 404 });
    const account = new Account(dbAccount.access_token);
    const response = await account.performInitialSync();

    if (!response) {
        return NextResponse.json({ error: "Initial sync failed" }, { status: 500 });
    }

    const { emails, deltaToken } = response;
    // console.log("emails received", emails);
    await db.account.update({
        where: { id: accountId },
        data: {
            nextDeltaToken: deltaToken,
        }
    });

    await syncEmailsToDatabase(emails, accountId);

    console.log("sync Complete ", deltaToken);

    // await syncEmailsToDatabase(emails);
    return NextResponse.json({ success: true }, { status: 200 });
};