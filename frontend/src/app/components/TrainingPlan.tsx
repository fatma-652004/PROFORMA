import { useEffect, useState } from "react";
import { GraduationCap, Calendar, Users, Clock, MapPin, Search, Plus, Edit2, Trash2, X, Save, Building, Mail, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { Button } from "./ui/button";
import { useAuth, API } from "../context/AuthContext";

interface Organism {
  id: string;
  name: string;
  email: string;
  location: string;
}

interface Training {
  id: string;
  title: string;
  description: string;
  class: string;
  duration: string;
  startDate: string;
  endDate: string;
  location: string;
  participants: string[];
  status: "upcoming" | "ongoing" | "completed";
  month: number; // 1-12
  year: number;
  organisms: Organism[]; // Changed to array
}

const DEFAULT_LOOKUP = {
  type: "TYPE01",
  nature: "NAT01",
  classe: "CLS01",
  organisme: "ORG01",
};

const MONTHS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
];

async function parseApiError(response: Response): Promise<string> {
  try {
    const body = await response.json();
    const detail = (body as { detail?: unknown }).detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) {
      return detail
        .map((item) => {
          if (typeof item === "object" && item && "msg" in item) {
            return String((item as { msg: string }).msg);
          }
          return String(item);
        })
        .join("; ");
    }
  } catch {
    // ignore JSON parse errors
  }
  return `Erreur ${response.status}`;
}

