import { db } from '@/server/db';
import type { SyncUpdatedResponse, EmailMessage, EmailAddress, EmailAttachment, EmailHeader } from './types';
import pLimit from 'p-limit';
import { Prisma } from '@prisma/client';
import { OramaManager } from './orama';
import { getEmbeddings } from './embeddings';
import { turndown } from './turndown';

async function syncEmailsToDatabase(emails: EmailMessage[], accountId: string) {
    console.log(`Syncing ${emails.length} emails to database with RAG embeddings`);
    const limit = pLimit(10); // Process up to 10 emails concurrently

    const oramaClient = new OramaManager(accountId);
    await oramaClient.initialize();

    try {
        // Process embeddings in parallel with database operations
        async function syncToOrama() {
            const batchSize = 1; // Process 1 by 1 to prevent OOM on Render Free Tier
            const batches = [];

            // Query existing emails to skip unnecessary AI embedding generation
            const existingEmails = await db.email.findMany({
                where: { id: { in: emails.map(e => e.id) } },
                select: { id: true }
            });
            const existingEmailIds = new Set(existingEmails.map(e => e.id));

            // Create batches
            for (let i = 0; i < emails.length; i += batchSize) {
                batches.push(emails.slice(i, i + batchSize));
            }

            // Process batches concurrently
            await Promise.all(batches.map(async (batch, batchIndex) => {
                console.log(`[Orama] Processing batch ${batchIndex + 1}/${batches.length}`);

                const embeddingPromises = batch.map(async (email, index) => {
                    try {
                        if (existingEmailIds.has(email.id)) {
                            console.log(`[Orama] Skipping already processed email ${email.id}`);
                            return null;
                        }

                        const body = turndown.turndown(email.body ?? email.bodySnippet ?? '');
                        const payload = `From: ${email.from.name} <${email.from.address}>
                                        To: ${email.to.map(t => `${t.name} <${t.address}>`).join(', ')}
                                        Subject: ${email.subject}
                                        Body: ${body}
                                        SentAt: ${new Date(email.sentAt).toLocaleString()}`;

                        // Generate embedding (High RAM usage)
                        const bodyEmbedding = await getEmbeddings(payload);

                        return {
                            title: email.subject,
                            body: body,
                            rawBody: email.bodySnippet ?? '',
                            from: `${email.from.name} <${email.from.address}>`,
                            to: email.to.map(t => `${t.name} <${t.address}>`),
                            sentAt: new Date(email.sentAt).toLocaleString(),
                            embeddings: bodyEmbedding,
                            threadId: email.threadId,
                            emailId: email.id
                        };
                    } catch (err) {
                        console.error(`[Orama] Failed to process email ${email.id}:`, err);
                        return null; // Skip failed embeddings but continue
                    }
                });

                const results = await Promise.all(embeddingPromises);
                const validResults = results.filter(Boolean);

                // Insert valid results
                await Promise.all(validResults.map(doc =>
                    limit(async () => {
                        if (!doc) return;
                        // Check if the document already exists
                        const searchResult = await oramaClient.search({
                            term: doc.emailId,
                            properties: ['emailId'],
                            exact: true
                        });

                        if (searchResult.count > 0 && searchResult.hits[0]) {
                            // Update existing document
                            console.log(`[Orama] Updating document for email ${doc.emailId}`);
                            await oramaClient.update(searchResult.hits[0].id, doc);
                        } else {
                            // Insert new document
                            await oramaClient.insert(doc);
                        }
                    })
                ));

                console.log(`[Orama] Batch ${batchIndex + 1} completed: ${validResults.length} emails processed`);
            }));

            await oramaClient.saveIndex();
            console.log('[Orama] All embeddings synced successfully');
        }

        // Database operations (keep existing logic)
        async function syncToDB() {
            for (const [index, email] of emails.entries()) {
                await upsertEmail(email, index, accountId);
            }
        }

        // Run both operations in parallel
        await Promise.all([
            syncToOrama(),
            syncToDB()
        ]);

    } catch (error) {
        console.error('Error during sync:', error);
    }
}

