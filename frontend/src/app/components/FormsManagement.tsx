import { useEffect, useState } from "react";
import { FileText, Search, Filter, Download, Eye, Calendar, User, Hash, Printer, FileType, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "./ui/card";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Badge } from "./ui/badge";
import { API, useAuth } from "../context/AuthContext";
import {useNavigate } from 'react-router-dom';


interface FormSubmission {
  id: string;
  formType: "F001" | "F004" | "F008";
  matricule: string;
  employeeName: string;
  departement: string;
  submissionDate: string;
  status: "pending" | "accepted" | "rejected";
  encadre?: string;
}
 
export function FormsManagement() {
  const { hasAccess, token } = useAuth();
  const navigate = useNavigate();
  const canManage = hasAccess("manage_forms");
 
  // FIX 1: Start with an empty list — real data will be loaded via useEffect
  const [forms, setForms] = useState<FormSubmission[]>([]);
  const [selectedFormType, setSelectedFormType] = useState<string>("all");
  const [searchMatricule, setSearchMatricule] = useState("");
 
  // FIX 1: Fetch all form submissions from the backend on mount
  useEffect(() => {
    const loadForms = async () => {
      try {
        const response = await fetch(`${API}/formulaires`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.ok) {
          const data: FormSubmission[] = await response.json();
          setForms(data);
        }
      } catch (error) {
        console.error("Error loading form submissions:", error);
      }
    };
    // Only fetch if the user has permission to see the forms
    if (canManage) loadForms();
  }, [canManage]); // Re-run if the user's access level changes
 
  if (!canManage) {
    return (
      <Card className="shadow-lg">
        <CardContent className="py-16 text-center">
          <FileText className="mx-auto size-12 text-gray-400 mb-4" />
          <p className="text-gray-600">Vous n'avez pas accès à cette fonctionnalité</p>
        </CardContent>
      </Card>
    );
  }
 
  // Filter forms by type and matricule search text
  let filteredForms = forms;
 
  if (selectedFormType !== "all") {
    filteredForms = filteredForms.filter(f => f.formType === selectedFormType);
  }
 
  if (searchMatricule.trim()) {
    filteredForms = filteredForms.filter(f =>
      f.matricule.toLowerCase().includes(searchMatricule.toLowerCase())
    );
  }
 
  // FIX 2: Instead of printing the whole page blindly, navigate to the
  // specific form page first, then trigger print there
  const handlePrint = (form: FormSubmission) => {
    // Open the form's detail page in a new tab so it can be printed cleanly
    window.open(`/forms/${form.formType.toLowerCase()}/${form.id}?mode=view`, "_blank");
  };
 
  // FIX 3: Navigate to the form's real detail page instead of showing an alert
  const handleViewDetails = (form: FormSubmission) => {
    navigate(`/forms/${form.formType.toLowerCase()}/${form.id}?mode=view`);
  };
 
  // FIX 4: Real export — asks the backend for a CSV file and triggers a download
  const handleExport = async () => {
    try {
      const response = await fetch(`${API}/formulaires/export_csv`, {
        method: "GET",
        headers: { 
          "Content-Type": "text/csv",
          'Authorization': `Bearer ${token}`
        },
      });
 
      if (!response.ok) {
        let message = "Export failed";
        try {
          const body = await response.json();
          const detail = (body as { detail?: unknown }).detail;
          if (typeof detail === "string") message = detail;
        } catch {
          // ignore
        }
        throw new Error(message);
      }

      // Convert the response to a downloadable file
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "formulaires_export.csv"; // Default file name
      link.click();
      // Clean up the temporary URL after download starts
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Error exporting forms:", error);
      const msg = error instanceof Error ? error.message : "Erreur lors de l'export des données";
      alert(msg.startsWith("Erreur") ? msg : `Erreur: ${msg}`);
    }
  };
 
  // Returns a styled badge based on the form's status (pending/accepted/rejected)
  const getStatusBadge = (status: FormSubmission["status"]) => {
    const styles = {
      pending: { bg: "bg-yellow-50", text: "text-yellow-700", border: "border-yellow-200", label: "En Attente" },
      accepted: { bg: "bg-green-50", text: "text-green-700", border: "border-green-200", label: "Accepté" },
      rejected: { bg: "bg-red-50", text: "text-red-700", border: "border-red-200", label: "Refusé" },
    };
    const style = styles[status];
    return (
      <Badge className={`${style.bg} ${style.text} ${style.border} border`}>
        {style.label}
      </Badge>
    );
  };
 
  // Returns a colored badge showing which form type (F001, F004, F008) this is
  const getFormTypeBadge = (formType: FormSubmission["formType"]) => {
    const styles = {
      F001: { bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200" },
      F004: { bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-200" },
      F008: { bg: "bg-pink-50", text: "text-pink-700", border: "border-pink-200" },
    };
    const style = styles[formType];
    return (
      <Badge className={`${style.bg} ${style.text} ${style.border} border font-semibold`}>
        {formType}
      </Badge>
    );
  };
 
  // Summary counts shown in the stats cards at the top of the page
  const stats = {
    total: forms.length,
    F001: forms.filter(f => f.formType === "F001").length,
    F004: forms.filter(f => f.formType === "F004").length,
    F008: forms.filter(f => f.formType === "F008").length,
    pending: forms.filter(f => f.status === "pending").length,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Gestion des Formulaires</h1>
          <p className="mt-2 text-gray-600">
            Consultez et gérez tous les formulaires de l'entreprise
          </p>
        </div>
        <Button
          onClick={handleExport}
          style={{ backgroundColor: '#28a745' }}
          className="text-white px-6 shadow-lg hover:shadow-xl transition-shadow"
        >
          <Download className="size-4 mr-2" />
          Exporter
        </Button>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card className="border-l-4" style={{ borderLeftColor: '#D71F28' }}>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 font-medium">Total</p>
                <p className="text-3xl font-bold mt-2" style={{ color: '#D71F28' }}>{stats.total}</p>
              </div>
              <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ backgroundColor: '#FFF9E6' }}>
                <FileText className="size-6" style={{ color: '#D71F28' }} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-blue-500">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 font-medium">F001</p>
                <p className="text-3xl font-bold text-blue-700 mt-2">{stats.F001}</p>
              </div>
              <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center">
                <FileType className="size-6 text-blue-700" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-purple-500">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 font-medium">F004</p>
                <p className="text-3xl font-bold text-purple-700 mt-2">{stats.F004}</p>
              </div>
              <div className="w-12 h-12 rounded-full bg-purple-50 flex items-center justify-center">
                <FileType className="size-6 text-purple-700" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-pink-500">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 font-medium">F008</p>
                <p className="text-3xl font-bold text-pink-700 mt-2">{stats.F008}</p>
              </div>
              <div className="w-12 h-12 rounded-full bg-pink-50 flex items-center justify-center">
                <FileType className="size-6 text-pink-700" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-yellow-500">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 font-medium">En Attente</p>
                <p className="text-3xl font-bold text-yellow-700 mt-2">{stats.pending}</p>
              </div>
              <div className="w-12 h-12 rounded-full bg-yellow-50 flex items-center justify-center">
                <Clock className="size-6 text-yellow-700" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="shadow-lg">
        <CardHeader className="border-b" style={{ backgroundColor: '#FFF9E6' }}>
          <CardTitle className="flex items-center gap-2">
            <Filter className="size-5" style={{ color: '#D71F28' }} />
            Filtres de Recherche
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Form Type Filter */}
            <div className="space-y-2">
              <Label className="text-sm font-medium flex items-center gap-2">
                <FileType className="size-4 text-gray-500" />
                Type de Formulaire
              </Label>
              <div className="flex gap-2 flex-wrap">
                <Button
                  variant={selectedFormType === "all" ? "default" : "outline"}
                  onClick={() => setSelectedFormType("all")}
                  style={selectedFormType === "all" ? { backgroundColor: '#D71F28' } : {}}
                  size="sm"
                >
                  Tous
                </Button>
                <Button
                  variant={selectedFormType === "F001" ? "default" : "outline"}
                  onClick={() => setSelectedFormType("F001")}
                  style={selectedFormType === "F001" ? { backgroundColor: '#3b82f6' } : {}}
                  size="sm"
                >
                  F001
                </Button>
                <Button
                  variant={selectedFormType === "F004" ? "default" : "outline"}
                  onClick={() => setSelectedFormType("F004")}
                  style={selectedFormType === "F004" ? { backgroundColor: '#a855f7' } : {}}
                  size="sm"
                >
                  F004
                </Button>
                <Button
                  variant={selectedFormType === "F008" ? "default" : "outline"}
                  onClick={() => setSelectedFormType("F008")}
                  style={selectedFormType === "F008" ? { backgroundColor: '#ec4899' } : {}}
                  size="sm"
                >
                  F008
                </Button>
              </div>
            </div>

            {/* Matricule Search */}
            <div className="space-y-2">
              <Label className="text-sm font-medium flex items-center gap-2">
                <Hash className="size-4 text-gray-500" />
                Recherche par Matricule
              </Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 size-4 text-gray-400" />
                <Input
                  placeholder="Ex: EMP001"
                  value={searchMatricule}
                  onChange={(e) => setSearchMatricule(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
          </div>

          {(selectedFormType !== "all" || searchMatricule) && (
            <div className="mt-4 p-3 rounded-lg flex items-center justify-between" style={{ backgroundColor: '#FFF9E6' }}>
              <p className="text-sm font-medium" style={{ color: '#D71F28' }}>
                {filteredForms.length} résultat(s) trouvé(s)
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedFormType("all");
                  setSearchMatricule("");
                }}
                style={{ borderColor: '#D71F28', color: '#D71F28' }}
              >
                Réinitialiser
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Forms List */}
      <div className="space-y-4">
        {filteredForms.length === 0 ? (
          <Card className="shadow-lg">
            <CardContent className="py-16 text-center">
              <div className="w-20 h-20 mx-auto rounded-full bg-gray-100 flex items-center justify-center mb-4">
                <FileText className="size-10 text-gray-400" />
              </div>
              <p className="text-lg text-gray-600 font-medium">Aucun formulaire trouvé</p>
              <p className="text-sm text-gray-500 mt-2">Essayez de modifier vos filtres de recherche</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {filteredForms.map((form) => (
              <Card 
                key={form.id} 
                className="hover:shadow-xl transition-all duration-300 border-l-4"
                style={{ 
                  borderLeftColor: form.formType === "F001" ? '#3b82f6' : 
                                   form.formType === "F004" ? '#a855f7' : '#ec4899'
                }}
              >
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 flex-wrap mb-3">
                        <CardTitle className="text-lg">{form.id}</CardTitle>
                        {getFormTypeBadge(form.formType)}
                        {getStatusBadge(form.status)}
                      </div>
                      <CardDescription className="space-y-1">
                        <div className="flex items-center gap-2 text-sm">
                          <User className="size-4" />
                          <span className="font-medium text-gray-900">{form.employeeName}</span>
                          <span className="text-gray-500">({form.matricule})</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                          <Hash className="size-4" />
                          <span>{form.departement}</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                          <Calendar className="size-4" />
                          <span>Soumis le {new Date(form.submissionDate).toLocaleDateString("fr-FR")}</span>
                        </div>
                        {form.encadre && (
                          <div className="flex items-center gap-2 text-sm text-gray-600">
                            <User className="size-4" />
                            <span>Encadré par: {form.encadre}</span>
                          </div>
                        )}
                      </CardDescription>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handlePrint(form)}
                        className="hover:bg-gray-100"
                      >
                        <Printer className="size-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleViewDetails(form)}
                        style={{ borderColor: '#D71F28', color: '#D71F28' }}
                        className="hover:bg-red-50"
                      >
                        <Eye className="size-4 mr-2" />
                        Voir
                      </Button>
                    </div>
                  </div>
                </CardHeader>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
