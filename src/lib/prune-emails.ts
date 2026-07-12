import { db } from "@/server/db";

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

        console.log(`[PRUNE] Found ${oldThreads.length} old threads to prune.`);

        // 1. Delete Threads (Cascades will automatically delete associated Emails and Attachments)
        const deletedThreads = await db.thread.deleteMany({
            where: {
                id: { in: threadIds }
            }
        });
        console.log(`[PRUNE] Deleted ${deletedThreads.count} threads from database (along with their emails and attachments).`);

        console.log(`[PRUNE] Pruning complete for account ${accountId}.`);
    } catch (error) {
        console.error(`[PRUNE] Error during pruning:`, error);
    }
}
