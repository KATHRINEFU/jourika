import type { Style } from "@workspace/api-client-react";

type Props = {
  styles: Style[];
  selectedId: string;
  onSelect: (id: string) => void;
  getLabel: (style: Style) => string;
  presetPreviews: Record<string, string>;
  fourColumns?: boolean;
};

export function StyleOptions({ styles, selectedId, onSelect, getLabel, presetPreviews, fourColumns = false }: Props) {
  return (
    <div className={fourColumns ? "grid grid-cols-4 gap-2" : "grid grid-cols-3 sm:grid-cols-4 gap-2"}>
      {styles.map((style) => {
        const name = getLabel(style);
        const previewUrl = style.previewImageUrl || presetPreviews[style.id];
        return (
          <button
            key={style.id}
            type="button"
            data-testid={`style-card-${style.id}`}
            aria-pressed={selectedId === style.id}
            onClick={() => onSelect(style.id)}
            title={name}
            className={`group relative text-center p-1.5 rounded-xl transition-all duration-200 border-2 ${
              selectedId === style.id
                ? "border-primary bg-primary/5 shadow-sm"
                : "border-transparent bg-muted hover:bg-muted/80"
            }`}
          >
            {style.originalImageUrl ? (
              <div className="grid grid-cols-2 gap-0.5 mb-1.5" data-testid={`style-pair-${style.id}`}>
                {[["X", style.originalImageUrl], ["Map", style.previewImageUrl]].map(([tag, url]) => (
                  <div key={tag} className="flex flex-col">
                    <div className="aspect-square rounded-md overflow-hidden bg-muted/60 flex items-center justify-center">
                      {url ? <img src={url} alt="" loading="lazy" draggable={false} className="w-full h-full object-contain" /> : <span className="text-[9px] text-muted-foreground">n/a</span>}
                    </div>
                    <span className="text-[9px] uppercase tracking-wide text-muted-foreground mt-0.5">{tag === "X" ? "Original" : "Adapted"}</span>
                  </div>
                ))}
              </div>
            ) : (
            <div className="aspect-square w-3/4 mx-auto mb-1.5 rounded-lg overflow-hidden bg-muted/60 flex items-center justify-center">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt=""
                  loading="lazy"
                  draggable={false}
                  className={`w-full h-full ${style.previewImageUrl ? "object-contain" : "object-cover"} transition-transform duration-200 group-hover:scale-[1.04]`}
                />
              ) : (
                <span className="text-2xl" aria-hidden>{style.previewEmoji}</span>
              )}
            </div>
            )}
            <div className="font-semibold text-[11px] leading-tight line-clamp-2">{name}</div>
          </button>
        );
      })}
    </div>
  );
}
