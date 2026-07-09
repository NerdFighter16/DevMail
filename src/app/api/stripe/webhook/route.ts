import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { stripe } from '@/lib/stripe';
import type Stripe from "stripe";
import { db } from '@/server/db';

export async function POST(request: Request) {
    try {
        const body = await request.text();
        const signature = (await headers()).get('stripe-signature') || '';

        if (!signature) {
            console.error('❌ Missing Stripe signature header');
            return new Response('Missing Stripe signature header', { status: 400 });
        }

        const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET;
        if (!WEBHOOK_SECRET) {
            console.error('❌ Missing STRIPE_WEBHOOK_SECRET');
            return new Response('Server configuration error', { status: 500 });
        }

        let event: Stripe.Event;
        try {
            event = stripe.webhooks.constructEvent(body, signature, WEBHOOK_SECRET);
        } catch (err: any) {
            console.error(`❌ Webhook signature verification failed: ${err.message}`);
            return new Response(`Webhook Error: ${err.message}`, { status: 400 });
        }

        console.log('✅ Stripe webhook received:', event.type);

        switch (event.type) {
            case "checkout.session.completed": {
                const session = event.data.object as Stripe.Checkout.Session;

                if (!session.metadata?.userId) {
                    console.error('❌ User ID not found in session metadata');
                    return NextResponse.json({ message: "Missing userId" }, { status: 200 });
                }

                const subscriptionId = session.subscription as string;
                if (!subscriptionId) {
                    console.error('❌ Subscription ID not found in checkout session.');
                    return NextResponse.json({ message: "Missing subscriptionId" }, { status: 200 });
                }

                // Fetch subscription just for plan & customer reference
                const subscription = await stripe.subscriptions.retrieve(subscriptionId, {
                    expand: ['items.data.price.product']
                });

                const plan = subscription.items.data[0]?.price;
                if (!plan) {
                    console.error('❌ No plan found for this subscription.');
                    return NextResponse.json({ message: "No plan found" }, { status: 200 });
                }

                const currentPeriodEndTimestamp = (subscription as any).current_period_end;
                let currentPeriodEnd: Date | undefined;

                if (typeof currentPeriodEndTimestamp === 'number') {
                    currentPeriodEnd = new Date(currentPeriodEndTimestamp * 1000);
                } else {
                    console.warn(`⚠️ Invalid or missing current_period_end timestamp for new subscription: ${currentPeriodEndTimestamp}`);
                    // Optionally, you might want to throw an error or handle this more robustly
                    // For now, it will be undefined in the create block if invalid
                }

                // Save minimal subscription record
                await db.stripeSubscription.upsert({
                    where: { subscriptionId },
                    update: {
                        priceId: plan.id,
                        customerId: subscription.customer as string,
                        userId: session.metadata.userId,
                        updatedAt: new Date(),
                        currentPeriodEnd: currentPeriodEnd || null, // Ensure it's null if undefined
                    },
                    create: {
                        subscriptionId,
                        priceId: plan.id,
                        customerId: subscription.customer as string,
                        userId: session.metadata.userId,
                        updatedAt: new Date(),
                        currentPeriodEnd: currentPeriodEnd || null, // Add currentPeriodEnd to the create block
                    }
                });

                return NextResponse.json({ message: "checkout.session.completed handled" }, { status: 200 });
            }

            case "invoice.payment_succeeded": {
                const invoice = event.data.object as Stripe.Invoice;

                const subscriptionId = (invoice as any).subscription as string;

                if (!subscriptionId) {
                    console.warn("Invoice without subscriptionId processed.");
                    return NextResponse.json({ message: "No subscription in invoice" }, { status: 200 });
                }

                const subscription = await stripe.subscriptions.retrieve(subscriptionId, {
                    expand: ['items.data.price.product']
                });

                const plan = subscription.items.data[0]?.price;
                if (!plan) {
                    console.error('❌ No plan found for updated subscription.');
                    return NextResponse.json({ message: "No plan found" }, { status: 200 });
                }

                await db.stripeSubscription.updateMany({
                    where: { subscriptionId },
                    data: {
                        updatedAt: new Date(),
                        priceId: plan.id,
                    }
                });

                return NextResponse.json({ message: "invoice.payment_succeeded handled" }, { status: 200 });
            }

            case 'customer.subscription.updated': {
                const subscription = event.data.object as Stripe.Subscription;

                const currentPeriodEndTimestamp = (subscription as any).current_period_end;
                if (typeof currentPeriodEndTimestamp !== 'number') {
                    console.error('❌ Invalid current_period_end timestamp:', currentPeriodEndTimestamp);
                    return NextResponse.json({ message: "No period end yet" }, { status: 200 });
                }

                await db.stripeSubscription.updateMany({
                    where: { subscriptionId: subscription.id },
                    data: {
                        updatedAt: new Date(),
                        currentPeriodEnd: new Date(currentPeriodEndTimestamp * 1000),
                        priceId: subscription.items.data[0]?.price.id || null,
                    }
                });

                return NextResponse.json({ message: "customer.subscription.updated handled" }, { status: 200 });
            }

            case 'customer.subscription.deleted': {
                const subscription = event.data.object as Stripe.Subscription;
                await db.stripeSubscription.deleteMany({
                    where: { subscriptionId: subscription.id },
                });
                return NextResponse.json({ message: "customer.subscription.deleted handled" }, { status: 200 });
            }

            case 'customer.created': {
                // Stripe sends a customer.created event when a new customer is created in Stripe.
                // Often, this is a precursor to a checkout session or subscription creation.
                // You might want to log this for auditing or future use, but typically
                // the relevant data for your application (userId, subscriptionId, etc.)
                // is handled by checkout.session.completed or customer.subscription.created/updated.
                console.log(`ℹ️ Customer created: ${event.data.object.id}`);
                return NextResponse.json({ message: "customer.created handled (logged)" }, { status: 200 });
            }

            default:
                console.log(`Unhandled event type ${event.type}`);
                return NextResponse.json({ received: true, type: event.type }, { status: 200 });
        }
    } catch (error) {
        console.error('❌ Webhook processing error:', error);
        return new Response(JSON.stringify({ error: 'Webhook processing failed' }), { status: 500 });
    }
}
