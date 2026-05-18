import { useEffect, useState } from "react";
import { Plus, Edit2, Trash2, Save, X, GraduationCap, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { useAuth, API } from "../context/AuthContext";

interface Training {
  id_action: string;
  type: string;
  nature: string;
  classe: string;
  organisme: string;
  local: string;
  theme: string;
  description: string;
  start_date: string;
  end_date: string;
  duration?: string;
  maxParticipants?: number;
}
 
export function TrainingManagement() {
  const [departments, setDepartments] = useState<{ id_department: string; name_department: string }[]>([]);
  const [employees, setEmployees] = useState<{ id_emp: string; name_emp: string }[]>([]);
  const [selectedDepartment, setSelectedDepartment] = useState<string>("");
  const [selectedParticipants, setSelectedParticipants] = useState<string[]>([]); // stores id_emp
  const { hasAccess, token } = useAuth();
  const canManage = hasAccess("manage_trainings");
  // FIX 3: Start with an empty list — real data is loaded via useEffect below
  const [trainings, setTrainings] = useState<Training[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<Training>>({});
 
  // Calculate how many days a training lasts
  const calculateDuration = (dateDeb: string, dateFin: string) => {
    const start = new Date(dateDeb);
    const end = new Date(dateFin);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    return diffDays === 1 ? "1 jour" : `${diffDays} jours`;
  };
 
  // FIX 3 & 4: Load all trainings from the backend when the component mounts
  useEffect(() => {
    const loadTrainings = async () => {
      try {
        const response = await fetch(`${API}/formation/`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.ok) {
          const data: Training[] = await response.json();
          setTrainings(data);
        }
      } catch (error) {
        console.error("Error loading trainings:", error);
      }
    };
    loadTrainings();
  }, []); // Empty array = run once when the component first appears on screen
  useEffect(() => {
  if (!token) return;

  const loadDepartments = async () => {
    try {
      const res = await fetch(`${API}/employee/departments`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(`Failed to fetch departments: ${res.status}`);
      setDepartments(await res.json());
    } catch (error) {
      console.error("Error loading departments:", error);
    }
  };

  loadDepartments();
}, [token]);
  useEffect(() => {
  if (!selectedDepartment) {
    setEmployees([]);
    return;
  }
  const loadEmployees = async () => {
    try {
      const res = await fetch(`${API}/employee/get_employees/${selectedDepartment}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) setEmployees(await res.json());
    } catch (e) {
      console.error("Error loading employees:", e);
    }
  };
  loadEmployees();
}, [selectedDepartment]);
  const handleAdd = () => {
    setIsAdding(true);
    setEditingId(null);
    setFormData({
      id_action: "",
      type: "",
      nature: "",
      classe: "",
      organisme: "SOTUFA",
      local: "",
      theme: "",
      description: "",
      start_date: "",
      end_date: "",
    });
  };
 
  const toggleParticipant = (id_emp: string) => {
  setSelectedParticipants(prev =>
    prev.includes(id_emp)
      ? prev.filter(id => id !== id_emp)
      : [...prev, id_emp]
  );
  };

  const handleEdit = (training: Training) => {
    setIsAdding(false);
    setEditingId(training.id_action);
    setFormData(training);
  };
 
  const handleCancel = () => {
    setIsAdding(false);
    setEditingId(null);
    setFormData({});
    setSelectedDepartment("");    
    setSelectedParticipants([]);
  };
 
  const handleSave = async () => {
    try {
      let actionId: string;

      if (isAdding) {
        const payload = {
          id_action: formData.id_action,
          type: formData.type,
          nature: formData.nature,
          classe: formData.classe,
          organisme: formData.organisme,
          local: formData.local,
          theme: formData.theme,
          description: formData.description,
          start_date: formData.start_date,
          end_date: formData.end_date,
        };

        const response = await fetch(`${API}/formation/ajouter_formation/`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
        if (!response.ok) throw new Error("Failed to add training");
        const newTraining: Training = await response.json();
        actionId = newTraining.id_action;
        setTrainings(prev => [...prev, newTraining]);

      } else if (editingId) {
        const payload = {
          local: formData.local,
          description: formData.description,
          start_date: formData.start_date,
          end_date: formData.end_date,
        };
        const id_action=editingId
        const response = await fetch(`${API}/formation/modifier_action/${id_action}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
        if (!response.ok) throw new Error("Failed to update training");
        actionId = editingId;
        setTrainings(prev =>
          prev.map(t =>
            t.id_action === editingId
              ? {
                  ...t,
                  local: payload.local ?? t.local,
                  description: payload.description ?? t.description,
                  start_date: payload.start_date ?? t.start_date,
                  end_date: payload.end_date ?? t.end_date,
                }
              : t
          )
        );
      } else return;

      if (selectedParticipants.length > 0) {
        const invitations = selectedParticipants.map(id_emp => ({
          id_action: actionId,
          id_emp,
        }));
        const invRes = await fetch(`${API}/training-invitations/ajouter_invitation`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(invitations),
        });
        if (!invRes.ok) throw new Error("Failed to save invitations");
      }

      handleCancel();
    } catch (error) {
      console.error("Error saving:", error);
      alert("Erreur lors de l'enregistrement");
    }
  };
 
  const handleDelete = async (id: string) => {
    if (window.confirm("Êtes-vous sûr de vouloir supprimer cette formation ?")) {
      try {
        // FIX 4: Real DELETE request to remove the training from the backend
        const id_action=id
        const response = await fetch(`${API}/formation/supprimer_action/${id_action}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        });
 
        if (!response.ok) throw new Error("Failed to delete training");
 
        // FIX 1: Use `prev =>` to avoid reading stale state
        setTrainings(prev => prev.filter((t) => t.id_action !== id));
      } catch (error) {
        console.error("Error deleting training:", error);
        alert("Erreur lors de la suppression de la formation");
      }
    }
  };
 
  // FIX 2: Use `prev =>` functional updater instead of reading formData directly.
  // Reading `formData` inside the function can give you an outdated value
  // if React hasn't finished applying a previous update yet.
  const updateFormData = (field: keyof Training, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };
 
  if (!canManage) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-gray-600">
              Vous n'avez pas accès à la gestion des formations.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Gestion des Formations</h1>
          <p className="mt-2 text-gray-600">
            Ajouter, modifier ou supprimer des formations
          </p>
        </div>
        {!isAdding && !editingId && (
          <Button
            onClick={handleAdd}
            style={{ backgroundColor: '#D71F28' }}
            className="flex items-center gap-2"
          >
            <Plus className="size-4" />
            Ajouter une Formation
          </Button>
        )}
      </div>

      {/* Add/Edit Form */}
      {(isAdding || editingId) && (
        <Card>
          <CardHeader style={{ backgroundColor: '#FFF9E6' }}>
            <CardTitle className="flex items-center gap-2" style={{ color: '#D71F28' }}>
              <GraduationCap className="size-6" />
              {isAdding ? "Nouvelle Formation" : "Modifier la Formation"}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>N° Action *</Label>
                <Input
                  value={formData.id_action || ""}
                  onChange={(e) => updateFormData("id_action", e.target.value)}
                  placeholder="Ex: A2026-001"
                  required
                />
              </div>
              <div>
                <Label>Type *</Label>
                <Input
                  value={formData.type || ""}
                  onChange={(e) => updateFormData("type", e.target.value)}
                  placeholder="Ex: Management, Informatique..."
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Titre de la Formation *</Label>
                <Input
                  value={formData.theme || ""}
                  onChange={(e) => updateFormData("theme", e.target.value)}
                  placeholder="Ex: Leadership et Management d'Équipe"
                  required
                />
              </div>
              <div>
                <Label>Nature *</Label>
                <Input
                  value={formData.nature || ""}
                  onChange={(e) => updateFormData("nature", e.target.value)}
                  placeholder="Ex: Interne, Externe..."
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label>Classe *</Label>
                <Input
                  value={formData.classe || ""}
                  onChange={(e) => updateFormData("classe", e.target.value)}
                  placeholder="Ex: A, B, C"
                  required
                />
              </div>
              <div>
                <Label>Thème *</Label>
                <Input
                  value={formData.theme || ""}
                  onChange={(e) => updateFormData("theme", e.target.value)}
                  placeholder="Ex: Leadership, Communication..."
                  required
                />
              </div>
              <div>
                <Label>Organisme *</Label>
                <Input
                  value={formData.organisme || ""}
                  onChange={(e) => updateFormData("organisme", e.target.value)}
                  placeholder="Ex: SOTUFA, INTER ENTREPRISES..."
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Lieu *</Label>
                <Input
                  value={formData.local || ""}
                  onChange={(e) => updateFormData("local", e.target.value)}
                  placeholder="Ex: Salle de Formation A, En ligne..."
                  required
                />
              </div>
              <div>
                <Label>Date de Début *</Label>
                <Input
                  type="date"
                  value={formData.start_date || ""}
                  onChange={(e) => updateFormData("start_date", e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Date de Fin *</Label>
                <Input
                  type="date"
                  value={formData.end_date || ""}
                  onChange={(e) => updateFormData("end_date", e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <Label>Description *</Label>
              <Textarea
                value={formData.description || ""}
                onChange={(e) => updateFormData("description", e.target.value)}
                placeholder="Description détaillée de la formation..."
                rows={3}
                required
              />
            </div>

            {/* Participants Section */}
            <div className="border rounded-lg p-4 space-y-3">
              <h3 className="font-semibold text-gray-700 flex items-center gap-2">
                <Users className="size-4" />
                Ajouter des Participants
              </h3>

              {/* Department selector */}
              <div>
                <Label>Département</Label>
                <select
                  className="w-full mt-1 border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-300"
                  value={selectedDepartment}
                  onChange={e => {
                    setSelectedDepartment(e.target.value);
                    setSelectedParticipants([]); // reset selection when department changes
                  }}
                >
                  <option value="">-- Sélectionner un département --</option>
                  {departments.map(dep => (
                    <option key={dep.id_department} value={dep.id_department}>
                      {dep.name_department}
                    </option>
                  ))}
                </select>
              </div>

              {/* Employee checklist */}
              {employees.length > 0 && (
                <div>
                  <Label>Employés ({selectedParticipants.length} sélectionné(s))</Label>
                  <div className="mt-2 max-h-48 overflow-y-auto border rounded-md divide-y">
                    {employees.map(emp => (
                      <label
                        key={emp.id_emp}
                        className="flex items-center gap-3 px-3 py-2 hover:bg-gray-50 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={selectedParticipants.includes(emp.id_emp)}
                          onChange={() => toggleParticipant(emp.id_emp)}
                          className="accent-red-600"
                        />
                        <span className="text-sm">
                          {emp.id_emp} : {emp.name_emp}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {selectedDepartment && employees.length === 0 && (
                <p className="text-sm text-gray-400 italic">
                  Aucun employé trouvé dans ce département.
                </p>
              )}
            </div>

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

      {/* Trainings List */}
      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-gray-900">
          Formations Existantes ({trainings.length})
        </h2>
        {trainings.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <GraduationCap className="mx-auto size-12 text-gray-400" />
              <p className="mt-4 text-gray-600">Aucune formation disponible</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {trainings.map((training) => {
              const durationLabel = training.start_date && training.end_date
                ? calculateDuration(training.start_date, training.end_date)
                : "N/A";

              return (
                <Card key={training.id_action} className="hover:shadow-lg transition-shadow">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-10 h-10 rounded flex items-center justify-center"
                            style={{ backgroundColor: '#D71F28' }}
                          >
                            <GraduationCap className="size-5 text-white" />
                          </div>
                          <div>
                            <CardTitle className="text-lg">{training.theme}</CardTitle>
                            <p className="text-sm text-gray-500 mt-1">
                              {training.id_action} • {training.type}
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEdit(training)}
                        >
                          <Edit2 className="size-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDelete(training.id_action)}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-gray-600 mb-4">{training.description}</p>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div>
                        <p className="text-gray-500">Durée</p>
                        <p className="font-medium">{durationLabel}</p>
                      </div>
                      <div>
                        <p className="text-gray-500">Date de début</p>
                        <p className="font-medium">
                          {new Date(training.start_date).toLocaleDateString("fr-FR")}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-500">Organisme</p>
                        <p className="font-medium">{training.organisme}</p>
                      </div>
                      <div>
                        <p className="text-gray-500">Lieu</p>
                        <p className="font-medium">{training.local}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
