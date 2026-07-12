
import { CohereClient } from 'cohere-ai';
import { NextResponse } from "next/server";
import { OramaManager } from "@/lib/orama";
import { db } from "@/server/db";
import { auth } from "@/auth";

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
        const oramaManager = new OramaManager(accountId);
        await oramaManager.initialize();

        const lastMessage = messages[messages.length - 1];

        const context = await oramaManager.vectorSearch({ prompt: lastMessage.content });
        console.log(context.hits.length + ' hits found');
        // console.log(context.hits.map(hit => hit.document));

        // Prepare context for Cohere
        const contextBlock = context.hits.map((hit) => JSON.stringify(hit.document)).join('\n');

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
            model: "command-r-plus-08-2024", // or another Cohere chat model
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