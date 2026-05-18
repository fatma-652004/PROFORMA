// =====================================================================
// f004.tsx
//
// BUG FIXED:
// updateField: the `field` parameter was typed as plain `string`.
// This is unsafe — TypeScript can't catch typos or invalid field names.
// Fixed by typing it as `keyof FormF004Data`, which restricts the
// parameter to only valid field names defined in the interface.
// This is consistent with how f008.tsx already does it.
// =====================================================================

import { Label } from "@radix-ui/react-label";
import { FileText, X, Save } from "lucide-react";
import { useState, useEffect, FormEvent } from "react";
import { Button } from "../ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "../ui/card";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";

export interface FormF004Data {
  participantName: string;
  matricule: string;
  direction: string;
  theme: string;
  actionNumber: string;
  dateDebut: string;
  dateFin: string;
  nature: string;
  lieu: string;
  organisme: string;

  // Evaluation scores (scale 1–5)
  contenuSeminaire: string;
  evaluationAnimateur: string;
  supportsPedagogiques: string;
  ambianceDeroulement: string;
  documentation: string;

  degreSatisfaction: string;
  suggestions: string;
  signatureParticipant: string;

  avisChef1: string;
  nomSignatureChef1: string;
  avisChef2: string;
  nomSignatureChef2: string;

  observation: string;
}

interface FormF004Props {
  initialData?: Partial<FormF004Data>;
  onSubmit?: (data: FormF004Data) => void | Promise<void>;
  onCancel?: () => void;
  userRole: "participant" | "superior" | "view";
  readOnly?: boolean;
}

