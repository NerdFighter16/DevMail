import { NextResponse } from "next/server";
import { getAuthUserId, authoriseAccountAccess } from "../util";

export async function POST(req: Request) {
    try {
        const userId = await getAuthUserId();
        if (!userId) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const body = await req.json();
        const { accountId, query } = body;

        const account = await authoriseAccountAccess(accountId, userId);
        
        const { OramaManager } = await import('@/lib/orama');
        const oramaManager = new OramaManager(account.id);
        await oramaManager.initialize();

        const searchResults = await oramaManager.search({
            term: query,
        });

        return NextResponse.json(searchResults);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
