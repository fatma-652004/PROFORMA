import { useEffect, useState } from "react";
import { Plus, Edit2, Trash2, Save, X, Calendar, FileText, Send } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "./ui/card";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { Badge } from "./ui/badge";
import { useAuth, API } from "../context/AuthContext";

interface Convocation {
  id_training_invitation: string;
  id_action: string;
  id_emp: string;
  title: string;
  desc_formation: string;
  dateDeb: string;
  dateFin: string;
  organisme: string;
  invitation_status?: "accepted" | "declined" | "pending" | "sent" | null;
}

async function parseApiError(response: Response): Promise<string> {
  try {
    const body = await response.json();
    const detail = (body as { detail?: unknown }).detail;
    if (typeof detail === "string") return detail;
  } catch {
    // ignore
  }
  return `Erreur ${response.status}`;
}
 
export function ConvocationsManagement() {
  const { hasAccess ,token} = useAuth();
  // FIX 5: Start with an empty list — real data is loaded via useEffect below
  const [convocations, setConvocations] = useState<Convocation[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<Convocation>>({});
  const [filter, setFilter] = useState<"all" | "pending" | "accepted" | "declined">("all");
 
  const canManage = hasAccess("manage_trainings");
 
  const loadConvocations = async () => {
    try {
      const response = await fetch(`${API}/training-invitations/get_all`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data: Convocation[] = await response.json();
        setConvocations(data);
      }
    } catch (error) {
      console.error("Error loading convocations:", error);
    }
  };

  // FIX 5 & 6: Load all convocations from the backend when the component mounts
  useEffect(() => {
    if (canManage && token) loadConvocations();
  }, [canManage, token]); // Re-run if the user's access level or token changes
 
  const handleAdd = () => {
    setIsAdding(true);
    setEditingId(null);
    setFormData({
      id_action: "",
      id_emp: "",
      invitation_status: "pending",
    });
  };
 
  const handleEdit = (convocation: Convocation) => {
    setIsAdding(false);
    setEditingId(convocation.id_training_invitation);
    setFormData(convocation);
  };
 
  const handleCancel = () => {
    setIsAdding(false);
    setEditingId(null);
    setFormData({});
  };
 
  const handleSave = async () => {
    try {
      if (isAdding) {
        const payload = [{
          id_action: formData.id_action,
          id_emp: formData.id_emp,
        }];

        const response = await fetch(`${API}/training-invitations/add`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
 
        if (!response.ok) throw new Error(await parseApiError(response));

        await loadConvocations();

      } else if (editingId) {
        const response = await fetch(
          `${API}/training-invitations/${encodeURIComponent(editingId)}/status`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              invitation_status: formData.invitation_status ?? "pending",
            }),
          }
        );

        if (!response.ok) throw new Error(await parseApiError(response));

        await loadConvocations();
      }
      handleCancel();
    } catch (error) {
      console.error("Error saving convocation:", error);
      const msg =
        error instanceof Error ? error.message : "Erreur lors de l'enregistrement de la convocation";
      alert(msg);
    }
  };
 
  const handleDelete = async (id: string) => {
    if (window.confirm("Êtes-vous sûr de vouloir supprimer cette convocation ?")) {
      try {
        // FIX 6: Real DELETE request to remove the convocation from the backend
        const response = await fetch(`${API}/training-invitations/delete/${id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        });
 
        if (!response.ok) throw new Error(await parseApiError(response));
 
        // FIX 3: Use `prev =>` to avoid reading stale state
        setConvocations(prev => prev.filter((c) => c.id_training_invitation !== id));
      } catch (error) {
        console.error("Error deleting convocation:", error);
        alert(error instanceof Error ? error.message : "Erreur lors de la suppression de la convocation");
      }
    }
  };
 
  const handleSendConvocation = async (id: string) => {
    try {
      // FIX 6: Real POST request to trigger sending the convocation email/notification
      const response = await fetch(`${API}/training-invitations/send/${id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
 
      if (!response.ok) throw new Error("Failed to send convocation");
 
      await loadConvocations();
      alert("Convocation envoyée avec succès!");
    } catch (error) {
      console.error("Error sending convocation:", error);
      alert(error instanceof Error ? error.message : "Erreur lors de l'envoi de la convocation");
    }
  };
 
  // FIX 4: Use `prev =>` functional updater instead of reading formData directly.
  // Reading `formData` directly can give you an outdated snapshot if
  // React hasn't finished applying a previous update yet.
  const updateFormData = (field: keyof Convocation, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };
 
  // Filter the displayed convocations based on the selected tab
  const filteredConvocations = convocations.filter((conv) => {
    if (filter === "all") return true;
    if (filter === "pending")
      return (
        !conv.invitation_status ||
        conv.invitation_status === "pending" ||
        conv.invitation_status === "sent"
      );
    if (filter === "accepted") return conv.invitation_status === "accepted";
    if (filter === "declined") return conv.invitation_status === "declined";
    return true;
  });
 
  // Summary counters for the filter tabs
  const pendingCount = convocations.filter(
    (c) =>
      !c.invitation_status ||
      c.invitation_status === "pending" ||
      c.invitation_status === "sent"
  ).length;
  const acceptedCount = convocations.filter((c) => c.invitation_status === "accepted").length;
  const declinedCount = convocations.filter((c) => c.invitation_status === "declined").length;
 
  if (!canManage) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-gray-600">
              Vous n'avez pas accès à la gestion des convocations.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Gestion des Convocations</h1>
          <p className="mt-2 text-gray-600">
            Créer, modifier et suivre les convocations aux formations
          </p>
        </div>
        {!isAdding && !editingId && (
          <Button
            onClick={handleAdd}
            style={{ backgroundColor: '#D71F28' }}
            className="flex items-center gap-2"
          >
            <Plus className="size-4" />
            Nouvelle Convocation
          </Button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">Total</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-gray-900">{convocations.length}</div>
          </CardContent>
        </Card>
        <Card className="border-l-4" style={{ borderLeftColor: '#FFF200' }}>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">En Attente</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-gray-900">{pendingCount}</div>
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
            <div className="text-3xl font-bold text-red-600">{declinedCount}</div>
          </CardContent>
        </Card>
      </div>

      {/* Add/Edit Form */}
      {(isAdding || editingId) && (
        <Card>
          <CardHeader style={{ backgroundColor: '#FFF9E6' }}>
            <CardTitle className="flex items-center gap-2" style={{ color: '#D71F28' }}>
              <Calendar className="size-6" />
              {isAdding ? "Nouvelle Convocation" : "Modifier la Convocation"}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>N° Action *</Label>
                <Input
                  value={formData.id_action || ""}
                  onChange={(e) => updateFormData("id_action", e.target.value)}
                  placeholder="A2026-001"
                  required
                />
              </div>
              <div>
                <Label>ID Participant *</Label>
                <Input
                  value={formData.id_emp || ""}
                  onChange={(e) => updateFormData("id_emp", e.target.value)}
                  placeholder="EMP-2024-001"
                  required
                />
              </div>
            </div>

            {editingId && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>Statut de la convocation</Label>
                  <select
                    value={formData.invitation_status || "pending"}
                    onChange={(e) => updateFormData("invitation_status", e.target.value)}
                    className="w-full rounded border p-2"
                  >
                    <option value="pending">En attente</option>
                    <option value="sent">Envoyée</option>
                    <option value="accepted">Acceptée</option>
                    <option value="declined">Refusée</option>
                  </select>
                </div>
              </div>
            )}


            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button variant="outline" onClick={handleCancel}>
                <X className="size-4 mr-2" />
                Annuler
              </Button>
              <Button onClick={handleSave} style={{ backgroundColor: '#D71F28' }}>
                <Save className="size-4 mr-2" />
                Enregistrer
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex gap-2 flex-wrap">
            <Button
              variant={filter === "all" ? "default" : "outline"}
              onClick={() => setFilter("all")}
              style={filter === "all" ? { backgroundColor: '#D71F28' } : {}}
              size="sm"
            >
              Toutes ({convocations.length})
            </Button>
            <Button
              variant={filter === "pending" ? "default" : "outline"}
              onClick={() => setFilter("pending")}
              style={filter === "pending" ? { backgroundColor: '#D71F28' } : {}}
              size="sm"
            >
              En Attente ({pendingCount})
            </Button>
            <Button
              variant={filter === "accepted" ? "default" : "outline"}
              onClick={() => setFilter("accepted")}
              style={filter === "accepted" ? { backgroundColor: '#D71F28' } : {}}
              size="sm"
            >
              Acceptées ({acceptedCount})
            </Button>
            <Button
              variant={filter === "declined" ? "default" : "outline"}
              onClick={() => setFilter("declined")}
              style={filter === "declined" ? { backgroundColor: '#D71F28' } : {}}
              size="sm"
            >
              Refusées ({declinedCount})
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Convocations List */}
      <div className="space-y-4">
        {filteredConvocations.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Calendar className="mx-auto size-12 text-gray-400" />
              <p className="mt-4 text-gray-600">Aucune convocation trouvée</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {filteredConvocations.map((convocation) => (
              <Card key={convocation.id_training_invitation} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <div
                          className="w-10 h-10 rounded flex items-center justify-center"
                          style={{ backgroundColor: '#D71F28' }}
                        >
                          <FileText className="size-5 text-white" />
                        </div>
                        <div>
                          <CardTitle className="text-lg">Invitation {convocation.id_training_invitation.slice(0, 8)}</CardTitle>
                          <p className="text-sm text-gray-500">
                            Participant: {convocation.id_emp}
                          </p>
                        </div>
                        {(!convocation.invitation_status ||
                          convocation.invitation_status === "pending") && (
                          <Badge style={{ backgroundColor: '#FFF200' }} className="text-gray-700">
                            En attente de réponse
                          </Badge>
                        )}
                        {convocation.invitation_status === "sent" && (
                          <Badge className="bg-blue-100 text-blue-700">Envoyée</Badge>
                        )}
                        {convocation.invitation_status === "accepted" && (
                          <Badge className="bg-green-100 text-green-700">Acceptée</Badge>
                        )}
                        {convocation.invitation_status === "declined" && (
                          <Badge className="bg-red-100 text-red-700">Refusée</Badge>
                        )}
                      </div>
                      <CardDescription>{convocation.desc_formation}</CardDescription>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleSendConvocation(convocation.id_training_invitation)}
                        title="Envoyer la convocation"
                      >
                        <Send className="size-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEdit(convocation)}
                      >
                        <Edit2 className="size-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDelete(convocation.id_training_invitation)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div>
                      <p className="text-gray-500">N° Action</p>
                      <p className="font-medium">{convocation.id_action}</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Dates</p>
                      <p className="font-medium">
                        {new Date(convocation.dateDeb).toLocaleDateString("fr-FR")}
                        {convocation.dateDeb !== convocation.dateFin && (
                          <> - {new Date(convocation.dateFin).toLocaleDateString("fr-FR")}</>
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-500">Organisme</p>
                      <p className="font-medium">{convocation.organisme}</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Statut</p>
                      <p className="font-medium">{convocation.invitation_status || "pending"}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
