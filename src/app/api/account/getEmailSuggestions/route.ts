import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { getAuthUserId, authoriseAccountAccess } from "../util";

export async function POST(req: Request) {
    try {
        const userId = await getAuthUserId();
        if (!userId) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const body = await req.json();
        const { accountId } = body;

        await authoriseAccountAccess(accountId, userId);

        const suggestions = await db.emailAddress.findMany({
            where: {
                accountId,
            },
            select: {
                address: true,
                name: true,
            },
        });

        return NextResponse.json(suggestions);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
