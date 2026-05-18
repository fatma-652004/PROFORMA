import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Bell, Clock, FileText, Brain, AlertCircle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { useAuth, API } from "../context/AuthContext";

interface Reminder {
  id_form: string;
  formCode: 'F004' | 'F008' | 'F001';
  title: string;
  description: string;
  dueDate: string;
  priority: "urgent" | "high" | "normal";
}

interface RappelsInfo {
  f001_in_season: boolean;
  f001_reminders_enabled: boolean;
  f001_season_label: string;
}

export function Reminders() {
  const { user ,token} = useAuth();
  const navigate = useNavigate();
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [rappelsInfo, setRappelsInfo] = useState<RappelsInfo | null>(null);
  const id = user?.id;
  const isDirectorLike = user?.role && user.role !== "1";
 
  useEffect(() => {
    const loadData = async () => {
      try {
        const response = await fetch(`${API}/getMailR/${encodeURIComponent(id ?? "")}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.ok) {
          const data = await response.json();
          const reminders = Array.isArray(data?.reminders)
            ? data.reminders
            : Array.isArray(data)
              ? data.flatMap((entry: { reminders?: Reminder[] }) => entry.reminders ?? [])
              : [];
          const normalized = reminders
            .map((reminder: any) => ({
              ...reminder,
              title: reminder.training_title ?? reminder.title ?? "",
              description: reminder.training_description ?? reminder.description ?? "",
            }))
            .filter(
              (reminder: Reminder) =>
                !(user?.role === "1" && reminder.formCode === "F008")
            );
          setReminders(normalized);
          if (data?.info && typeof data.info === "object") {
            setRappelsInfo(data.info as RappelsInfo);
          }
        }
      } catch (error) {
        console.error("Error loading form data:", error);
      }
    };
    // Only fetch if we have a user ID
    if (id) loadData();
  }, [id, token, user?.role]);
 
  // Sort reminders so urgent ones appear first, then high, then normal
  const priorityOrder = { urgent: 0, high: 1, normal: 2 };
  const filteredReminders = [...reminders].sort(
    (a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]
  );
 
  // Count how many reminders are urgent to show a badge/counter
  const urgentCount = reminders.filter(r => r.priority === "urgent").length;
 
  // Returns a color code depending on the priority level
  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "urgent":
        return "#D71F28";
      case "high":
        return "#FFA500";
      default:
        return "#6B7280";
    }
  };
 
  // Returns a human-readable label for the priority level
  const getPriorityLabel = (priority: string) => {
    switch (priority) {
      case "urgent":
        return "Urgent";
      case "high":
        return "Priorité Haute";
      default:
        return "Normal";
    }
  };
 
  // Formats a date string into a readable French format (e.g. "15 mars 2026")
  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };
 
  // Calculates how many days are left until the due date
  const getDaysRemaining = (dateStr: string) => {
    const today = new Date();
    const dueDate = new Date(dateStr);
    return Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  };
 
  // Navigates to the correct form page when the user clicks a reminder
  const handleOpenForm = (reminder: Reminder) => {
    navigate(`/forms/${reminder.formCode.toLowerCase()}/${reminder.id_form}`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
          <Bell className="size-8" style={{ color: '#D71F28' }} />
          Rappels de Formulaires
        </h1>
        <p className="text-gray-600 mt-2">
          Consultez vos rappels de formulaires à compléter
        </p>
      </div>

      {rappelsInfo && isDirectorLike && !rappelsInfo.f001_reminders_enabled && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Le formulaire <strong>F001</strong> (suggestions annuelles) n&apos;apparaît qu&apos;entre{" "}
          <strong>{rappelsInfo.f001_season_label}</strong>. En dehors de cette période, seuls les
          rappels F004/F008 s&apos;affichent.
        </div>
      )}


      {isDirectorLike && (
        <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-800">
          <strong>F008</strong> : en tant que <strong>directeur ou supérieur hiérarchique</strong>, vous
          voyez ici les questionnaires d&apos;impact à compléter pour les formations de vos collaborateurs.
          Les <strong>participants</strong> ne reçoivent pas ce rappel.
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total des Rappels</p>
                <p className="text-3xl font-bold text-gray-900">{reminders.length}</p>
              </div>
              <Bell className="size-10 text-gray-400" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">En Attente</p>
                <p className="text-3xl font-bold" style={{ color: '#D71F28' }}>{reminders.length}</p>
              </div>
              <Clock className="size-10" style={{ color: '#D71F28' }} />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Urgents</p>
                <p className="text-3xl font-bold" style={{ color: '#FFF200' }}>{urgentCount}</p>
              </div>
              <AlertCircle className="size-10" style={{ color: '#FFF200' }} />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Reminders List */}
      <div className="space-y-4">
        {filteredReminders.map((reminder) => {
          const daysRemaining = getDaysRemaining(reminder.dueDate);
          const isOverdue = daysRemaining < 0;

          return (
            <Card key={reminder.id_form} className="hover:shadow-md transition-shadow">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <FileText className="size-5" style={{ color: '#D71F28' }} />
                      <CardTitle className="text-xl">{reminder.title}</CardTitle>
                      {reminder.formCode === 'F001' && (
                        <Badge variant="outline" className="ml-2" style={{ borderColor: '#FFF200', color: '#B8A600' }}>
                          <Brain className="size-3 mr-1" />
                          ML à venir
                        </Badge>
                      )}
                    </div>
                    <CardDescription>{reminder.description}</CardDescription>
                  </div>
                  <Badge
                    variant="outline"
                    style={{
                      borderColor: getPriorityColor(reminder.priority),
                      color: getPriorityColor(reminder.priority),
                    }}
                  >
                    {getPriorityLabel(reminder.priority)}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap items-center gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <FileText className="size-4 text-gray-500" />
                    <span className="text-gray-700 font-medium">{reminder.formCode}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="size-4 text-gray-500" />
                    <span className="text-gray-700">
                      Échéance: {formatDate(reminder.dueDate)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {isOverdue ? (
                      <span className="text-red-600 font-medium">
                        Retard de {Math.abs(daysRemaining)} jour{Math.abs(daysRemaining) > 1 ? 's' : ''}
                      </span>
                    ) : daysRemaining === 0 ? (
                      <span style={{ color: '#D71F28' }} className="font-medium">
                        Aujourd'hui
                      </span>
                    ) : (
                      <span className="text-gray-700">
                        {daysRemaining} jour{daysRemaining > 1 ? 's' : ''} restant{daysRemaining > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                </div>
                <div className="mt-4">
                  <Button
                    size="sm"
                    style={{ backgroundColor: '#D71F28' }}
                    onClick={() => handleOpenForm(reminder)}
                  >
                    {reminder.formCode === 'F001' ? 'Suggérer des Formations' : 'Remplir le Formulaire'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {filteredReminders.length === 0 && (
        <div className="text-center py-12">
          <Bell className="size-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">Aucun rappel trouvé</p>
        </div>
      )}
    </div>
  );
}