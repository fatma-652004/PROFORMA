import { useEffect, useState } from "react";
import { FileText, CheckCircle, XCircle, Clock, ChevronDown, ChevronUp, Check, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "./ui/card";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { API, useAuth } from "../context/AuthContext";

type ReviewAction = "accept" | "reject";

interface ReviewDialogState {
  open: boolean;
  formId: string;
  action: ReviewAction;
  notes: string;
}

function formatSubmissionYear(annee: string): string {
  const year = annee.trim();
  if (!year || year === "undefined" || year === "null") return "—";
  return year;
}

interface TrainingRequest {
  id: string;
  genre: string;
  nomPrenom: string;
  theme: string; // Un seul thème
  objectifAssigne: string; // Par employé
  resultatEscompte: string; // Par employé
}

interface FormF001Submission {
  id: string;
  submissionDate: string;
  submittedBy: string;
  submittedByName: string;
  status: "pending" | "accepted" | "rejected";
  
  // Form data
  stipt: string;
  sce: string;
  encadre: string;
  departement: string;
  annee: string;
  trainingRequests: TrainingRequest[];
  objectif_sensibilisation: boolean;
  objectif_formationInterne: boolean;
  objectif_controleDistance: boolean;
  objectif_coursRattrapage: boolean;
  objectif_formationAvancee: boolean;
  objectif_formationIntermediaire: boolean;
  avisChefHierarchique: string;
  nomSignatureChef: string;
  
  // HR Review
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
}

function rhStatusFromApi(raw: Record<string, unknown>): FormF001Submission["status"] {
  const f1Status = raw.f1_status;
  if (f1Status === 2) return "accepted";
  if (f1Status === 3) return "rejected";
  return "pending";
}

function mapF001FromApi(raw: Record<string, unknown>): FormF001Submission {
  const suggestions = Array.isArray(raw.training_suggestions)
    ? raw.training_suggestions
    : [];

  return {
    id: String(raw.id_f001 ?? raw.id ?? ""),
    submissionDate: String(raw.created_at ?? raw.submissionDate ?? ""),
    submittedBy: String(raw.id_emp ?? ""),
    submittedByName: String(
      raw.submitted_by_name ?? raw.submittedByName ?? raw.id_emp ?? ""
    ),
    status: rhStatusFromApi(raw),
    stipt: String(raw.stipt ?? ""),
    sce: String(raw.sce ?? ""),
    encadre: String(raw.encadre ?? ""),
    departement: String(raw.department_name ?? raw.departement ?? ""),
    annee: String(raw.year ?? raw.annee ?? ""),
    trainingRequests: suggestions.map((s: Record<string, unknown>) => ({
      id: String(s.id_sugg ?? ""),
      genre: "",
      nomPrenom: String(s.id_emp ?? ""),
      theme: String(s.theme ?? ""),
      objectifAssigne: String(s.objective ?? ""),
      resultatEscompte: String(s.expected_result ?? ""),
    })),
    objectif_sensibilisation: false,
    objectif_formationInterne: false,
    objectif_controleDistance: false,
    objectif_coursRattrapage: false,
    objectif_formationAvancee: false,
    objectif_formationIntermediaire: false,
    avisChefHierarchique: String(raw.superior_notice ?? ""),
    nomSignatureChef: String(raw.director_signature ?? ""),
  };
}

export function FormF001Consultation() {
  const { hasAccess,token ,user} = useAuth();
  const [submissions, setSubmissions] = useState<FormF001Submission[]>([]);
  const [filter, setFilter] = useState<"all" | "pending" | "accepted" | "rejected">("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [reviewDialog, setReviewDialog] = useState<ReviewDialogState | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);

  const canConsult = hasAccess("manage_trainings");

  const openReviewDialog = (formId: string, action: ReviewAction) => {
    setReviewDialog({ open: true, formId, action, notes: "" });
  };

  const closeReviewDialog = () => {
    setReviewDialog(null);
    setSubmittingReview(false);
  };

  const loadF001 = async () => {
    try {
      const response = await fetch(`${API}/f001/get_f1_reminders`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        console.error("Failed to fetch F001:", response.status);
        return;
      }
      const data = await response.json();
      const rows = Array.isArray(data) ? data : [];
      setSubmissions(rows.map((row) => mapF001FromApi(row as Record<string, unknown>)));
    } catch (error) {
      console.error("Error loading F001:", error);
    }
  };

  useEffect(() => {
    if (user?.id && canConsult) loadF001();
  }, [user?.id, token, canConsult]);

  const handleStatusChange = async (
    id: string,
    newStatus: "accepted" | "rejected",
    notes?: string
  ) => {
    try {
      const response = await fetch(`${API}/f001/${encodeURIComponent(id)}/treated`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          f1_status: newStatus === "accepted" ? 2 : 3,
          superior_notice: notes ?? undefined,
        }),
      });
      if (!response.ok) {
        let message = "Échec de la mise à jour";
        try {
          const body = await response.json();
          const detail = (body as { detail?: unknown }).detail;
          if (typeof detail === "string") message = detail;
        } catch {
          // ignore
        }
        throw new Error(message);
      }
      await loadF001();
    } catch (error) {
      console.error("Error updating form status:", error);
      const msg = error instanceof Error ? error.message : "Erreur lors de la mise à jour du statut";
      alert(msg.startsWith("Erreur") ? msg : `Erreur: ${msg}`);
    }
  };

  const submitReviewDialog = async () => {
    if (!reviewDialog) return;
    const trimmed = reviewDialog.notes.trim();
    if (reviewDialog.action === "reject" && !trimmed) return;

    setSubmittingReview(true);
    try {
      await handleStatusChange(
        reviewDialog.formId,
        reviewDialog.action === "accept" ? "accepted" : "rejected",
        trimmed || undefined
      );
      closeReviewDialog();
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleAccept = async (formId: string, requestId: string) => {
    try {
      const response = await fetch(
        `${API}/f001/suggestions/${encodeURIComponent(requestId)}/acceptance`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ acceptance: true }),
        }
      );
      if (!response.ok) throw new Error("Échec de l'acceptation");
      await loadF001();
    } catch (error) {
      console.error("Error accepting training request:", error);
      alert("Erreur lors de l'acceptation de la demande de formation");
    }
  };

  const handleReject = async (_formId: string, requestId: string) => {
    try {
      const response = await fetch(
        `${API}/f001/suggestions/${encodeURIComponent(requestId)}/acceptance`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ acceptance: false }),
        }
      );
      if (!response.ok) throw new Error("Échec du rejet");
      await loadF001();
    } catch (error) {
      console.error("Error rejecting training request:", error);
      alert("Erreur lors du rejet de la demande de formation");
    }
  };

  const filteredSubmissions = submissions.filter((sub) => {
    const matchesFilter = filter === "all" || sub.status === filter;
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      (sub.id ?? "").toLowerCase().includes(q) ||
      (sub.submittedByName ?? "").toLowerCase().includes(q) ||
      (sub.departement ?? "").toLowerCase().includes(q);
    return matchesFilter && matchesSearch;
  });

  const getStatusIcon = (status: FormF001Submission["status"]) => {
    switch (status) {
      case "accepted":
        return <CheckCircle className="size-5 text-green-600" />;
      case "rejected":
        return <XCircle className="size-5 text-red-600" />;
      case "pending":
        return <Clock className="size-5 text-yellow-600" />;
    }
  };

  const getStatusBadge = (status: FormF001Submission["status"]) => {
    const styles = {
      pending: { bg: "bg-yellow-100", text: "text-yellow-700", label: "En Attente" },
      accepted: { bg: "bg-green-100", text: "text-green-700", label: "Acceptée" },
      rejected: { bg: "bg-red-100", text: "text-red-700", label: "Refusée" },
    };
    const style = styles[status];
    return (
      <Badge className={`${style.bg} ${style.text} hover:${style.bg}`}>
        {style.label}
      </Badge>
    );
  };

  const pendingCount = submissions.filter((s) => s.status === "pending").length;
  const acceptedCount = submissions.filter((s) => s.status === "accepted").length;
  const rejectedCount = submissions.filter((s) => s.status === "rejected").length;

  if (!canConsult) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-gray-600">
              Vous n'avez pas accès à la consultation des formulaires F001.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">
          Consultation Formulaires F001
        </h1>
        <p className="mt-2 text-gray-600">
          Consulter et valider les suggestions de formations
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">Total</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-gray-900">{submissions.length}</div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-yellow-500">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">En Attente</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-yellow-600">{pendingCount}</div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-green-500">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">Acceptées</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">{acceptedCount}</div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-red-500">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">Refusées</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-red-600">{rejectedCount}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Input
                placeholder="Rechercher par ID, nom ou département..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full"
              />
            </div>
            <div className="flex gap-2 flex-wrap">
              <Button
                variant={filter === "all" ? "default" : "outline"}
                onClick={() => setFilter("all")}
                style={filter === "all" ? { backgroundColor: '#D71F28' } : {}}
                size="sm"
              >
                Toutes
              </Button>
              <Button
                variant={filter === "pending" ? "default" : "outline"}
                onClick={() => setFilter("pending")}
                style={filter === "pending" ? { backgroundColor: '#D71F28' } : {}}
                size="sm"
              >
                En Attente
              </Button>
              <Button
                variant={filter === "accepted" ? "default" : "outline"}
                onClick={() => setFilter("accepted")}
                style={filter === "accepted" ? { backgroundColor: '#D71F28' } : {}}
                size="sm"
              >
                Acceptées
              </Button>
              <Button
                variant={filter === "rejected" ? "default" : "outline"}
                onClick={() => setFilter("rejected")}
                style={filter === "rejected" ? { backgroundColor: '#D71F28' } : {}}
                size="sm"
              >
                Refusées
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Submissions List */}
      <div className="space-y-4">
        {filteredSubmissions.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <FileText className="mx-auto size-12 text-gray-400" />
              <p className="mt-4 text-gray-600">Aucun formulaire trouvé</p>
            </CardContent>
          </Card>
        ) : (
          filteredSubmissions.map((submission) => {
            const isExpanded = expandedId === submission.id;
            return (
              <Card key={submission.id} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 flex-1">
                      {getStatusIcon(submission.status)}
                      <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap mb-2">
                          <CardTitle className="text-lg">{submission.id}</CardTitle>
                          {getStatusBadge(submission.status)}
                        </div>
                        <CardDescription>
                          <div className="space-y-1">
                            <p><strong>Soumis par:</strong> {submission.submittedByName} ({submission.submittedBy})</p>
                            <p><strong>Département:</strong> {submission.departement}</p>
                            <p><strong>Année:</strong> {formatSubmissionYear(submission.annee)}</p>
                            <p><strong>Encadré:</strong> {submission.encadre}</p>
                          </div>
                        </CardDescription>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setExpandedId(isExpanded ? null : submission.id)}
                      >
                        {isExpanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                        {isExpanded ? "Masquer" : "Détails"}
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                {isExpanded && (
                  <CardContent className="space-y-6 border-t pt-6">
                    {/* Training Requests Table */}
                    <div>
                      <h3 className="font-semibold text-gray-900 mb-3">Demandes de Formation</h3>
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse">
                          <thead>
                            <tr className="bg-gray-50">
                              <th className="border p-2 text-left text-sm font-medium">Actions</th>
                              <th className="border p-2 text-left text-sm font-medium">Genre</th>
                              <th className="border p-2 text-left text-sm font-medium">Nom & Prénom</th>
                              <th className="border p-2 text-left text-sm font-medium">Thème de Formation</th>
                              <th className="border p-2 text-left text-sm font-medium">Objectif Assigné</th>
                              <th className="border p-2 text-left text-sm font-medium">Résultat Escompté</th>
                            </tr>
                          </thead>
                          <tbody>
                            {submission.trainingRequests.map((request) => (
                              <tr key={request.id} className="hover:bg-gray-50">
                                <td className="border p-2">
                                  {submission.status === "pending" ? (
                                    <div className="flex gap-1">
                                      <Button
                                        size="sm"
                                        onClick={() => handleAccept(submission.id, request.id)}
                                        className="text-white text-xs px-2 py-1 h-7"
                                        style={{ backgroundColor: '#28a745' }}
                                      >
                                        <Check className="size-3 mr-1" />
                                        OK
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => handleReject(submission.id, request.id)}
                                        className="text-red-600 border-red-300 text-xs px-2 py-1 h-7"
                                      >
                                        <X className="size-3 mr-1" />
                                        Non
                                      </Button>
                                    </div>
                                  ) : (
                                    <Badge 
                                      variant="outline" 
                                      className={submission.status === "accepted" ? "text-green-700" : "text-red-700"}
                                    >
                                      {submission.status === "accepted" ? "Accepté" : "Refusé"}
                                    </Badge>
                                  )}
                                </td>
                                <td className="border p-2 text-sm">{request.genre}</td>
                                <td className="border p-2 text-sm font-medium">{request.nomPrenom}</td>
                                <td className="border p-2 text-sm">
                                  {request.theme || "-"}
                                </td>
                                <td className="border p-2 text-sm">
                                  {request.objectifAssigne || "-"}
                                </td>
                                <td className="border p-2 text-sm">
                                  {request.resultatEscompte || "-"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Objectives */}
                    <div>
                      <h3 className="font-semibold text-gray-900 mb-3">Objectifs Assignés</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {submission.objectif_sensibilisation && (
                          <div className="flex items-center gap-2">
                            <CheckCircle className="size-4 text-green-600" />
                            <span className="text-sm">Sensibilisation</span>
                          </div>
                        )}
                        {submission.objectif_formationInterne && (
                          <div className="flex items-center gap-2">
                            <CheckCircle className="size-4 text-green-600" />
                            <span className="text-sm">Formation Interne</span>
                          </div>
                        )}
                        {submission.objectif_controleDistance && (
                          <div className="flex items-center gap-2">
                            <CheckCircle className="size-4 text-green-600" />
                            <span className="text-sm">Contrôle à Distance</span>
                          </div>
                        )}
                        {submission.objectif_coursRattrapage && (
                          <div className="flex items-center gap-2">
                            <CheckCircle className="size-4 text-green-600" />
                            <span className="text-sm">Cours de Rattrapage</span>
                          </div>
                        )}
                        {submission.objectif_formationAvancee && (
                          <div className="flex items-center gap-2">
                            <CheckCircle className="size-4 text-green-600" />
                            <span className="text-sm">Formation Avancée</span>
                          </div>
                        )}
                        {submission.objectif_formationIntermediaire && (
                          <div className="flex items-center gap-2">
                            <CheckCircle className="size-4 text-green-600" />
                            <span className="text-sm">Formation Intermédiaire</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Manager Opinion */}
                    <div>
                      <h4 className="font-medium text-gray-900 mb-2">Avis du Chef Hiérarchique</h4>
                      <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded">
                        {submission.avisChefHierarchique}
                      </p>
                      <p className="text-sm text-gray-500 mt-2">
                        Signé par: <span className="font-medium">{submission.nomSignatureChef}</span>
                      </p>
                    </div>

                    {/* Review Status */}
                    {submission.reviewedBy && (
                      <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                        <h4 className="font-medium text-blue-900 mb-2">Décision RH</h4>
                        <p className="text-sm text-blue-800">
                          <strong>Révisé par:</strong> {submission.reviewedBy}
                        </p>
                        <p className="text-sm text-blue-800">
                          <strong>Date:</strong> {submission.reviewedAt && new Date(submission.reviewedAt).toLocaleDateString("fr-FR")}
                        </p>
                        {submission.reviewNotes && (
                          <p className="text-sm text-blue-800 mt-2">
                            <strong>Notes:</strong> {submission.reviewNotes}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Action Buttons */}
                    {submission.status === "pending" && (
                      <div className="flex gap-3 pt-4 border-t">
                        <Button
                          className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                          onClick={() => openReviewDialog(submission.id, "accept")}
                        >
                          <CheckCircle className="size-4 mr-2" />
                          Accepter
                        </Button>
                        <Button
                          variant="outline"
                          className="flex-1 border-red-300 text-red-600 hover:bg-red-50 hover:text-red-700"
                          onClick={() => openReviewDialog(submission.id, "reject")}
                        >
                          <XCircle className="size-4 mr-2" />
                          Refuser
                        </Button>
                      </div>
                    )}
                  </CardContent>
                )}
              </Card>
            );
          })
        )}
      </div>

      <Dialog
        open={reviewDialog?.open ?? false}
        onOpenChange={(open) => {
          if (!open) closeReviewDialog();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {reviewDialog?.action === "accept"
                ? "Valider le formulaire"
                : "Refuser le formulaire"}
            </DialogTitle>
            <DialogDescription>
              {reviewDialog?.action === "accept"
                ? "Vous pouvez ajouter des notes optionnelles avant de valider ce formulaire F001."
                : "Indiquez la raison du refus. Ce champ est obligatoire."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="f001-review-notes">
              {reviewDialog?.action === "accept"
                ? "Notes (optionnel)"
                : "Raison du refus"}
            </Label>
            <Textarea
              id="f001-review-notes"
              value={reviewDialog?.notes ?? ""}
              onChange={(e) =>
                setReviewDialog((prev) =>
                  prev ? { ...prev, notes: e.target.value } : prev
                )
              }
              placeholder={
                reviewDialog?.action === "accept"
                  ? "Commentaire pour le directeur ou l'équipe RH…"
                  : "Motif du refus…"
              }
              rows={4}
              className="resize-none"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={closeReviewDialog}
              disabled={submittingReview}
            >
              Annuler
            </Button>
            <Button
              type="button"
              disabled={
                submittingReview ||
                (reviewDialog?.action === "reject" && !reviewDialog.notes.trim())
              }
              className={
                reviewDialog?.action === "accept"
                  ? "bg-green-600 hover:bg-green-700 text-white"
                  : "bg-red-600 hover:bg-red-700 text-white"
              }
              onClick={submitReviewDialog}
            >
              {submittingReview
                ? "Enregistrement…"
                : reviewDialog?.action === "accept"
                  ? "Confirmer l'acceptation"
                  : "Confirmer le refus"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}