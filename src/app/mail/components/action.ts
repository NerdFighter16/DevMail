// 'use server';
// // import TurndownService from 'turndown'

// import { streamText } from 'ai';
// import { openai } from '@ai-sdk/openai';
// import { createStreamableValue } from 'ai/rsc';
// import { log } from 'console';

// export async function generateEmail(context: string, prompt: string) {
//     console.log("📨 [generateEmail] Context received:", context);
//     const stream = createStreamableValue('');

//     (async () => {
//         try {
//             const { textStream } = await streamText({
//                 model: openai('gpt-4-turbo'),
//                 prompt: `
//         You are an AI email assistant embedded in an email client app. Your purpose is to help the user compose emails by providing suggestions and relevant information based on the context of their previous emails.

//         THE TIME NOW IS ${new Date().toLocaleString()}

//         START CONTEXT BLOCK
//         ${context}
//         END OF CONTEXT BLOCK

//         USER PROMPT:
//         ${prompt}

//         When responding, please keep in mind:
//         - Be helpful, clever, and articulate.
//         - Rely on the provided email context to inform your response.
//         - If the context does not contain enough information to fully address the prompt, politely give a draft response.
//         - Avoid apologizing for previous responses. Instead, indicate that you have updated your knowledge based on new information.
//         - Do not invent or speculate about anything that is not directly supported by the email context.
//         - Keep your response focused and relevant to the user's prompt.
//         - Don't add fluff like 'Here’s your email' or anything like that.
//         - Directly output the email. No need to say 'Subject' or 'Here is your email'.
//         `,
//             });

//             console.log("✅ [generateEmail] textStream initialized");

//             let i = 0;
//             for await (const token of textStream) {
//                 console.log(`📤 [generateEmail] Token #${++i}:`, JSON.stringify(token));
//                 stream.update(token);
//             }
//             console.log("✅ [generateEmail] Streaming complete");
//             stream.done();
//         } catch (error) {
//             console.error("❌ [generateEmail] Error during streaming:", error);
//             stream.done(); // ensure the stream ends even on failure
//         }
//     })();

//     return { output: stream.value };
// }

// export async function generate(input: string) {
//     const stream = createStreamableValue('');

//     console.log("input", input);
//     (async () => {
//         const { textStream } = await streamText({
//             model: openai('gpt-4'),
//             prompt: `
//             ALWAYS RESPOND IN PLAIN TEXT, no html or markdown.
//             You are a helpful AI embedded in a email client app that is used to autocomplete sentences, similar to google gmail autocomplete
//             The traits of AI include expert knowledge, helpfulness, cleverness, and articulateness.
//             AI is a well-behaved and well-mannered individual.
//             AI is always friendly, kind, and inspiring, and he is eager to provide vivid and thoughtful responses to the user.
//             I am writing a piece of text in a notion text editor app.
//             Help me complete my train of thought here: <input>${input}</input>
//             keep the tone of the text consistent with the rest of the text.
//             keep the response short and sweet. Act like a copilot, finish my sentence if need be, but don't try to generate a whole new paragraph.
//             Do not add fluff like "I'm here to help you" or "I'm a helpful AI" or anything like that.

//             Example:
//             Dear Alice, I'm sorry to hear that you are feeling down.

//             Output: Unfortunately, I can't help you with that.

//             Your output is directly concatenated to the input, so do not add any new lines or formatting, just plain text.
//             `,
//         });

//         for await (const delta of textStream) {
//             stream.update(delta);
//         }

//         stream.done();
//     })();

//     return { output: stream.value };
// }
// // import { createStreamableValue } from 'ai/rsc';

// export async function testOpenAI() {
//     const stream = createStreamableValue('');
//     (async () => {
//         try {
//             const { textStream } = await streamText({
//                 model: openai('gpt-3.5-turbo'),
//                 prompt: "Say hello world.",
//             });
//             for await (const token of textStream) {
//                 console.log("Token:", token);
//                 stream.update(token);
//             }
//             stream.done();
//         } catch (error) {
//             console.error("Error:", error);
//             stream.done();
//         }
//     })();
//     return { output: stream.value };
// }
// testOpenAI();