// import { OpenAIApi, Configuration } from "openai-edge";

// const config = new Configuration({
//     apiKey: process.env.OPENAI_API_KEY,
// });

// const openai = new OpenAIApi(config);

// export async function getEmbeddings(text: string) {
//     try {
//         const response = await openai.createEmbedding({
//             model: "text-embedding-ada-002",
//             input: text.replace(/\n/g, " "),
//         });
//         const result = await response.json();
//         // console.log(result)
//         return result.data[0].embedding as number[];
//     } catch (error) {
//         console.log("error calling openai embeddings api", error);
//         throw error;
//     }
// }

// cohereEmbeddings.ts
import { CohereClient } from "cohere-ai";
import 'dotenv/config';
// Create a client with your API key
const cohere = new CohereClient({
    token: process.env.COHERE_API_KEY || "", // Add your key to .env
});



export async function getEmbeddings(text: string) {
    try {
        const response = await cohere.embed({
            texts: [text.replace(/\n/g, " ")],//sending a single text input to the Cohere embedding API after replacing all line breaks (\n) with spaces.
            model: "embed-english-v3.0", // or "embed-multilingual-v3.0"
            inputType: "search_document", // required: "search_document", "search_query", or "classification"
        });

        // Cohere returns { embeddings: number[][] }
        // We access the first (and only) embedding
        // console.log(response.embeddings)
        // const embeddings = response.embeddings
        // console.log(embeddings[0].length)
        //@ts-ignore
        const embedding = response.embeddings[0];
        return embedding;
    } catch (error) {
        console.error("Error calling Cohere embeddings API:", error);
        throw error;
    }
}

// console.log(await getEmbeddings("Hello, world!"));
