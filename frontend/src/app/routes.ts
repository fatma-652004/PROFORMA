import { createBrowserRouter } from "react-router";
import { Root } from "./components/Root";
import { Reminders } from "./components/Reminders";
import { Convocations } from "./components/Convocations";
import { ConvocationsManagement } from "./components/ConvocationsManagement";
import { TrainingPlan } from "./components/TrainingPlan";
import { FormF001Consultation } from "./components/FormF001Consultation";
import { FormsManagement } from "./components/FormsManagement";
import { UserProfile } from "./components/UserProfile";
import { Dashboards } from "./components/Dashboards";
import { EmployeeManagement } from "./components/EmployeeManagement";
import { NotFound } from "./components/NotFound";
import { FormF004Page } from "./components/pages/FormF004Page";
import { FormF008Page } from "./components/pages/FormF008Page";
import { FormF001Page } from "./components/pages/FormF001Page";
import { MyF001ListPage } from "./components/pages/MyF001ListPage";
import { LoginPage } from "./components/pages/LoginPage";
import { SignupPage } from "./components/pages/Signup";


export const router = createBrowserRouter([
  // ✅ Public routes — outside Root, no auth guard
  { path: "/login",  Component: LoginPage },
  { path: "/signup", Component: SignupPage },

  // 🔒 Protected routes — inside Root, auth guard applies
  {
    path: "/",
    Component: Root,
    children: [
      { index: true, Component: Reminders },
      { path: "/rappels", Component: Reminders },
      { path: "/convocations", Component: Convocations },
      { path: "/gestion-convocations", Component: ConvocationsManagement },
      { path: "/formation", Component: TrainingPlan },
      { path: "/consultation-f001", Component: FormF001Consultation },
      { path: "/mes-f001", Component: MyF001ListPage },
      { path: "/gestion-formulaires", Component: FormsManagement },
      { path: "/gestion-employes", Component: EmployeeManagement },
      { path: "/profil", Component: UserProfile },
      { path: "/tableaux-de-bord", Component: Dashboards },
      { path: "/forms/f004/:reminderId", Component: FormF004Page },
      { path: "/forms/f008/:reminderId", Component: FormF008Page },
      { path: "/forms/f001/:reminderId", Component: FormF001Page },
      { path: "*", Component: NotFound },
    ],
  },
]);