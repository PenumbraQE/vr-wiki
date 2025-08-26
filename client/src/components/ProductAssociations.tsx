import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { VRSection, Product } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronUp, Package, AlertTriangle } from 'lucide-react';
import { Separator } from "@/components/ui/separator";

interface ProductAssociationsProps {
  section: VRSection;
}

interface ProductWithAssociation extends Product {
  relevanceScore?: number;
  associationType?: string;
  notes?: string;
}

export default function ProductAssociations({ section }: ProductAssociationsProps) {
  const [expanded, setExpanded] = useState(false);

  // Fetch products associated with this VR section
  const { data: associatedProducts = [], isLoading, error } = useQuery<ProductWithAssociation[]>({
    queryKey: [`/api/vr/sections/${section.sectionId}/products`],
    retry: 1,
  });

  if (isLoading) {
    return (
      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="text-sm flex items-center space-x-2">
            <Package className="h-4 w-4" />
            <span>Associated Products</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-sm text-muted-foreground">Loading product associations...</div>
        </CardContent>
      </Card>
    );
  }

  if (error || associatedProducts.length === 0) {
    return (
      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="text-sm flex items-center space-x-2">
            <Package className="h-4 w-4" />
            <span>Associated Products</span>
            <Badge variant="secondary" className="ml-2">0</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center space-x-2 text-sm text-muted-foreground">
            <AlertTriangle className="h-4 w-4" />
            <span>No products currently associated with this defect standard</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  const getRelevanceColor = (score?: number) => {
    if (!score) return "secondary";
    if (score >= 90) return "destructive";
    if (score >= 80) return "default";
    return "outline";
  };

  const getAssociationTypeColor = (type?: string) => {
    switch (type) {
      case 'intelligent':
        return "default";
      case 'direct':
        return "destructive";
      case 'inferred':
        return "outline";
      default:
        return "secondary";
    }
  };

  // Group products by type for better organization
  const groupedProducts = associatedProducts.reduce((groups, product) => {
    const type = product.productType || 'Other';
    if (!groups[type]) {
      groups[type] = [];
    }
    groups[type].push(product);
    return groups;
  }, {} as Record<string, ProductWithAssociation[]>);

  const totalProducts = associatedProducts.length;
  const highRelevanceCount = associatedProducts.filter(p => (p.relevanceScore || 0) >= 85).length;

  return (
    <Card className="mt-4">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm flex items-center space-x-2">
            <Package className="h-4 w-4" />
            <span>Associated Products</span>
            <Badge variant="default" className="ml-2">{totalProducts}</Badge>
            {highRelevanceCount > 0 && (
              <Badge variant="destructive" className="ml-1" title="High Relevance Products">
                {highRelevanceCount} Critical
              </Badge>
            )}
          </CardTitle>
          
          <Collapsible open={expanded} onOpenChange={setExpanded}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm">
                {expanded ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </Button>
            </CollapsibleTrigger>
          </Collapsible>
        </div>
        
        <div className="text-xs text-muted-foreground">
          Products from Master List affected by "{section.title}" defect standard
        </div>
      </CardHeader>

      <Collapsible open={expanded} onOpenChange={setExpanded}>
        <CollapsibleContent>
          <CardContent className="pt-0">
            <div className="space-y-4">
              {Object.entries(groupedProducts).map(([productType, products]) => (
                <div key={productType} className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <h4 className="text-sm font-medium text-foreground">{productType}</h4>
                    <Badge variant="outline" className="text-xs">{products.length}</Badge>
                  </div>
                  
                  <div className="space-y-2 ml-4">
                    {products.map((product) => (
                      <div key={product.id} className="flex items-start justify-between p-2 rounded-lg bg-muted/50">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center space-x-2 mb-1">
                            <span className="text-sm font-medium truncate">
                              {product.productDescription}
                            </span>
                            <Badge variant="outline" className="text-xs">
                              {product.documentNumber}
                            </Badge>
                          </div>
                          
                          <div className="flex items-center space-x-2 text-xs text-muted-foreground">
                            {product.coated && (
                              <Badge variant="secondary" className="text-xs">Coated</Badge>
                            )}
                            {product.hubbed && (
                              <Badge variant="secondary" className="text-xs">Hubbed</Badge>
                            )}
                            {product.hypotubeProduct && (
                              <Badge variant="secondary" className="text-xs">Hypotube</Badge>
                            )}
                            {product.dilator && (
                              <Badge variant="secondary" className="text-xs">Dilator</Badge>
                            )}
                          </div>
                          
                          {product.notes && (
                            <div className="text-xs text-muted-foreground mt-1 italic">
                              {product.notes}
                            </div>
                          )}
                        </div>
                        
                        <div className="flex flex-col items-end space-y-1 ml-2">
                          {product.relevanceScore && (
                            <Badge variant={getRelevanceColor(product.relevanceScore)} className="text-xs">
                              {product.relevanceScore}%
                            </Badge>
                          )}
                          {product.associationType && (
                            <Badge variant={getAssociationTypeColor(product.associationType)} className="text-xs">
                              {product.associationType}
                            </Badge>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <Separator className="my-4" />
            
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Showing {totalProducts} products from Product Master List
              </span>
              <div className="flex items-center space-x-2">
                <span className="flex items-center space-x-1">
                  <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                  <span>90%+</span>
                </span>
                <span className="flex items-center space-x-1">
                  <div className="w-2 h-2 bg-gray-500 rounded-full"></div>
                  <span>80%+</span>
                </span>
                <span className="flex items-center space-x-1">
                  <div className="w-2 h-2 bg-gray-300 rounded-full"></div>
                  <span>&lt;80%</span>
                </span>
              </div>
            </div>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}