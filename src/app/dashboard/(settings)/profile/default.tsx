import { redirect } from "next/navigation";

const DefaultPage = () => {
  redirect("/dashboard/profile");
};

export default DefaultPage;
