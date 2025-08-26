import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Feedback, UserRole } from "@shared/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { getUserName } from "@/lib/storage";

interface ReviewQueueProps {
  isOpen: boolean;
  onClose: () => void;
  userRole: UserRole;
}

export default function ReviewQueue({ isOpen, onClose, userRole }: ReviewQueueProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Only engineers and admins can access review queue
  if (userRole === 'inspector') {
    return null;
  }

  const { data: pendingFeedback = [], isLoading } = useQuery<Feedback[]>({
    queryKey: ['/api/feedback/pending'],
    refetchInterval: 10000, // Refresh every 10 seconds
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      return apiRequest('PATCH', `/api/feedback/${id}/status`, {
        status,
        reviewedBy: getUserName(),
      });
    },
    onSuccess: (_, variables) => {
      toast({
        title: variables.status === 'approved' ? "Feedback Approved" : "Feedback Rejected",
        description: `The field note has been ${variables.status}.`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/feedback'] });
    },
    onError: (error) => {
      toast({
        title: "Update Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleApprove = (id: number) => {
    updateStatusMutation.mutate({ id, status: 'approved' });
  };

  const handleReject = (id: number) => {
    updateStatusMutation.mutate({ id, status: 'rejected' });
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'destructive';
      case 'medium': return 'default';
      case 'low': return 'secondary';
      default: return 'secondary';
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-screen overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Review Queue</DialogTitle>
        </DialogHeader>
        
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : pendingFeedback.length === 0 ? (
          <div className="text-center py-8">
            <i className="fas fa-inbox text-4xl text-muted-foreground mb-4"></i>
            <h3 className="text-lg font-medium text-foreground mb-2">No Pending Reviews</h3>
            <p className="text-muted-foreground">All field notes have been reviewed.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-sm text-muted-foreground">
              {pendingFeedback.length} feedback item{pendingFeedback.length !== 1 ? 's' : ''} pending review
            </div>
            
            <div className="space-y-4">
              {pendingFeedback.map((feedback) => (
                <div key={feedback.id} className="border border-border rounded-lg p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center space-x-2">
                        <span className="font-medium text-foreground">{feedback.sectionId.replace('_', ' ').toUpperCase()}</span>
                        <Badge variant={getPriorityColor(feedback.priority)}>
                          {feedback.priority.toUpperCase()}
                        </Badge>
                      </div>
                      <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                        <i className="fas fa-user"></i>
                        <span>{feedback.author}</span>
                        <span>•</span>
                        <span>{formatDate(feedback.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="text-sm text-foreground">
                    {feedback.content}
                  </div>
                  
                  {feedback.photoBase64 && (
                    <div className="flex items-center space-x-2">
                      <img
                        src={feedback.photoBase64}
                        alt="Field evidence"
                        className="w-16 h-12 rounded border border-border object-cover"
                      />
                      <span className="text-xs text-muted-foreground">Field Photo Attached</span>
                    </div>
                  )}
                  
                  <div className="flex items-center justify-end space-x-2 pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleReject(feedback.id)}
                      disabled={updateStatusMutation.isPending}
                    >
                      <i className="fas fa-times mr-1 text-red-600"></i>
                      Reject
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => handleApprove(feedback.id)}
                      disabled={updateStatusMutation.isPending}
                      className="bg-green-600 hover:bg-green-700 text-white"
                    >
                      <i className="fas fa-check mr-1"></i>
                      Approve
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
