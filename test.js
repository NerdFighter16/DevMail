import { CohereClient } from 'cohere-ai';
// import 'dotenv/config'; // Loads .env variables

const cohere = new CohereClient({
    token: process.env.COHERE_API_KEY,
});

async function testEmailGeneration() {
    const context = `
  Client: Hi, I recently purchased a product but haven't received the shipping info yet. Can you please update me?
  `;

    const prompt = `
  Write a friendly and professional response reassuring the client, and provide tracking details.
  `;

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
        console.log('\n✅ Final Email Output:\n');
        console.log(output);
    } catch (err) {
        console.error('❌ Error during generation:', err);
    }
}

testEmailGeneration();
