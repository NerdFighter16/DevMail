
"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { useQuery } from "@tanstack/react-query"
import { apiClient } from "@/lib/api"
import { useLocalStorage } from "usehooks-ts"
import { Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"

import { toast } from "sonner"

interface AccountSwitcherProps {
    isCollapsed: boolean
}

export function AccountSwitcher({
    isCollapsed
}: AccountSwitcherProps) {
    const { data: accounts } = useQuery({
        queryKey: ['accounts'],
        queryFn: apiClient.account.getAccounts,
    })
    console.log(accounts)
    const [accountId, setAccountId] = useLocalStorage('accountId', '')
    const [open, setOpen] = React.useState(false)
    const [isDeleting, setIsDeleting] = React.useState(false)

    //so that on opening or closing the same email remains persistent
    //the email remains persistent over time 

    const handleDelete = async () => {
        if (!accountId) return;
        setIsDeleting(true);
        try {
            const res = await fetch('/api/account/deleteAccount', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ accountId })
            });
            if (res.ok) {
                toast.success("Account deleted successfully");
                setAccountId('');
                setOpen(false);
                // Hard reload to refresh accounts
                window.location.reload();
            } else {
                toast.error("Failed to delete account");
            }
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setIsDeleting(false);
        }
    }

    React.useEffect(() => {
        if (accounts && accounts.length > 0) {
            if (accountId) return
            setAccountId(accounts[0]!.id)
        } else if (accounts && accounts.length === 0) {
            toast('Link an account to continue', {
                action: {
                    label: 'Add account',
                    onClick: async () => {
                        try {
                            const authUrl = await fetch('/api/gmail-auth-url').then(res => res.json());
                            if (authUrl.url) {
                                window.location.href = authUrl.url;
                            }
                        } catch (error) {
                            toast.error((error as Error).message)
                        }
                    }
                },
            })
        }
    }, [accounts])



    if (!accounts) return <></>
    return (
        <div className="items-center gap-2 flex w-full">
            <Select defaultValue={accountId} onValueChange={setAccountId}>
                <SelectTrigger
                    className={cn(
                        "flex w-full flex-1 items-center gap-2 [&>span]:line-clamp-1 [&>span]:flex [&>span]:w-full [&>span]:items-center [&>span]:gap-1 [&>span]:truncate [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0",
                        isCollapsed &&
                        "flex h-9 w-9 shrink-0 items-center justify-center p-0 [&>span]:w-auto [&>svg]:hidden"
                    )}
                    aria-label="Select account"
                >
                    <SelectValue placeholder="Select an account">
                        <span className={cn({ "hidden": !isCollapsed })}>
                            {
                                accounts.find((account) => account.id === accountId)?.emailAdress[0]
                            }
                        </span>
                        <span className={cn("ml-2", isCollapsed && "hidden")}>
                            {
                                accounts.find((account) => account.id === accountId)
                                    ?.emailAdress
                            }
                        </span>
                    </SelectValue>
                </SelectTrigger>
                <SelectContent>
                    {accounts.map((account) => (
                        <SelectItem key={account.id} value={account.id}>
                            <div className="flex items-center gap-3 [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0 [&_svg]:text-foreground">
                                {/* {account.icon} */}
                                {account.emailAdress}
                            </div>
                        </SelectItem>
                    ))}
                    <div onClick={async (e) => {
                        try {
                            const authUrl = await fetch('/api/gmail-auth-url').then(res => res.json());
                            if (authUrl.url) {
                                window.location.href = authUrl.url;
                            }
                        } catch (error) {
                            toast.error((error as Error).message)
                        }
                    }} className="relative flex hover:bg-gray-50 w-full cursor-pointer items-center rounded-sm py-1.5 pl-2 pr-8 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50">
                        <Plus className="size-4 mr-1" />
                        Add account
                    </div>
                    <div onClick={() => setOpen(true)} className="relative flex hover:bg-red-50 text-red-600 dark:hover:bg-red-900/50 dark:text-red-400 w-full cursor-pointer items-center rounded-sm py-1.5 pl-2 pr-8 text-sm outline-none">
                        <Trash2 className="size-4 mr-1" />
                        Delete account
                    </div>
                </SelectContent>
            </Select>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Delete account</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to delete this account? This action cannot be undone and will permanently delete all associated emails, threads, and settings.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setOpen(false)} disabled={isDeleting}>Cancel</Button>
                        <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
                            {isDeleting ? "Deleting..." : "Delete"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    )
}
