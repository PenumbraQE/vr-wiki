import { VRDocument, UserRole } from "@shared/schema";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import SearchBar from "./SearchBar";
import UploadModal from "./UploadModal";

interface HeaderProps {
  document: VRDocument;
  documents: VRDocument[];
  selectedVRFilter: string;
  onVRFilterChange: (filter: string) => void;
  totalSections: number;
  filteredSections: number;
  userRole: UserRole;
  onRoleChange: (role: UserRole) => void;
  onSidebarToggle: () => void;
  onReviewQueueOpen: () => void;
  sidebarOpen: boolean;
}

export default function Header({ 
  document, 
  documents,
  selectedVRFilter,
  onVRFilterChange,
  totalSections,
  filteredSections,
  userRole, 
  onRoleChange, 
  onSidebarToggle, 
  onReviewQueueOpen,
  sidebarOpen
}: HeaderProps) {
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  
  // Get pending feedback count for notification badge
  const { data: pendingFeedback = [] } = useQuery({
    queryKey: ['/api/feedback/pending'],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  return (
    <>
      <header className="bg-card shadow-sm border-b border-border px-4 py-3 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center space-x-4">
          <button 
            onClick={onSidebarToggle}
            className={`p-2 rounded-md hover:bg-accent z-50 relative transition-all duration-200 ${
              !sidebarOpen ? 'bg-primary text-primary-foreground hover:bg-primary/90 lg:bg-transparent lg:text-muted-foreground' : ''
            }`}
            title="Toggle Defect Categories"
          >
            <i className="fas fa-bars"></i>
            {!sidebarOpen && (
              <span className="absolute -top-1 -right-1 w-2 h-2 bg-primary rounded-full lg:hidden"></span>
            )}
          </button>
          
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <i className="fas fa-microscope text-primary-foreground text-sm"></i>
            </div>
            <div>
              <h1 className="text-lg font-semibold text-foreground">VRWiki</h1>
              <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                {documents.length > 1 ? (
                  <div className="flex items-center space-x-2">
                    <select 
                      value={selectedVRFilter}
                      onChange={(e) => onVRFilterChange(e.target.value)}
                      className="text-sm border border-input rounded px-2 py-1 focus:ring-2 focus:ring-ring focus:border-transparent bg-background text-foreground"
                    >
                      <option value="all">All VRs ({totalSections} sections)</option>
                      {documents.map((doc) => (
                        <option key={doc.id} value={doc.vrNumber.toLowerCase()}>
                          {doc.vrNumber} Rev. {doc.revision}
                        </option>
                      ))}
                    </select>
                    {selectedVRFilter !== 'all' && (
                      <span className="text-xs text-muted-foreground">
                        {filteredSections} sections
                      </span>
                    )}
                  </div>
                ) : document ? (
                  <>
                    <span>{document.vrNumber}</span>
                    <span className="px-2 py-0.5 bg-primary text-primary-foreground rounded text-xs font-medium">
                      Rev. {document.revision}
                    </span>
                  </>
                ) : (
                  <span>Unified VR Standards ({totalSections} sections)</span>
                )}
              </div>
            </div>
          </div>
        </div>
        
        <SearchBar />

        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2">
            <span className="text-sm text-muted-foreground">Role:</span>
            <select 
              value={userRole}
              onChange={(e) => onRoleChange(e.target.value as UserRole)}
              className="text-sm border border-input rounded px-2 py-1 focus:ring-2 focus:ring-ring focus:border-transparent bg-background"
            >
              <option value="inspector">Inspector</option>
              <option value="engineer">Engineer</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          
          <button
            onClick={() => setIsUploadModalOpen(true)}
            className="p-2 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
            title="Upload VR Document"
          >
            <i className="fas fa-upload"></i>
          </button>

          {(userRole === 'engineer' || userRole === 'admin') && (
            <button 
              onClick={onReviewQueueOpen}
              className="p-2 rounded-md hover:bg-accent relative"
            >
              <i className="fas fa-bell text-muted-foreground"></i>
              {Array.isArray(pendingFeedback) && pendingFeedback.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground text-xs rounded-full w-5 h-5 flex items-center justify-center">
                  {pendingFeedback.length}
                </span>
              )}
            </button>
          )}
        </div>
      </header>
      
      <UploadModal 
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
      />
    </>
  );
}
