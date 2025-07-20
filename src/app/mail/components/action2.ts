'use server';
// import { experimental_streamText } from 'ai';
import { CohereClient } from 'cohere-ai';

const cohere = new CohereClient({
    token: process.env.COHERE_API_KEY!,
});

export async function generateEmail(context: string, prompt: string) {

    const fullPrompt = `
You are an AI email assistant embedded in an email client app. Your purpose is to help the user compose emails by providing suggestions and relevant information based on the context of their previous emails.

THE TIME NOW IS ${new Date().toLocaleString()}

START CONTEXT BLOCK
${context}
END OF CONTEXT BLOCK

USER PROMPT:
${prompt}

When responding, please keep in mind:
- Be helpful, clever, and articulate. 
- Rely on the provided email context to inform your response.
- If the context does not contain enough information to fully address the prompt, politely give a draft response.
- Avoid apologizing for previous responses. Instead, indicate that you have updated your knowledge based on new information.
- Do not invent or speculate about anything that is not directly supported by the email context.
- Keep your response focused and relevant to the user's prompt.
- Don't add fluff like 'Here’s your email' or anything like that.
- Directly output the email. No need to say 'Subject' or 'Here is your email'.
`;

    try {
        const response = await cohere.generate({
            model: 'command-r-plus',
            prompt: fullPrompt,
            maxTokens: 400,
            temperature: 0.7,
        });

        const output = response.generations?.[0]?.text?.trim() || '';
        // console.log('\n✅ Final Email Output:\n');
        // console.log(output);
        return output;
    } catch (err) {
        console.error('❌ Error during generation:', err);
        return 'Something went wrong.';
    }
}


export async function generate(input: string) {
    const prompt = `
ALWAYS RESPOND IN PLAIN TEXT, no HTML or markdown.
You are a helpful AI embedded in an email client app that is used to autocomplete sentences, similar to Gmail Smart Compose.

The traits of AI include expert knowledge, helpfulness, cleverness, and articulateness.
AI is a well-behaved and well-mannered individual.
AI is always friendly, kind, and inspiring, and is eager to provide vivid and thoughtful responses to the user.

I am writing a piece of text in a Notion-style text editor.
Help me complete my train of thought here: <input>${input}</input>

Keep the tone of the text consistent with the rest of the text.
Keep the response short and sweet. Act like a copilot — finish my sentence if needed, but don't generate a whole new paragraph.

Do not add fluff like "I'm here to help you" or "I'm a helpful AI" or anything like that.

Example:
Input: Dear Alice, I'm sorry to hear that you are feeling down.
Output: Unfortunately, I can't help you with that.

Your output is directly concatenated to the input, so do not add any new lines or formatting — just plain text.
`;

    try {
        const response = await cohere.generate({
            model: 'command-r-plus',
            prompt,
            maxTokens: 60,
            temperature: 0.6,
        });

        const result = response.generations?.[0]?.text?.trim() || '';

        return {
            output: result,
        };
    } catch (error) {
        console.error('❌ Error generating completion:', error);
        return {
            output: '...something went wrong.',
        };
    }
}