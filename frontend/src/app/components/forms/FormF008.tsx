import { useState, useEffect, } from "react";
import { FileText, Save, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { Button } from "../ui/button";


export interface FormF008Data {
  participantName: string;
  matricule: string;
  direction: string;
  theme: string;
  actionNumber: string;
  dateDebut: string;
  dateFin: string;
  lieu: string;
  nature: string;
  organisme: string;
 
  // Section 1: Knowledge Acquisition Evaluation
  acquis_maitriseTaches_optimal: string;
  acquis_maitriseTaches_attribue: string;
  acquis_nouvellesCompetences_optimal: string;
  acquis_nouvellesCompetences_attribue: string;
  acquis_renforcement_optimal: string;
  acquis_renforcement_attribue: string;
  totalAcquis_optimal: string;
  totalAcquis_attribue: string;
 
  // Section 2: Transfer Evaluation
  transfert_degre_optimal: string;
  transfert_degre_attribue: string;
  transfert_taches_optimal: string;
  transfert_taches_attribue: string;
  transfert_esprit_optimal: string;
  transfert_esprit_attribue: string;
  totalTransfert_optimal: string;
  totalTransfert_attribue: string;
 
  // Section 3: Relevance Evaluation
  pertinence_competence_optimal: string;
  pertinence_competence_attribue: string;
  pertinence_motivation_optimal: string;
  pertinence_motivation_attribue: string;
  pertinence_renforcement_optimal: string;
  pertinence_renforcement_attribue: string;
  totalPertinence_optimal: string;
  totalPertinence_attribue: string;
 
  // Impact & overall satisfaction
  impactOptimal: string;
  impactAgentForme: string;
  degresSatisfaction: string;
 
  nomResponsable: string;
  dateValidation: string;
  validationRMQES: string;
}
 
interface FormF008Props {
  initialData?: Partial<FormF008Data>;
  onSubmit?: (data: FormF008Data) => void | Promise<void>;
  onCancel?: () => void;
  readOnly?: boolean;
}
 
export function FormF008({ initialData, onSubmit, onCancel, readOnly = false }: FormF008Props) {
  const [formData, setFormData] = useState<FormF008Data>({
    participantName: initialData?.participantName || "",
    matricule: initialData?.matricule || "",
    direction: initialData?.direction || "",
    theme: initialData?.theme || "",
    actionNumber: initialData?.actionNumber || "",
    dateDebut: initialData?.dateDebut || "",
    dateFin: initialData?.dateFin || "",
    lieu: initialData?.lieu || "",
    nature: initialData?.nature || "INTER ENTREPRISES",
    organisme: initialData?.organisme || "SOTUFA",
 
    acquis_maitriseTaches_optimal: initialData?.acquis_maitriseTaches_optimal || "4",
    acquis_maitriseTaches_attribue: initialData?.acquis_maitriseTaches_attribue || "",
    acquis_nouvellesCompetences_optimal: initialData?.acquis_nouvellesCompetences_optimal || "4",
    acquis_nouvellesCompetences_attribue: initialData?.acquis_nouvellesCompetences_attribue || "",
    acquis_renforcement_optimal: initialData?.acquis_renforcement_optimal || "2",
    acquis_renforcement_attribue: initialData?.acquis_renforcement_attribue || "",
    totalAcquis_optimal: initialData?.totalAcquis_optimal || "10",
    totalAcquis_attribue: initialData?.totalAcquis_attribue || "",
 
    transfert_degre_optimal: initialData?.transfert_degre_optimal || "4",
    transfert_degre_attribue: initialData?.transfert_degre_attribue || "",
    transfert_taches_optimal: initialData?.transfert_taches_optimal || "4",
    transfert_taches_attribue: initialData?.transfert_taches_attribue || "",
    transfert_esprit_optimal: initialData?.transfert_esprit_optimal || "2",
    transfert_esprit_attribue: initialData?.transfert_esprit_attribue || "",
    totalTransfert_optimal: initialData?.totalTransfert_optimal || "10",
    totalTransfert_attribue: initialData?.totalTransfert_attribue || "",
 
    pertinence_competence_optimal: initialData?.pertinence_competence_optimal || "4",
    pertinence_competence_attribue: initialData?.pertinence_competence_attribue || "",
    pertinence_motivation_optimal: initialData?.pertinence_motivation_optimal || "4",
    pertinence_motivation_attribue: initialData?.pertinence_motivation_attribue || "",
    pertinence_renforcement_optimal: initialData?.pertinence_renforcement_optimal || "2",
    pertinence_renforcement_attribue: initialData?.pertinence_renforcement_attribue || "",
    totalPertinence_optimal: initialData?.totalPertinence_optimal || "10",
    totalPertinence_attribue: initialData?.totalPertinence_attribue || "",
 
    impactOptimal: initialData?.impactOptimal || "30",
    impactAgentForme: initialData?.impactAgentForme || "",
    degresSatisfaction: initialData?.degresSatisfaction || "",
 
    nomResponsable: initialData?.nomResponsable || "",
    dateValidation: initialData?.dateValidation || "",
    validationRMQES: initialData?.validationRMQES || "",
  });
 
  // Triggered when the form is submitted — calls the parent's onSubmit handler
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSubmit) {
      onSubmit(formData);
    }
  };
 
  // Updates a single field in the form state
  // `keyof FormF008Data` ensures only valid field names can be passed
  const updateField = (field: keyof FormF008Data, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };
 
  // Automatically recalculates all totals and satisfaction score
  // whenever any individual score field changes
  useEffect(() => {
    // --- TOTAL ACQUIS ---
    const totalAcquisOptimal = (
      parseFloat(formData.acquis_maitriseTaches_optimal || "0") +
      parseFloat(formData.acquis_nouvellesCompetences_optimal || "0") +
      parseFloat(formData.acquis_renforcement_optimal || "0")
    ).toString();
 
    const totalAcquisAttribue = (
      parseFloat(formData.acquis_maitriseTaches_attribue || "0") +
      parseFloat(formData.acquis_nouvellesCompetences_attribue || "0") +
      parseFloat(formData.acquis_renforcement_attribue || "0")
    ).toString();
 
    // --- TOTAL TRANSFERT ---
    const totalTransfertOptimal = (
      parseFloat(formData.transfert_degre_optimal || "0") +
      parseFloat(formData.transfert_taches_optimal || "0") +
      parseFloat(formData.transfert_esprit_optimal || "0")
    ).toString();
 
    const totalTransfertAttribue = (
      parseFloat(formData.transfert_degre_attribue || "0") +
      parseFloat(formData.transfert_taches_attribue || "0") +
      parseFloat(formData.transfert_esprit_attribue || "0")
    ).toString();
 
    // --- TOTAL PERTINENCE ---
    const totalPertinenceOptimal = (
      parseFloat(formData.pertinence_competence_optimal || "0") +
      parseFloat(formData.pertinence_motivation_optimal || "0") +
      parseFloat(formData.pertinence_renforcement_optimal || "0")
    ).toString();
 
    const totalPertinenceAttribue = (
      parseFloat(formData.pertinence_competence_attribue || "0") +
      parseFloat(formData.pertinence_motivation_attribue || "0") +
      parseFloat(formData.pertinence_renforcement_attribue || "0")
    ).toString();
 
    // --- IMPACT OPTIMAL (sum of all three section optimal totals) ---
    const impactOptimal = (
      parseFloat(totalAcquisOptimal) +
      parseFloat(totalTransfertOptimal) +
      parseFloat(totalPertinenceOptimal)
    ).toString();
 
    // --- IMPACT DE L'AGENT FORMÉ (sum of all three section attributed totals) ---
    const impactAgentForme = (
      parseFloat(totalAcquisAttribue) +
      parseFloat(totalTransfertAttribue) +
      parseFloat(totalPertinenceAttribue)
    ).toString();
 
    // --- DEGRÉS DE SATISFACTION (agent score / optimal × 100) ---
    // Only calculate if the optimal is not zero (to avoid division by zero)
    const degresSatisfaction = parseFloat(impactOptimal) > 0
      ? ((parseFloat(impactAgentForme) / parseFloat(impactOptimal)) * 100).toFixed(2) + "%"
      : "";
 
    // Update all calculated fields at once
    setFormData(prev => ({
      ...prev,
      totalAcquis_optimal: totalAcquisOptimal,
      totalAcquis_attribue: totalAcquisAttribue,
      totalTransfert_optimal: totalTransfertOptimal,
      totalTransfert_attribue: totalTransfertAttribue,
      totalPertinence_optimal: totalPertinenceOptimal,
      totalPertinence_attribue: totalPertinenceAttribue,
      impactOptimal: impactOptimal,
      impactAgentForme: impactAgentForme,
      degresSatisfaction: degresSatisfaction,
    }));
  }, [
    // Re-run this calculation whenever any of these individual score fields change
    formData.acquis_maitriseTaches_optimal,
    formData.acquis_maitriseTaches_attribue,
    formData.acquis_nouvellesCompetences_optimal,
    formData.acquis_nouvellesCompetences_attribue,
    formData.acquis_renforcement_optimal,
    formData.acquis_renforcement_attribue,
    formData.transfert_degre_optimal,
    formData.transfert_degre_attribue,
    formData.transfert_taches_optimal,
    formData.transfert_taches_attribue,
    formData.transfert_esprit_optimal,
    formData.transfert_esprit_attribue,
    formData.pertinence_competence_optimal,
    formData.pertinence_competence_attribue,
    formData.pertinence_motivation_optimal,
    formData.pertinence_motivation_attribue,
    formData.pertinence_renforcement_optimal,
    formData.pertinence_renforcement_attribue
  ]);

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <fieldset disabled={readOnly} className="border-0 p-0 m-0 min-w-0">
      <Card>
        <CardHeader className="border-b" style={{ backgroundColor: '#FFF9E6' }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded flex items-center justify-center" style={{ backgroundColor: '#D71F28' }}>
                <FileText className="size-6 text-white" />
              </div>
              <div>
                <CardTitle className="text-xl" style={{ color: '#D71F28' }}>
                  QUESTIONNAIRE DE MESURE D'IMPACT D'UNE ACTION DE FORMATION
                </CardTitle>
                <p className="text-sm text-gray-600 mt-1">REF: F008</p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-sm font-medium text-gray-600">STIPI</span>
              <p className="text-xs text-gray-500">S/D RHRP-SCE FSO</p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6 space-y-6">
          {/* Description */}
          <div className="p-3 bg-red-50 border-l-4 border-red-600 rounded">
            <p className="text-sm">
              Ce module permet de voir dans quelle mesure l'action de formation a atteint les objectifs qui lui étaient assignés
            </p>
          </div>

          {/* Info de base */}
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

          {/* Section 1: Évaluation des Acquis */}
          <div className="border-t-2 pt-6" style={{ borderColor: '#D71F28' }}>
            <h3 className="text-lg font-bold mb-4" style={{ color: '#D71F28', padding: '8px' }}>
              1/ ÉVALUATION DES ACQUIS :
            </h3>
            <p className="text-sm italic mb-4">(voir si les compétences sont acquises durant ou à la fin de la formation)</p>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-gray-300">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border border-gray-300 p-2 text-left">CRITÈRES D'ÉVALUATION</th>
                    <th className="border border-gray-300 p-2 text-center w-32">NOTE OPTIMALE</th>
                    <th className="border border-gray-300 p-2 text-center w-32">NOTE ATTRIBUÉE</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-gray-300 p-2">Degré de maîtrise des tâches liées au thème</td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.acquis_maitriseTaches_optimal}
                        onChange={(e) => updateField("acquis_maitriseTaches_optimal", e.target.value)}
                        className="text-center"
                      />
                    </td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.acquis_maitriseTaches_attribue}
                        onChange={(e) => updateField("acquis_maitriseTaches_attribue", e.target.value)}
                        className="text-center"
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-gray-300 p-2">Degré d'acquisition de nouvelles compétences</td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.acquis_nouvellesCompetences_optimal}
                        onChange={(e) => updateField("acquis_nouvellesCompetences_optimal", e.target.value)}
                        className="text-center"
                      />
                    </td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.acquis_nouvellesCompetences_attribue}
                        onChange={(e) => updateField("acquis_nouvellesCompetences_attribue", e.target.value)}
                        className="text-center"
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-gray-300 p-2">Degré de renforcement des compétences déjà acquises</td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.acquis_renforcement_optimal}
                        onChange={(e) => updateField("acquis_renforcement_optimal", e.target.value)}
                        className="text-center"
                      />
                    </td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.acquis_renforcement_attribue}
                        onChange={(e) => updateField("acquis_renforcement_attribue", e.target.value)}
                        className="text-center"
                      />
                    </td>
                  </tr>
                  <tr className="font-bold bg-gray-100">
                    <td className="border border-gray-300 p-2">TOTAL ACQUIS</td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.totalAcquis_optimal}
                        readOnly
                        disabled
                        className="text-center font-bold bg-gray-100 cursor-not-allowed"
                      />
                    </td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.totalAcquis_attribue}
                        readOnly
                        disabled
                        className="text-center font-bold bg-gray-100 cursor-not-allowed"
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 2: Évaluation des Transferts */}
          <div className="border-t-2 pt-6" style={{ borderColor: '#D71F28' }}>
            <h3 className="text-lg font-bold mb-4" style={{ color: '#D71F28', padding: '8px' }}>
              2/ ÉVALUATION DES TRANSFERTS :
            </h3>
            <p className="text-sm italic mb-4">(voir si les compétences acquises par la formation sont mises en pratique et applicables sur le poste de travail)</p>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-gray-300">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border border-gray-300 p-2 text-left">CRITÈRES D'ÉVALUATION</th>
                    <th className="border border-gray-300 p-2 text-center w-32">NOTE OPTIMALE</th>
                    <th className="border border-gray-300 p-2 text-center w-32">NOTE ATTRIBUÉE</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-gray-300 p-2">Degré de transfert de la formation</td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.transfert_degre_optimal}
                        onChange={(e) => updateField("transfert_degre_optimal", e.target.value)}
                        className="text-center"
                      />
                    </td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.transfert_degre_attribue}
                        onChange={(e) => updateField("transfert_degre_attribue", e.target.value)}
                        className="text-center"
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-gray-300 p-2">Impact sur les tâches quotidiennes</td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.transfert_taches_optimal}
                        onChange={(e) => updateField("transfert_taches_optimal", e.target.value)}
                        className="text-center"
                      />
                    </td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.transfert_taches_attribue}
                        onChange={(e) => updateField("transfert_taches_attribue", e.target.value)}
                        className="text-center"
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-gray-300 p-2">Impact sur l'esprit d'initiative et le comportement</td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.transfert_esprit_optimal}
                        onChange={(e) => updateField("transfert_esprit_optimal", e.target.value)}
                        className="text-center"
                      />
                    </td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.transfert_esprit_attribue}
                        onChange={(e) => updateField("transfert_esprit_attribue", e.target.value)}
                        className="text-center"
                      />
                    </td>
                  </tr>
                  <tr className="font-bold bg-gray-100">
                    <td className="border border-gray-300 p-2">TOTAL TRANSFERT</td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.totalTransfert_optimal}
                        readOnly
                        disabled
                        className="text-center font-bold bg-gray-100 cursor-not-allowed"
                      />
                    </td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.totalTransfert_attribue}
                        readOnly
                        disabled
                        className="text-center font-bold bg-gray-100 cursor-not-allowed"
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 3: Évaluation de la Pertinence */}
          <div className="border-t-2 pt-6" style={{ borderColor: '#D71F28' }}>
            <h3 className="text-lg font-bold mb-4" style={{ color: '#D71F28', padding: '8px' }}>
              3/ ÉVALUATION DE LA PERTINENCE :
            </h3>
            <p className="text-sm italic mb-4">(voir si les objectifs d'évolution par la formation sont atteints ou non)</p>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-gray-300">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border border-gray-300 p-2 text-left">CRITÈRES D'ÉVALUATION</th>
                    <th className="border border-gray-300 p-2 text-center w-32">NOTE OPTIMALE</th>
                    <th className="border border-gray-300 p-2 text-center w-32">NOTE ATTRIBUÉE</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-gray-300 p-2">Amélioration de la compétence opérationnelle</td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.pertinence_competence_optimal}
                        onChange={(e) => updateField("pertinence_competence_optimal", e.target.value)}
                        className="text-center"
                      />
                    </td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.pertinence_competence_attribue}
                        onChange={(e) => updateField("pertinence_competence_attribue", e.target.value)}
                        className="text-center"
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-gray-300 p-2">Amélioration de la motivation</td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.pertinence_motivation_optimal}
                        onChange={(e) => updateField("pertinence_motivation_optimal", e.target.value)}
                        className="text-center"
                      />
                    </td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.pertinence_motivation_attribue}
                        onChange={(e) => updateField("pertinence_motivation_attribue", e.target.value)}
                        className="text-center"
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-gray-300 p-2">Degré de renforcement des compétences déjà acquises</td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.pertinence_renforcement_optimal}
                        onChange={(e) => updateField("pertinence_renforcement_optimal", e.target.value)}
                        className="text-center"
                      />
                    </td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.pertinence_renforcement_attribue}
                        onChange={(e) => updateField("pertinence_renforcement_attribue", e.target.value)}
                        className="text-center"
                      />
                    </td>
                  </tr>
                  <tr className="font-bold bg-gray-100">
                    <td className="border border-gray-300 p-2">TOTAL PERTINENCE</td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.totalPertinence_optimal}
                        readOnly
                        disabled
                        className="text-center font-bold bg-gray-100 cursor-not-allowed"
                      />
                    </td>
                    <td className="border border-gray-300 p-2">
                      <Input
                        type="number"
                        value={formData.totalPertinence_attribue}
                        readOnly
                        disabled
                        className="text-center font-bold bg-gray-100 cursor-not-allowed"
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Impact et Satisfaction */}
          <div className="border-t-2 pt-6 space-y-4" style={{ borderColor: '#D71F28' }}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label className="font-bold">IMPACT OPTIMAL</Label>
                <p className="text-xs text-gray-600 mb-1">(NOTE OPTIMALE (ACQUIS+TRANSFERT+PERTINENCE) = 30)</p>
                <Input
                  type="number"
                  value={formData.impactOptimal}
                  readOnly
                  disabled
                  className="font-bold bg-gray-100 cursor-not-allowed"
                />
              </div>
              <div>
                <Label className="font-bold">IMPACT DE L'AGENT FORMÉ</Label>
                <p className="text-xs text-gray-600 mb-1">(NOTE ATTRIBUÉE(ACQUIS+TRANSFERT+PERTINENCE) =</p>
                <Input
                  type="number"
                  value={formData.impactAgentForme}
                  readOnly
                  disabled
                  className="font-bold bg-gray-100 cursor-not-allowed"
                />
              </div>
            </div>

            <div>
              <Label className="font-bold">DEGRÉS DE SATISFACTION</Label>
              <p className="text-xs text-gray-600 mb-1">(NOTE ATTRIBUÉE/NOTE OPTIMALE)*100</p>
              <Input
                value={formData.degresSatisfaction}
                readOnly
                disabled
                className="max-w-xs bg-gray-100 cursor-not-allowed"
                placeholder="%"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
              <div>
                <Label>Nom du responsable :</Label>
                <Input
                  value={formData.nomResponsable}
                  onChange={(e) => updateField("nomResponsable", e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Date :</Label>
                <Input
                  type="date"
                  value={formData.dateValidation}
                  onChange={(e) => updateField("dateValidation", e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <div>
              <Label>validation RMQES :</Label>
              <Input
                value={formData.validationRMQES}
                onChange={(e) => updateField("validationRMQES", e.target.value)}
                className="mt-1"
                style={{ backgroundColor: '#FFFACD' }}
              />
            </div>
          </div>

          {/* Note importante */}
          <div className="p-4 bg-yellow-50 border-l-4 border-yellow-500 rounded">
            <p className="text-sm font-bold mb-2">NB:</p>
            <p className="text-sm">
              Cette fiche doit être adressée aux chefs hiérarchiques ou au responsable demandeur 50 jrs après l'achèvement de
              toute action de formation. Pour les actions de management, ce rapport concernant la qualité, environnement, et sécurité, le présent
              doit être validée par le RMQES
            </p>
            <p className="text-sm mt-2 italic">
              Si le degrés de satisfaction est supérieur à 50% alors l'action de formation est réussie, si non une action corrective doit
              être engagée, et non une action corrective être engagée.
            </p>
          </div>

        </CardContent>
      </Card>
      </fieldset>

      {!readOnly && onSubmit && (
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