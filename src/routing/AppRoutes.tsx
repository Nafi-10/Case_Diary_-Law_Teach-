import { Routes } from "react-router-dom";
import { authRoutes } from "./authRoutes";
import { publicRoutes } from "./publicRoutes";
import { workspaceRoutes } from "./workspaceRoutes";

export function AppRoutes() {
  return (
    <Routes>
      {workspaceRoutes}
      {publicRoutes}
      {authRoutes}
    </Routes>
  );
}
