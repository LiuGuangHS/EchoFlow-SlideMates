import { useMap } from 'usehooks-ts';

interface SelectionOptions<Item> {
  multiple: boolean;
  maxSelection?: number;
  initialSelection?: Item[];
  onLimit: (limit: number) => void;
}

export function useLibrarySelection<Item extends { id: string }>({
  multiple, maxSelection, onLimit, initialSelection,
}: SelectionOptions<Item>) {
  const [selected, { set, setAll, remove, reset }] = useMap<string, Item>(
    initialSelection?.map(item => [item.id, item])
  );

  function toggle(item: Item) {
    if (!multiple) {
      setAll([[item.id, item]]);
    } else if (selected.has(item.id)) {
      remove(item.id);
    } else if (maxSelection && selected.size >= maxSelection) {
      onLimit(maxSelection);
    } else {
      set(item.id, item);
    }
  }

  function chosen(items: Item[]) {
    // Preserve selections from other filters, but prefer refreshed records for visible items.
    const current = new Map(items.map(item => [item.id, item]));
    return Array.from(selected.values(), item => current.get(item.id) ?? item);
  }

  return { selected, toggle, chosen, setAll, remove, clear: reset };
}
