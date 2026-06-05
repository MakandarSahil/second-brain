'use client';
import { Item } from '@/types';
import ItemCard from './ItemCard';
import ItemSkeleton from './ItemSkeleton';

interface Props {
  items: Item[];
  loading?: boolean;
  onItemClick: (item: Item) => void;
  onItemDelete?: (item: Item) => void;
}

export default function ItemGrid({ items, loading, onItemClick, onItemDelete }: Props) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        <ItemSkeleton />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {items.map((item, i) => (
        <div key={item.id} style={{ animation: `fadeSlideUp 300ms ease forwards`, animationDelay: `${i * 50}ms`, opacity: 0 }}>
          <ItemCard item={item} onClick={onItemClick} onDelete={onItemDelete} />
        </div>
      ))}
    </div>
  );
}
