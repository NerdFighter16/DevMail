import { useLocalStorage } from "usehooks-ts";
import { api } from "@/trpc/react";


const useThreads = () => {
    const { data: accounts } = api.account.getAccounts.useQuery();

    const [accountId] = useLocalStorage('accountId', '');
    const [tab] = useLocalStorage('normalhuman-tab', 'inbox');
    const [done] = useLocalStorage('normalhuman-done', false);

    const {
        data: threads,
        isFetching,
        refetch,
    } = api.account.getThreads.useQuery(
        { accountId, tab, done },
        {
            enabled: !!accountId && !!tab,
            placeholderData: [],
            refetchInterval: 5000,
        }
    );

    return {
        threads,
        isFetching,
        refetch,
        accountId,
        account: accounts?.find((a) => a.id === accountId),
    };
};

export default useThreads;