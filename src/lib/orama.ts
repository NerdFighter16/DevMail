import { create, insert, search, save, load, type AnyOrama, remove } from "@orama/orama";
import { persist, restore } from "@orama/plugin-data-persistence";
import { db } from "@/server/db";
import { getEmbeddingsBatch } from "@/lib/embeddings";

export class OramaManager {
    // @ts-ignore
    private orama: AnyOrama;
    private accountId: string;

    constructor(accountId: string) {
        this.accountId = accountId;
    }

    async saveIndex() {
        const index = await persist(this.orama, 'json');
        await db.account.update({
            where: { id: this.accountId },
            data: { oramaIndex: index }
        });
    }

    async initialize() {
        const account = await db.account.findUnique({
            where: { id: this.accountId },
            // select: { binaryIndex: true }
        });

        // console.log(this.accountId, account)
        if (!account) throw new Error('Account not found');

        if (account.oramaIndex) {
            this.orama = await restore('json', account.oramaIndex as any);
        } else {
            this.orama = await create({

                // In the schema definition, add id field
                schema: {
                    id: "string", // Add this for unique identification
                    emailId: "string",
                    title: "string",
                    body: "string",
                    rawBody: "string",
                    from: 'string',
                    to: 'string[]',
                    sentAt: 'string',
                    embeddings: 'vector[1024]',
                    threadId: 'string'
                },
            });
            await this.saveIndex();
        }
    }


    async vectorSearch({ prompt, numResults = 10 }: { prompt: string, numResults?: number }) {
        const embeddingsResponse = await getEmbeddingsBatch([prompt]);
        const embeddings = embeddingsResponse[0];
        // console.log(embeddings.length)

        const results = await search(this.orama, {
            mode: 'hybrid',//search for both the keywords/text and also the vector/embedding
            term: prompt,
            vector: {
                value: embeddings,
                property: 'embeddings'
            },
            similarity: 0.80,
            limit: numResults,
            // hybridWeights: {
            //     text: 0.8,
            //     vector: 0.2,
            // }
        })
        // console.log(results.hits.map(hit => hit.document))
        return results
    }

    async search(params: any) {
        return await search(this.orama, params);
    }

    async insert(document: any) {
        await insert(this.orama, document);
        await this.saveIndex();
    }

    async remove(id: string) {
        await remove(this.orama, id);
        await this.saveIndex();
    }

    async update(id: string, document: any) {
        await remove(this.orama, id);
        await insert(this.orama, document);
        await this.saveIndex();
    }

    // async debugIndex() {
    //     const allDocs = await search(this.orama, {
    //         term: "*",
    //         limit: 1000
    //     });

    //     console.log("First document embedding length:",
    //         allDocs.hits[0]?.document.embeddings?.length);
    // }
}

// Add this to orama.ts temporarily

// // Usage example:
// async function main() {
//     // const oramaManager = new OramaManager('129741');
//     // await oramaManager.initialize();

//     // Insert a document
//     // const emails = await db.email.findMany({
//     //     where: {
//     //         thread: { accountId: '67358' }
//     //     },
//     //     select: {
//     //         subject: true,
//     //         bodySnippet: true,
//     //         from: { select: { address: true, name: true } },
//     //         to: { select: { address: true, name: true } },
//     //         sentAt: true,
//     //     },
//     //     take: 100
//     // })
//     // await Promise.all(emails.map(async email => {
//     //     // const bodyEmbedding = await getEmbeddings(email.bodySnippet || '');
//     //     // console.log(bodyEmbedding)
//     //     await oramaManager.insert({
//     //         title: email.subject,
//     //         body: email.bodySnippet,
//     //         from: `${email.from.name} <${email.from.address}>`,
//     //         to: email.to.map(t => `${t.name} <${t.address}>`),
//     //         sentAt: email.sentAt.getTime(),
//     //         // bodyEmbedding: bodyEmbedding,
//     //     })
//     // }))

//     // await oramaManager.insert({
//     //     title: "Test Resume",
//     //     body: "This is a test email body about a resume.",
//     //     rawBody: "This is a test email body about a resume.",
//     //     from: "John Doe <john@example.com>",
//     //     to: ["Jane Doe <jane@example.com>"],
//     //     sentAt: new Date().toISOString(),
//     //     threadId: "thread-1"
//     // });

//     // Search
//     const oramaManager = account.searchEmails.mutate
//     const searchResults = await oramaManager.search({
//         term: "Devpost",
//     });

//     console.log(searchResults.hits.map((hit) => hit.document));
// }

// // main().catch(console.error);
// const oramaAccountId = "130137"; // Make sure this matches your Orama index/account

// async function main() {
//     // let account = new Account(accessToken);

//     // // Sync emails (optional, if you want to ensure data is present)
//     // await account.syncEmails();

//     // Initialize OramaManager
//     const oramaManager = new OramaManager(oramaAccountId);
//     await oramaManager.initialize();

//     // Test vector search with different prompts
//     const prompts = [
//         "Devdutt",
//         "Job",
//         "Ai",
//         "project update",
//         "random text"
//     ];

//     for (const prompt of prompts) {
//         console.log(`\nVector search results for: "${prompt}"`);
//         const results = await oramaManager.vectorSearch({ prompt, numResults: 5 });
//         if (results.hits.length === 0) {
//             console.log("No results found.");
//         } else {
//             results.hits.forEach((hit, idx) => {
//                 console.log(`Result #${idx + 1}:`, hit.document);
//             });
//         }
//     }
// }

// main().catch(console.error);

// console.log("PLAAAYYYY GROUNDDDDDDDDD")