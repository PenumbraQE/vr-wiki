import { useState, useEffect } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useLocation, useRoute } from "wouter";
import Header from "@/components/Header";
import Sidebar from "@/components/Sidebar";
import DefectPage from "@/components/DefectPage";
import FeedbackModal from "@/components/FeedbackModal";
import ReviewQueue from "@/components/ReviewQueue";
import { VRDocument, VRSection, UserRole } from "@shared/schema";
import { getUserRole } from "@/lib/storage";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

export default function Home() {
  const [, params] = useRoute("/section/:sectionId");
  const [, setLocation] = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [currentSectionId, setCurrentSectionId] = useState<string | null>(params?.sectionId || null);
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [reviewQueueOpen, setReviewQueueOpen] = useState(false);
  const [userRole, setUserRole] = useState<UserRole>(getUserRole());
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Demo loading mutation
  const loadDemoMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/load_demo', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });
      
      if (!response.ok) {
        throw new Error('Failed to load demo data');
      }
      
      return response.json();
    },
    onSuccess: (data: any) => {
      toast({
        title: "Demo Data Loaded",
        description: `VR-2261 document loaded with ${data.sectionsCount} defect sections.`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/vr/latest'] });
      queryClient.invalidateQueries({ queryKey: ['/api/vr'] });
    },
    onError: (error: any) => {
      toast({
        title: "Load Failed",
        description: error.message || "Failed to load demo data",
        variant: "destructive",
      });
    },
  });

  // State for VR document filtering
  const [selectedVRFilter, setSelectedVRFilter] = useState<string>('all'); // 'all', 'vr-2261', 'vr-2262', 'vr-29053'

  // Fetch all VR documents for filter options
  const { data: documents = [] } = useQuery<VRDocument[]>({
    queryKey: ['/api/vr/documents'],
  });

  // Fetch latest VR document (for display)
  const { data: latestDocument, isLoading: documentLoading } = useQuery<VRDocument>({
    queryKey: ['/api/vr/latest'],
  });

  // Use latest document for display (will show unified information)
  const document = latestDocument || documents[0];

  // Fetch ALL sections from unified endpoint
  const { data: allSections = [], isLoading: sectionsLoading } = useQuery<VRSection[]>({  
    queryKey: ['/api/sections/all'],
  });

  // Filter sections based on selected VR filter
  const sections = selectedVRFilter === 'all' 
    ? allSections 
    : allSections.filter(section => {
        const doc = documents.find(d => d.id === section.documentId);
        return doc?.vrNumber.toLowerCase() === selectedVRFilter;
      });

  // Get current section
  const currentSection = sections.find(s => s.sectionId === currentSectionId) || null;

  // Update URL when section changes
  useEffect(() => {
    if (currentSectionId) {
      setLocation(`/section/${currentSectionId}`);
    }
  }, [currentSectionId, setLocation]);

  // Set default section when sections load
  useEffect(() => {
    if (sections.length > 0 && !currentSectionId) {
      setCurrentSectionId(sections[0].sectionId);
    }
  }, [sections, currentSectionId]);

  const handleSectionSelect = (sectionId: string) => {
    setCurrentSectionId(sectionId);
    // Keep sidebar open on desktop, only close on mobile
    if (window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  };

  const handleRoleChange = (role: UserRole) => {
    setUserRole(role);
    localStorage.setItem('vrwiki_user_role', role);
    // Dispatch storage event for other components
    window.dispatchEvent(new StorageEvent('storage', {
      key: 'vrwiki_user_role',
      newValue: role,
    }));
  };

  const handleVRFilterChange = (filter: string) => {
    setSelectedVRFilter(filter);
    setCurrentSectionId(null); // Reset section selection
  };

  // Listen for search navigation events
  useEffect(() => {
    const handleNavigateToSection = (event: CustomEvent) => {
      const { sectionId } = event.detail;
      setCurrentSectionId(sectionId);
      // Keep sidebar open on desktop, only close on mobile
      if (window.innerWidth < 768) {
        setSidebarOpen(false);
      }
    };

    window.addEventListener('navigate-to-section', handleNavigateToSection as EventListener);
    return () => window.removeEventListener('navigate-to-section', handleNavigateToSection as EventListener);
  }, []);

  if (documentLoading || sectionsLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading VR document...</p>
        </div>
      </div>
    );
  }

  if (!document) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 bg-muted rounded-lg flex items-center justify-center mx-auto mb-4">
            <i className="fas fa-microscope text-2xl text-muted-foreground"></i>
          </div>
          <h2 className="text-xl font-semibold mb-2">No VR Document Found</h2>
          <p className="text-muted-foreground mb-6">
            Load the VR-2261 demo document to explore authentic catheter defect standards.
          </p>
          
          <div className="space-y-3">
            <button
              onClick={() => loadDemoMutation.mutate()}
              disabled={loadDemoMutation.isPending}
              className="w-full bg-primary text-primary-foreground hover:bg-primary/90 px-6 py-3 rounded-lg font-medium transition-colors disabled:opacity-50"
            >
              {loadDemoMutation.isPending ? (
                <>
                  <i className="fas fa-spinner fa-spin mr-2"></i>
                  Loading VR-2261 Document...
                </>
              ) : (
                <>
                  <i className="fas fa-play mr-2"></i>
                  Load VR-2261 Demo Data
                </>
              )}
            </button>
            
            <p className="text-xs text-muted-foreground">
              Contains authentic defect sections: EXPOSED COIL, ROUGH TRANSITION, COATING FLAKING, and more
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header 
        document={document}
        documents={documents}
        selectedVRFilter={selectedVRFilter}
        onVRFilterChange={handleVRFilterChange}
        totalSections={allSections.length}
        filteredSections={sections.length}
        userRole={userRole}
        onRoleChange={handleRoleChange}
        onSidebarToggle={() => setSidebarOpen(!sidebarOpen)}
        onReviewQueueOpen={() => setReviewQueueOpen(true)}
        sidebarOpen={sidebarOpen}
      />
      
      <div className="flex h-screen pt-16">
        <Sidebar
          sections={sections}
          currentSectionId={currentSectionId}
          isOpen={sidebarOpen}
          onSectionSelect={handleSectionSelect}
          onClose={() => setSidebarOpen(false)}
        />
        
        <main className="flex-1 overflow-y-auto bg-background">
          {currentSection ? (
            <DefectPage 
              section={currentSection}
              userRole={userRole}
              onFeedbackModalOpen={() => setFeedbackModalOpen(true)}
            />
          ) : (
            <div className="flex items-center justify-center h-full">
              <p className="text-muted-foreground">Select a section to view details</p>
            </div>
          )}
        </main>
      </div>

      {/* Modals */}
      {feedbackModalOpen && currentSection && (
        <FeedbackModal
          section={currentSection}
          isOpen={feedbackModalOpen}
          onClose={() => setFeedbackModalOpen(false)}
        />
      )}

      {reviewQueueOpen && (
        <ReviewQueue
          isOpen={reviewQueueOpen}
          onClose={() => setReviewQueueOpen(false)}
          userRole={userRole}
        />
      )}

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  );
}
