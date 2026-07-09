import { db } from "@/server/db";
import { OramaManager } from "./orama";

export async function pruneOldEmails(accountId: string, daysOld: number = 5) {
    try {
        console.log(`[PRUNE] Starting data pruning for account ${accountId}. Deleting emails older than ${daysOld} days.`);

        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - daysOld);

        // Find all threads where the LAST message is older than cutoffDate.
        // This ensures we don't delete threads that are still actively being replied to.
        const oldThreads = await db.thread.findMany({
            where: {
                accountId,
                lastMessageDate: {
                    lt: cutoffDate
                }
            },
            select: { id: true }
        });

        if (oldThreads.length === 0) {
            console.log(`[PRUNE] No old threads found to prune.`);
            return;
        }

        const threadIds = oldThreads.map(t => t.id);

        // Find all emails for these threads to delete their Orama records
        const emailsToPrune = await db.email.findMany({
            where: {
                threadId: { in: threadIds }
            },
            select: { id: true }
        });

        const emailIds = emailsToPrune.map(e => e.id);

        console.log(`[PRUNE] Found ${oldThreads.length} threads and ${emailIds.length} emails to prune.`);

        // 1. Delete Orama records
        const oramaManager = new OramaManager(accountId);
        await oramaManager.initialize();

        let removedFromOrama = 0;
        for (const emailId of emailIds) {
            try {
                // We must search Orama to find its internal document ID for this emailId
                const searchResult = await oramaManager.search({
                    term: emailId,
                    properties: ['emailId'],
                    exact: true
                });

                if (searchResult.count > 0 && searchResult.hits[0]) {
                    await oramaManager.remove(searchResult.hits[0].id);
                    removedFromOrama++;
                }
            } catch (err) {
                console.error(`[PRUNE] Orama error for email ${emailId}:`, err);
            }
        }
        await oramaManager.saveIndex();
        console.log(`[PRUNE] Removed ${removedFromOrama} records from Orama vector index.`);

        // 2. Delete Email Attachments (to avoid foreign key constraint error)
        const deletedAttachments = await db.emailAttachment.deleteMany({
            where: {
                emailId: { in: emailIds }
            }
        });
        console.log(`[PRUNE] Deleted ${deletedAttachments.count} attachments from database.`);

        // 3. Delete Emails
        const deletedEmails = await db.email.deleteMany({
            where: {
                id: { in: emailIds }
            }
        });
        console.log(`[PRUNE] Deleted ${deletedEmails.count} emails from database.`);

        // 4. Delete Threads
        const deletedThreads = await db.thread.deleteMany({
            where: {
                id: { in: threadIds }
            }
        });
        console.log(`[PRUNE] Deleted ${deletedThreads.count} threads from database.`);

        console.log(`[PRUNE] Pruning complete for account ${accountId}.`);
    } catch (error) {
        console.error(`[PRUNE] Error during pruning:`, error);
    }
}
