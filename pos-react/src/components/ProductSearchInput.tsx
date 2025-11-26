import { useState, useEffect } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Command, CommandEmpty, CommandGroup, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { apiClient } from '@/lib/apiClient';

interface Product {
  id: string;
  title: string;
  sku: string;
  isbn: string | null;
  author: string | null;
  category_name: string | null;
  stock_quantity: number;
  image_url: string | null;
}

interface ProductSearchInputProps {
  onSelect: (product: Product) => void;
  placeholder?: string;
  value?: string;
  className?: string;
}

export function ProductSearchInput({ 
  onSelect, 
  placeholder = "Search products by name, SKU, ISBN, or author...",
  value = "",
  className = ""
}: ProductSearchInputProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(value);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (search.length < 2) {
      setProducts([]);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ q: search, limit: '20' });
        const data = await apiClient.get<Product[]>(`/products/search?${params.toString()}`);
        setProducts(data);
      } catch (error) {
        console.error('Product search error:', error);
        setProducts([]);
      } finally {
        setLoading(false);
      }
    }, 300); // Debounce 300ms

    return () => clearTimeout(timer);
  }, [search]);

  const handleSelect = (product: Product) => {
    onSelect(product);
    setOpen(false);
    setSearch('');
    setProducts([]);
  };

  return (
    <div className={className}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setOpen(e.target.value.length >= 2);
              }}
              onFocus={() => search.length >= 2 && setOpen(true)}
              placeholder={placeholder}
              className="pl-9"
            />
          </div>
        </PopoverTrigger>
        
        {open && (
          <PopoverContent className="p-0 w-[400px]" align="start">
            <Command>
              <CommandList>
                {loading && (
                  <CommandEmpty>
                    <div className="flex items-center justify-center py-6">
                      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                    </div>
                  </CommandEmpty>
                )}
                
                {!loading && products.length === 0 && search.length >= 2 && (
                  <CommandEmpty>No products found matching "{search}"</CommandEmpty>
                )}
                
                {!loading && products.length > 0 && (
                  <CommandGroup heading={`${products.length} product${products.length > 1 ? 's' : ''} found`}>
                    {products.map((product) => (
                      <CommandItem
                        key={product.id}
                        onSelect={() => handleSelect(product)}
                        className="cursor-pointer"
                      >
                        <div className="flex items-start gap-3 w-full">
                          {product.image_url && (
                            <img 
                              src={product.image_url} 
                              alt={product.title}
                              className="w-12 h-12 object-cover rounded"
                            />
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="font-medium truncate">{product.title}</p>
                            <div className="flex gap-2 text-sm text-muted-foreground mt-1">
                              {product.sku && <span>SKU: {product.sku}</span>}
                              {product.isbn && <span>• ISBN: {product.isbn}</span>}
                            </div>
                            <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                              {product.author && <span>{product.author}</span>}
                              {product.category_name && <span>• {product.category_name}</span>}
                              <span className={`ml-auto font-medium ${product.stock_quantity > 0 ? 'text-green-600' : 'text-red-600'}`}>
                                Stock: {product.stock_quantity}
                              </span>
                            </div>
                          </div>
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}
              </CommandList>
            </Command>
          </PopoverContent>
        )}
      </Popover>
    </div>
  );
}
