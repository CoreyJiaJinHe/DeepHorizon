import type { SchemaConfig } from '@deephorizon/shared/index';
import { useQuery } from '@tanstack/react-query';

const DEFAULT_SCHEMA: SchemaConfig = {
    shipTypes: [], nationalities: [], speeds: [], ranges: [], equipBehaviorKeyTypes: [], equipmentTypes: [], equipmentTemplates: [], resourceTypes: [], worldTemplates: []
};

export function useDevMetadata(apiUrl: string) {
    const query = useQuery<SchemaConfig>({
        queryKey: ['dev-metadata', apiUrl],
        queryFn: async () => {
            const res = await fetch(`${apiUrl}/dev/api/dev-metadata`);
            if (!res.ok) throw new Error("Failed to fetch metadata");
            return res.json();
        },
        staleTime: Infinity,
        refetchOnWindowFocus: false,
        refetchOnMount: false,
        placeholderData: DEFAULT_SCHEMA,
    });

    // Force TypeScript to treat data as strictly SchemaConfig, not SchemaConfig | undefined
    return {
        ...query,
        data: (query.data ?? DEFAULT_SCHEMA) as SchemaConfig,
    };
}