import { CircleAlert, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";

export function PageHeader({
    title,
    description,
    actions,
}: {
    title: string;
    description?: string;
    actions?: React.ReactNode;
}) {
    return (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="min-w-0">
                <h1 className="font-heading text-xl leading-7 font-semibold tracking-tight">{title}</h1>
                {description && <p className="max-w-3xl text-sm text-muted-foreground">{description}</p>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
    );
}

export function EmptyState({
    icon: Icon,
    title,
    description,
    action,
    bordered = true,
}: {
    icon: React.ElementType;
    title: string;
    description?: string;
    action?: React.ReactNode;
    bordered?: boolean;
}) {
    return (
        <Empty className={bordered ? "border bg-card py-10" : "py-10"}>
            <EmptyHeader>
                <EmptyMedia variant="icon">
                    <Icon aria-hidden />
                </EmptyMedia>
                <EmptyTitle>{title}</EmptyTitle>
                {description && <EmptyDescription>{description}</EmptyDescription>}
            </EmptyHeader>
            {action && <EmptyContent>{action}</EmptyContent>}
        </Empty>
    );
}

export function ErrorState({
    title = "Something went wrong",
    message,
    onRetry,
}: {
    title?: string;
    message: string;
    onRetry?: () => void;
}) {
    return (
        <Empty className="border bg-card py-10" role="alert">
            <EmptyHeader>
                <EmptyMedia variant="icon" className="text-destructive">
                    <CircleAlert aria-hidden />
                </EmptyMedia>
                <EmptyTitle>{title}</EmptyTitle>
                <EmptyDescription>{message}</EmptyDescription>
            </EmptyHeader>
            {onRetry && (
                <EmptyContent>
                    <Button variant="outline" onClick={onRetry}>
                        <RotateCw data-icon="inline-start" />
                        Try again
                    </Button>
                </EmptyContent>
            )}
        </Empty>
    );
}

export function PageSkeleton() {
    return (
        <div className="space-y-4" role="status" aria-label="Loading">
            <div className="flex items-center justify-between gap-4">
                <Skeleton className="h-7 w-48" />
                <Skeleton className="h-8 w-28" />
            </div>
            <Skeleton className="h-9 w-full max-w-xl" />
            <Skeleton className="h-96 rounded-lg" />
        </div>
    );
}
