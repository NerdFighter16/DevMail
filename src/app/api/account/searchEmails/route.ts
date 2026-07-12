import { NextResponse } from "next/server";
import { getAuthUserId, authoriseAccountAccess } from "../util";
import { db } from "@/server/db";

export async function POST(req: Request) {
    try {
        const userId = await getAuthUserId();
        if (!userId) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const body = await req.json();
        const { accountId, query } = body;

        const account = await authoriseAccountAccess(accountId, userId);
        
        // Split the query into words (tokens) to simulate a search engine
        // This ensures "Siddhant linkedin" matches "Siddhant yadav on linkedin"
        const queryTerms = query.split(/\s+/).filter(Boolean);

        const searchResults = await db.email.findMany({
            where: {
                thread: { accountId: account.id },
                AND: queryTerms.map((term: string) => ({
                    OR: [
                        { subject: { contains: term, mode: 'insensitive' } },
                        { bodySnippet: { contains: term, mode: 'insensitive' } },
                        { from: { address: { contains: term, mode: 'insensitive' } } },
                        { from: { name: { contains: term, mode: 'insensitive' } } }
                    ]
                }))
            },
            take: 20,
            orderBy: { receivedAt: 'desc' },
            select: {
                id: true,
                subject: true,
                bodySnippet: true,
                from: { select: { address: true, name: true } },
                to: { select: { address: true, name: true } },
                receivedAt: true,
                threadId: true
            }
        });

        // Map it to a hits structure if the frontend expects it, or just return results
        // Assuming the frontend might expect a `hits` array due to Orama's format:
        return NextResponse.json({
            hits: searchResults.map(email => ({
                id: email.id,
                document: {
                    title: email.subject,
                    from: email.from.name ? `${email.from.name} <${email.from.address}>` : email.from.address,
                    to: email.to.map(t => t.name ? `${t.name} <${t.address}>` : t.address),
                    rawBody: email.bodySnippet,
                    threadId: email.threadId
                }
            }))
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
