import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Network, 
  TrendingUp, 
  Package, 
  AlertTriangle, 
  CheckCircle,
  Database,
  BarChart3
} from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';
import type { Product, VRSection, QualityControlMetrics, ProductFilter, DefectFilter } from '@shared/schema';

interface CrossDomainAnalysisProps {
  productFilters?: ProductFilter;
  defectFilters?: DefectFilter;
  onProductSelect?: (product: Product) => void;
  onDefectSelect?: (defect: VRSection) => void;
}

export function CrossDomainAnalysis({ 
  productFilters, 
  defectFilters, 
  onProductSelect,
  onDefectSelect 
}: CrossDomainAnalysisProps) {
  const [activeTab, setActiveTab] = useState<'defects' | 'products' | 'metrics'>('defects');

  // Get defects by product filters
  const { 
    data: defectsByProducts, 
    isLoading: loadingDefects,
    error: defectsError 
  } = useQuery({
    queryKey: ['/api/analysis/defects-by-products', productFilters],
    queryFn: async () => {
      if (!productFilters || Object.keys(productFilters).length === 0) {
        return [];
      }
      return await apiRequest('/api/analysis/defects-by-products', {
        method: 'POST',
        body: { productFilters, defectFilters }
      });
    },
    enabled: !!productFilters && Object.keys(productFilters).length > 0
  });

  // Get products by defect filters
  const { 
    data: productsByDefects, 
    isLoading: loadingProducts,
    error: productsError 
  } = useQuery({
    queryKey: ['/api/analysis/products-by-defects', defectFilters],
    queryFn: async () => {
      if (!defectFilters || Object.keys(defectFilters).length === 0) {
        return [];
      }
      return await apiRequest('/api/analysis/products-by-defects', {
        method: 'POST',
        body: { defectFilters, productFilters }
      });
    },
    enabled: !!defectFilters && Object.keys(defectFilters).length > 0
  });

  // Get quality control metrics
  const { 
    data: qualityMetrics, 
    isLoading: loadingMetrics 
  } = useQuery({
    queryKey: ['/api/quality-metrics'],
    queryFn: () => apiRequest('/api/quality-metrics')
  });

  const hasProductFilters = productFilters && Object.keys(productFilters).length > 0;
  const hasDefectFilters = defectFilters && Object.keys(defectFilters).length > 0;

  const getSeverityColor = (scrapCode: string | null) => {
    if (!scrapCode) return 'bg-gray-100 text-gray-800';
    const code = parseInt(scrapCode);
    if (code >= 100 && code < 200) return 'bg-red-100 text-red-800'; // Critical
    if (code >= 200 && code < 400) return 'bg-yellow-100 text-yellow-800'; // Major
    if (code >= 400 && code < 600) return 'bg-orange-100 text-orange-800'; // Coating/Structural
    return 'bg-blue-100 text-blue-800'; // Other
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Network className="h-5 w-5" />
          Cross-Domain Analysis
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as any)}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="defects" className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              Defects by Products
            </TabsTrigger>
            <TabsTrigger value="products" className="flex items-center gap-2">
              <Package className="h-4 w-4" />
              Products by Defects
            </TabsTrigger>
            <TabsTrigger value="metrics" className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              Quality Metrics
            </TabsTrigger>
          </TabsList>

          <TabsContent value="defects" className="mt-6">
            {!hasProductFilters ? (
              <Alert>
                <Database className="h-4 w-4" />
                <AlertDescription>
                  Apply product filters above to see related defects and quality issues.
                </AlertDescription>
              </Alert>
            ) : loadingDefects ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              </div>
            ) : defectsError ? (
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  Error loading defect analysis. Please try again.
                </AlertDescription>
              </Alert>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">
                    Relevant Defects ({defectsByProducts?.length || 0})
                  </h3>
                  <Badge variant="outline">
                    Based on product characteristics
                  </Badge>
                </div>
                
                <ScrollArea className="h-96">
                  <div className="space-y-3">
                    {defectsByProducts?.map((defect: VRSection) => (
                      <Card 
                        key={defect.id} 
                        className="cursor-pointer hover:shadow-md transition-shadow"
                        onClick={() => onDefectSelect?.(defect)}
                      >
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2">
                                <h4 className="font-medium">{defect.title}</h4>
                                {defect.scrapCode && (
                                  <Badge className={getSeverityColor(defect.scrapCode)}>
                                    {defect.scrapCode}
                                  </Badge>
                                )}
                              </div>
                              <p className="text-sm text-gray-600 mb-2">
                                {defect.application}
                              </p>
                              <p className="text-sm text-gray-500 line-clamp-2">
                                {defect.issue}
                              </p>
                            </div>
                            {defect.images && defect.images.length > 0 && (
                              <Badge variant="outline" className="ml-2">
                                {defect.images.length} images
                              </Badge>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            )}
          </TabsContent>

          <TabsContent value="products" className="mt-6">
            {!hasDefectFilters ? (
              <Alert>
                <Database className="h-4 w-4" />
                <AlertDescription>
                  Apply defect filters above to see related products and applications.
                </AlertDescription>
              </Alert>
            ) : loadingProducts ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              </div>
            ) : productsError ? (
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  Error loading product analysis. Please try again.
                </AlertDescription>
              </Alert>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">
                    Relevant Products ({productsByDefects?.length || 0})
                  </h3>
                  <Badge variant="outline">
                    Based on defect patterns
                  </Badge>
                </div>
                
                <ScrollArea className="h-96">
                  <div className="space-y-3">
                    {productsByDefects?.map((product: Product) => (
                      <Card 
                        key={product.id} 
                        className="cursor-pointer hover:shadow-md transition-shadow"
                        onClick={() => onProductSelect?.(product)}
                      >
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2">
                                <h4 className="font-medium">{product.documentNumber}</h4>
                                <Badge variant="secondary">
                                  {product.productType}
                                </Badge>
                              </div>
                              <p className="text-sm text-gray-600 mb-2">
                                {product.productDescription}
                              </p>
                              <div className="flex flex-wrap gap-1">
                                {product.hypotubeProduct && (
                                  <Badge variant="outline" className="text-xs">Hypotube</Badge>
                                )}
                                {product.hubbed && (
                                  <Badge variant="outline" className="text-xs">Hubbed</Badge>
                                )}
                                {product.coated && (
                                  <Badge variant="outline" className="text-xs">Coated</Badge>
                                )}
                                {product.dilator && (
                                  <Badge variant="outline" className="text-xs">Dilator</Badge>
                                )}
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            )}
          </TabsContent>

          <TabsContent value="metrics" className="mt-6">
            {loadingMetrics ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              </div>
            ) : qualityMetrics ? (
              <div className="space-y-6">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <Card>
                    <CardContent className="p-4 text-center">
                      <div className="text-2xl font-bold text-blue-600">
                        {qualityMetrics.totalInspections}
                      </div>
                      <div className="text-sm text-gray-600">Total Inspections</div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-4 text-center">
                      <div className="text-2xl font-bold text-green-600">
                        {qualityMetrics.acceptanceRate.toFixed(1)}%
                      </div>
                      <div className="text-sm text-gray-600">Acceptance Rate</div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-4 text-center">
                      <div className="text-2xl font-bold text-red-600">
                        {qualityMetrics.rejectionRate.toFixed(1)}%
                      </div>
                      <div className="text-sm text-gray-600">Rejection Rate</div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-4 text-center">
                      <div className="text-2xl font-bold text-yellow-600">
                        {qualityMetrics.reworkRate.toFixed(1)}%
                      </div>
                      <div className="text-sm text-gray-600">Rework Rate</div>
                    </CardContent>
                  </Card>
                </div>

                {qualityMetrics.productTypeMetrics.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold mb-3">Quality by Product Type</h3>
                    <div className="space-y-3">
                      {qualityMetrics.productTypeMetrics.map((metric) => (
                        <Card key={metric.productType}>
                          <CardContent className="p-4">
                            <div className="flex items-center justify-between mb-2">
                              <h4 className="font-medium">{metric.productType}</h4>
                              <Badge variant="outline">
                                {metric.metrics.inspectionCount} inspections
                              </Badge>
                            </div>
                            <div className="grid grid-cols-3 gap-4 text-sm">
                              <div className="flex items-center gap-2">
                                <CheckCircle className="h-4 w-4 text-green-600" />
                                <span>Accept: {metric.metrics.acceptRate.toFixed(1)}%</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <AlertTriangle className="h-4 w-4 text-red-600" />
                                <span>Reject: {metric.metrics.rejectRate.toFixed(1)}%</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <TrendingUp className="h-4 w-4 text-yellow-600" />
                                <span>Rework: {metric.metrics.reworkRate.toFixed(1)}%</span>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Alert>
                <Database className="h-4 w-4" />
                <AlertDescription>
                  No quality control data available. Import inspection results to view metrics.
                </AlertDescription>
              </Alert>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

export default CrossDomainAnalysis;