export function Spinner({ className = '' }: { className?: string }) {
    return (
        <span
            role="status"
            aria-label="Memuat"
            className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent ${className}`}
        />
    );
}
