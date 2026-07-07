import Stripe from 'stripe'

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_dummy', {
    apiVersion: '2025-07-30.basil',
})

// price_1RuAz7EYUtNtjtKEtOnFORe3
