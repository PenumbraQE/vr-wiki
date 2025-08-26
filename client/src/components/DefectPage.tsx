import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { VRSection, UserRole, Feedback } from "@shared/schema";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ImageViewer } from './ImageViewer';
import ProductAssociations from './ProductAssociations';
import { Maximize2, Eye } from 'lucide-react';

interface DefectPageProps {
  section: VRSection;
  userRole: UserRole;
  onFeedbackModalOpen: () => void;
}

export default function DefectPage({ section, userRole, onFeedbackModalOpen }: DefectPageProps) {
  const [activeTab, setActiveTab] = useState("accept");
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    issue: true, // Issue expanded by default
  });
  const [selectedImage, setSelectedImage] = useState<{
    src: string;
    alt: string;
    label: string;
    category: string;
    filename: string;
  } | null>(null);
  const [isImageViewerOpen, setIsImageViewerOpen] = useState(false);

  // Get approved feedback for this section
  const { data: approvedFeedback = [] } = useQuery<Feedback[]>({
    queryKey: ['/api/feedback', section.sectionId, 'approved'],
  });

  const toggleSection = (sectionName: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [sectionName]: !prev[sectionName]
    }));
  };

  const openImageViewer = (image: any, category: string) => {
    setSelectedImage({
      src: image.src,
      alt: image.alt || `${section.title} - ${category} example`,
      label: image.label || `${category.toUpperCase()} - ${section.title}`,
      category: category,
      filename: image.filename || 'extracted_image'
    });
    setIsImageViewerOpen(true);
  };

  const closeImageViewer = () => {
    setIsImageViewerOpen(false);
    setSelectedImage(null);
  };

  const getScrapCodeColor = (scrapCode: string | null) => {
    if (!scrapCode) return "secondary";
    const code = parseInt(scrapCode);
    if (code >= 100 && code < 200) return "destructive";
    if (code >= 200 && code < 300) return "default";
    if (code >= 400 && code < 500) return "secondary";
    if (code >= 500 && code < 600) return "outline";
    if (code >= 600 && code < 700) return "default";
    return "secondary";
  };

  const getTabIcon = (tab: string) => {
    switch (tab) {
      case "accept": return "fas fa-check-circle text-green-600";
      case "borderline": return "fas fa-exclamation-circle text-yellow-600";
      case "reject": return "fas fa-times-circle text-red-600";
      default: return "fas fa-circle";
    }
  };

  // Extract and categorize images from the section.images array
  const allImages = section.images || [];
  let acceptImages = allImages.filter(img => 
    img.category && (
      img.category.toLowerCase().includes('accept') ||
      img.category.toLowerCase().includes('acceptable') ||
      img.category.toLowerCase() === 'reference'
    )
  );
  let rejectImages = allImages.filter(img => 
    img.category && (
      img.category.toLowerCase().includes('reject') ||
      img.category.toLowerCase().includes('unacceptable') ||
      img.category.toLowerCase().includes('defect')
    )
  );
  
  // If no specific categorization, distribute images evenly between accept/reject
  if (acceptImages.length === 0 && rejectImages.length === 0 && allImages.length > 0) {
    const midPoint = Math.ceil(allImages.length / 2);
    acceptImages = allImages.slice(0, midPoint);
    rejectImages = allImages.slice(midPoint);
  }

  return (
    <div className="max-w-6xl mx-auto p-6">
      <Card className="overflow-hidden">
        {/* Header */}
        <CardHeader className="bg-muted/50 px-6 py-4 border-b">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <h1 className="text-2xl font-bold text-foreground">{section.title}</h1>
              {section.scrapCode && (
                <Badge variant={getScrapCodeColor(section.scrapCode)} className="font-medium">
                  Code: {section.scrapCode}
                </Badge>
              )}
            </div>
            {section.page && (
              <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                <span>Page</span>
                <span className="font-medium text-foreground">{section.page}</span>
              </div>
            )}
          </div>
          <div className="mt-2">
            <span className="text-sm text-muted-foreground">Application: </span>
            <span className="text-sm text-foreground">{section.application}</span>
          </div>
        </CardHeader>

        {/* Tabbed Image Viewer */}
        <CardContent className="p-6">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="accept" className="flex items-center space-x-2">
                <i className={getTabIcon("accept")}></i>
                <span>ACCEPT</span>
              </TabsTrigger>
              <TabsTrigger value="reject" className="flex items-center space-x-2">
                <i className={getTabIcon("reject")}></i>
                <span>REJECT</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="accept" className="space-y-4">
              {acceptImages.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                  {acceptImages.map((image, index) => (
                    <div key={index} className="relative group">
                      <img
                        src={image.src}
                        alt={image.alt}
                        className="rounded-lg border border-border w-full h-64 object-cover"
                      />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity duration-200 rounded-lg flex items-center justify-center">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openImageViewer(image, 'ACCEPT')}
                          className="bg-white/90 hover:bg-white text-black border-0"
                        >
                          <Maximize2 className="h-4 w-4 mr-2" />
                          View Full Size
                        </Button>
                      </div>
                      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                        <Badge className="bg-green-100 text-green-800 border-green-300">
                          ACCEPT
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  No ACCEPT images available
                </div>
              )}
              <div className="bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-green-800 dark:text-green-200 mb-2">ACCEPT Criteria</h3>
                <p className="text-sm text-green-700 dark:text-green-300">
                  Defects within acceptable limits that do not affect form, fit, or function.
                </p>
                {section.minimumAcceptable && (
                  <div className="mt-3 p-3 bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded">
                    <h4 className="text-xs font-semibold text-amber-800 dark:text-amber-200 mb-1 flex items-center">
                      <i className="fas fa-ruler-combined mr-1"></i>
                      MINIMUM ACCEPTABLE LIMITS
                    </h4>
                    <p className="text-xs text-amber-700 dark:text-amber-300">
                      {section.minimumAcceptable}
                    </p>
                  </div>
                )}
              </div>
            </TabsContent>



            <TabsContent value="reject" className="space-y-4">
              {rejectImages.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                  {rejectImages.map((image, index) => (
                    <div key={index} className="relative group">
                      <img
                        src={image.src}
                        alt={image.alt}
                        className="rounded-lg border border-border w-full h-64 object-cover"
                      />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity duration-200 rounded-lg flex items-center justify-center">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openImageViewer(image, 'REJECT')}
                          className="bg-white/90 hover:bg-white text-black border-0"
                        >
                          <Maximize2 className="h-4 w-4 mr-2" />
                          View Full Size
                        </Button>
                      </div>
                      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                        <Badge className="bg-red-100 text-red-800 border-red-300">
                          REJECT
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  No REJECT images available
                </div>
              )}
              <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-red-800 dark:text-red-200 mb-2">REJECT Criteria</h3>
                <p className="text-sm text-red-700 dark:text-red-300">
                  Defects that exceed acceptable limits and require rejection or rework.
                </p>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>

        {/* Expandable Sections */}
        <CardContent className="px-6 pb-6 space-y-4">
          {section.issue && (
            <Collapsible 
              open={expandedSections.issue} 
              onOpenChange={() => toggleSection('issue')}
            >
              <CollapsibleTrigger className="w-full">
                <div className="flex items-center justify-between p-4 border border-border rounded-lg hover:bg-accent">
                  <span className="font-medium text-foreground">Issue</span>
                  <i className={`fas ${expandedSections.issue ? 'fa-chevron-up' : 'fa-chevron-down'} text-muted-foreground`}></i>
                </div>
              </CollapsibleTrigger>
              <CollapsibleContent className="px-4 pb-4 pt-2 text-sm text-muted-foreground border-x border-b border-border rounded-b-lg">
                {section.issue}
              </CollapsibleContent>
            </Collapsible>
          )}

          {section.standard && (
            <Collapsible 
              open={expandedSections.standard} 
              onOpenChange={() => toggleSection('standard')}
            >
              <CollapsibleTrigger className="w-full">
                <div className="flex items-center justify-between p-4 border border-border rounded-lg hover:bg-accent">
                  <span className="font-medium text-foreground">Standard</span>
                  <i className={`fas ${expandedSections.standard ? 'fa-chevron-up' : 'fa-chevron-down'} text-muted-foreground`}></i>
                </div>
              </CollapsibleTrigger>
              <CollapsibleContent className="px-4 pb-4 pt-2 text-sm text-muted-foreground border-x border-b border-border rounded-b-lg">
                {section.standard}
              </CollapsibleContent>
            </Collapsible>
          )}

          {section.minimumAcceptable && (
            <Collapsible 
              open={expandedSections.minimumAcceptable} 
              onOpenChange={() => toggleSection('minimumAcceptable')}
            >
              <CollapsibleTrigger className="w-full">
                <div className="flex items-center justify-between p-4 border border-border rounded-lg hover:bg-accent">
                  <span className="font-medium text-foreground">Minimum Acceptable</span>
                  <i className={`fas ${expandedSections.minimumAcceptable ? 'fa-chevron-up' : 'fa-chevron-down'} text-muted-foreground`}></i>
                </div>
              </CollapsibleTrigger>
              <CollapsibleContent className="px-4 pb-4 pt-2 text-sm text-muted-foreground border-x border-b border-border rounded-b-lg">
                {section.minimumAcceptable}
              </CollapsibleContent>
            </Collapsible>
          )}

          {section.rationale && (
            <Collapsible 
              open={expandedSections.rationale} 
              onOpenChange={() => toggleSection('rationale')}
            >
              <CollapsibleTrigger className="w-full">
                <div className="flex items-center justify-between p-4 border border-border rounded-lg hover:bg-accent">
                  <span className="font-medium text-foreground">Rationale</span>
                  <i className={`fas ${expandedSections.rationale ? 'fa-chevron-up' : 'fa-chevron-down'} text-muted-foreground`}></i>
                </div>
              </CollapsibleTrigger>
              <CollapsibleContent className="px-4 pb-4 pt-2 text-sm text-muted-foreground border-x border-b border-border rounded-b-lg">
                {section.rationale}
              </CollapsibleContent>
            </Collapsible>
          )}
        </CardContent>

        {/* Approved Field Notes */}
        {approvedFeedback.length > 0 && (
          <CardContent className="px-6 pb-6">
            <Collapsible 
              open={expandedSections.notes} 
              onOpenChange={() => toggleSection('notes')}
            >
              <CollapsibleTrigger className="w-full">
                <div className="flex items-center justify-between p-4 border border-border rounded-lg hover:bg-accent">
                  <span className="font-medium text-foreground">Approved Field Notes</span>
                  <div className="flex items-center space-x-2">
                    <Badge variant="default">{approvedFeedback.length}</Badge>
                    <i className={`fas ${expandedSections.notes ? 'fa-chevron-up' : 'fa-chevron-down'} text-muted-foreground`}></i>
                  </div>
                </div>
              </CollapsibleTrigger>
              <CollapsibleContent className="px-4 pb-4 pt-4 space-y-4 border-x border-b border-border rounded-b-lg">
                {approvedFeedback.map((feedback) => (
                  <div key={feedback.id} className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center space-x-2">
                        <i className="fas fa-user-circle text-blue-600"></i>
                        <span className="text-sm font-medium text-blue-900 dark:text-blue-100">{feedback.author}</span>
                        <span className="text-xs text-blue-600 dark:text-blue-400">
                          {new Date(feedback.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <Badge variant="default" className="bg-green-100 text-green-800">Approved</Badge>
                    </div>
                    <p className="text-sm text-blue-800 dark:text-blue-200 mb-3">{feedback.content}</p>
                    {feedback.photoBase64 && (
                      <div className="flex items-center space-x-2">
                        <img
                          src={feedback.photoBase64}
                          alt="Field photo"
                          className="w-16 h-12 rounded border border-blue-300 object-cover"
                        />
                        <span className="text-xs text-blue-600 dark:text-blue-400">Field Photo</span>
                      </div>
                    )}
                  </div>
                ))}
              </CollapsibleContent>
            </Collapsible>
          </CardContent>
        )}

        {/* Add Feedback Button */}
        <CardContent className="px-6 pb-6">
          <Button 
            onClick={onFeedbackModalOpen}
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
          >
            <i className="fas fa-plus mr-2"></i>
            Add Field Note
          </Button>
        </CardContent>
      </Card>

      {/* Product Associations */}
      <ProductAssociations section={section} />

      {/* Image Viewer Modal */}
      {selectedImage && (
        <ImageViewer
          isOpen={isImageViewerOpen}
          onClose={closeImageViewer}
          image={selectedImage}
          sectionTitle={section.title}
          scrapCode={section.scrapCode || undefined}
        />
      )}
    </div>
  );
}
