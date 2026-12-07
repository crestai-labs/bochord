import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { useToggleFavorite, type ResourceType } from "./use-resource-actions";
import { useT } from "@/i18n";

export function FavoriteButton({
  resourceType,
  resourceId,
  favorite,
  className,
}: {
  resourceType: ResourceType;
  resourceId: string;
  favorite?: boolean;
  className: string;
}) {
  const t = useT();
  const { unknown, isFavorite, toggleFavorite } = useToggleFavorite(
    resourceType,
    resourceId,
    favorite,
  );
  return (
    <Button
      variant="ghost"
      size="icon"
      // A busy button still takes the press, so that it does not reach the
      // link of the item under it and open the item.
      className={cn(className, "disabled:pointer-events-auto")}
      aria-label={isFavorite ? t("browse.removeFavorite") : t("browse.addFavorite")}
      aria-pressed={isFavorite}
      tooltip={unknown ? t("browse.favoritesFailed") : undefined}
      disabled={unknown}
      busy={toggleFavorite.isPending}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleFavorite.mutate(!isFavorite);
      }}
    >
      <Star
        className={cn(
          "h-3.5 w-3.5",
          isFavorite && "fill-current text-[var(--color-accent)]",
        )}
      />
    </Button>
  );
}

// FavoriteMark shows that an item is a favorite. It stays visible, unlike
// FavoriteButton.
export function FavoriteMark({ className }: { className?: string }) {
  const t = useT();
  return (
    <Star
      role="img"
      aria-label={t("browse.favorite")}
      className={cn(
        "h-3 w-3 shrink-0 fill-current text-[var(--color-accent)]",
        className,
      )}
    />
  );
}
