
import { CohereClient } from 'cohere-ai';
import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { auth } from "@/auth";
import { getEmbeddingsBatch } from "@/lib/embeddings";
import { turndown } from '@/lib/turndown';

const cohere = new CohereClient({
    token: process.env.COHERE_API_KEY!,
});

export async function POST(req: Request) {
    try {
        const session = await auth();
        const userId = session?.user?.id;
        if (!userId) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { messages, accountId } = await req.json();
        const lastMessage = messages[messages.length - 1];

        // 1. Get the vector embedding for the user's prompt
        const queryVector = await getEmbeddingsBatch([lastMessage.content]);
        const formattedVector = `[${queryVector[0].join(',')}]`;

        // 2. Perform Hybrid Search via Raw SQL (Vector Similarity + Account Filter)
        const resultIds = await db.$queryRaw<{ id: string }[]>`
            SELECT "Email".id
            FROM "Email"
            JOIN "Thread" ON "Email"."threadId" = "Thread".id
            WHERE "Thread"."accountId" = ${accountId}
            ORDER BY "Email".embedding <=> ${formattedVector}::vector
            LIMIT 5;
        `;

        console.log(resultIds.length + ' hits found via PGVector');

        // Fetch full email payloads for the matched IDs
        const emails = await db.email.findMany({
            where: {
                id: { in: resultIds.map(r => r.id) }
            },
            select: {
                id: true,
                subject: true,
                bodySnippet: true,
                body: true,
                sentAt: true,
                from: { select: { name: true, address: true } },
                to: { select: { name: true, address: true } }
            }
        });

        // Prepare context for Cohere
        const contextBlock = emails.map((email) => {
            const parsedBody = turndown.turndown(email.body ?? email.bodySnippet ?? "");
            return `From: ${email.from.name} <${email.from.address}>\nTo: ${email.to.map(t => `${t.name} <${t.address}>`).join(', ')}\nSent At: ${email.sentAt.toLocaleString()}\nSubject: ${email.subject}\nBody: ${parsedBody}`;
        }).join('\n\n---\n\n');

        // Compose the prompt for Cohere
        const prompt = `
You are an AI email assistant embedded in an email client app. Your purpose is to help the user compose emails by answering questions, providing suggestions, and offering relevant information based on the context of their previous emails.
THE TIME NOW IS ${new Date().toLocaleString()}

START CONTEXT BLOCK
${contextBlock}
END OF CONTEXT BLOCK

When responding, please keep in mind:
- Be helpful, clever, and articulate.
- Rely on the provided email context to inform your responses.
- If the context does not contain enough information to answer a question, politely say you don't have enough information.
- Avoid apologizing for previous responses. Instead, indicate that you have updated your knowledge based on new information.
- Do not invent or speculate about anything that is not directly supported by the email context.
- Keep your responses concise and relevant to the user's questions or the email being composed.
`;

        // Call Cohere's chat endpoint
        const response = await cohere.chat({
            model: "command-r-08-2024", // Switched to the faster RAG model
            message: lastMessage.content,
            chatHistory: messages
                .filter((m: any) => m.role === "user" || m.role === "assistant")
                .map((m: any) => ({
                    role: m.role === "user" ? "USER" : "CHATBOT",
                    message: m.content,
                })),
            preamble: prompt,
        });

        // Log and return the response
        // console.log("Cohere response:", response);

        // Optionally, update chatbot interaction count here

        return NextResponse.json({ response: response.text });
    } catch (error) {
        console.log(error);
        return NextResponse.json({ error: "error" }, { status: 500 });
    }
}