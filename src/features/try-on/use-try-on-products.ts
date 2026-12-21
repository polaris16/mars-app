import { useEffect, useMemo, useState } from 'react';

import { getTryOnCategories, getTryOnProducts, TRY_ON_PAGE_SIZE } from '@/services/productService';
import type { Product, ProductCategory } from '@/types/product';

type ProductList = {
  items: Product[];
  nextPage: number | null;
  loading: boolean;
};

export function useTryOnProducts(onError: () => void) {
  const [categories, setCategories] = useState<ProductCategory[] | null>(null);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);
  const [list, setList] = useState<ProductList>({ items: [], nextPage: 1, loading: true });

  useEffect(() => {
    let active = true;
    getTryOnCategories()
      .then(({ items }) => {
        if (!active) return;
        setCategories(items.filter(item => item.is_enabled).sort((a, b) => a.sort_order - b.sort_order));
      })
      .catch(() => {
        if (!active) return;
        setCategories([]);
        onError();
      });
    return () => { active = false; };
  }, [onError]);

  useEffect(() => {
    const { items, nextPage, loading } = list;
    if (!loading || nextPage === null) return;
    let active = true;
    const loadPage = async () => {
      try {
        const response = await getTryOnProducts(nextPage, TRY_ON_PAGE_SIZE);
        if (!active) return;
        // 分页按筛选前的商品数推进；即使服务端总数偏大，遇到空页也停止。
        const all = [...items, ...response.items];
        const hasMore = response.items.length > 0 && all.length < response.total;
        setList({ items: all, nextPage: hasMore ? response.page + 1 : null, loading: false });
      } catch {
        if (!active) return;
        setList({ ...list, loading: false });
        onError();
      }
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (nextPage === 1) timer = setTimeout(loadPage, 0);
    else void loadPage();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [list, onError]);

  const loadMore = () => {
    setList(current => current.loading || current.nextPage === null ? current : { ...current, loading: true });
  };

  const selectCategory = (id: number | null) => {
    setCategoryId(id);
    setSelectedProductId(null);
  };

  const products = useMemo(() => list.items.filter(product =>
    product.generation_modes?.includes('try_on') && (categoryId === null || product.category_id === categoryId)
  ), [list.items, categoryId]);
  const hasProducts = list.items.length > 0;

  return {
    categories: categories ?? [],
    categoryId,
    selectCategory,
    products,
    selectedProduct: list.items.find(item => item.product_id === selectedProductId),
    selectProduct: setSelectedProductId,
    loading: categories === null || (list.loading && !hasProducts),
    loadingMore: list.loading && hasProducts,
    hasProducts,
    hasMore: list.nextPage !== null,
    loadMore,
  };
}
