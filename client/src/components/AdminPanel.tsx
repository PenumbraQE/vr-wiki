import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Database, 
  Upload, 
  CheckCircle, 
  AlertTriangle, 
  Settings,
  BarChart3,
  FileText,
  RefreshCw
} from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

interface ImportStatus {
  importFileExists: boolean;
  currentProductCount: number;
  currentCategoriesCount: number;
  databaseType: string;
  importFilePath: string;
}

interface ImportResult {
  success: boolean;
  imported: {
    products: number;
    categories: number;
    associations: number;
  };
  summary: {
    productTypes: Record<string, number>;
    productSubTypes: Record<string, number>;
    hypotubeProducts: Record<string, number>;
    hubbedProducts: Record<string, number>;
    coatedProducts: Record<string, number>;
  };
}

export function AdminPanel() {
  const [activeTab, setActiveTab] = useState<'import' | 'status' | 'settings'>('import');
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Get import status
  const { data: importStatus, isLoading: statusLoading, refetch: refetchStatus } = useQuery<ImportStatus>({
    queryKey: ['/api/admin/import-status'],
    queryFn: () => apiRequest('/api/admin/import-status')
  });

  // Import product data mutation
  const importMutation = useMutation({
    mutationFn: () => apiRequest<ImportResult>('/api/admin/import-product-data', {
      method: 'POST'
    }),
    onSuccess: (data) => {
      toast({
        title: "Import Successful",
        description: `Imported ${data.imported.products} products, ${data.imported.categories} categories, and ${data.imported.associations} associations.`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/import-status'] });
      queryClient.invalidateQueries({ queryKey: ['/api/products'] });
      queryClient.invalidateQueries({ queryKey: ['/api/defect-categories'] });
    },
    onError: (error: any) => {
      toast({
        title: "Import Failed",
        description: error.message || "Failed to import product data",
        variant: "destructive",
      });
    }
  });

  // Enable database mutation
  const enableDatabaseMutation = useMutation({
    mutationFn: () => apiRequest('/api/admin/enable-database', {
      method: 'POST'
    }),
    onSuccess: (data: any) => {
      toast({
        title: "Database Status",
        description: data.message,
      });
      refetchStatus();
    },
    onError: (error: any) => {
      toast({
        title: "Database Error",
        description: error.message || "Failed to enable database",
        variant: "destructive",
      });
    }
  });

  const getStorageTypeColor = (type: string) => {
    return type === 'PostgreSQL' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800';
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Administrative Panel
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as any)}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="import" className="flex items-center gap-2">
                <Upload className="h-4 w-4" />
                Data Import
              </TabsTrigger>
              <TabsTrigger value="status" className="flex items-center gap-2">
                <Database className="h-4 w-4" />
                System Status
              </TabsTrigger>
              <TabsTrigger value="settings" className="flex items-center gap-2">
                <Settings className="h-4 w-4" />
                Settings
              </TabsTrigger>
            </TabsList>

            <TabsContent value="import" className="mt-6">
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">Product Master List Import</h3>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => refetchStatus()}
                    disabled={statusLoading}
                  >
                    <RefreshCw className={`h-4 w-4 ${statusLoading ? 'animate-spin' : ''}`} />
                  </Button>
                </div>

                {statusLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                  </div>
                ) : importStatus ? (
                  <div className="space-y-4">
                    {/* Import File Status */}
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base">Import File Status</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {importStatus.importFileExists ? (
                              <>
                                <CheckCircle className="h-5 w-5 text-green-600" />
                                <span>CSV data processed and ready for import</span>
                              </>
                            ) : (
                              <>
                                <AlertTriangle className="h-5 w-5 text-yellow-600" />
                                <span>CSV import file not found</span>
                              </>
                            )}
                          </div>
                          <Badge className={importStatus.importFileExists ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}>
                            {importStatus.importFileExists ? 'Ready' : 'Not Ready'}
                          </Badge>
                        </div>
                        <p className="text-sm text-gray-600 mt-2">
                          File: {importStatus.importFilePath}
                        </p>
                      </CardContent>
                    </Card>

                    {/* Current Data Status */}
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base">Current Database Status</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                          <div className="text-center">
                            <div className="text-2xl font-bold text-blue-600">
                              {importStatus.currentProductCount}
                            </div>
                            <div className="text-sm text-gray-600">Products</div>
                          </div>
                          <div className="text-center">
                            <div className="text-2xl font-bold text-green-600">
                              {importStatus.currentCategoriesCount}
                            </div>
                            <div className="text-sm text-gray-600">Categories</div>
                          </div>
                          <div className="text-center">
                            <Badge className={getStorageTypeColor(importStatus.databaseType)}>
                              {importStatus.databaseType}
                            </Badge>
                            <div className="text-sm text-gray-600 mt-1">Storage Type</div>
                          </div>
                          <div className="text-center">
                            <Badge variant="outline">
                              {importStatus.databaseType === 'PostgreSQL' ? 'Connected' : 'In-Memory'}
                            </Badge>
                            <div className="text-sm text-gray-600 mt-1">Status</div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Import Actions */}
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base">Import Actions</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        {importStatus.databaseType !== 'PostgreSQL' && (
                          <Alert>
                            <Database className="h-4 w-4" />
                            <AlertDescription>
                              Database storage is required for advanced product filtering and cross-domain analysis features.
                            </AlertDescription>
                          </Alert>
                        )}

                        <div className="flex gap-3">
                          <Button
                            onClick={() => importMutation.mutate()}
                            disabled={!importStatus.importFileExists || importMutation.isPending}
                            className="flex items-center gap-2"
                          >
                            {importMutation.isPending ? (
                              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                            ) : (
                              <Upload className="h-4 w-4" />
                            )}
                            {importMutation.isPending ? 'Importing...' : 'Import Product Data'}
                          </Button>

                          {importStatus.databaseType !== 'PostgreSQL' && (
                            <Button
                              variant="outline"
                              onClick={() => enableDatabaseMutation.mutate()}
                              disabled={enableDatabaseMutation.isPending}
                              className="flex items-center gap-2"
                            >
                              <Database className="h-4 w-4" />
                              Enable Database Storage
                            </Button>
                          )}
                        </div>

                        {importMutation.isPending && (
                          <div className="space-y-2">
                            <Progress value={33} className="w-full" />
                            <p className="text-sm text-gray-600">
                              Importing product master list data...
                            </p>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                ) : (
                  <Alert>
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>
                      Unable to load import status. Please check your connection.
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            </TabsContent>

            <TabsContent value="status" className="mt-6">
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">System Health</h3>
                
                {importStatus && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base flex items-center gap-2">
                          <Database className="h-4 w-4" />
                          Database Status
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          <div className="flex justify-between">
                            <span>Storage Type:</span>
                            <Badge className={getStorageTypeColor(importStatus.databaseType)}>
                              {importStatus.databaseType}
                            </Badge>
                          </div>
                          <div className="flex justify-between">
                            <span>Products:</span>
                            <span>{importStatus.currentProductCount}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Categories:</span>
                            <span>{importStatus.currentCategoriesCount}</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base flex items-center gap-2">
                          <FileText className="h-4 w-4" />
                          Import Status
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          <div className="flex justify-between">
                            <span>CSV Processed:</span>
                            {importStatus.importFileExists ? (
                              <CheckCircle className="h-4 w-4 text-green-600" />
                            ) : (
                              <AlertTriangle className="h-4 w-4 text-yellow-600" />
                            )}
                          </div>
                          <div className="flex justify-between">
                            <span>Ready to Import:</span>
                            {importStatus.importFileExists ? (
                              <CheckCircle className="h-4 w-4 text-green-600" />
                            ) : (
                              <AlertTriangle className="h-4 w-4 text-yellow-600" />
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="settings" className="mt-6">
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">System Configuration</h3>
                
                <Alert>
                  <Settings className="h-4 w-4" />
                  <AlertDescription>
                    System settings and configuration options will be available here in future updates.
                  </AlertDescription>
                </Alert>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}

export default AdminPanel;