async function upsertEmail(email: EmailMessage, index: number, accountId: string) {
    console.log(`Upserting email ${index + 1}`);
    try {

        // determine email label type
        let emailLabelType: 'inbox' | 'sent' | 'draft' = 'inbox'
        if (email.sysLabels.includes('inbox') || email.sysLabels.includes('important')) {
            emailLabelType = 'inbox'
        } else if (email.sysLabels.includes('sent')) {
            emailLabelType = 'sent'
        } else if (email.sysLabels.includes('draft')) {
            emailLabelType = 'draft'
        }

        // 1. Upsert EmailAddress records
        //there are a list of emails that come during the draft recommendations , this will help in that
        const addressesToUpsert = new Map()
        for (const address of [email.from, ...email.to, ...email.cc, ...email.bcc, ...email.replyTo]) {
            addressesToUpsert.set(address.address, address);
        }

        const upsertedAddresses: (Awaited<ReturnType<typeof upsertEmailAddress>> | null)[] = [];

        for (const address of addressesToUpsert.values()) {
            const upsertedAddress = await upsertEmailAddress(address, accountId);
            upsertedAddresses.push(upsertedAddress);
        }

        const addressMap = new Map(
            upsertedAddresses.filter(Boolean).map(address => [address!.address, address])
        );

        const fromAddress = addressMap.get(email.from.address);
        if (!fromAddress) {
            console.log(`Failed to upsert from address for email ${email.bodySnippet}`);
            return;
        }

        const toAddresses = email.to.map(addr => addressMap.get(addr.address)).filter(Boolean);
        const ccAddresses = email.cc.map(addr => addressMap.get(addr.address)).filter(Boolean);
        const bccAddresses = email.bcc.map(addr => addressMap.get(addr.address)).filter(Boolean);
        const replyToAddresses = email.replyTo.map(addr => addressMap.get(addr.address)).filter(Boolean);

        // 2. Upsert Thread
        const thread = await db.thread.upsert({
            where: { id: email.threadId },
            update: {
                subject: email.subject,
                accountId,
                lastMessageDate: new Date(email.sentAt),
                done: false,
                participantIds: [...new Set([
                    fromAddress.id,
                    ...toAddresses.map(a => a!.id),
                    ...ccAddresses.map(a => a!.id),
                    ...bccAddresses.map(a => a!.id)
                ])]
            },
            create: {
                id: email.threadId,
                accountId,
                subject: email.subject,
                done: false,
                draftStatus: emailLabelType === 'draft',
                inboxStatus: emailLabelType === 'inbox',
                sentStatus: emailLabelType === 'sent',
                lastMessageDate: new Date(email.sentAt),
                participantIds: [...new Set([
                    fromAddress.id,
                    ...toAddresses.map(a => a!.id),
                    ...ccAddresses.map(a => a!.id),
                    ...bccAddresses.map(a => a!.id)
                ])]
            }
        });

        // 3. Upsert Email
        await db.email.upsert({
            where: { id: email.id },
            update: {
                threadId: thread.id,
                createdTime: new Date(email.createdTime),
                lastModifiedTime: new Date(),
                sentAt: new Date(email.sentAt),
                receivedAt: new Date(email.receivedAt),
                internetMessageId: email.internetMessageId,
                subject: email.subject,
                sysLabels: email.sysLabels,
                keywords: email.keywords,
                sysClassifications: email.sysClassifications,
                sensitivity: email.sensitivity,
                meetingMessageMethod: email.meetingMessageMethod,
                fromId: fromAddress.id,
                to: { set: toAddresses.map(a => ({ id: a!.id })) },
                cc: { set: ccAddresses.map(a => ({ id: a!.id })) },
                bcc: { set: bccAddresses.map(a => ({ id: a!.id })) },
                replyTo: { set: replyToAddresses.map(a => ({ id: a!.id })) },
                hasAttachments: email.hasAttachments,
                internetHeaders: email.internetHeaders as any,
                body: email.body,
                bodySnippet: email.bodySnippet,
                inReplyTo: email.inReplyTo,
                references: email.references,
                threadIndex: email.threadIndex,
                nativeProperties: email.nativeProperties as any,
                folderId: email.folderId,
                omitted: email.omitted,
                emailLabel: emailLabelType,
            },
            create: {
                id: email.id,
                emailLabel: emailLabelType,
                threadId: thread.id,
                createdTime: new Date(email.createdTime),
                lastModifiedTime: new Date(),
                sentAt: new Date(email.sentAt),
                receivedAt: new Date(email.receivedAt),
                internetMessageId: email.internetMessageId,
                subject: email.subject,
                sysLabels: email.sysLabels,
                internetHeaders: email.internetHeaders as any,
                keywords: email.keywords,
                sysClassifications: email.sysClassifications,
                sensitivity: email.sensitivity,
                meetingMessageMethod: email.meetingMessageMethod,
                fromId: fromAddress.id,
                to: { connect: toAddresses.map(a => ({ id: a!.id })) },
                cc: { connect: ccAddresses.map(a => ({ id: a!.id })) },
                bcc: { connect: bccAddresses.map(a => ({ id: a!.id })) },
                replyTo: { connect: replyToAddresses.map(a => ({ id: a!.id })) },
                hasAttachments: email.hasAttachments,
                body: email.body,
                bodySnippet: email.bodySnippet,
                inReplyTo: email.inReplyTo,
                references: email.references,
                threadIndex: email.threadIndex,
                nativeProperties: email.nativeProperties as any,
                folderId: email.folderId,
                omitted: email.omitted,
            }
        });


        const threadEmails = await db.email.findMany({
            where: { threadId: thread.id },
            orderBy: { receivedAt: 'asc' }
        });

        let threadFolderType = 'sent';
        for (const threadEmail of threadEmails) {
            if (threadEmail.emailLabel === 'inbox') {
                threadFolderType = 'inbox';
                break; // If any email is in inbox, the whole thread is in inbox
            } else if (threadEmail.emailLabel === 'draft') {
                threadFolderType = 'draft'; // Set to draft, but continue checking for inbox
            }
        }
        await db.thread.updateMany({
            where: { id: thread.id },
            data: {
                draftStatus: threadFolderType === 'draft',
                inboxStatus: threadFolderType === 'inbox',
                sentStatus: threadFolderType === 'sent',
            }
        });

        // 4. Upsert Attachments
        for (const attachment of email.attachments) {
            await upsertAttachment(email.id, attachment);
        }
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
            console.log(`Prisma error for email ${email.id}: ${error.message}`);
        } else {
            console.log(`Unknown error for email ${email.id}: ${error}`);
        }
    }
}

