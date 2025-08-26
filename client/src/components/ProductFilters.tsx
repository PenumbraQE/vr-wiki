import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ChevronDown, Filter, X, Database, Search } from 'lucide-react';
import type { ProductFilter, DefectFilter, Product, VRSection } from '@shared/schema';

interface ProductFiltersProps {
  onApplyFilters: (productFilters: ProductFilter, defectFilters?: DefectFilter) => void;
  availableProductTypes?: string[];
  availableDefectCategories?: string[];
  availableScrapCodes?: string[];
  isLoading?: boolean;
}

export function ProductFilters({ 
  onApplyFilters, 
  availableProductTypes = [],
  availableDefectCategories = [],
  availableScrapCodes = [],
  isLoading = false 
}: ProductFiltersProps) {
  const [productFilters, setProductFilters] = useState<ProductFilter>({});
  const [defectFilters, setDefectFilters] = useState<DefectFilter>({});
  const [isExpanded, setIsExpanded] = useState(false);

  const handleProductTypeChange = (productType: string, checked: boolean) => {
    const currentTypes = productFilters.productTypes || [];
    const newTypes = checked 
      ? [...currentTypes, productType]
      : currentTypes.filter(t => t !== productType);
    
    setProductFilters(prev => ({
      ...prev,
      productTypes: newTypes.length > 0 ? newTypes : undefined
    }));
  };

  const handleDefectCategoryChange = (category: string, checked: boolean) => {
    const currentCategories = defectFilters.defectCategories || [];
    const newCategories = checked 
      ? [...currentCategories, category]
      : currentCategories.filter(c => c !== category);
    
    setDefectFilters(prev => ({
      ...prev,
      defectCategories: newCategories.length > 0 ? newCategories : undefined
    }));
  };

  const handleScrapCodeChange = (scrapCode: string, checked: boolean) => {
    const currentCodes = defectFilters.scrapCodes || [];
    const newCodes = checked 
      ? [...currentCodes, scrapCode]
      : currentCodes.filter(c => c !== scrapCode);
    
    setDefectFilters(prev => ({
      ...prev,
      scrapCodes: newCodes.length > 0 ? newCodes : undefined
    }));
  };

  const clearAllFilters = () => {
    setProductFilters({});
    setDefectFilters({});
  };

  const applyFilters = () => {
    onApplyFilters(productFilters, defectFilters);
  };

  const getActiveFilterCount = () => {
    let count = 0;
    if (productFilters.productTypes?.length) count += productFilters.productTypes.length;
    if (productFilters.hypotubeProduct !== undefined) count += 1;
    if (productFilters.hubbed !== undefined) count += 1;
    if (productFilters.coated !== undefined) count += 1;
    if (productFilters.dilator !== undefined) count += 1;
    if (defectFilters.defectCategories?.length) count += defectFilters.defectCategories.length;
    if (defectFilters.scrapCodes?.length) count += defectFilters.scrapCodes.length;
    return count;
  };

  const activeFilterCount = getActiveFilterCount();

  return (
    <Card className="mb-6">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            Advanced Filtering & Analysis
            {activeFilterCount > 0 && (
              <Badge variant="secondary" className="ml-2">
                {activeFilterCount} active
              </Badge>
            )}
          </CardTitle>
          <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm">
                <ChevronDown className={`h-4 w-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
              </Button>
            </CollapsibleTrigger>
          </Collapsible>
        </div>
      </CardHeader>

      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        <CollapsibleContent>
          <CardContent className="space-y-6">
            
            {/* Product Filters */}
            <div>
              <h3 className="text-lg font-semibold mb-3">Product Characteristics</h3>
              
              {/* Product Types */}
              {availableProductTypes.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-medium">Product Types</h4>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                    {availableProductTypes.map(type => (
                      <div key={type} className="flex items-center space-x-2">
                        <Checkbox
                          id={`product-type-${type}`}
                          checked={productFilters.productTypes?.includes(type) || false}
                          onCheckedChange={(checked) => handleProductTypeChange(type, checked === true)}
                        />
                        <label htmlFor={`product-type-${type}`} className="text-sm">
                          {type}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Product Features */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                <div className="flex items-center justify-between">
                  <label htmlFor="hypotube" className="text-sm font-medium">
                    Hypotube Product
                  </label>
                  <Switch
                    id="hypotube"
                    checked={productFilters.hypotubeProduct === true}
                    onCheckedChange={(checked) => 
                      setProductFilters(prev => ({
                        ...prev,
                        hypotubeProduct: checked ? true : undefined
                      }))
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <label htmlFor="hubbed" className="text-sm font-medium">
                    Hubbed
                  </label>
                  <Switch
                    id="hubbed"
                    checked={productFilters.hubbed === true}
                    onCheckedChange={(checked) => 
                      setProductFilters(prev => ({
                        ...prev,
                        hubbed: checked ? true : undefined
                      }))
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <label htmlFor="coated" className="text-sm font-medium">
                    Coated
                  </label>
                  <Switch
                    id="coated"
                    checked={productFilters.coated === true}
                    onCheckedChange={(checked) => 
                      setProductFilters(prev => ({
                        ...prev,
                        coated: checked ? true : undefined
                      }))
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <label htmlFor="dilator" className="text-sm font-medium">
                    Dilator
                  </label>
                  <Switch
                    id="dilator"
                    checked={productFilters.dilator === true}
                    onCheckedChange={(checked) => 
                      setProductFilters(prev => ({
                        ...prev,
                        dilator: checked ? true : undefined
                      }))
                    }
                  />
                </div>
              </div>
            </div>

            <Separator />

            {/* Defect Filters */}
            <div>
              <h3 className="text-lg font-semibold mb-3">Defect Analysis</h3>
              
              {/* Defect Categories */}
              {availableDefectCategories.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-medium">Defect Categories</h4>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                    {availableDefectCategories.map(category => (
                      <div key={category} className="flex items-center space-x-2">
                        <Checkbox
                          id={`defect-category-${category}`}
                          checked={defectFilters.defectCategories?.includes(category) || false}
                          onCheckedChange={(checked) => handleDefectCategoryChange(category, checked === true)}
                        />
                        <label htmlFor={`defect-category-${category}`} className="text-sm">
                          {category}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Scrap Codes */}
              {availableScrapCodes.length > 0 && (
                <div className="space-y-2 mt-4">
                  <h4 className="font-medium">Scrap Codes</h4>
                  <div className="grid grid-cols-4 md:grid-cols-6 gap-2">
                    {availableScrapCodes.map(code => (
                      <div key={code} className="flex items-center space-x-2">
                        <Checkbox
                          id={`scrap-code-${code}`}
                          checked={defectFilters.scrapCodes?.includes(code) || false}
                          onCheckedChange={(checked) => handleScrapCodeChange(code, checked === true)}
                        />
                        <label htmlFor={`scrap-code-${code}`} className="text-sm font-mono">
                          {code}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <Separator />

            {/* Action Buttons */}
            <div className="flex gap-3">
              <Button 
                onClick={applyFilters}
                disabled={isLoading}
                className="flex items-center gap-2"
              >
                <Search className="h-4 w-4" />
                {isLoading ? 'Analyzing...' : 'Apply Filters'}
              </Button>
              
              {activeFilterCount > 0 && (
                <Button 
                  variant="outline"
                  onClick={clearAllFilters}
                  className="flex items-center gap-2"
                >
                  <X className="h-4 w-4" />
                  Clear All
                </Button>
              )}
            </div>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}

export default ProductFilters;