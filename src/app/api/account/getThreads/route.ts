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
        const { accountId, tab, done } = body;

        const account = await authoriseAccountAccess(accountId, userId);

        let filter: Prisma.ThreadWhereInput = {}
        if (tab === "inbox") {
            filter = inboxFilter(account.id)
        } else if (tab === "sent") {
            filter = sentFilter(account.id)
        } else if (tab === "drafts") {
            filter = draftFilter(account.id)
        }

        filter.done = {
            equals: done
        }

        const threads = await db.thread.findMany({
            where: filter,
            include: {
                emails: {
                    orderBy: {
                        sentAt: "asc"
                    },
                    select: {
                        from: true,
                        to: true,
                        cc: true,
                        bcc: true,
                        body: true,
                        bodySnippet: true,
                        emailLabel: true,
                        subject: true,
                        sysLabels: true,
                        id: true,
                        sentAt: true,
                        internetMessageId: true
                    }
                }
            },
            take: 15,
            orderBy: {
                lastMessageDate: "desc"
            }
        })
        return NextResponse.json(threads);

    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
