import { Button } from "@/components/ui/button";
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Item } from "@/components/ui/item";
import { cn } from "@/lib/utils";

export function FlatCard({ className, ...props }: React.ComponentProps<typeof Card>) {
    return <Card className={cn("gap-0 rounded-lg border py-0 ring-0", className)} {...props} />;
}

export function FlatCardHeader({
    title,
    description,
    action,
    level: Heading = "h2",
    className,
}: {
    title: React.ReactNode;
    description?: React.ReactNode;
    action?: React.ReactNode;
    level?: "h2" | "h3";
    className?: string;
}) {
    return (
        <CardHeader className={cn("items-center gap-0 rounded-none border-b px-4 py-2 [.border-b]:pb-2", className)}>
            <CardTitle className="text-sm font-semibold">
                <Heading>{title}</Heading>
            </CardTitle>
            {description && <CardDescription className="text-xs">{description}</CardDescription>}
            {action && <CardAction className={description ? undefined : "row-span-1 self-center"}>{action}</CardAction>}
        </CardHeader>
    );
}

export function RowItem({ className, ...props }: React.ComponentProps<typeof Item>) {
    return <Item className={cn("flex-nowrap gap-3 rounded-none border-0 px-4 py-(--row-py)", className)} {...props} />;
}

export function RowButton({ className, ...props }: React.ComponentProps<typeof Button>) {
    return (
        <Button
            type="button"
            variant="ghost"
            className={cn(
                "h-auto min-w-0 shrink justify-start rounded-none px-4 py-(--row-py) text-left font-normal whitespace-normal focus-visible:ring-inset active:not-aria-[haspopup]:translate-y-0 aria-expanded:bg-transparent",
                className,
            )}
            {...props}
        />
    );
}
