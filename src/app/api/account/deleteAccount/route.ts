import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { auth } from "@/auth";

export async function POST(req: Request) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
        
        const { accountId } = await req.json();
        
        if (!accountId) {
            return NextResponse.json({ error: "Account ID is required" }, { status: 400 });
        }

        // Verify the account belongs to the logged-in user and delete it
        await db.account.delete({
            where: {
                id: accountId,
                userId: session.user.id
            }
        });
        
        return NextResponse.json({ success: true });
    } catch(err) {
        console.error("Error deleting account:", err);
        return NextResponse.json({ error: "Error deleting account" }, { status: 500 });
    }
}
