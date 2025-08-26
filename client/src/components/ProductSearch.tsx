import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

interface Product {
  id: number;
  documentNumber: string;
  productDescription: string;
  productType: string;
  hubbed: boolean;
  hypotubeProduct: boolean;
}

interface ProductSearchProps {
  onProductSelect: (documentNumber: string) => void;
}

export function ProductSearch({ onProductSelect }: ProductSearchProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);

  // Fetch all products
  const { data: products = [], isLoading } = useQuery<Product[]>({
    queryKey: ['/api/products'],
  });

  // Filter products based on search term
  useEffect(() => {
    if (!searchTerm) {
      setFilteredProducts([]);
      return;
    }

    const filtered = products.filter(product =>
      product.documentNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.productDescription.toLowerCase().includes(searchTerm.toLowerCase())
    ).slice(0, 10); // Limit to 10 results

    setFilteredProducts(filtered);
  }, [searchTerm, products]);

  if (isLoading) {
    return (
      <select className="text-xs border border-input rounded px-2 py-1 bg-background text-foreground min-w-[120px]" disabled>
        <option>Loading products...</option>
      </select>
    );
  }

  return (
    <div className="relative">
      <input
        type="text"
        placeholder="Search by SA number or product..."
        className="text-xs border border-input rounded px-2 py-1 bg-background text-foreground min-w-[200px]"
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
      />
      
      {filteredProducts.length > 0 && (
        <div className="absolute top-full left-0 right-0 bg-background border border-input rounded-b shadow-lg z-50">
          {filteredProducts.map(product => (
            <button
              key={product.id}
              className="w-full text-left px-2 py-1 text-xs hover:bg-muted border-b border-border last:border-b-0"
              onClick={() => {
                onProductSelect(product.documentNumber);
                setSearchTerm('');
                setFilteredProducts([]);
              }}
            >
              <div className="font-medium">{product.documentNumber}</div>
              <div className="text-muted-foreground truncate">{product.productDescription}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}