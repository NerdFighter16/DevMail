import { useLocalStorage } from "usehooks-ts";
import { useQuery } from '@tanstack/react-query';
import { apiClient } from "@/lib/api";


const useThreads = () => {
    const { data: accounts } = useQuery({
        queryKey: ['accounts'],
        queryFn: apiClient.account.getAccounts,
    });

    const [accountId] = useLocalStorage('accountId', '');
    const [tab] = useLocalStorage('normalhuman-tab', 'inbox');
    const [done] = useLocalStorage('normalhuman-done', false);

    const {
        data: threads,
        isFetching,
        refetch,
    } = useQuery({
        queryKey: ['threads', accountId, tab, done],
        queryFn: () => apiClient.account.getThreads({ accountId, tab, done }),
        enabled: !!accountId && !!tab,
        placeholderData: [],
        refetchInterval: 5000,
    });

    return {
        threads,
        isFetching,
        refetch,
        accountId,
        account: accounts?.find((a) => a.id === accountId),
    };
};

export default useThreads;