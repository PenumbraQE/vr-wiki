import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function UploadModal({ isOpen, onClose }: UploadModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const uploadMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      return fetch('/api/upload_vr', {
        method: 'POST',
        body: formData,
      }).then(res => {
        if (!res.ok) {
          throw new Error('Upload failed');
        }
        return res.json();
      });
    },
    onSuccess: (data) => {
      toast({
        title: "Upload Successful",
        description: `VR document parsed with ${data.sectionsCount} sections.`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/vr'] });
      onClose();
      setFile(null);
    },
    onError: (error: any) => {
      toast({
        title: "Upload Failed",
        description: error.message || "Failed to process VR document",
        variant: "destructive",
      });
    },
  });

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
      // Validate file type
      if (!selectedFile.name.endsWith('.docx') && !selectedFile.name.endsWith('.pdf')) {
        toast({
          title: "Invalid File Type",
          description: "Please select a DOCX or PDF file.",
          variant: "destructive",
        });
        return;
      }
      
      // Validate file size (10MB limit)
      if (selectedFile.size > 10 * 1024 * 1024) {
        toast({
          title: "File Too Large",
          description: "Please select a file smaller than 10MB.",
          variant: "destructive",
        });
        return;
      }
      
      setFile(selectedFile);
    }
  };

  const handleUpload = () => {
    if (!file) {
      toast({
        title: "No File Selected",
        description: "Please select a VR document to upload.",
        variant: "destructive",
      });
      return;
    }

    const formData = new FormData();
    formData.append('document', file);
    uploadMutation.mutate(formData);
  };

  const handleClose = () => {
    if (!uploadMutation.isPending) {
      setFile(null);
      onClose();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Upload VR Document</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          <div>
            <Label htmlFor="document" className="text-sm font-medium text-foreground">
              VR Document (DOCX or PDF)
            </Label>
            <div className="mt-2">
              {file ? (
                <div className="space-y-2">
                  <div className="flex items-center space-x-2 p-3 border border-border rounded-lg bg-muted">
                    <i className="fas fa-file-alt text-primary"></i>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">
                        {file.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {(file.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setFile(null)}
                    disabled={uploadMutation.isPending}
                  >
                    Remove File
                  </Button>
                </div>
              ) : (
                <div className="border-2 border-dashed border-border rounded-lg p-6 text-center hover:border-primary transition-colors">
                  <i className="fas fa-upload text-muted-foreground text-2xl mb-2"></i>
                  <p className="text-sm text-muted-foreground mb-2">
                    Click to select VR document or drag and drop
                  </p>
                  <p className="text-xs text-muted-foreground mb-3">
                    Supports DOCX and PDF files up to 10MB
                  </p>
                  <Input
                    id="document"
                    type="file"
                    accept=".docx,.pdf"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => document.getElementById('document')?.click()}
                    disabled={uploadMutation.isPending}
                  >
                    Choose File
                  </Button>
                </div>
              )}
            </div>
          </div>
          
          <div className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
            <div className="flex items-start space-x-2">
              <i className="fas fa-info-circle text-blue-600 mt-0.5"></i>
              <div>
                <h4 className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-1">
                  Processing Information
                </h4>
                <p className="text-xs text-blue-800 dark:text-blue-200">
                  The system will extract defect sections, images, and metadata from your VR document. 
                  This may take a few moments for large documents with many images.
                </p>
              </div>
            </div>
          </div>
        </div>
        
        <div className="flex items-center justify-end space-x-3 pt-4">
          <Button 
            variant="outline" 
            onClick={handleClose}
            disabled={uploadMutation.isPending}
          >
            Cancel
          </Button>
          <Button 
            onClick={handleUpload}
            disabled={uploadMutation.isPending || !file}
          >
            {uploadMutation.isPending ? (
              <>
                <i className="fas fa-spinner fa-spin mr-2"></i>
                Processing...
              </>
            ) : (
              "Upload & Parse"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}