async function upsertEmailAddress(address: EmailAddress, accountId: string) {
    try {
        const existingAddress = await db.emailAddress.findUnique({
            where: { accountId_address: { accountId: accountId, address: address.address ?? "" } },
        });

        if (existingAddress) {
            return await db.emailAddress.update({
                where: { id: existingAddress.id },
                data: { name: address.name, raw: address.raw },
            });
        } else {
            return await db.emailAddress.create({
                data: { address: address.address ?? "", name: address.name, raw: address.raw, accountId },
            });
        }
    } catch (error) {
        console.log(`Failed to upsert email address: ${error}`);
        return null;
    }
}
async function upsertAttachment(emailId: string, attachment: EmailAttachment) {
    try {
        await db.emailAttachment.upsert({
            where: { id: attachment.id ?? "" },
            update: {
                name: attachment.name,
                mimeType: attachment.mimeType,
                size: attachment.size,
                inline: attachment.inline,
                contentId: attachment.contentId,
                content: attachment.content,
                contentLocation: attachment.contentLocation,
            },
            create: {
                id: attachment.id,
                emailId,
                name: attachment.name,
                mimeType: attachment.mimeType,
                size: attachment.size,
                inline: attachment.inline,
                contentId: attachment.contentId,
                content: attachment.content,
                contentLocation: attachment.contentLocation,
            },
        });
    } catch (error) {
        console.log(`Failed to upsert attachment for email ${emailId}: ${error}`);
    }
}

export { syncEmailsToDatabase };