export function FormF004({ initialData, onSubmit, onCancel, userRole, readOnly = false }: FormF004Props) {
  const [formData, setFormData] = useState<FormF004Data>({
    participantName: initialData?.participantName || "",
    matricule: initialData?.matricule || "",
    direction: initialData?.direction || "",
    theme: initialData?.theme || "",
    actionNumber: initialData?.actionNumber || "",
    dateDebut: initialData?.dateDebut || "",
    dateFin: initialData?.dateFin || "",
    nature: initialData?.nature || "INTER ENTREPRISES",
    lieu: initialData?.lieu || "",
    organisme: initialData?.organisme || "SOTUFA",

    contenuSeminaire: initialData?.contenuSeminaire || "",
    evaluationAnimateur: initialData?.evaluationAnimateur || "",
    supportsPedagogiques: initialData?.supportsPedagogiques || "",
    ambianceDeroulement: initialData?.ambianceDeroulement || "",
    documentation: initialData?.documentation || "",

    degreSatisfaction: initialData?.degreSatisfaction || "",
    suggestions: initialData?.suggestions || "",
    signatureParticipant: initialData?.signatureParticipant || "",

    avisChef1: initialData?.avisChef1 || "",
    nomSignatureChef1: initialData?.nomSignatureChef1 || "",
    avisChef2: initialData?.avisChef2 || "",
    nomSignatureChef2: initialData?.nomSignatureChef2 || "",

    observation: initialData?.observation || "",
  });

  // Triggered when the form is submitted — calls the parent's onSubmit handler
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (onSubmit) {
      onSubmit(formData);
    }
  };

  // Automatically calculates the satisfaction percentage whenever any evaluation score changes
  useEffect(() => {
    // Collect only the scores that have been filled in (ignore empty strings)
    const evaluations = [
      formData.contenuSeminaire,
      formData.evaluationAnimateur,
      formData.supportsPedagogiques,
      formData.ambianceDeroulement,
      formData.documentation
    ].filter(val => val !== "").map(Number);

    if (evaluations.length > 0) {
      const sum = evaluations.reduce((acc, val) => acc + val, 0);
      const maxPossible = evaluations.length * 5; // Each score is out of 5
      // Satisfaction % = (sum of scores / max possible) × 100
      const satisfaction = ((sum / maxPossible) * 100).toFixed(0);
      setFormData(prev => ({ ...prev, degreSatisfaction: satisfaction }));
    }
  }, [
    formData.contenuSeminaire,
    formData.evaluationAnimateur,
    formData.supportsPedagogiques,
    formData.ambianceDeroulement,
    formData.documentation
  ]);

  // FIX: Changed `field: string` → `field: keyof FormF004Data`
  // This tells TypeScript that `field` must be one of the actual keys
  // in the form data object, preventing accidental typos or invalid fields.
  const updateField = (field: keyof FormF004Data, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const isParticipantPartDisabled = userRole !== "participant" && userRole !== "view";
  const isSuperiorPartDisabled = userRole !== "superior" && userRole !== "view";
  const isReadOnly = readOnly || userRole === "view";

  // The rating options displayed as radio buttons
  const evaluationScale = [
    { value: "5", label: "5-Excellent", percentage: "20%" },
    { value: "4", label: "4-T Bien", percentage: "16%" },
    { value: "3", label: "3-Bien", percentage: "14%" },
    { value: "2", label: "2-Moyen", percentage: "10%" },
    { value: "1", label: "1-Faible", percentage: "7%" },
  ];

  // The list of criteria to evaluate — each maps to a field in formData
  const evaluationItems = [
    { field: "contenuSeminaire" as keyof FormF004Data, label: "Contenu du séminaire" },
    { field: "evaluationAnimateur" as keyof FormF004Data, label: "Évaluation de l'animateur (méthode pédagogique)" },
    { field: "supportsPedagogiques" as keyof FormF004Data, label: "Supports pédagogiques" },
    { field: "ambianceDeroulement" as keyof FormF004Data, label: "Ambiance de déroulement du séminaire" },
    { field: "documentation" as keyof FormF004Data, label: "Documentation" },
  ];
  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <fieldset disabled={isReadOnly} className="border-0 p-0 m-0 min-w-0">
      {/* Header */}
      <Card>
        <CardHeader className="border-b" style={{ backgroundColor: '#FFF9E6' }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded flex items-center justify-center" style={{ backgroundColor: '#D71F28' }}>
                <FileText className="size-6 text-white" />
              </div>
              <div>
                <CardTitle className="text-xl" style={{ color: '#D71F28' }}>
                  FICHE D'ÉVALUATION D'UNE ACTION DE FORMATION
                </CardTitle>
                <p className="text-sm text-gray-600 mt-1">REF: F004</p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-sm font-medium text-gray-600">STIPI</span>
              <p className="text-xs text-gray-500">S/D RHRP-SCE FSO</p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6 space-y-6">
          {/* Participant Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <Label>Nom du participant :</Label>
              <Input
                value={formData.participantName}
                readOnly
                disabled
                className="mt-1 bg-gray-100 cursor-not-allowed"
                style={{ backgroundColor: '#F3F4F6' }}
              />
            </div>

            <div>
              <Label>MATRICULE :</Label>
              <Input
                value={formData.matricule}
                readOnly
                disabled
                className="mt-1 bg-gray-100 cursor-not-allowed"
                style={{ backgroundColor: '#F3F4F6' }}
              />
            </div>

            <div>
              <Label>DIRECTION :</Label>
              <Input
                value={formData.direction}
                readOnly
                disabled
                className="mt-1 bg-gray-100 cursor-not-allowed"
                style={{ backgroundColor: '#F3F4F6' }}
              />
            </div>

            <div>
              <Label>N° ACTION :</Label>
              <Input
                value={formData.actionNumber}
                readOnly
                disabled
                className="mt-1 bg-gray-100 cursor-not-allowed"
                style={{ backgroundColor: '#F3F4F6' }}
              />
            </div>

            <div>
              <Label>THÈME :</Label>
              <Input
                value={formData.theme}
                readOnly
                disabled
                className="mt-1 bg-gray-100 cursor-not-allowed"
                style={{ backgroundColor: '#F3F4F6' }}
              />
            </div>

            <div>
              <Label>DATE DEBUT :</Label>
              <Input
                type="date"
                value={formData.dateDebut}
                readOnly
                disabled
                className="mt-1 bg-gray-100 cursor-not-allowed"
                style={{ backgroundColor: '#F3F4F6' }}
              />
            </div>
            <div>
              <Label>DATE FIN :</Label>
              <Input
                type="date"
                value={formData.dateFin}
                readOnly
                disabled
                className="mt-1 bg-gray-100 cursor-not-allowed"
                style={{ backgroundColor: '#F3F4F6' }}
              />
            </div>

            <div>
              <Label>LIEU :</Label>
              <Input
                value={formData.lieu}
                readOnly
                disabled
                className="mt-1 bg-gray-100 cursor-not-allowed"
                style={{ backgroundColor: '#F3F4F6' }}
              />
            </div>

            <div>
              <Label>Nature :</Label>
              <Input
                value={formData.nature}
                readOnly
                disabled
                className="mt-1 bg-gray-100 cursor-not-allowed"
                style={{ backgroundColor: '#F3F4F6' }}
              />
            </div>

            <div>
              <Label>ORGANISME :</Label>
              <Input
                value={formData.organisme}
                readOnly
                disabled
                className="mt-1 bg-gray-100 cursor-not-allowed"
                style={{ backgroundColor: '#F3F4F6' }}
              />
            </div>
          </div>

          {/* Section à remplir par le participant */}
          <div className={`border-t-2 pt-6 ${isParticipantPartDisabled ? 'opacity-60 pointer-events-none' : ''}`} style={{ borderColor: '#D71F28' }}>
            <h3 className="text-lg font-bold mb-4 text-center" style={{ color: '#D71F28' }}>
              PARTIE À REMPLIR PAR LE PARTICIPANT
            </h3>

            {/* Evaluation Scale Legend */}
            <div className="mb-6 p-4 bg-gray-50 rounded">
              <p className="text-sm font-medium mb-2">Cocher la case correspondante à chaque élément :</p>
              <div className="flex flex-wrap gap-4 text-sm">
                {evaluationScale.map((scale) => (
                  <div key={scale.value} className="flex items-center gap-2">
                    <div className="w-4 h-4 border border-gray-400"></div>
                    <span className="font-medium">{scale.label}</span>
                    <span className="text-gray-600">({scale.percentage})</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Evaluation Items */}
            <div className="space-y-4 mb-6">
              <Label className="font-bold">ÉLÉMENTS D'ÉVALUATION :</Label>
              {evaluationItems.map((item) => (
                <div key={item.field} className="border rounded-lg p-4">
                  <Label className="mb-3 block">{item.label}</Label>
                  <RadioGroup
                    value={formData[item.field]}
                    onValueChange={(value: string) => updateField(item.field, value)}
                    className="flex gap-4"
                  >
                    {evaluationScale.map((scale) => (
                      <div key={scale.value} className="flex items-center space-x-2">
                        <RadioGroupItem value={scale.value} id={`${item.field}-${scale.value}`} />
                        <Label htmlFor={`${item.field}-${scale.value}`} className="text-sm cursor-pointer">
                          {scale.value}
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>
                </div>
              ))}
            </div>

            {/* Degré de satisfaction */}
            <div className="mb-6">
              <Label>Degré de satisfaction (calculé automatiquement) :</Label>
              <Input
                type="text"
                value={formData.degreSatisfaction ? `${formData.degreSatisfaction}%` : ""}
                readOnly
                disabled
                className="mt-1 max-w-xs bg-gray-100 cursor-not-allowed"
                placeholder="%"
              />
            </div>

            {/* Suggestions */}
            <div className="mb-6">
              <Label>Suggestions :</Label>
              <Textarea
                value={formData.suggestions}
                onChange={(e) => updateField("suggestions", e.target.value)}
                className="mt-1"
                rows={4}
              />
            </div>

            {/* Signature Participant */}
            <div className="mb-6">
              <Label>SIGNATURE PARTICIPANT :</Label>
              <div className="mt-1 border-2 border-dashed border-gray-300 rounded p-4 h-24 flex items-center justify-center">
                <Input
                  value={formData.signatureParticipant}
                  onChange={(e) => updateField("signatureParticipant", e.target.value)}
                  placeholder="Nom et signature"
                  className="max-w-md text-center"
                />
              </div>
            </div>
          </div>

          {/* Avis Chefs Hiérarchiques */}
          <div className={`border-t-2 pt-6 ${isSuperiorPartDisabled ? 'opacity-60 pointer-events-none' : ''}`} style={{ borderColor: '#D71F28' }}>
            <h3 className="text-lg font-bold mb-4 text-center" style={{ color: '#D71F28' }}>
              AVIS CHEFS HIÉRARCHIQUES
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <div>
                <Textarea
                  value={formData.avisChef1}
                  onChange={(e) => updateField("avisChef1", e.target.value)}
                  className="mb-2"
                  rows={6}
                  placeholder="Avis du chef hiérarchique 1"
                />
                <Label>Nom et Signature :</Label>
                <Input
                  value={formData.nomSignatureChef1}
                  onChange={(e) => updateField("nomSignatureChef1", e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Textarea
                  value={formData.avisChef2}
                  onChange={(e) => updateField("avisChef2", e.target.value)}
                  className="mb-2"
                  rows={6}
                  placeholder="Avis du chef hiérarchique 2"
                />
                <Label>Nom et Signature :</Label>
                <Input
                  value={formData.nomSignatureChef2}
                  onChange={(e) => updateField("nomSignatureChef2", e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>
          </div>

          {/* Observation */}
          <div className="border-t-2 pt-6" style={{ borderColor: '#D71F28' }}>
            <Label className="font-bold">OBSERVATION :</Label>
            <Textarea
              value={formData.observation}
              onChange={(e) => updateField("observation", e.target.value)}
              className="mt-1"
              rows={3}
              placeholder="À joindre au rapport et à remettre au responsable des Ressources Humaines au plus dans la quinzaine qui suit la formation."
            />
          </div>

        </CardContent>
      </Card>
      </fieldset>

      {!isReadOnly && onSubmit && (
        <div className="flex justify-end gap-3 pt-4 border-t">
            {onCancel && (
              <Button type="button" variant="outline" onClick={onCancel}>
                <X className="size-4 mr-2" />
                Annuler
              </Button>
            )}
            <Button type="submit" style={{ backgroundColor: '#D71F28' }}>
              <Save className="size-4 mr-2" />
              Enregistrer
            </Button>
          </div>
      )}
    </form>
  );
}