import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { getAuthUserId } from "../util";

export async function POST() {
    try {
        const userId = await getAuthUserId();
        if (!userId) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const accounts = await db.account.findMany({
            where: {
                userId,
            },
            select: {
                id: true, emailAdress: true, name: true
            }
        });

        return NextResponse.json(accounts);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
