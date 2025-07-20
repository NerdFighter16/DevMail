// import { db } from "./server/db";

// await db.user.create({
//     data: {
//         emailAdress: "test@test.com",
//         firstName: "testfName",
//         lastName: "testlName",
//     }
// })

// console.log("done");

// ......................................................
// import Account from "./lib/accounts";

// let account = new Account("oolm5i6541hR9YTiwrWS35LpPbAd8oCEjXDbaXDWBbY");

// await account.syncEmails();


//##########################################################
import Account from "./lib/accounts";
import { OramaManager } from "./lib/orama";

// Replace with a valid accountId from your DB
// const accessToken = "YdvW1rFCIEvYJ26XSUPK73vqC3OZrEZrG4L_NEb4lqw";
const oramaAccountId = "130137"; // Make sure this matches your Orama index/account

async function main() {
    // let account = new Account(accessToken);

    // // Sync emails (optional, if you want to ensure data is present)
    // await account.syncEmails();

    // Initialize OramaManager
    const oramaManager = new OramaManager(oramaAccountId);
    await oramaManager.initialize();

    // Test vector search with different prompts
    const prompts = [
        "Devpost",
        "invoice",
        "meeting",
        "project update",
        "random text"
    ];

    for (const prompt of prompts) {
        console.log(`\nVector search results for: "${prompt}"`);
        const results = await oramaManager.vectorSearch({ prompt, numResults: 5 });
        if (results.hits.length === 0) {
            console.log("No results found.");
        } else {
            results.hits.forEach((hit, idx) => {
                console.log(`Result #${idx + 1}:`, hit.document);
            });
        }
    }
}

main().catch(console.error);

console.log("PLAAAYYYY GROUNDDDDDDDDD")