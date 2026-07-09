import { db } from "@/server/db";
import { auth as nextAuth } from "@/auth";

export const getAuthUserId = async () => {
    const session = await nextAuth();
    return session?.user?.id || null;
};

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
};
