'use client'

import { Button, } from '@/components/ui/button';
import { createStripeSession } from '@/lib/stripe-action';
import React from 'react'

export const StripeButton = () => {
    const handleClick = async () => {
        console.log("stripe session is right ")
        await createStripeSession();
    }
    return (
        <Button
            variant={"outline"}
            size={"lg"}
            onClick={handleClick}
        >
            Pay
        </Button>

    )
}
