import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Database, 
  Search, 
  Filter,
  Network,
  Settings,
  BarChart3
} from 'lucide-react';
import DefectPage from '@/components/DefectPage';
import ProductFilters from '@/components/ProductFilters';
import CrossDomainAnalysis from '@/components/CrossDomainAnalysis';
import AdminPanel from '@/components/AdminPanel';
import type { VRSection, Product, ProductFilter, DefectFilter } from '@shared/schema';

export function EnhancedDefectsPage() {
  const [activeTab, setActiveTab] = useState<'defects' | 'analysis' | 'admin'>('defects');
  const [selectedDefect, setSelectedDefect] = useState<VRSection | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [currentProductFilters, setCurrentProductFilters] = useState<ProductFilter>({});
  const [currentDefectFilters, setCurrentDefectFilters] = useState<DefectFilter>({});
  const [analysisResults, setAnalysisResults] = useState<{
    defects?: VRSection[];
    products?: Product[];
  }>({});

  // Get all VR sections for base data
  const { data: allSections } = useQuery<VRSection[]>({
    queryKey: ['/api/sections/all'],
    queryFn: async () => {
      const response = await fetch('/api/sections/all');
      if (!response.ok) throw new Error('Failed to fetch sections');
      return response.json();
    }
  });

  // Get available filter options
  const availableProductTypes = [
    'Catheter', 'Packaging', 'Electro-Mechanical', 'Aspiration Tubing',
    'Platinum and Coil', 'Pusher', 'Pump MAX', 'Separator', 'Separator 3D'
  ];

  const availableDefectCategories = [
    'COATING', 'STRUCTURAL', 'ASSEMBLY', 'TRANSITION', 'TIP', 
    'CONTAMINATION', 'ELECTRICAL', 'MECHANICAL', 'DIMENSIONAL'
  ];

  const availableScrapCodes = Array.from(
    new Set(
      (allSections || [])
        .map(section => section.scrapCode)
        .filter(Boolean)
        .sort()
    )
  ) as string[];

  const handleApplyFilters = async (productFilters: ProductFilter, defectFilters?: DefectFilter) => {
    setCurrentProductFilters(productFilters);
    setCurrentDefectFilters(defectFilters || {});
    
    // The actual API calls will be handled by the CrossDomainAnalysis component
    // We just update the state here to trigger re-renders
  };

  const handleDefectSelect = (defect: VRSection) => {
    setSelectedDefect(defect);
    setActiveTab('defects');
  };

  const handleProductSelect = (product: Product) => {
    setSelectedProduct(product);
    // You could navigate to a product details page here
    console.log('Selected product:', product);
  };

  if (selectedDefect) {
    return (
      <div className="space-y-4">
        <Button 
          variant="outline" 
          onClick={() => setSelectedDefect(null)}
          className="mb-4"
        >
          ← Back to Enhanced Analysis
        </Button>
        <DefectPage 
          section={selectedDefect} 
          userRole="viewer" 
          onFeedbackModalOpen={() => {
            console.log('Feedback modal requested for:', selectedDefect.sectionId);
          }} 
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-2xl">
                <Database className="h-6 w-6" />
                Enhanced VR Wiki - Advanced Quality Control Platform
              </CardTitle>
              <p className="text-gray-600 mt-2">
                Comprehensive product categorization and cross-domain defect analysis system
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="bg-green-50 text-green-700">
                PostgreSQL Database
              </Badge>
              <Badge variant="outline" className="bg-blue-50 text-blue-700">
                170 Products
              </Badge>
              <Badge variant="outline" className="bg-purple-50 text-purple-700">
                Cross-Domain Analysis
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Alert className="border-blue-200 bg-blue-50">
            <Network className="h-4 w-4" />
            <AlertDescription>
              This enhanced system provides intelligent product-defect associations, advanced filtering, 
              and cross-domain quality control analysis based on your Product Master List.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      {/* Advanced Filters */}
      <ProductFilters
        onApplyFilters={handleApplyFilters}
        availableProductTypes={availableProductTypes}
        availableDefectCategories={availableDefectCategories}
        availableScrapCodes={availableScrapCodes}
      />

      {/* Main Content Tabs */}
      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as any)}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="defects" className="flex items-center gap-2">
            <Search className="h-4 w-4" />
            Defect Analysis
          </TabsTrigger>
          <TabsTrigger value="analysis" className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            Cross-Domain Analysis
          </TabsTrigger>
          <TabsTrigger value="admin" className="flex items-center gap-2">
            <Settings className="h-4 w-4" />
            Administration
          </TabsTrigger>
        </TabsList>

        <TabsContent value="defects" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Visual Reference Defect Standards</CardTitle>
            </CardHeader>
            <CardContent>
              {allSections && allSections.length > 0 ? (
                <div className="space-y-4">
                  <div className="text-center py-4">
                    <p className="text-gray-600">
                      Select a defect from the cross-domain analysis or browse all {allSections.length} standards below.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {allSections.slice(0, 12).map((section) => (
                      <Card key={section.id} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleDefectSelect(section)}>
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between mb-2">
                            <h4 className="font-medium text-sm line-clamp-2">{section.title}</h4>
                            {section.scrapCode && (
                              <Badge variant="secondary" className="text-xs">{section.scrapCode}</Badge>
                            )}
                          </div>
                          <p className="text-xs text-gray-600 mb-2">{section.application}</p>
                          {section.images && section.images.length > 0 && (
                            <Badge variant="outline" className="text-xs">
                              {section.images.length} images
                            </Badge>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                  {allSections.length > 12 && (
                    <div className="text-center pt-4">
                      <Button variant="outline">
                        Load More Standards ({allSections.length - 12} remaining)
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-600">
                  Loading defect standards...
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analysis" className="mt-6">
          <CrossDomainAnalysis
            productFilters={currentProductFilters}
            defectFilters={currentDefectFilters}
            onProductSelect={handleProductSelect}
            onDefectSelect={handleDefectSelect}
          />
        </TabsContent>

        <TabsContent value="admin" className="mt-6">
          <AdminPanel />
        </TabsContent>
      </Tabs>

      {/* Quick Stats Footer */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            <div>
              <div className="text-2xl font-bold text-blue-600">
                {allSections?.length || 0}
              </div>
              <div className="text-sm text-gray-600">Defect Standards</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-green-600">170</div>
              <div className="text-sm text-gray-600">Products Categorized</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-purple-600">1,458</div>
              <div className="text-sm text-gray-600">Product-Defect Associations</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-orange-600">11</div>
              <div className="text-sm text-gray-600">Defect Categories</div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default EnhancedDefectsPage;