import { useCallback, useEffect, useState } from "react";
import { Plus, Edit2, Trash2, Save, X, Users, Search } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "./ui/card";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Badge } from "./ui/badge";
import { API, useAuth, getRoleLabel, type UserRole } from "../context/AuthContext";

interface EmployeeRow {
  id_emp: string;
  name_emp: string;
  occupation: string | null;
  id_superior: string | null;
  superior_name: string | null;
  id_department: string | null;
  name_department: string | null;
  id_direction: string | null;
  name_direction: string | null;
  role_emp: string;
  has_profile: boolean;
  created_at: string | null;
}

interface Department {
  id_department: string;
  name_department: string;
}

interface Direction {
  id_direction: string;
  name_direction: string;
}

interface EmployeeForm {
  id_emp: string;
  name_emp: string;
  occupation: string;
  id_department: string;
  id_direction: string;
  id_superior: string;
}

const emptyForm = (): EmployeeForm => ({
  id_emp: "",
  name_emp: "",
  occupation: "",
  id_department: "",
  id_direction: "",
  id_superior: "",
});

export function EmployeeManagement() {
  const { hasAccess, token } = useAuth();
  const canManage = hasAccess("manage_employees");

  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [directions, setDirections] = useState<Direction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<EmployeeForm>(emptyForm());
  const [saving, setSaving] = useState(false);

  const authHeaders = useCallback((): HeadersInit => {
    const h: HeadersInit = { "Content-Type": "application/json" };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  }, [token]);

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const [empRes, deptRes, dirRes] = await Promise.all([
        fetch(`${API}/employee/admin/list`, { headers: authHeaders() }),
        fetch(`${API}/employee/departments`, { headers: authHeaders() }),
        fetch(`${API}/employee/admin/directions`, { headers: authHeaders() }),
      ]);
      if (!empRes.ok) {
        const body = await empRes.json().catch(() => ({}));
        const detail = (body as { detail?: string }).detail;
        if (empRes.status === 404) {
          console.error("GET /employee/admin/list failed:", `${API}/employee/admin/list`);
          throw new Error(
            "Endpoint introuvable — redémarrez l'API backend (routes /employee/admin/*)."
          );
        }
        throw new Error(detail ?? `Erreur ${empRes.status}`);
      }
      setEmployees(await empRes.json());
      if (deptRes.ok) setDepartments(await deptRes.json());
      if (dirRes.ok) setDirections(await dirRes.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible de charger les employés");
    } finally {
      setLoading(false);
    }
  }, [token, authHeaders]);

  useEffect(() => {
    if (canManage && token) loadData();
    else setLoading(false);
  }, [canManage, token, loadData]);

  if (!canManage) {
    return (
      <Card className="shadow-lg">
        <CardContent className="py-16 text-center">
          <Users className="mx-auto size-12 text-gray-400 mb-4" />
          <p className="text-gray-600">Vous n&apos;avez pas accès à cette fonctionnalité</p>
        </CardContent>
      </Card>
    );
  }

  const filtered = employees.filter((emp) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      emp.id_emp.toLowerCase().includes(q) ||
      emp.name_emp.toLowerCase().includes(q)
    );
  });

  const handleAdd = () => {
    setIsAdding(true);
    setEditingId(null);
    setFormData(emptyForm());
  };

  const handleEdit = (emp: EmployeeRow) => {
    setIsAdding(false);
    setEditingId(emp.id_emp);
    setFormData({
      id_emp: emp.id_emp,
      name_emp: emp.name_emp,
      occupation: emp.occupation ?? "",
      id_department: emp.id_department ?? "",
      id_direction: emp.id_direction ?? "",
      id_superior: emp.id_superior ?? "",
    });
  };

  const handleCancel = () => {
    setIsAdding(false);
    setEditingId(null);
    setFormData(emptyForm());
  };

  const handleSave = async () => {
    if (!formData.id_emp.trim() || !formData.name_emp.trim()) {
      alert("Matricule et nom sont obligatoires");
      return;
    }
    setSaving(true);
    try {
      const body = {
        name_emp: formData.name_emp.trim(),
        occupation: formData.occupation.trim() || null,
        id_department: formData.id_department || null,
        id_direction: formData.id_direction || null,
        id_superior: formData.id_superior || null,
      };

      if (isAdding) {
        const res = await fetch(`${API}/employee/admin`, {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({
            id_emp: formData.id_emp.trim(),
            ...body,
          }),
        });
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error((errBody as { detail?: string }).detail ?? "Échec de la création");
        }
      } else if (editingId) {
        const res = await fetch(`${API}/employee/admin/${encodeURIComponent(editingId)}`, {
          method: "PATCH",
          headers: authHeaders(),
          body: JSON.stringify(body),
        });
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error((errBody as { detail?: string }).detail ?? "Échec de la mise à jour");
        }
      }

      handleCancel();
      await loadData();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Erreur lors de l'enregistrement");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (emp: EmployeeRow) => {
    const msg = emp.has_profile
      ? `Cet employé a un compte de connexion. La suppression effacera le compte et la fiche.\n\nSupprimer ${emp.name_emp} (${emp.id_emp}) ?`
      : `Supprimer l'employé ${emp.name_emp} (${emp.id_emp}) ?`;
    if (!confirm(msg)) return;
    try {
      const res = await fetch(`${API}/employee/admin/${encodeURIComponent(emp.id_emp)}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error((errBody as { detail?: string }).detail ?? "Suppression impossible");
      }
      await loadData();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Erreur lors de la suppression");
    }
  };

  const showForm = isAdding || editingId !== null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
          <Users className="size-8" style={{ color: "#D71F28" }} />
          Liste des employés
        </h1>
        <p className="text-gray-600 mt-2">
          Gérez les fiches employés (sans création de compte de connexion)
        </p>
      </div>

      {error && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="py-4 text-red-800 text-sm">{error}</CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle>Employés ({filtered.length})</CardTitle>
              <CardDescription>Recherche par matricule ou nom</CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-gray-400" />
                <Input
                  className="pl-9 w-64"
                  placeholder="Rechercher…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              {!showForm && (
                <Button
                  onClick={handleAdd}
                  style={{ backgroundColor: "#D71F28" }}
                  className="text-white"
                >
                  <Plus className="size-4 mr-2" />
                  Ajouter
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {showForm && (
            <Card className="border-2 border-dashed border-gray-300 bg-gray-50">
              <CardHeader>
                <CardTitle className="text-lg">
                  {isAdding ? "Nouvel employé" : `Modifier — ${editingId}`}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>Matricule *</Label>
                  <Input
                    value={formData.id_emp}
                    onChange={(e) => setFormData({ ...formData, id_emp: e.target.value })}
                    disabled={!isAdding}
                    placeholder="Ex: 555555"
                  />
                </div>
                <div>
                  <Label>Nom et prénom *</Label>
                  <Input
                    value={formData.name_emp}
                    onChange={(e) => setFormData({ ...formData, name_emp: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Poste / Emploi</Label>
                  <Input
                    value={formData.occupation}
                    onChange={(e) => setFormData({ ...formData, occupation: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Département</Label>
                  <select
                    value={formData.id_department}
                    onChange={(e) =>
                      setFormData({ ...formData, id_department: e.target.value })
                    }
                    className="w-full h-10 px-3 border border-gray-300 rounded-md"
                  >
                    <option value="">— Aucun —</option>
                    {departments.map((d) => (
                      <option key={d.id_department} value={d.id_department}>
                        {d.name_department}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label>Direction</Label>
                  <select
                    value={formData.id_direction}
                    onChange={(e) =>
                      setFormData({ ...formData, id_direction: e.target.value })
                    }
                    className="w-full h-10 px-3 border border-gray-300 rounded-md"
                  >
                    <option value="">— Aucune —</option>
                    {directions.map((d) => (
                      <option key={d.id_direction} value={d.id_direction}>
                        {d.name_direction}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label>Supérieur hiérarchique</Label>
                  <select
                    value={formData.id_superior}
                    onChange={(e) =>
                      setFormData({ ...formData, id_superior: e.target.value })
                    }
                    className="w-full h-10 px-3 border border-gray-300 rounded-md"
                  >
                    <option value="">— Aucun —</option>
                    {employees
                      .filter(
                        (e) => e.role_emp === "2" && e.id_emp !== formData.id_emp
                      )
                      .map((e) => (
                        <option key={e.id_emp} value={e.id_emp}>
                          {e.name_emp} — {e.id_emp}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="md:col-span-2 flex gap-2 justify-end">
                  <Button type="button" variant="outline" onClick={handleCancel} disabled={saving}>
                    <X className="size-4 mr-2" />
                    Annuler
                  </Button>
                  <Button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    style={{ backgroundColor: "#D71F28" }}
                    className="text-white"
                  >
                    <Save className="size-4 mr-2" />
                    {saving ? "Enregistrement…" : "Enregistrer"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {loading ? (
            <p className="text-center text-gray-500 py-8">Chargement…</p>
          ) : filtered.length === 0 ? (
            <p className="text-center text-gray-500 py-8">Aucun employé trouvé</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="text-left p-3 font-medium">Matricule</th>
                    <th className="text-left p-3 font-medium">Nom</th>
                    <th className="text-left p-3 font-medium">Poste</th>
                    <th className="text-left p-3 font-medium">Département</th>
                    <th className="text-left p-3 font-medium">Direction</th>
                    <th className="text-left p-3 font-medium">Supérieur</th>
                    <th className="text-left p-3 font-medium">Rôle</th>
                    <th className="p-3" />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((emp) => (
                    <tr key={emp.id_emp} className="border-b hover:bg-gray-50">
                      <td className="p-3 font-mono">{emp.id_emp}</td>
                      <td className="p-3">{emp.name_emp}</td>
                      <td className="p-3 text-gray-600">{emp.occupation ?? "—"}</td>
                      <td className="p-3">{emp.name_department ?? "—"}</td>
                      <td className="p-3">{emp.name_direction ?? "—"}</td>
                      <td className="p-3">
                        {emp.superior_name
                          ? `${emp.superior_name} (${emp.id_superior})`
                          : "—"}
                      </td>
                      <td className="p-3">
                        <Badge variant="outline">
                          {getRoleLabel(emp.role_emp as UserRole)}
                        </Badge>
                      </td>
                      <td className="p-3 text-right whitespace-nowrap">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEdit(emp)}
                          disabled={showForm}
                        >
                          <Edit2 className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:text-red-700"
                          onClick={() => handleDelete(emp)}
                          disabled={showForm}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