export function TrainingPlan() {
  const { token, user, hasAccess } = useAuth();
  const canManage = hasAccess("manage_trainings");
  const canViewAll = hasAccess("all_trainings");

const [trainings, setTrainings] = useState<Training[]>([]);
const [loading, setLoading] = useState(true);
const [error, setError] = useState<string | null>(null);

  const mapToTraining = (
    item: Record<string, unknown>,
    participants: string[] = []
  ): Training => {
    const startDate = String(item.start_date ?? item.startDate ?? "");
    const endDate = String(item.end_date ?? item.endDate ?? startDate);
    const parsed = startDate ? new Date(startDate) : new Date();
    const now = new Date();
    const end = endDate ? new Date(endDate) : parsed;
    const status: Training["status"] =
      end < now ? "completed" : parsed <= now ? "ongoing" : "upcoming";

    return {
      id: String(item.id_action ?? item.id ?? ""),
      title: String(item.action_theme ?? item.theme ?? item.title ?? ""),
      description: String(item.action_desc ?? item.description ?? ""),
      class: String(item.id_class ?? item.classe ?? item.class ?? ""),
      duration: "",
      startDate,
      endDate,
      location: String(item.action_location ?? item.local ?? item.location ?? ""),
      participants,
      status,
      month: parsed.getMonth() + 1,
      year: parsed.getFullYear(),
      organisms: [],
    };
  };

  const loadTrainingPlan = async () => {
    if (!user?.id) return;
    try {
      setLoading(true);
      setError(null);

      const url = canViewAll
        ? `${API}/formation/`
        : `${API}/participation/plan_formation/${encodeURIComponent(user.id)}`;

      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        const detail = await parseApiError(response);
        throw new Error(detail);
      }

      const data = await response.json();
      const rows = Array.isArray(data) ? data : [data];
      setTrainings(
        rows.map((item) =>
          mapToTraining(
            item as Record<string, unknown>,
            canViewAll ? [] : [user.id]
          )
        )
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erreur inconnue";
      setError(
        msg === "Failed to fetch"
          ? `Impossible de contacter l'API (${API}). Démarrez le backend : uvicorn main:app --reload --port 8000`
          : msg
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTrainingPlan();
  }, [user?.id, token, canViewAll]);
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingTraining, setEditingTraining] = useState<Training | null>(null);
  const currentYear = 2026;
  
  const [formData, setFormData] = useState<Partial<Training>>({
    title: "",
    description: "",
    class: "",
    duration: "",
    startDate: "",
    endDate: "",
    location: "",
    participants: [],
    organisms: [],
  });

  const [participantInputs, setParticipantInputs] = useState<string[]>([""]);
  const [organismList, setOrganismList] = useState<Organism[]>([]);
  const [showOrganismForm, setShowOrganismForm] = useState(false);
  const [currentOrganism, setCurrentOrganism] = useState<Organism>({
    id: "",
    name: "",
    email: "",
    location: "",
  });

  // Filter trainings
  let filteredTrainings = trainings;

  // Filter by month if selected
  if (selectedMonth !== null) {
    filteredTrainings = filteredTrainings.filter(
      t => t.month === selectedMonth && t.year === currentYear
    );
  }

  // Filter by search term
  if (searchTerm) {
    filteredTrainings = filteredTrainings.filter(t =>
      t.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.class.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }

  // Filter by user access
  if (!canViewAll && user?.id) {
    filteredTrainings = filteredTrainings.filter(t =>
      t.participants.includes(user.id)
    );
  }

  const addParticipantInput = () => {
    setParticipantInputs([...participantInputs, ""]);
  };

  const removeParticipantInput = (index: number) => {
    setParticipantInputs(participantInputs.filter((_, i) => i !== index));
  };

  const updateParticipantInput = (index: number, value: string) => {
    const newInputs = [...participantInputs];
    newInputs[index] = value;
    setParticipantInputs(newInputs);
  };

  const addOrganismToList = () => {
    if (!currentOrganism.name || !currentOrganism.email) {
      alert("Veuillez remplir au moins le nom et l'email de l'organisme");
      return;
    }

    const newOrganism: Organism = {
      id: Date.now().toString(),
      name: currentOrganism.name,
      email: currentOrganism.email,
      location: currentOrganism.location,
    };

    setOrganismList([...organismList, newOrganism]);
    setCurrentOrganism({ id: "", name: "", email: "", location: "" });
    setShowOrganismForm(false);
  };

  const removeOrganismFromList = (id: string) => {
    setOrganismList(organismList.filter(org => org.id !== id));
  };

  const handleAddTraining = async () => {
    if (!formData.title || !formData.startDate) {
      alert("Veuillez remplir les champs obligatoires");
      return;
    }

    const participants = participantInputs
      .map((p) => p.trim())
      .filter((p) => p !== "");

    const invalidIds = participants.filter((id) => !/^\d{6}$/.test(id));
    if (invalidIds.length > 0) {
      alert(
        `ID participant invalide (6 chiffres attendus) : ${invalidIds.join(", ")}`
      );
      return;
    }

    const id_action = `ACT-${Date.now()}`;

    try {
      const response = await fetch(`${API}/formation/ajouter_formation/`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          id_action,
          type: DEFAULT_LOOKUP.type,
          nature: DEFAULT_LOOKUP.nature,
          classe: DEFAULT_LOOKUP.classe,
          organisme: DEFAULT_LOOKUP.organisme,
          local: formData.location || "",
          theme: formData.title,
          description: formData.description || "",
          start_date: formData.startDate,
          end_date: formData.endDate || formData.startDate,
        }),
      });

      if (!response.ok) {
        const detail = await parseApiError(response);
        console.error("Formation create failed", response.status, detail);
        alert(detail);
        return;
      }

      if (participants.length > 0) {
        const invitations = participants.map((id_emp) => ({ id_action, id_emp }));
        const invRes = await fetch(`${API}/training-invitations/ajouter_invitation`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify(invitations),
        });

        if (!invRes.ok) {
          const detail = await parseApiError(invRes);
          console.error("Invitations failed", invRes.status, detail);
          setShowAddForm(false);
          resetForm();
          await loadTrainingPlan();
          alert(`Formation créée, mais invitations échouées : ${detail}`);
          return;
        }
      }

      setShowAddForm(false);
      resetForm();
      await loadTrainingPlan();
    } catch (err) {
      console.error(err);
      alert(
        err instanceof Error ? err.message : "Erreur lors de l'enregistrement"
      );
    }
  };

  const handleUpdateTraining = async () => {
    if (!editingTraining || !formData.title || !formData.startDate) {
      alert("Veuillez remplir les champs obligatoires");
      return;
    }

    try {
      const response = await fetch(
        `${API}/formation/modifier_action/${encodeURIComponent(editingTraining.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            theme: formData.title,
            description: formData.description || "",
            local: formData.location || "",
            start_date: formData.startDate,
            end_date: formData.endDate || formData.startDate,
          }),
        }
      );

      if (!response.ok) {
        const detail = await parseApiError(response);
        console.error("Formation update failed", response.status, detail);
        alert(detail);
        return;
      }

      setEditingTraining(null);
      resetForm();
      await loadTrainingPlan();
    } catch (err) {
      console.error(err);
      alert(
        err instanceof Error ? err.message : "Erreur lors de la modification"
      );
    }
  };

  const handleDeleteTraining = async (id: string) => {
    if (!confirm("Êtes-vous sûr de vouloir supprimer cette formation ?")) return;

    try {
      const response = await fetch(
        `${API}/formation/supprimer_action/${encodeURIComponent(id)}`,
        { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }
      );
      if (!response.ok) throw new Error("Échec de la suppression");
      await loadTrainingPlan();
    } catch (err) {
      console.error(err);
      alert("Erreur lors de la suppression");
    }
  };

  const startEdit = (training: Training) => {
    setEditingTraining(training);
    setFormData({
      title: training.title,
      description: training.description,
      class: training.class,
      duration: training.duration,
      startDate: training.startDate,
      endDate: training.endDate,
      location: training.location,
      participants: training.participants,
      organisms: training.organisms,
    });
    
    // Set participant inputs
    if (training.participants.length > 0) {
      setParticipantInputs(training.participants);
    } else {
      setParticipantInputs([""]);
    }
    
    // Set organism list
    setOrganismList(training.organisms || []);
    setShowOrganismForm(false);
    
    setShowAddForm(false);
  };

  const resetForm = () => {
    setFormData({
      title: "",
      description: "",
      class: "",
      duration: "",
      startDate: "",
      endDate: "",
      location: "",
      participants: [],
      organisms: [],
    });
    setParticipantInputs([""]);
    setOrganismList([]);
    setShowOrganismForm(false);
    setCurrentOrganism({ id: "", name: "", email: "", location: "" });
  };

  const cancelForm = () => {
    setShowAddForm(false);
    setEditingTraining(null);
    resetForm();
  };

  const getStatusBadge = (status: Training["status"]) => {
    const styles = {
      upcoming: { bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200", label: "À venir" },
      ongoing: { bg: "bg-green-50", text: "text-green-700", border: "border-green-200", label: "En cours" },
      completed: { bg: "bg-gray-50", text: "text-gray-700", border: "border-gray-200", label: "Terminée" },
    };
    const style = styles[status];
    return (
      <Badge className={`${style.bg} ${style.text} ${style.border} border`}>
        {style.label}
      </Badge>
    );
  };

  const formSection = (
    <Card className="border-2 mt-6 shadow-lg" style={{ borderColor: '#D71F28' }}>
      <CardHeader className="border-b" style={{ backgroundColor: '#FFF9E6' }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ backgroundColor: '#D71F28' }}>
            {editingTraining ? <Edit2 className="size-5 text-white" /> : <Plus className="size-5 text-white" />}
          </div>
          <CardTitle className="text-xl">
            {editingTraining ? "Modifier la Formation" : "Nouvelle Formation"}
          </CardTitle>
        </div>
      </CardHeader>
      <CardContent className="p-6 space-y-6">
        {/* Basic Information */}
        <div>
          <h3 className="text-base font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <GraduationCap className="size-5" style={{ color: '#D71F28' }} />
            Informations Générales
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <Label className="text-sm font-medium">Titre de la Formation *</Label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="Ex: Leadership et Management"
                className="mt-1.5"
              />
            </div>
            <div className="md:col-span-2">
              <Label className="text-sm font-medium">Description</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Décrivez la formation..."
                rows={3}
                className="mt-1.5"
              />
            </div>
            <div>
              <Label className="text-sm font-medium">Catégorie</Label>
              <Input
                value={formData.class}
                onChange={(e) => setFormData({ ...formData, class: e.target.value })}
                placeholder="Ex: Management"
                className="mt-1.5"
              />
            </div>
            <div>
              <Label className="text-sm font-medium">Durée</Label>
              <Input
                value={formData.duration}
                onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                placeholder="Ex: 3 jours"
                className="mt-1.5"
              />
            </div>
            <div>
              <Label className="text-sm font-medium">Date de Début *</Label>
              <Input
                type="date"
                value={formData.startDate}
                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                className="mt-1.5"
              />
            </div>
            <div>
              <Label className="text-sm font-medium">Date de Fin</Label>
              <Input
                type="date"
                value={formData.endDate}
                onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                className="mt-1.5"
              />
            </div>
            <div className="md:col-span-2">
              <Label className="text-sm font-medium">Lieu</Label>
              <Input
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                placeholder="Ex: Salle A / En ligne"
                className="mt-1.5"
              />
            </div>
          </div>
        </div>

        {/* Participants Section */}
        <div className="border-t pt-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
              <Users className="size-5" style={{ color: '#D71F28' }} />
              Participants
            </h3>
            <Button
              type="button"
              onClick={addParticipantInput}
              size="sm"
              variant="outline"
              className="border-2"
              style={{ borderColor: '#D71F28', color: '#D71F28' }}
            >
              <Plus className="size-4 mr-2" />
              Ajouter
            </Button>
          </div>
          <div className="space-y-2">
            {participantInputs.map((participant, index) => (
              <div key={index} className="flex gap-2">
                <Input
                  value={participant}
                  onChange={(e) => updateParticipantInput(index, e.target.value)}
                  placeholder={`ID Participant ${index + 1} (Ex: EMP001)`}
                  className="flex-1"
                />
                {participantInputs.length > 1 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => removeParticipantInput(index)}
                    className="text-red-600 border-red-300 hover:bg-red-50"
                  >
                    <X className="size-4" />
                  </Button>
                )}
              </div>
            ))}
            {participantInputs.filter(p => p.trim()).length > 0 && (
              <p className="text-xs text-gray-500 mt-2">
                {participantInputs.filter(p => p.trim()).length} participant(s) ajouté(s)
              </p>
            )}
          </div>
        </div>

        {/* Organisms Section */}
        <div className="border-t pt-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
              <Building className="size-5" style={{ color: '#D71F28' }} />
              Organismes de Formation
            </h3>
            {!showOrganismForm && (
              <Button
                type="button"
                onClick={() => setShowOrganismForm(true)}
                size="sm"
                style={{ backgroundColor: '#FFF200', color: '#000' }}
                className="font-medium"
              >
                <Plus className="size-4 mr-2" />
                Ajouter Organisme
              </Button>
            )}
          </div>

          {/* Organism Form */}
          {showOrganismForm && (
            <Card className="mb-4 border-2" style={{ borderColor: '#FFF200' }}>
              <CardContent className="p-4 space-y-3" style={{ backgroundColor: '#FFFEF0' }}>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium text-gray-900">Nouvel Organisme</h4>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setShowOrganismForm(false);
                      setCurrentOrganism({ id: "", name: "", email: "", location: "" });
                    }}
                  >
                    <X className="size-4" />
                  </Button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="md:col-span-2">
                    <Label className="text-sm font-medium">Nom de l'Organisme *</Label>
                    <Input
                      value={currentOrganism.name}
                      onChange={(e) => setCurrentOrganism({ ...currentOrganism, name: e.target.value })}
                      placeholder="Ex: Centre de Formation ABC"
                      className="mt-1.5"
                    />
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Email *</Label>
                    <Input
                      type="email"
                      value={currentOrganism.email}
                      onChange={(e) => setCurrentOrganism({ ...currentOrganism, email: e.target.value })}
                      placeholder="contact@organisme.fr"
                      className="mt-1.5"
                    />
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Localisation</Label>
                    <Input
                      value={currentOrganism.location}
                      onChange={(e) => setCurrentOrganism({ ...currentOrganism, location: e.target.value })}
                      placeholder="Ex: Paris, France"
                      className="mt-1.5"
                    />
                  </div>
                </div>
                <Button
                  type="button"
                  onClick={addOrganismToList}
                  size="sm"
                  className="w-full mt-3"
                  style={{ backgroundColor: '#D71F28' }}
                >
                  <CheckCircle2 className="size-4 mr-2" />
                  Ajouter à la Liste
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Organisms List */}
          {organismList.length > 0 && (
            <div className="space-y-2">
              {organismList.map((organism) => (
                <Card key={organism.id} className="border">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 flex-1">
                        <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-gray-100">
                          <Building className="size-5 text-gray-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-medium text-gray-900">{organism.name}</h4>
                          <div className="flex items-center gap-4 mt-1 text-sm text-gray-600">
                            <span className="flex items-center gap-1">
                              <Mail className="size-3" />
                              {organism.email}
                            </span>
                            {organism.location && (
                              <span className="flex items-center gap-1">
                                <MapPin className="size-3" />
                                {organism.location}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeOrganismFromList(organism.id)}
                        className="text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
              <p className="text-xs text-gray-500 mt-2">
                {organismList.length} organisme(s) ajouté(s)
              </p>
            </div>
          )}

          {organismList.length === 0 && !showOrganismForm && (
            <p className="text-sm text-gray-500 text-center py-4 bg-gray-50 rounded-lg">
              Aucun organisme ajouté
            </p>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3 justify-end pt-6 border-t">
          <Button 
            type="button"
            variant="outline" 
            onClick={cancelForm}
            className="px-6"
          >
            <X className="size-4 mr-2" />
            Annuler
          </Button>
          <Button
            onClick={editingTraining ? handleUpdateTraining : handleAddTraining}
            style={{ backgroundColor: '#D71F28' }}
            className="text-white px-6"
          >
            <Save className="size-4 mr-2" />
            {editingTraining ? "Mettre à jour" : "Enregistrer"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
  if (loading) return (
    <div className="flex items-center justify-center h-40 text-gray-500">
      Chargement du plan de formation…
    </div>
  );

if (error) return (
  <div className="flex items-center justify-center h-40 text-red-500">
    {error}
  </div>
);
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Plan de Formation</h1>
          <p className="mt-2 text-gray-600">
            {canViewAll ? "Gérez toutes les formations de l'entreprise" : "Consultez vos formations"}
          </p>
        </div>
        {canManage && !showAddForm && !editingTraining && (
          <Button
            onClick={() => setShowAddForm(true)}
            style={{ backgroundColor: '#D71F28' }}
            className="text-white px-6 shadow-lg hover:shadow-xl transition-shadow"
          >
            <Plus className="size-5 mr-2" />
            Nouvelle Formation
          </Button>
        )}
      </div>

      {/* Add Form (only shown when adding new) */}
      {showAddForm && canManage && formSection}

      {/* Month Filter Bar - Improved */}
      <Card className="shadow-md">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <Calendar className="size-5" style={{ color: '#D71F28' }} />
            Calendrier {currentYear}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {MONTHS.map((month, index) => {
              const monthNumber = index + 1;
              const isSelected = selectedMonth === monthNumber;
              
              return (
                <button
                  key={month}
                  onClick={() => setSelectedMonth(isSelected ? null : monthNumber)}
                  className={`p-4 rounded-xl border-2 transition-all text-center font-semibold text-sm ${
                    isSelected
                      ? 'shadow-lg scale-105'
                      : 'hover:border-gray-400 hover:shadow-md'
                  }`}
                  style={isSelected ? { 
                    borderColor: '#D71F28', 
                    backgroundColor: '#FFF9E6',
                    color: '#D71F28'
                  } : {
                    borderColor: '#e5e7eb',
                    color: '#6b7280'
                  }}
                >
                  {month}
                </button>
              );
            })}
          </div>
          {selectedMonth !== null && (
            <div className="mt-4 flex items-center justify-between p-4 rounded-lg" style={{ backgroundColor: '#FFF9E6' }}>
              <p className="text-sm font-medium" style={{ color: '#D71F28' }}>
                📅 Filtré sur : <strong>{MONTHS[selectedMonth - 1]} {currentYear}</strong>
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedMonth(null)}
                style={{ borderColor: '#D71F28', color: '#D71F28' }}
              >
                Afficher tout
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Search */}
      <div className="flex gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 size-5 text-gray-400" />
          <Input
            placeholder="Rechercher une formation par titre, description ou catégorie..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 h-12"
          />
        </div>
      </div>

      {/* Trainings List */}
      <div className="grid grid-cols-1 gap-6">
        {filteredTrainings.length === 0 ? (
          <Card className="shadow-md">
            <CardContent className="py-16 text-center">
              <div className="w-20 h-20 mx-auto rounded-full bg-gray-100 flex items-center justify-center mb-4">
                <GraduationCap className="size-10 text-gray-400" />
              </div>
              <p className="text-lg text-gray-600 font-medium">Aucune formation trouvée</p>
              <p className="text-sm text-gray-500 mt-2">Essayez de modifier vos filtres de recherche</p>
            </CardContent>
          </Card>
        ) : (
          filteredTrainings.map((training) => (
            <div key={training.id}>
              <Card className="hover:shadow-xl transition-all duration-300 border-l-4" style={{ borderLeftColor: training.status === 'ongoing' ? '#10b981' : training.status === 'completed' ? '#6b7280' : '#3b82f6' }}>
                <CardHeader className="pb-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 flex-wrap mb-3">
                        <CardTitle className="text-xl">{training.title}</CardTitle>
                        {getStatusBadge(training.status)}
                        {!canViewAll && user?.id && training.participants.includes(user.id) && (
                          <Badge className="bg-purple-50 text-purple-700 border border-purple-200">
                            ✓ Inscrit
                          </Badge>
                        )}
                      </div>
                      <CardDescription className="text-base leading-relaxed">
                        {training.description}
                      </CardDescription>
                    </div>
                    {canManage && (
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => startEdit(training)}
                          className="hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300"
                        >
                          <Edit2 className="size-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDeleteTraining(training.id)}
                          className="text-red-600 border-red-300 hover:bg-red-50"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Info Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="flex items-center gap-2 text-sm">
                      <Badge variant="outline" className="bg-gray-50 font-medium">{training.class}</Badge>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Clock className="size-4" style={{ color: '#D71F28' }} />
                      <span className="font-medium">{training.duration}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Calendar className="size-4" style={{ color: '#D71F28' }} />
                      <span className="font-medium">{new Date(training.startDate).toLocaleDateString("fr-FR")}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <MapPin className="size-4" style={{ color: '#D71F28' }} />
                      <span className="font-medium">{training.location}</span>
                    </div>
                  </div>
                  
                  {/* Participants */}
                  {training.participants.length > 0 && (
                    <div className="pt-3 border-t">
                      <div className="flex items-center gap-2 mb-2">
                        <Users className="size-4 text-gray-500" />
                        <p className="text-sm font-medium text-gray-700">
                          {training.participants.length} Participant{training.participants.length !== 1 ? 's' : ''}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {training.participants.map((pid, idx) => (
                          <Badge key={idx} variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 text-xs px-2 py-1">
                            {pid}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Organisms */}
                  {training.organisms.length > 0 && (
                    <div className="pt-3 border-t">
                      <div className="flex items-center gap-2 mb-3">
                        <Building className="size-4 text-gray-500" />
                        <p className="text-sm font-medium text-gray-700">
                          {training.organisms.length} Organisme{training.organisms.length !== 1 ? 's' : ''} de Formation
                        </p>
                      </div>
                      <div className="space-y-2">
                        {training.organisms.map((organism, idx) => (
                          <div key={idx} className="bg-gray-50 rounded-lg p-3 border">
                            <p className="font-medium text-gray-900 text-sm">{organism.name}</p>
                            <div className="flex flex-wrap gap-3 mt-1 text-xs text-gray-600">
                              <span className="flex items-center gap-1">
                                <Mail className="size-3" />
                                {organism.email}
                              </span>
                              {organism.location && (
                                <span className="flex items-center gap-1">
                                  <MapPin className="size-3" />
                                  {organism.location}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Edit Form (shown under the card being edited) */}
              {editingTraining?.id === training.id && canManage && formSection}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
