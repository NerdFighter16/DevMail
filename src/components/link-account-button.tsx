"use client";
import React from 'react';
import { Button } from './ui/button';
const LinkAccountButton = () => {
    return (
        <Button
            onClick={async () => {
                const authUrl = await fetch('/api/gmail-auth-url').then(res => res.json());
                if (authUrl.url) {
                    window.location.href = authUrl.url;
                }
            }}>
            Link Gmail Account
        </Button>
    )
}

export default LinkAccountButton;