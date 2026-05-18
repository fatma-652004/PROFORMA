import { useEffect, useState } from "react";
import { Calendar, FileText, Clock, CheckCircle, XCircle, Building2, Hash, Printer } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { useAuth, API } from "../context/AuthContext";

interface Convocation {
  id_training_invitation?: string;
  id_action: string;
  title: string;
  desc_formation: string;
  dateDeb: string;
  dateFin: string;
  organisme: string;
  invitation_status?: string | null;
}
 
export function Convocations() {
  const { user, token } = useAuth();
  // Start with an empty list — data will be loaded from the backend
  const [convocations, setConvocations] = useState<Convocation[]>([]);
  const [filter, setFilter] = useState<"all" | "pending" | "accepted" | "declined">("all");
  const [searchTerm, setSearchTerm] = useState("");
 
  // FIX 2: Fetch real convocations for the logged-in user from the backend
  // Previously, `user` was obtained but never used — the list was just
  // hardcoded mock data. Now we load the actual data like reminders.tsx does.
  useEffect(() => {
    const loadConvocations = async () => {
      try {
        const response = await fetch(`${API}/training-invitations/get_training_invitations/${user?.id}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.ok) {
        const data: Convocation[] = await response.json();
        setConvocations(data);                        // already correct, [] will just show empty state
        } 
        else {
        console.error("Failed to fetch convocations:", response.status);  // ← log non-ok responses
        }
      } catch (error) {
        console.error("Error loading convocations:", error);
      }
    };
    // Only fetch if we have a user ID
    if (user?.id && token) loadConvocations();
  }, [user?.id, token]);
 
  const handleResponse = async (convocationId: string, response: "accepted" | "declined") => {
    try {
      const res = await fetch(`${API}/training-invitations/decision/${convocationId}`, {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ decision: response }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as { detail?: string }).detail ?? `Erreur ${res.status}`);
      }

      setConvocations(prev =>
        prev.map((conv) =>
          conv.id_training_invitation === convocationId
            ? { ...conv, invitation_status: response }
            : conv
        )
      );
    } catch (error) {
      console.error("Error updating convocation response:", error);
      const msg =
        error instanceof Error ? error.message : "Erreur lors de l'enregistrement de votre réponse";
      alert(msg);
    }
  };
 
  // Filter convocations based on selected tab and search text
  const filteredConvocations = convocations.filter((conv) => {
    const status = conv.invitation_status;
    const matchesFilter =
      filter === "all" ||
      (filter === "pending" && (!status || status === "pending")) ||
      (filter === "accepted" && status === "accepted") ||
      (filter === "declined" && status === "declined");

    const searchableTitle = conv.title || conv.id_action;
    const matchesSearch =
      searchableTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
      conv.organisme.toLowerCase().includes(searchTerm.toLowerCase()) ||
      conv.id_action.toLowerCase().includes(searchTerm.toLowerCase());
 
    return matchesFilter && matchesSearch;
  });
 
  // Format a date as a short version like "15 mars"
  const formatDateShort = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "short"
    });
  };
 
  // Calculate how many days a training lasts
  const calculateDuration = (dateDeb: string, dateFin: string) => {
    const start = new Date(dateDeb);
    const end = new Date(dateFin);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    return diffDays === 1 ? "1 jour" : `${diffDays} jours`;
  };
 
  // Calculate how many days until the training starts
  const getDaysUntil = (dateString: string) => {
    const date = new Date(dateString);
    const today = new Date();
    const diffTime = date.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };
 
  // Counters for the summary badges at the top
  const pendingCount = convocations.filter((c) => !c.invitation_status || c.invitation_status === "pending").length;
  const acceptedCount = convocations.filter((c) => c.invitation_status === "accepted").length;
  const declinedCount = convocations.filter((c) => c.invitation_status === "declined").length;
 
  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Mes Convocations</h1>
        <p className="mt-2 text-gray-600">
          Consultez et répondez à vos convocations aux formations
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-l-4" style={{ borderLeftColor: '#FFF200' }}>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
              <Clock className="size-4" />
              En Attente
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-gray-900">
              {pendingCount}
            </div>
            <p className="text-xs text-gray-500 mt-1">Réponse requise</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-green-500">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
              <CheckCircle className="size-4" />
              Acceptées
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">
              {acceptedCount}
            </div>
            <p className="text-xs text-gray-500 mt-1">Confirmées</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-red-500">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
              <XCircle className="size-4" />
              Refusées
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-red-600">
              {declinedCount}
            </div>
            <p className="text-xs text-gray-500 mt-1">Déclinées</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Input
                placeholder="Rechercher par code, formation, organisme ou action..."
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
                variant={filter === "declined" ? "default" : "outline"}
                onClick={() => setFilter("declined")}
                style={filter === "declined" ? { backgroundColor: '#D71F28' } : {}}
                size="sm"
              >
                Refusées
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Convocations List */}
      <div className="grid grid-cols-1 gap-4">
        {filteredConvocations.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <FileText className="mx-auto size-12 text-gray-400" />
              <p className="mt-4 text-gray-600">Aucune convocation trouvée</p>
            </CardContent>
          </Card>
        ) : (
          filteredConvocations.map((convocation) => {
            const daysUntil = getDaysUntil(convocation.dateDeb);
            const isPast = daysUntil < 0;
            const response =
              convocation.invitation_status === "accepted" ? "accepted"
              : convocation.invitation_status === "declined" ? "declined"
              : null;
            const isUrgent = daysUntil >= 0 && daysUntil <= 7 && !response;

            return (
              <Card
                key={convocation.id_training_invitation ?? convocation.id_action}
                className={`hover:shadow-lg transition-all ${
                  isUrgent ? "border-2" : ""
                }`}
                style={isUrgent ? { borderColor: '#D71F28' } : {}}
              >
                <CardHeader className="pb-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-start gap-3">
                        <div
                          className="w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0"
                          style={{ backgroundColor: '#D71F28' }}
                        >
                          <FileText className="size-6 text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <CardTitle className="text-lg">
                              {convocation.title || convocation.id_action}
                            </CardTitle>
                            {response === "accepted" && (
                              <Badge className="bg-green-100 text-green-700 hover:bg-green-100">
                                <CheckCircle className="size-3 mr-1" />
                                Acceptée
                              </Badge>
                            )}
                            {response === "declined" && (
                              <Badge className="bg-red-100 text-red-700 hover:bg-red-100">
                                <XCircle className="size-3 mr-1" />
                                Refusée
                              </Badge>
                            )}
                            {!response && (
                              <Badge 
                                className="text-gray-700 hover:bg-yellow-100"
                                style={{ backgroundColor: '#FFF200' }}
                              >
                                <Clock className="size-3 mr-1" />
                                En attente
                              </Badge>
                            )}
                            {isUrgent && (
                              <Badge className="bg-red-100 text-red-700 hover:bg-red-100 animate-pulse">
                                Urgent • {daysUntil} jour{daysUntil !== 1 ? "s" : ""}
                              </Badge>
                            )}
                          </div>
                          <CardDescription className="text-base mt-2">
                            {convocation.desc_formation}
                          </CardDescription>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Info Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 bg-gray-50 rounded-lg">
                    <div className="flex items-start gap-2">
                      <Hash className="size-4 text-gray-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-xs text-gray-500">N° Action</p>
                        <p className="text-sm font-semibold text-gray-900">
                          {convocation.id_action}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-start gap-2">
                      <Calendar className="size-4 text-gray-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-xs text-gray-500">Période</p>
                        <p className="text-sm font-semibold text-gray-900">
                          {formatDateShort(convocation.dateDeb)}
                          {convocation.dateDeb !== convocation.dateFin && (
                            <> → {formatDateShort(convocation.dateFin)}</>
                          )}
                        </p>
                        <p className="text-xs text-gray-500">
                          {calculateDuration(convocation.dateDeb, convocation.dateFin)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <Building2 className="size-4 text-gray-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-xs text-gray-500">Organisme</p>
                        <p className="text-sm font-semibold text-gray-900">
                          {convocation.organisme}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-3 pt-2 flex-wrap">
                    {!isPast ? (
                      <>
                        {response === "accepted" ? (
                          <div className="flex items-center gap-2 text-green-600 text-sm font-medium flex-1">
                            <CheckCircle className="size-5" />
                            Vous avez accepté cette convocation
                          </div>
                        ) : response === "declined" ? (
                          <div className="flex items-center gap-2 text-red-600 text-sm font-medium flex-1">
                            <XCircle className="size-5" />
                            Vous avez refusé cette convocation
                          </div>
                        ) : convocation.id_training_invitation ? (
                          <>
                            <Button
                              className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                              onClick={() =>
                                handleResponse(convocation.id_training_invitation!, "accepted")
                              }
                            >
                              <CheckCircle className="size-4 mr-2" />
                              Accepter
                            </Button>
                            <Button
                              variant="outline"
                              className="flex-1 border-red-300 text-red-600 hover:bg-red-50 hover:text-red-700"
                              onClick={() =>
                                handleResponse(convocation.id_training_invitation!, "declined")
                              }
                            >
                              <XCircle className="size-4 mr-2" />
                              Refuser
                            </Button>
                          </>
                        ) : (
                          <p className="text-sm text-amber-700 flex-1">
                            Invitation invalide — identifiant manquant.
                          </p>
                        )}
                        <Button
                          variant="outline"
                          onClick={() => window.print()}
                          className="border-gray-300 hover:bg-gray-50"
                        >
                          <Printer className="size-4 mr-2" />
                          Imprimer
                        </Button>
                      </>
                    ) : (
                      <>
                        <div className="text-sm text-gray-500 italic flex-1">
                          Cette formation a déjà eu lieu
                        </div>
                        <Button
                          variant="outline"
                          onClick={() => window.print()}
                          className="border-gray-300 hover:bg-gray-50"
                        >
                          <Printer className="size-4 mr-2" />
                          Imprimer
                        </Button>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}