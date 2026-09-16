import { useState, useEffect, useMemo, type WheelEvent } from 'react';

interface UsePaginationOptions<T> {
    items: T[];
    itemsPerPage?: number;
}

export function usePagination<T>({
    items,
    itemsPerPage = 10,
}: UsePaginationOptions<T>) {
    // Ensure items is always an array to prevent runtime crashes
    const safeItems = Array.isArray(items) ? items : [];

    const [currentPage, setCurrentPage] = useState<number>(0);

    // Automatically reset to the first page when the filtered dataset length changes
    useEffect(() => {
        setCurrentPage(0);
    }, [safeItems.length]);

    // Page Calculations
    const totalPages = Math.max(0, Math.ceil(safeItems.length / itemsPerPage));

    const displayedItems = useMemo(() => {
        return safeItems.slice(
            currentPage * itemsPerPage,
            (currentPage + 1) * itemsPerPage
        );
    }, [safeItems, currentPage, itemsPerPage]);

    // Fill remaining slots with null to maintain exact grid height
    const paddedItems = useMemo(() => {
        const padded: (T | null)[] = [...displayedItems];
        while (padded.length < itemsPerPage) {
            padded.push(null);
        }
        return padded;
    }, [displayedItems, itemsPerPage]);

    // Mouse Wheel Scroll Handler
    const handleWheelPagination = (e: WheelEvent) => {
        if (totalPages <= 1) return;

        if (e.deltaY > 0) {
            // Scrolling Down / Forward
            e.preventDefault();
            setCurrentPage((prev) => Math.min(totalPages - 1, prev + 1));
        } else if (e.deltaY < 0) {
            // Scrolling Up / Backward
            e.preventDefault();
            setCurrentPage((prev) => Math.max(0, prev - 1));
        }
    };

    return {
        currentPage,
        setCurrentPage,
        totalPages,
        displayedItems,
        paddedItems,
        handleWheelPagination,
    };
}