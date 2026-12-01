import { Outlet } from "react-router-dom";
import { ProjectFooter } from "../../components/ProjectFooter";

export function AccountLayout() {
  return (
    <>
      <Outlet />
      <ProjectFooter variant="public" />
    </>
  );
}
