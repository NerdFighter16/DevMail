import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { getAuthUserId, authoriseAccountAccess } from "../util";
import type { Prisma } from "@prisma/client";

const inboxFilter = (accountId: string): Prisma.ThreadWhereInput => ({
    accountId,
    inboxStatus: true
})

const sentFilter = (accountId: string): Prisma.ThreadWhereInput => ({
    accountId,
    sentStatus: true
})

const draftFilter = (accountId: string): Prisma.ThreadWhereInput => ({
    accountId,
    draftStatus: true
})

export async function POST(req: Request) {
    try {
        const userId = await getAuthUserId();
        if (!userId) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const body = await req.json();
        const { accountId, tab } = body;

        const account = await authoriseAccountAccess(accountId, userId);

        let filter: Prisma.ThreadWhereInput = {}
        if (tab === "inbox") {
            filter = inboxFilter(account.id)
        } else if (tab === "sent") {
            filter = sentFilter(account.id)
        } else if (tab === "drafts") {
            filter = draftFilter(account.id)
        }

        const count = await db.thread.count({
            where: filter
        })
        return NextResponse.json(count);

    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
