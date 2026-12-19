import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

const initials = (name: string) =>
    name
        .split(/\s+/)
        .filter((part) => /[\p{L}\p{N}]/u.test(part))
        .slice(0, 2)
        .map((part) => part.replace(/^[^\p{L}\p{N}]+/u, "")[0]?.toUpperCase())
        .join("") || "?";

export function UserAvatar({ name, image, className }: { name: string; image?: string; className?: string }) {
    return (
        <Avatar className={cn("rounded-full", className)}>
            {image && <AvatarImage src={image} alt="" />}
            <AvatarFallback className="bg-secondary text-[0.7rem] font-medium text-secondary-foreground">
                {initials(name)}
            </AvatarFallback>
        </Avatar>
    );
}
