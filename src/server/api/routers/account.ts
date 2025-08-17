import { z } from "zod";
import { db } from "@/server/db";
import { createTRPCRouter } from "../trpc";
import { privateProcedure } from "../trpc";
import { TRPCError } from "@trpc/server";
import { emailAddressSchema } from "@/lib/types";

import type { Prisma } from "@prisma/client";
import { OramaManager } from "@/lib/orama";
import GmailAccount from "@/lib/gmail-account";

const inboxFilter = (accountId: string): Prisma.ThreadWhereInput => ({
    accountId,
    inboxStatus: true
})

const sentFilter = (accountId: string): Prisma.ThreadWhereInput => ({
    accountId,
    sentStatus: true
})

const draftFilter = (accountId: string): Prisma.ThreadWhereInput => ({
    accountId,
    draftStatus: true
})

export const authoriseAccountAccess = async (accountId: string, userId: string) => {
    const account = await db.account.findFirst({
        where: {
            id: accountId,
            userId: userId,
        },
        select: {
            id: true, emailAdress: true, name: true, access_token: true, refresh_token: true
        }
    })
    if (!account) throw new Error("Invalid token")
    return account
}

export const accountRouter = createTRPCRouter({
    getAccounts: privateProcedure.query(async ({ ctx }) => {
        return await ctx.db.account.findMany({
            where: {
                userId: ctx.auth.userId,
            },
            select: {
                id: true, emailAdress: true, name: true
            }
        });
    }),


    getNumThreads: privateProcedure.input(z.object({
        accountId: z.string(),
        tab: z.string()
    })).query(async ({ ctx, input }) => {
        const account = await authoriseAccountAccess(input.accountId, ctx.auth.userId)
        let filter: Prisma.ThreadWhereInput = {}
        if (input.tab === "inbox") {
            filter = inboxFilter(account.id)
        } else if (input.tab === "sent") {
            filter = sentFilter(account.id)
        } else if (input.tab === "drafts") {
            filter = draftFilter(account.id)
        }
        return await ctx.db.thread.count({
            where: filter
        })
    }),

    getThreads: privateProcedure.input(z.object({
        accountId: z.string(),
        tab: z.string(),
        done: z.boolean()
    })).query(async ({ ctx, input }) => {
        const account = await authoriseAccountAccess(input.accountId, ctx.auth.userId)

        // if (account.refresh_token) {
        //     // This is a Gmail account
        //     const acc = new GmailAccount(account.access_token, account.refresh_token, input.accountId)
        //     acc.syncEmails().catch(console.error)
        // }
        let filter: Prisma.ThreadWhereInput = {}
        if (input.tab === "inbox") {
            filter = inboxFilter(account.id)
        } else if (input.tab === "sent") {
            filter = sentFilter(account.id)
        } else if (input.tab === "drafts") {
            filter = draftFilter(account.id)
        }

        filter.done = {
            equals: input.done
        }

        const threads = await ctx.db.thread.findMany({
            where: filter,
            include: {
                emails: {
                    orderBy: {
                        sentAt: "asc"
                    },
                    select: {
                        from: true,
                        to: true,
                        cc: true,
                        bcc: true,
                        body: true,
                        bodySnippet: true,
                        emailLabel: true,
                        subject: true,
                        sysLabels: true,
                        id: true,
                        sentAt: true
                    }
                }
            },
            take: 15,
            orderBy: {
                lastMessageDate: "desc"
            }
        })
        return threads
    }),

    syncAccount: privateProcedure.input(z.object({
        accountId: z.string(),
    })).mutation(async ({ ctx, input }) => {
        const account = await authoriseAccountAccess(input.accountId, ctx.auth.userId);
        if (account.refresh_token) {
            const acc = new GmailAccount(account.access_token, account.refresh_token, input.accountId);
            await acc.syncEmails();
        }
        return { success: true };
    }),

    getEmailSuggestions: privateProcedure.input(z.object({
        accountId: z.string(),
    })).query(async ({ ctx, input }) => {
        const account = await authoriseAccountAccess(input.accountId, ctx.auth.userId)
        return await ctx.db.emailAddress.findMany({
            where: {
                accountId: input.accountId,
            },
            select: {
                address: true,
                name: true,
            },
        })
    }),

    getReplyDetails: privateProcedure.input(z.object({
        accountId: z.string(),
        threadId: z.string(),
        replyType: z.enum(['reply', 'replyAll'])
    })).query(async ({ ctx, input }) => {
        const account = await authoriseAccountAccess(input.accountId, ctx.auth.userId)

        const thread = await ctx.db.thread.findUnique({
            where: { id: input.threadId },
            include: {
                emails: {
                    orderBy: { sentAt: 'asc' },
                    select: {
                        from: true,
                        to: true,
                        cc: true,
                        bcc: true,
                        sentAt: true,
                        subject: true,
                        internetMessageId: true,
                    },
                },
            },
        });

        if (!thread || thread.emails.length === 0) {
            throw new Error("Thread not found or empty");
        }

        const mapPrismaEmailAddressToEmailAddress = (prismaEmail: { name: string | null; address: string; raw: string | null; id: string; accountId: string; }) => {
            return {
                name: prismaEmail.name,
                address: prismaEmail.address,
                raw: prismaEmail.raw,
            };
        };

        // Check if this is a sent thread (all emails are from the current user)
        const isSentThread = thread.emails.every(email => email.from.address === account.emailAdress);

        let targetEmail;

        if (isSentThread) {
            // For sent threads, use the last email's recipients
            targetEmail = thread.emails[thread.emails.length - 1];
            if (!targetEmail) {
                throw new Error("No email found in sent thread");
            }

            // For sent emails, we want to reply to the original recipients
            return {
                to: targetEmail.to.map(to => mapPrismaEmailAddressToEmailAddress(to)),
                cc: targetEmail.cc.map(cc => mapPrismaEmailAddressToEmailAddress(cc)),
                from: { name: account.name, address: account.emailAdress },
                subject: targetEmail.subject.startsWith('Re:') ? targetEmail.subject : `Re: ${targetEmail.subject}`,
                inReplyTo: targetEmail.internetMessageId,
            };
        } else {
            // For inbox threads, find the last external email
            const lastExternalEmail = thread.emails
                .reverse()
                .find(email => email.from.address !== account.emailAdress);

            if (!lastExternalEmail) {
                throw new Error("No external email found in thread");
            }

            const allRecipients = new Set([
                ...thread.emails.flatMap(e => [
                    mapPrismaEmailAddressToEmailAddress(e.from),
                    ...e.to.map(mapPrismaEmailAddressToEmailAddress),
                    ...e.cc.map(mapPrismaEmailAddressToEmailAddress),
                ]),
            ]);

            if (input.replyType === 'reply') {
                return {
                    to: [mapPrismaEmailAddressToEmailAddress(lastExternalEmail.from)],
                    cc: [],
                    from: { name: account.name, address: account.emailAdress },
                    subject: lastExternalEmail.subject.startsWith('Re:') ? lastExternalEmail.subject : `Re: ${lastExternalEmail.subject}`,
                    inReplyTo: lastExternalEmail.internetMessageId,
                };
            } else if (input.replyType === 'replyAll') {
                const toRecipients = Array.from(allRecipients).filter(r => r.address !== account.emailAdress && r.address !== lastExternalEmail.from.address);
                const ccRecipients = thread.emails.flatMap(e => e.cc.map(mapPrismaEmailAddressToEmailAddress));

                return {
                    to: [mapPrismaEmailAddressToEmailAddress(lastExternalEmail.from), ...toRecipients],
                    cc: ccRecipients,
                    from: { name: account.name, address: account.emailAdress },
                    subject: lastExternalEmail.subject.startsWith('Re:') ? lastExternalEmail.subject : `Re: ${lastExternalEmail.subject}`,
                    inReplyTo: lastExternalEmail.internetMessageId,
                };
            }
        }
    }),

    sendEmail: privateProcedure.input(z.object({
        accountId: z.string(),
        from: emailAddressSchema,
        to: z.array(emailAddressSchema),
        cc: z.array(emailAddressSchema).optional(),
        replyTo: z.array(emailAddressSchema).optional(),
        bcc: z.array(emailAddressSchema).optional(),
        subject: z.string().optional(),
        body: z.string().optional(),
        threadId: z.string().optional(),
        inReplyTo: z.string().optional(),
    })).mutation(async ({ ctx, input }) => {
        try {
            const account = await authoriseAccountAccess(input.accountId, ctx.auth.userId)
            if (!account.access_token || !account.refresh_token) {
                throw new Error("Missing access or refresh token");
            }
            const gmailAccount = new GmailAccount(account.access_token, account.refresh_token, account.id)
            await gmailAccount.sendEmail({
                to: input.to,
                from: { name: account.name, address: account.emailAdress },
                cc: input.cc,
                bcc: input.bcc,
                subject: input.subject ?? '',
                body: input.body ?? '',
                threadId: input.threadId,
            })

            // Sync emails after sending
            gmailAccount.syncEmails().catch(console.error);

        } catch (error: any) {
            if (error.message?.includes('invalid_grant') ||
                error.message?.includes('Authentication expired')) {
                // Handle authentication errors specifically
                throw new TRPCError({
                    code: 'UNAUTHORIZED',
                    message: 'Your Gmail authentication has expired. Please reconnect your account.',
                });
            }
            // Handle other errors
            throw new TRPCError({
                code: 'INTERNAL_SERVER_ERROR',
                message: `Error sending email: ${error.message}`,
            });
        }
    }),

    searchEmails: privateProcedure.input(z.object({
        accountId: z.string(),
        query: z.string(),
        limit: z.number().optional().default(10)
    })).mutation(async ({ ctx, input }) => {
        const account = await authoriseAccountAccess(input.accountId, ctx.auth.userId);

        const { OramaManager } = await import('@/lib/orama');

        const oramaManager = new OramaManager(account.id);
        await oramaManager.initialize();

        const searchResults = await oramaManager.search({
            term: input.query,
        });
        console.log(searchResults);
        // Deduplicate results based on document ID or title+from+sentAt combination
        // const uniqueResults = {
        //     ...searchResults,
        //     hits: searchResults.hits.filter((hit, index, self) =>
        //         index === self.findIndex(h =>
        //             h.document.id === hit.document.id ||
        //             (h.document.title === hit.document.title &&
        //                 h.document.from === hit.document.from &&
        //                 h.document.sentAt === hit.document.sentAt)
        //         )
        //     ).slice(0, input.limit)
        // };

        return searchResults;
    }),

});