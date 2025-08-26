import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { VRSection } from "@shared/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { getUserRole, getUserName } from "@/lib/storage";

interface FeedbackModalProps {
  section: VRSection;
  isOpen: boolean;
  onClose: () => void;
}

export default function FeedbackModal({ section, isOpen, onClose }: FeedbackModalProps) {
  const [content, setContent] = useState("");
  const [priority, setPriority] = useState("medium");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const submitFeedbackMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest('POST', '/api/feedback', data);
    },
    onSuccess: () => {
      toast({
        title: "Feedback Submitted",
        description: "Your field note has been submitted for review.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/feedback'] });
      onClose();
      resetForm();
    },
    onError: (error) => {
      toast({
        title: "Submission Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setContent("");
    setPriority("medium");
    setPhotoFile(null);
    setPhotoBase64(null);
  };

  const handlePhotoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validate file size (5MB limit)
      if (file.size > 5 * 1024 * 1024) {
        toast({
          title: "File Too Large",
          description: "Please select an image smaller than 5MB.",
          variant: "destructive",
        });
        return;
      }

      // Validate file type
      if (!file.type.startsWith('image/')) {
        toast({
          title: "Invalid File Type",
          description: "Please select an image file.",
          variant: "destructive",
        });
        return;
      }

      setPhotoFile(file);

      // Convert to base64
      const reader = new FileReader();
      reader.onload = (e) => {
        const base64 = e.target?.result as string;
        setPhotoBase64(base64);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = () => {
    if (!content.trim()) {
      toast({
        title: "Missing Content",
        description: "Please enter your field observation.",
        variant: "destructive",
      });
      return;
    }

    const feedbackData = {
      sectionId: section.sectionId,
      author: getUserName(),
      content: content.trim(),
      priority,
      photoBase64,
      status: "pending",
    };

    submitFeedbackMutation.mutate(feedbackData);
  };

  const handleClose = () => {
    if (!submitFeedbackMutation.isPending) {
      resetForm();
      onClose();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-screen overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Field Note</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          <div>
            <Label className="text-sm font-medium text-muted-foreground">Defect Section</Label>
            <Input 
              value={`${section.title} ${section.scrapCode ? `(Code: ${section.scrapCode})` : ''}`}
              readOnly 
              className="bg-muted"
            />
          </div>
          
          <div>
            <Label htmlFor="observation" className="text-sm font-medium text-foreground">
              Field Observation *
            </Label>
            <Textarea
              id="observation"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Describe your observation, measurement, or recommendation..."
              rows={4}
              className="mt-1"
            />
          </div>
          
          <div>
            <Label htmlFor="photo" className="text-sm font-medium text-foreground">
              Photo Evidence (Optional)
            </Label>
            <div className="mt-1">
              {photoBase64 ? (
                <div className="space-y-2">
                  <img
                    src={photoBase64}
                    alt="Uploaded evidence"
                    className="w-32 h-24 object-cover rounded border border-border"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setPhotoFile(null);
                      setPhotoBase64(null);
                    }}
                  >
                    Remove Photo
                  </Button>
                </div>
              ) : (
                <div className="border-2 border-dashed border-border rounded-lg p-6 text-center hover:border-primary transition-colors">
                  <i className="fas fa-camera text-muted-foreground text-2xl mb-2"></i>
                  <p className="text-sm text-muted-foreground mb-2">Click to upload photo or drag and drop</p>
                  <Input
                    id="photo"
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => document.getElementById('photo')?.click()}
                  >
                    Choose File
                  </Button>
                </div>
              )}
            </div>
          </div>
          
          <div>
            <Label className="text-sm font-medium text-foreground">Priority</Label>
            <Select value={priority} onValueChange={setPriority}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Low - General observation</SelectItem>
                <SelectItem value="medium">Medium - Requires review</SelectItem>
                <SelectItem value="high">High - Immediate attention needed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        
        <div className="flex items-center justify-end space-x-3 pt-4">
          <Button 
            variant="outline" 
            onClick={handleClose}
            disabled={submitFeedbackMutation.isPending}
          >
            Cancel
          </Button>
          <Button 
            onClick={handleSubmit}
            disabled={submitFeedbackMutation.isPending}
          >
            {submitFeedbackMutation.isPending ? (
              <>
                <i className="fas fa-spinner fa-spin mr-2"></i>
                Submitting...
              </>
            ) : (
              "Submit Note"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
