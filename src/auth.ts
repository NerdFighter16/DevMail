import NextAuth from "next-auth"
import Google from "next-auth/providers/google"
import { PrismaAdapter } from "@auth/prisma-adapter"
import { db } from "@/server/db"

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: {
    ...PrismaAdapter(db),
    createUser: async (user) => {
      // Prisma adapter will pass { email, name, image, emailVerified }
      // We must map these to existing custom fields like emailAdress, firstName, lastName, imageUrl
      const newUser = await db.user.create({
        data: {
          ...user,
          emailAdress: user.email || "",
          firstName: user.name?.split(" ")[0] || "",
          lastName: user.name?.split(" ").slice(1).join(" ") || "",
          imageUrl: user.image,
        }
      });
      return newUser;
    },
    getUserByAccount: async (provider_providerAccountId) => {
      const account = await db.authAccount.findUnique({
        where: { provider_providerAccountId },
        select: { user: true },
      })
      return account?.user ?? null
    },
    linkAccount: async (account) => {
      await db.authAccount.create({ data: account as any })
      return account
    },
    unlinkAccount: async (provider_providerAccountId) => {
      await db.authAccount.delete({
        where: { provider_providerAccountId },
      })
    },
  },
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      // Google provider allows sign-in using standard OAuth flow
    }),
  ],
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/",
  },
  callbacks: {
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
      }
      return session;
    },
  },
})
