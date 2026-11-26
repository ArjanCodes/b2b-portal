import { redirect } from "next/navigation";

const DefaultPage = () => {
  redirect("/dashboard/organization/members");
};

export default DefaultPage;
