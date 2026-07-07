'use server'

import { auth } from '@/auth'
import { stripe } from './stripe'
import { redirect } from 'next/navigation'
import { db } from "@/server/db";

export async function createStripeSession() {
    const userSession = await auth()
    const userId = userSession?.user?.id

    if (!userId) {
        throw new Error('Unauthorised , User not found')

    }

    const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [
            {
                price: "price_1RuAz7EYUtNtjtKEtOnFORe3",
                quantity: 1,
            },
        ],
        mode: 'subscription',
        success_url: `${process.env.NEXT_PUBLIC_URL}/mail`,
        cancel_url: `${process.env.NEXT_PUBLIC_URL}/mail`,
        client_reference_id: userId,
        metadata: {
            userId,
        },
    })

    redirect(session.url as string)
}

export async function getSubscriptionStatus() {
    const userSession = await auth();
    const userId = userSession?.user?.id;
    if (!userId) {
        return false
    }
    const subscription = await db.stripeSubscription.findUnique({
        where: { userId: userId },
    });
    if (!subscription) {
        return false;
    }
    return subscription.currentPeriodEnd > new Date();
}